const os = require('os');
const dgram = require('dgram');

// ============================================================================
// mDNS Configuration
// ============================================================================

/** The custom .local hostname the server will claim */
const MDNS_HOSTNAME = 'offlineonline-server';

/** Full domain as it appears in queries */
const MDNS_FQDN = `${MDNS_HOSTNAME}.local`;

/** Standard mDNS multicast group and port (RFC 6762) */
const MDNS_MULTICAST = '224.0.0.251';
const MDNS_PORT = 5353;

/** How long clients should cache our A record (seconds) */
const MDNS_TTL = 120;

/** How often to send unsolicited announcements (ms) */
const ANNOUNCE_INTERVAL = 60000; // every 60 seconds

/** DNS record types */
const DNS_TYPE_A = 1;
const DNS_CLASS_IN = 1;

// ============================================================================
// DNS Packet Encoding/Decoding
// ============================================================================

/**
 * Encode a domain name into DNS wire format.
 * "offlineonline-server.local" becomes:
 *   [20]offlineonline-server[5]local[0]
 * Each label is preceded by its length as a single byte, terminated with 0x00.
 */
function encodeDnsName(domain) {
  const parts = domain.split('.');
  const buffers = [];
  for (const part of parts) {
    buffers.push(Buffer.from([part.length]));
    buffers.push(Buffer.from(part, 'ascii'));
  }
  buffers.push(Buffer.from([0x00])); // root label terminator
  return Buffer.concat(buffers);
}

/**
 * Decode a DNS name from a packet buffer starting at the given offset.
 * Handles both inline labels and compression pointers (0xC0 prefix).
 * Returns { name, offset } where offset points past the name in the buffer.
 */
function decodeDnsName(buf, offset) {
  const labels = [];
  let jumped = false;
  let returnOffset = offset;

  while (offset < buf.length) {
    const len = buf[offset];

    if (len === 0) {
      // Root label — end of name
      if (!jumped) returnOffset = offset + 1;
      break;
    }

    if ((len & 0xC0) === 0xC0) {
      // Compression pointer — next byte is the offset into the packet
      if (!jumped) returnOffset = offset + 2;
      offset = ((len & 0x3F) << 8) | buf[offset + 1];
      jumped = true;
      continue;
    }

    // Regular label
    offset++;
    labels.push(buf.toString('ascii', offset, offset + len));
    offset += len;
  }

  return { name: labels.join('.'), offset: returnOffset };
}

/**
 * Parse the question section of an incoming DNS query.
 * Returns an array of { name, type, class } objects.
 */
function parseQuestions(buf, offset, count) {
  const questions = [];
  for (let i = 0; i < count; i++) {
    const decoded = decodeDnsName(buf, offset);
    offset = decoded.offset;

    if (offset + 4 > buf.length) break;

    const qtype = buf.readUInt16BE(offset);
    // Mask off the top bit (mDNS unicast-response flag) for class comparison
    const qclass = buf.readUInt16BE(offset + 2) & 0x7FFF;
    offset += 4;

    questions.push({ name: decoded.name, type: qtype, class: qclass });
  }
  return { questions, offset };
}

/**
 * Build a complete mDNS response packet with a single A record answer.
 * 
 * Packet structure:
 *   Header (12 bytes): transaction ID, flags, counts
 *   Answer: encoded name, type A, class IN (cache-flush), TTL, 4-byte IPv4
 */
