// public/script.js
document.addEventListener('DOMContentLoaded', () => {
  // Set up a listener for status updates from the server
  function setupStatusListener() {
    const source = new EventSource('/api/status-updates');
    
    source.addEventListener('message', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'statusUpdate' && data.userId !== undefined) {
          updateUserStatus(data.userId, data.isActive);
        }
      } catch (err) {
        console.error('Error handling status update:', err);
      }
    });
    
    source.addEventListener('error', () => {
      console.error('SSE connection error, reconnecting in 5s...');
      setTimeout(setupStatusListener, 5000);
      source.close();
    });
  }
  
  // Start listening for server updates
  setupStatusListener();

  /**
   * Refresh all user data and update UI
   * @param {boolean} shouldRefreshAvatars - whether to generate new random avatars
   */
  function refreshUsers(shouldRefreshAvatars = true) {
    const timestamp = Date.now(); // bust browser cache
    fetch('/api/users?t=' + timestamp)
      .then(res => res.json())
      .then(users => {
        // a) set body class based on any user online
        const anyOnline = users.some(u => u.isActive);
        document.body.className = anyOnline
          ? 'classified-forbidden'
          : 'classified-allowed';

        // b) update single .status-banner element
        const banner = document.querySelector('.status-banner');
        if (banner) {
          const iconHTML = anyOnline
            ? '<i class="nes-icon close is-large"></i> ⚠️'
            : '<i class="nes-icon check is-large"></i> ✅';
          const statusText = anyOnline
            ? 'CLASSIFIED TALK FORBIDDEN'
            : 'CLASSIFIED TALK ALLOWED';
          const iconHTML2 = anyOnline
            ? '⚠️ <i class="nes-icon close is-large"></i>'
            : '✅ <i class="nes-icon check is-large"></i>';

          banner.innerHTML = `
            ${iconHTML}
            <span class="status-text">${statusText}</span>
            ${iconHTML2}
          `;
        }

        // c) update each user card
        users.forEach(u => {
          // The data-user-id contains the lowercase name
          const card = document.querySelector(`.user-card[data-user-id="${u.id}"]`);
          if (!card) return; // if not found, skip it

          // i) .online / .offline class
          card.className = `user-card ${u.isActive ? 'online' : 'offline'}`;

          // ii) status indicator text
          const indicator = card.querySelector('.status-indicator');
          if (indicator) {
            indicator.textContent = u.isActive ? 'ONLINE' : 'OFFLINE';
          }

          // iii) avatar - only refresh if shouldRefreshAvatars is true
          if (shouldRefreshAvatars) {
            const avatarImg = card.querySelector('.avatar-image');
            if (avatarImg) {
              const newSeed = Math.random().toString(36).substring(2, 10);
              const bgColor = u.color.replace('#', '');
              avatarImg.src = `https://api.dicebear.com/6.x/croodles/svg?seed=${newSeed}&backgroundColor=${bgColor}`;
            }
          }

          // iv) card header color
          const header = card.querySelector('.card-header');
          if (header) {
            header.style.backgroundColor = u.color;
          }
        });
      })
      .catch(err => console.error('Error refreshing users:', err));
  }

  /**
   * Update a single user's status in the UI
   * @param {string} userId - the user's ID (lowercase name)
   * @param {boolean} isActive - whether the user is online or offline
   */
  function updateUserStatus(userId, isActive) {
    // The data-user-id contains the lowercase name
    const card = document.querySelector(`.user-card[data-user-id="${userId}"]`);
    if (!card) return;

    // Update card class
    card.className = `user-card ${isActive ? 'online' : 'offline'}`;

    // Update status indicator
    const indicator = card.querySelector('.status-indicator');
    if (indicator) {
      indicator.textContent = isActive ? 'ONLINE' : 'OFFLINE';
    }

    // Update global status banner if needed
    // We need to check if any user is now online
    const allCards = document.querySelectorAll('.user-card');
    const anyOnline = Array.from(allCards).some(
      userCard => userCard.classList.contains('online')
    );

    // Update body class
    document.body.className = anyOnline
      ? 'classified-forbidden'
      : 'classified-allowed';

    // Update banner
    const banner = document.querySelector('.status-banner');
    if (banner) {
      const iconHTML = anyOnline
        ? '<i class="nes-icon close is-large"></i> ⚠️'
        : '<i class="nes-icon check is-large"></i> ✅';
      const statusText = anyOnline
        ? 'CLASSIFIED TALK FORBIDDEN'
        : 'CLASSIFIED TALK ALLOWED';
      const iconHTML2 = anyOnline
        ? '⚠️ <i class="nes-icon close is-large"></i>'
        : '✅ <i class="nes-icon check is-large"></i>';

      banner.innerHTML = `
        ${iconHTML}
        <span class="status-text">${statusText}</span>
        ${iconHTML2}
      `;
    }
  }

  // 2) REFRESH BUTTON - will refresh avatars
  const refreshBtn = document.getElementById('refreshButton');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => refreshUsers(true));
  }

  // 3) CLICKING ON A CARD => TOGGLE USER STATUS
  const cards = document.querySelectorAll('.user-card');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      const userId = card.getAttribute('data-user-id');
      if (!userId) return;

      fetch(`/api/users/${userId}/toggle-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            // Immediately update UI with the new status
            updateUserStatus(userId, data.user.isActive);
          } else {
            console.error('Toggle failed:', data.message);
          }
        })
        .catch(err => console.error('Error toggling user status:', err));
    });
  });

  // Initial load of users
  refreshUsers(true);
});