// app.js
const express = require('express');
const path = require('path');
const { generateUsers, getLocalIP, logActivity, activityLog } = require('./utils');
const { renderMain } = require('./views/main');

const app = express();
const PORT = process.env.PORT || 3000;

// Generate users initially
let users = generateUsers(8); // or however many you like

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from /public
app.use(express.static(path.join(__dirname, 'public')));

// ========== ROUTES ==========

// Home: Renders our main page
app.get('/', (req, res) => {
  res.send(renderMain(users));
});

// API: Get all users
app.get('/api/users', (req, res) => {
  res.json(users);
});

// API: Refresh user data
app.post('/api/refresh-users', (req, res) => {
  users = generateUsers(8);
  logActivity({ action: 'manual-refresh', description: 'Admin manually refreshed user data' });
  return res.json({ success: true, message: 'User data refreshed!' });
});

// API: Get activity log
app.get('/api/activity', (req, res) => {
  res.json(activityLog);
});

// Start server
app.listen(PORT, () => {
  const ip = getLocalIP();
  console.log(`
╔═══════════════════════════════════════════╗
║  Retro Avatars Dashboard Running         ║
╠═══════════════════════════════════════════╣
║  Local:  http://localhost:${PORT}             ║
║  Network: http://${ip}:${PORT}            ║
╚═══════════════════════════════════════════╝
  `);
});