function buildResponse(ipAddress) {
  const ipParts = ipAddress.split('.').map(Number);
  const nameEncoded = encodeDnsName(MDNS_FQDN);

  // Header: 12 bytes
  const header = Buffer.alloc(12);
  header.writeUInt16BE(0x0000, 0);  // Transaction ID (always 0 for mDNS)
  header.writeUInt16BE(0x8400, 2);  // Flags: response (0x8000) + authoritative (0x0400)
  header.writeUInt16BE(0, 4);       // Question count: 0
  header.writeUInt16BE(1, 6);       // Answer count: 1
  header.writeUInt16BE(0, 8);       // Authority count: 0
  header.writeUInt16BE(0, 10);      // Additional count: 0

  // Answer record
  const answerMeta = Buffer.alloc(10);
  answerMeta.writeUInt16BE(DNS_TYPE_A, 0);          // Type: A
  answerMeta.writeUInt16BE(DNS_CLASS_IN | 0x8000, 2); // Class: IN + cache-flush bit
  answerMeta.writeUInt32BE(MDNS_TTL, 4);            // TTL: 120 seconds
  answerMeta.writeUInt16BE(4, 8);                    // Data length: 4 bytes (IPv4)

  // IPv4 address data
  const ipData = Buffer.from(ipParts);

  return Buffer.concat([header, nameEncoded, answerMeta, ipData]);
}

// ============================================================================
// mDNS Responder
// ============================================================================

let mdnsSocket = null;
let announceTimer = null;

/**
 * Start the mDNS A-record responder.
 * 
 * Joins the mDNS multicast group (224.0.0.251) on port 5353 with SO_REUSEADDR
 * so it coexists with other mDNS processes (Chrome, Spotify, Windows built-in).
 * 
 * Listens for incoming DNS queries. When a query asks for the A record of
 * "offlineonline-server.local", responds with the server's current IPv4 address.
 * 
 * Also sends periodic unsolicited announcements to proactively update caches
 * on the network without waiting for a query.
 */
function startMdnsResponder() {
  mdnsSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  mdnsSocket.on('error', (err) => {
    console.error('mDNS socket error (non-fatal):', err.message);
  });

  mdnsSocket.on('message', (msg, rinfo) => {
    // Ignore packets that are too small to be valid DNS
    if (msg.length < 12) return;

    const flags = msg.readUInt16BE(2);

    // Ignore responses (bit 15 set) — we only care about queries
    if (flags & 0x8000) return;

    const qdcount = msg.readUInt16BE(4);
    if (qdcount === 0) return;

    const { questions } = parseQuestions(msg, 12, qdcount);

    for (const q of questions) {
      // Check if someone is asking for our hostname's A record
      if (q.type === DNS_TYPE_A && q.class === DNS_CLASS_IN &&
          q.name.toLowerCase() === MDNS_FQDN) {

        const ip = getLocalIP();
        if (ip === 'localhost') return; // no network, can't respond

        const response = buildResponse(ip);
        mdnsSocket.send(response, 0, response.length, MDNS_PORT, MDNS_MULTICAST, (err) => {
          if (err) console.error('mDNS response error (non-fatal):', err.message);
        });
      }
    }
  });

  mdnsSocket.bind(MDNS_PORT, () => {
    mdnsSocket.addMembership(MDNS_MULTICAST);

    // Send an immediate announcement so devices learn our name right away
    sendAnnouncement();

    // Periodically re-announce to refresh caches and handle IP changes
    announceTimer = setInterval(sendAnnouncement, ANNOUNCE_INTERVAL);

    console.log(`mDNS Responder: ${MDNS_FQDN} on ${MDNS_MULTICAST}:${MDNS_PORT}`);
  });
}

/**
 * Send an unsolicited mDNS announcement (gratuitous response).
 * This proactively pushes our A record to all mDNS listeners on the network,
 * updating their caches without waiting for them to query us.
 */
function sendAnnouncement() {
  if (!mdnsSocket) return;

  const ip = getLocalIP();
  if (ip === 'localhost') return;

  const response = buildResponse(ip);
  mdnsSocket.send(response, 0, response.length, MDNS_PORT, MDNS_MULTICAST, (err) => {
    if (err) console.error('mDNS announcement error (non-fatal):', err.message);
  });
}

/**
 * Stop the mDNS responder and clean up.
 * Sends a "goodbye" packet with TTL=0 to tell clients to flush the cached record.
 */
