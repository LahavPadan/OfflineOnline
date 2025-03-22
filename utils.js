const os = require('os');

let activityLog = [];
const MAX_LOG_ENTRIES = 50;

/**
 * Returns local IP address (for showing on console).
 */
function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

/**
 * Logs an activity into our array (so we can see changes).
 */
function logActivity(entry) {
  const timestamp = new Date().toISOString();
  activityLog.unshift({ timestamp, ...entry });
  if (activityLog.length > MAX_LOG_ENTRIES) {
    activityLog = activityLog.slice(0, MAX_LOG_ENTRIES);
  }
}

/**
 * DiceBear 'croodles' avatar generator
 * (we only use croodles to keep it consistent).
 */
function generateAvatar(backgroundColor = null) {
  const seed = Math.random().toString(36).substring(2, 10);
  const bgColor = backgroundColor ? backgroundColor.replace('#', '') : 'b6e3f4';
  // Only croodles style with specified background color:
  return `https://api.dicebear.com/6.x/croodles/svg?seed=${seed}&backgroundColor=${bgColor}`;
}

/**
* Data used for random user generation
*/
const CHARACTER_DATA = {
  names: [
    'Big_Speaker','Lahav','The Niv','Itay','Oren','Daniel','Orili','Tamir'
  ],
  colors: [
    // Original colors
    '#ff6b6b','#48dbfb','#1dd1a1','#feca57',
    '#54a0ff','#ff9ff3','#ffa502','#00d2d3',
    // New colors - pastels
    '#a29bfe','#55efc4','#81ecec','#74b9ff',
    '#fab1a0','#e17055','#fdcb6e','#ffeaa7',
    // New colors - vibrant
    '#6c5ce7','#00b894','#0984e3','#d63031',
    '#e84393','#2d3436','#badc58','#9b59b6',
    // New colors - soft
    '#dfe6e9','#b2bec3','#636e72','#6ab04c',
    '#c7ecee','#f0932b','#eb4d4b','#22a6b3'
  ],
  statusMessages: [
    'Ready to play!','On a quest','Leveling up','Boss fight!',
    'AFK','Collecting coins','Game over','New high score!'
  ],
  offlineDescriptions: [
    'Currently offline','Went out for a snack','Hiding in the shadows','Away from keyboard',
    'Sleeping at the moment','Lost in a labyrinth','Disconnected'
  ],
};

/**
 * More advanced color generation with different schemes
 */
function getRandomColor() {
  // Sometimes use a color from our predefined list
  if (Math.random() < 0.7) {
    const { colors } = CHARACTER_DATA;
    return colors[Math.floor(Math.random() * colors.length)];
  }
  
  // Otherwise generate a completely random color
  const randomHex = () => {
    const hex = Math.floor(Math.random() * 256).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  
  return `#${randomHex()}${randomHex()}${randomHex()}`;
}

/**
* Generate a set of user objects with sequential names, status messages, etc.
* Only colors are randomized
*/
function generateUsers(count = 8) {
  const { names, statusMessages, offlineDescriptions } = CHARACTER_DATA;
  
  return Array.from({ length: count }, (_, id) => {
    // Use names in sequence (loop back if we have more users than names)
    const nameIndex = id % names.length;
    const name = names[nameIndex];
    
    // More advanced color randomization
    const color = getRandomColor();
    
    // Determine if user is active (alternating pattern)
    const isActive = id % 2 === 0; // Even IDs are active, odd IDs are offline
    
    // Use the color for avatar background
    const avatar = generateAvatar(color);
    
    const status = isActive ? 'Active' : 'Offline';
    
    // Level is based on ID (to make it deterministic)
    const level = id + 1;
    
    // Last seen is based on active status
    const lastSeen = isActive ? 'Now' : `${(id * 7) % 60 + 1}m ago`;
    
    // Use sequential status messages and descriptions based on ID
    const shortDesc = isActive
      ? statusMessages[id % statusMessages.length]
      : offlineDescriptions[id % offlineDescriptions.length];

    // Log user generation
    logActivity({
      type: 'user_created',
      userId: id,
      name,
      isActive,
      level
    });
    
    return {
      id,
      name,
      color,
      isActive,
      avatar,
      status,
      level,
      lastSeen,
      shortDesc, // short description
      joinDate: new Date(Date.now() - (id * 7) * 86400000).toISOString().split('T')[0]
    };
  });
}

module.exports = {
  getLocalIP,
  logActivity,
  generateUsers,
  generateAvatar,
  activityLog
};