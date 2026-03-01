require('dotenv').config();
const express = require('express');
const path = require('path');

// Our utils
const {
  initUsers,
  getUsers,
  toggleUserStatus,
  setUserStatus,
  getLocalIP,
  startDiscoveryBroadcast,
  stopDiscoveryBroadcast,
  DISCOVERY_PORT
} = require('./utils');

// Renders the main page
const { renderMain } = require('./views/main');

const app = express();
const PORT = process.env.PORT || 3000;

// Store connected SSE clients
const clients = [];

// 1) Initialize the users data once
initUsers();

// 2) Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public'))); // to serve style.css, script.js, etc.

// Function to send SSE updates to all connected clients
function sendStatusUpdate(userId, isActive) {
  // We don't need to modify the userId here as it's already lowercase from our utils functions
  const data = JSON.stringify({
    type: 'statusUpdate',
    userId, // This is already lowercase from our utils functions
    isActive
  });
  
  clients.forEach(client => {
    client.res.write(`data: ${data}\n\n`);
  });
}

// 3) Routes

// Server-Sent Events endpoint
app.get('/api/status-updates', (req, res) => {
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  
  // Send initial connection response
  res.write('data: {"type":"connected"}\n\n');
  
  // Add client to the list
  const clientId = Date.now();
  const newClient = { id: clientId, res };
  clients.push(newClient);
  
  // Remove client on disconnect
  req.on('close', () => {
    const index = clients.findIndex(client => client.id === clientId);
    if (index !== -1) {
      clients.splice(index, 1);
      console.log(`Client ${clientId} disconnected, ${clients.length} remaining`);
    }
  });
});

// Home page
app.get('/', (req, res) => {
  res.send(renderMain(getUsers(), PORT));
});

// Status/health check (optional)
app.get('/status', (req, res) => {
  res.send('<h1>Server OK</h1>');
});

// Get user list (for front-end refreshing)
app.get('/api/users', (req, res) => {
  res.json(getUsers());
});

// Toggle user's status - userId from params is handled case-insensitively in the utils function
app.post('/api/users/:userId/toggle-status', (req, res) => {
  // The toggleUserStatus function will convert to lowercase internally
  const result = toggleUserStatus(req.params.userId);
  if (result.success) {
    // Send SSE update to all clients (userId in result.user.id is already lowercase)
    sendStatusUpdate(result.user.id, result.user.isActive);
    return res.json(result);
  }
  return res.status(404).json(result);
});

// Explicitly set user's status - userId from params is handled case-insensitively in the utils function
app.post('/api/users/:userId/status', (req, res) => {
  const { status } = req.body;
  if (!['online', 'offline'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }
  
  const isActive = status === 'online';
  // The setUserStatus function will convert to lowercase internally
  const result = setUserStatus(req.params.userId, isActive);
  
  if (result.success) {
    // Send SSE update to all clients (userId in result.user.id is already lowercase)
    sendStatusUpdate(result.user.id, isActive);
    return res.json(result);
  }
  return res.status(404).json(result);
});

// 4) Start server
const server = app.listen(PORT, () => {
  const ip = getLocalIP();

  // Start UDP broadcast — agents will discover us automatically
  startDiscoveryBroadcast(PORT);

  console.log(`
╔═══════════════════════════════════════════════════════╗
║  Retro Avatars Dashboard Running                     ║
╠═══════════════════════════════════════════════════════╣
║  Local:      http://localhost:${PORT}                      ║
║  Network:    http://${ip}:${PORT}                   ║
║  Discovery:  UDP broadcast on port ${DISCOVERY_PORT}            ║
╚═══════════════════════════════════════════════════════╝
  `);
});

// 5) Graceful shutdown — stop broadcast before exiting
function gracefulShutdown(signal) {
  console.log(`\n${signal} received. Shutting down...`);
  stopDiscoveryBroadcast();
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));