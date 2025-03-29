// public/script.js
document.addEventListener('DOMContentLoaded', () => {
    // 1) REFRESH USERS
    function refreshUsers() {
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
            const card = document.querySelector(`.user-card[data-user-id="${u.id}"]`);
            if (!card) return; // if not found, skip it
  
            // i) .online / .offline class
            card.className = `user-card ${u.isActive ? 'online' : 'offline'}`;
  
            // ii) status indicator text
            const indicator = card.querySelector('.status-indicator');
            if (indicator) {
              indicator.textContent = u.isActive ? 'ONLINE' : 'OFFLINE';
            }
  
            // iii) brand new avatar
            const avatarImg = card.querySelector('.avatar-image');
            if (avatarImg) {
              const newSeed = Math.random().toString(36).substring(2, 10);
              const bgColor = u.color.replace('#', '');
              avatarImg.src = `https://api.dicebear.com/6.x/croodles/svg?seed=${newSeed}&backgroundColor=${bgColor}`;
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
  
    // 2) REFRESH BUTTON
    const refreshBtn = document.getElementById('refreshButton');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', refreshUsers);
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
              refreshUsers();
            } else {
              console.error('Toggle failed:', data.message);
            }
          })
          .catch(err => console.error('Error toggling user status:', err));
      });
    });
  });
  