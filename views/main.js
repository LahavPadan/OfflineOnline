// views/main.js
function renderMain(users, port = 3000) {
    // Import the utils to get local IP
    const { getLocalIP } = require('../utils');
    const localIP = getLocalIP();
    
    return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
    <title>Retro Avatars Dashboard</title>
    <!-- NES.css + Press Start 2P font -->
    <link rel="stylesheet" href="https://unpkg.com/nes.css@latest/css/nes.min.css">
    <link href="https://fonts.googleapis.com/css?family=Press+Start+2P" rel="stylesheet">
    <!-- Our custom style -->
    <link rel="stylesheet" href="/style.css"/>
  </head>
  <body>
    <div class="background-animation"></div>
    
    <div class="container">
      <header class="main-header">
        <div class="nes-container is-rounded title-container">
          <h1 class="nes-text is-primary header-title">Who is Mehubar?</h1>
          <p class="header-subtitle nes-text is-success">Heil Lorem Ipsum!</p>
          <p class="server-info nes-text is-warning">SERVER: ${localIP}:${port} | STATUS: <a href="/status" class="nes-text is-error">/status</a></p>
          <i class="nes-icon trophy is-large"></i>
        </div>
      </header>
  
      <section class="nes-container is-dark with-title main-section">
        <h2 class="title nes-text is-warning">User Gallery</h2>
        <div class="users-grid">
          ${users.map(user => renderUserRow(user)).join('\n')}
        </div>
      </section>
  
      <footer class="main-footer nes-container is-rounded">
        <i class="nes-icon heart"></i>
        <p class="footer-text">
          © 2025 Retro Avatars. Proudly using <a class="nes-text is-error" href="https://nostalgic-css.github.io/NES.css/" target="_blank">NES.css</a>
          and <a class="nes-text is-primary" href="https://dicebear.com/styles/croodles" target="_blank">DiceBear Avatars</a>.
        </p>
        <i class="nes-icon heart"></i>
      </footer>
    </div>
  </body>
  </html>
    `.trim();
  }
  
  /**
   * Renders a single user row.
   */
  function renderUserRow(user) {
    // Set online/offline styling
    const statusClass = user.isActive ? 'online' : 'offline';
    const statusText = user.isActive ? 
      '<span class="nes-text is-success">ONLINE</span>' : 
      '<span class="nes-text is-disabled">OFFLINE</span>';
    
    // Get a non-transparent background for avatar
    const avatarUrl = user.avatar.replace('backgroundColor=transparent', `backgroundColor=${user.color.replace('#', '')}`);
    
    return `
  <div class="user-card-wrapper ${statusClass}">
    <div class="nes-container is-rounded with-title user-card" style="border-color: ${user.color};">
      <h3 class="title" style="background-color: ${user.color};">${user.name}</h3>
      
      <div class="card-content">
        <div class="avatar-container">
          <img class="avatar pixel-art" src="${avatarUrl}" alt="avatar of ${user.name}">
          <span class="status-badge">${statusText}</span>
        </div>
        <div class="details">
          <p><span class="nes-text is-primary">Level:</span> ${user.level}</p>
          <p><span class="nes-text is-success">Joined:</span> ${user.joinDate}</p>
          <p><span class="nes-text is-warning">Last seen:</span> ${user.lastSeen}</p>
          <p><span class="nes-text is-error">Bio:</span> ${user.shortDesc}</p>
        </div>
      </div>
    </div>
  </div>
    `.trim();
  }
  
module.exports = { renderMain };