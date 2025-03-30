const express = require('express');
const path = require('path');

// Our utils
const {
  initUsers,
  getUsers,
  toggleUserStatus,
  setUserStatus,
  getLocalIP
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
  const data = JSON.stringify({
    type: 'statusUpdate',
    userId: parseInt(userId, 10),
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

// Toggle user's status
app.post('/api/users/:userId/toggle-status', (req, res) => {
  const result = toggleUserStatus(req.params.userId);
  if (result.success) {
    // Send SSE update to all clients
    sendStatusUpdate(req.params.userId, result.user.isActive);
    return res.json(result);
  }
  return res.status(404).json(result);
});

// Explicitly set user's status
app.post('/api/users/:userId/status', (req, res) => {
  const { status } = req.body;
  if (!['online', 'offline'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }
  
  const isActive = status === 'online';
  const result = setUserStatus(req.params.userId, isActive);
  
  if (result.success) {
    // Send SSE update to all clients
    sendStatusUpdate(req.params.userId, isActive);
    return res.json(result);
  }
  return res.status(404).json(result);
});

// 4) Start server
app.listen(PORT, () => {
  const ip = getLocalIP();
  console.log(`
╔═══════════════════════════════════════════╗
║  Retro Avatars Dashboard Running         ║
╠═══════════════════════════════════════════╣
║  Local:    http://localhost:${PORT}            ║
║  Network:  http://${ip}:${PORT}         ║
╚═══════════════════════════════════════════╝
  `);
});