function stopMdnsResponder() {
  if (announceTimer) {
    clearInterval(announceTimer);
    announceTimer = null;
  }
  if (mdnsSocket) {
    // Send goodbye (TTL=0) to flush caches
    const ip = getLocalIP();
    if (ip !== 'localhost') {
      const nameEncoded = encodeDnsName(MDNS_FQDN);
      const header = Buffer.alloc(12);
      header.writeUInt16BE(0x0000, 0);
      header.writeUInt16BE(0x8400, 2);
      header.writeUInt16BE(0, 4);
      header.writeUInt16BE(1, 6);
      header.writeUInt16BE(0, 8);
      header.writeUInt16BE(0, 10);

      const answerMeta = Buffer.alloc(10);
      answerMeta.writeUInt16BE(DNS_TYPE_A, 0);
      answerMeta.writeUInt16BE(DNS_CLASS_IN | 0x8000, 2);
      answerMeta.writeUInt32BE(0, 4); // TTL = 0 means "delete this record"
      answerMeta.writeUInt16BE(4, 8);

      const ipParts = ip.split('.').map(Number);
      const goodbye = Buffer.concat([header, nameEncoded, answerMeta, Buffer.from(ipParts)]);

      try {
        mdnsSocket.send(goodbye, 0, goodbye.length, MDNS_PORT, MDNS_MULTICAST);
      } catch (e) {
        // Best effort — socket may already be closing
      }
    }

    mdnsSocket.close();
    mdnsSocket = null;
    console.log('mDNS Responder: Stopped');
  }
}

// ============================================================================
// User Management
// ============================================================================

/**
 * Load user blueprints from the USERS_INFO environment variable.
 * Expected format: JSON array of objects with 'name' and 'bio' fields.
 */
function loadUsersInfo() {
  const raw = process.env.USERS_INFO;

  if (!raw) {
    console.error('ERROR: USERS_INFO environment variable is not set.');
    console.error('Create a .env file with USERS_INFO as a JSON array. See README.md for format.');
    process.exit(1);
  }

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('USERS_INFO must be a non-empty JSON array.');
    }

    for (const [i, entry] of parsed.entries()) {
      if (!entry.name || typeof entry.name !== 'string') {
        throw new Error(`Entry ${i} is missing a valid "name" field.`);
      }
      if (!entry.bio) {
        entry.bio = '';
      }
    }

    console.log(`Loaded ${parsed.length} user(s) from USERS_INFO`);
    return parsed;
  } catch (err) {
    console.error(`ERROR: Failed to parse USERS_INFO: ${err.message}`);
    console.error('Ensure it is valid JSON. Example:');
    console.error('USERS_INFO=\'[{"name":"Alice","bio":"Loves coding"}]\'');
    process.exit(1);
  }
}

const USERS_INFO = loadUsersInfo();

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

let usersData = [];

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function initUsers() {
  const shuffledColors = shuffleArray([...COLOR_POOL]);
  usersData = USERS_INFO.map((info, idx) => {
    const color = shuffledColors[idx % shuffledColors.length];
    return {
      id: info.name.toLowerCase(),
      name: info.name,
      bio: info.bio,
      color,
      avatar: generateAvatar(color),
      isActive: false
    };
  });
}

function getUsers() {
  return usersData;
}

function toggleUserStatus(userId) {
  const lowercaseId = userId.toLowerCase();
  const user = usersData.find(u => u.id === lowercaseId);
  if (!user) return { success: false, message: 'User not found' };
  user.isActive = !user.isActive;
  return { success: true, user };
}

function setUserStatus(userId, isOnline) {
  const lowercaseId = userId.toLowerCase();
  const user = usersData.find(u => u.id === lowercaseId);
  if (!user) return { success: false, message: 'User not found' };
  user.isActive = !!isOnline;
  return { success: true, user };
}

function generateAvatar(bgColor) {
  const seed = Math.random().toString(36).substring(2, 10);
  return `https://api.dicebear.com/6.x/croodles/svg?seed=${seed}&backgroundColor=${bgColor.replace('#','')}`;
}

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

module.exports = {
  initUsers,
  getUsers,
  toggleUserStatus,
  setUserStatus,
  getLocalIP,
  startMdnsResponder,
  stopMdnsResponder,
  MDNS_FQDN
};