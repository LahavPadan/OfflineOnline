// views/main.js
const { getLocalIP } = require('../utils');

/**
 * Render the main NES-style dashboard page.
 * @param {Array} users - array of user objects
 * @param {number} port
 */
function renderMain(users, port = 3000) {
  const localIP = getLocalIP();
  const anyUserOnline = users.some(u => u.isActive);
  const pageClass = anyUserOnline ? 'classified-forbidden' : 'classified-allowed';
  const statusMsg = anyUserOnline ? 'CLASSIFIED TALK FORBIDDEN' : 'CLASSIFIED TALK ALLOWED';

  // Build icon blocks
  const iconBlock = anyUserOnline
    ? '<i class="nes-icon close is-large"></i> ⚠️'
    : '<i class="nes-icon check is-large"></i> ✅';
  const iconBlock2 = anyUserOnline
    ? '⚠️ <i class="nes-icon close is-large"></i>'
    : '✅ <i class="nes-icon check is-large"></i>';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Who is Mehubar? - Retro Dashboard</title>
  <!-- NES.css + Press Start 2P font -->
  <link rel="stylesheet" href="https://unpkg.com/nes.css@latest/css/nes.min.css"/>
  <link href="https://fonts.googleapis.com/css?family=Press+Start+2P" rel="stylesheet"/>
  <!-- Custom style -->
  <link rel="stylesheet" href="/style.css"/>
</head>
<body class="${pageClass}">
  <div class="container">
    <!-- Status Banner -->
    <div class="status-banner">
      ${iconBlock}
      <span class="status-text">${statusMsg}</span>
      ${iconBlock2}
    </div>

    <!-- Header -->
    <header class="main-header">
      <div class="header-left">
        <i class="nes-icon trophy is-large"></i>
        <h1 class="title-text">Who is Mehubar?</h1>
      </div>
      <div class="header-center">
        <span class="subtitle-text">Heil Lorem Ipsum!</span>
      </div>
      <div class="header-right">
        <div class="server-info">
          <div>SERVER: ${localIP}:${port}</div>
          <div>STATUS: <a href="/status" class="status-link">/status</a></div>
        </div>
      </div>
    </header>

    <!-- Main Section -->
    <section class="main-section">
      <div class="users-container">
        ${users.map(renderUserCard).join('')}
      </div>
      <div class="refresh-button-container">
        <button id="refreshButton" class="nes-btn is-primary refresh-button">
          <i class="nes-icon refresh is-small"></i> Refresh Users
        </button>
      </div>
    </section>
  </div>

  <!-- Client-Side Script -->
  <script src="/script.js"></script>
</body>
</html>
  `.trim();
}

/**
 * Renders a single user card.
 */
function renderUserCard(user) {
  const statusClass = user.isActive ? 'online' : 'offline';
  const statusText = user.isActive ? 'ONLINE' : 'OFFLINE';
  
  // Generate a consistent avatar url based on the user id
  const avatarUrl = `https://api.dicebear.com/6.x/croodles/svg?seed=${user.id}&backgroundColor=${user.color.replace('#','')}`;

  return `
<div class="user-card ${statusClass}" data-user-id="${user.id}">
  <div class="card-header" style="background-color: ${user.color};">
    <div class="name-text">${user.name}</div>
  </div>
  <div class="card-body">
    <div class="avatar-section">
      <img class="avatar-image" src="${avatarUrl}" alt="${user.name}">
      <div class="status-indicator">${statusText}</div>
    </div>
    <div class="info-section">
      <div class="bio-container">
        <span class="bio-label">Bio:</span>
        <div class="bio-content">${user.bio}</div>
      </div>
    </div>
  </div>
</div>
  `.trim();
}

module.exports = { renderMain };
