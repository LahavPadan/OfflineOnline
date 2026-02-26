const os = require('os');
const dgram = require('dgram');

/** UDP broadcast configuration */
const DISCOVERY_PORT = 41234;
const BROADCAST_INTERVAL = 5000; // every 5 seconds
const SERVICE_ID = 'offlineonline';

/** UDP socket reference for cleanup */
let broadcastSocket = null;
let broadcastTimer = null;

/**
 * A simple array of user "blueprints," each with a name and a single bio.
 */
const USERS_INFO = [
  { name: 'Lahav',       bio: 'Swift as the wind, cunning as a fox.' },
  { name: 'The_Niv',     bio: 'A mysterious enigma, seldom fully understood.' },
  { name: 'Itay',        bio: 'Always tinkering with the next big invention.' },
  { name: 'Oren',        bio: 'A nature lover, fiercely protective of forests.' },
  { name: 'Daniel',      bio: 'Puzzle solver extraordinaire, champion of logic.' },
  { name: 'Orili',       bio: 'Adventurous pirate turned wanderer with hidden treasure.' },
  { name: 'Tamir',       bio: 'Master of illusions, rarely seen but always felt.' },
];

/**
 * A pool of colors to randomly assign for each user's avatar background.
 */
const COLOR_POOL = [
  '#ff6b6b','#48dbfb','#1dd1a1','#feca57',
  '#54a0ff','#ff9ff3','#ffa502','#00d2d3',
  '#a29bfe','#55efc4','#81ecec','#74b9ff',
  '#fab1a0','#e17055','#fdcb6e','#ffeaa7',
  '#6c5ce7','#00b894','#0984e3','#d63031',
  '#e84393','#2d3436','#badc58','#9b59b6',
  '#dfe6e9','#b2bec3','#636e72','#6ab04c',
  '#c7ecee','#f0932b','#eb4d4b','#22a6b3'
];

/** In-memory array of fully-initialized user objects. */
let usersData = [];

/**
 * Shuffle an array in-place using Fisher-Yates.
 */
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * One-time initializer: merges USERS_INFO with random color assignments 
 * and DiceBear-based avatar URLs. All users start offline (`isActive = false`).
 */
function initUsers() {
  // Shuffle colors so each user gets a random color from the pool
  const shuffledColors = shuffleArray([...COLOR_POOL]);

  usersData = USERS_INFO.map((info, idx) => {
    const color = shuffledColors[idx % shuffledColors.length]; // reuse colors if more users than colors
    return {
      id: info.name.toLowerCase(), // Use lowercase name as ID
      name: info.name, // Keep the original name for display
      bio: info.bio,
      color,
      avatar: generateAvatar(color),
      isActive: false
    };
  });
}

/** Return the current user list. */
function getUsers() {
  return usersData;
}

/** 
 * Toggle a user's `isActive` status.
 * Converts userId to lowercase for case-insensitive matching
 */
function toggleUserStatus(userId) {
  // Convert to lowercase for case-insensitive matching
  const lowercaseId = userId.toLowerCase();
  const user = usersData.find(u => u.id === lowercaseId);
  if (!user) return { success: false, message: 'User not found' };

  user.isActive = !user.isActive;
  return { success: true, user };
}

/** 
 * Explicitly set a user's status to online (true) or offline (false).
 * Converts userId to lowercase for case-insensitive matching
 */
function setUserStatus(userId, isOnline) {
  // Convert to lowercase for case-insensitive matching
  const lowercaseId = userId.toLowerCase();
  const user = usersData.find(u => u.id === lowercaseId);
  if (!user) return { success: false, message: 'User not found' };

  user.isActive = !!isOnline;
  return { success: true, user };
}

/** Generate a DiceBear "croodles" avatar with a given background color. */
function generateAvatar(bgColor) {
  const seed = Math.random().toString(36).substring(2, 10);
  return `https://api.dicebear.com/6.x/croodles/svg?seed=${seed}&backgroundColor=${bgColor.replace('#','')}`;
}

/** Get local IP address for console logging. */
function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const netName of Object.keys(nets)) {
    for (const iface of nets[netName]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

/**
 * Start broadcasting the server's presence on the LAN via UDP.
 * 
 * Sends a JSON packet to 255.255.255.255 on DISCOVERY_PORT every
 * BROADCAST_INTERVAL ms. The packet contains the service identifier,
 * the server's current IPv4 address, and the HTTP port.
 * 
 * Agents listen on this port and extract the server URL automatically.
 * Because getLocalIP() is called on every broadcast, IP changes are
 * picked up automatically on the next interval.
 * 
 * Uses Node.js built-in dgram — no external dependencies.
 */
function startDiscoveryBroadcast(httpPort) {
  broadcastSocket = dgram.createSocket('udp4');

  broadcastSocket.bind(() => {
    broadcastSocket.setBroadcast(true);

    const announce = () => {
      const ip = getLocalIP();
      const message = JSON.stringify({
        service: SERVICE_ID,
        ip,
        port: httpPort
      });
      const buf = Buffer.from(message);
      broadcastSocket.send(buf, 0, buf.length, DISCOVERY_PORT, '255.255.255.255', (err) => {
        if (err) console.error('Broadcast error:', err);
      });
    };

    announce(); // immediate first broadcast
    broadcastTimer = setInterval(announce, BROADCAST_INTERVAL);
    console.log(`UDP Discovery: Broadcasting on port ${DISCOVERY_PORT} every ${BROADCAST_INTERVAL / 1000}s`);
  });
}

/**
 * Stop the UDP broadcast and close the socket.
 */
function stopDiscoveryBroadcast() {
  if (broadcastTimer) {
    clearInterval(broadcastTimer);
    broadcastTimer = null;
  }
  if (broadcastSocket) {
    broadcastSocket.close();
    broadcastSocket = null;
    console.log('UDP Discovery: Broadcast stopped');
  }
}

module.exports = {
  initUsers,
  getUsers,
  toggleUserStatus,
  setUserStatus,
  getLocalIP,
  startDiscoveryBroadcast,
  stopDiscoveryBroadcast,
  DISCOVERY_PORT
};