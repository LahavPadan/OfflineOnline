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

// 1) Initialize the users data once
initUsers();

// 2) Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public'))); // to serve style.css, script.js, etc.

// 3) Routes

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

// Toggle user’s status
app.post('/api/users/:userId/toggle-status', (req, res) => {
  const result = toggleUserStatus(req.params.userId);
  if (result.success) {
    return res.json(result);
  }
  return res.status(404).json(result);
});

// Explicitly set user’s status
app.post('/api/users/:userId/status', (req, res) => {
  const { status } = req.body;
  if (!['online', 'offline'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }
  const result = setUserStatus(req.params.userId, status === 'online');
  if (result.success) {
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
