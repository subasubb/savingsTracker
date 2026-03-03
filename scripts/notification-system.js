// Persistent Notification System - works across all pages
const NotificationSystem = (() => {
  const STORAGE_KEY = 'savings_notifications';
  const IGNORE_KEY = 'savings_notifications_ignored';

  // Get all notifications from localStorage
  function getAllNotifications() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('Failed to load notifications', e);
      return [];
    }
  }

  // Save notifications to localStorage
  function saveNotifications(notifications) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
    } catch (e) {
      console.warn('Failed to save notifications', e);
    }
  }

  // helper to read retention setting (days) from app settings; defaults to 30
  function getRetentionDays() {
    try {
      if (typeof loadAppSettings === 'function') {
        const s = loadAppSettings();
        if (s && Number.isFinite(Number(s.history_retention_days)) && s.history_retention_days > 0) {
          return Number(s.history_retention_days);
        }
      }
    } catch (e) {
      console.warn('Failed to read retention days', e);
    }
    return 30;
  }

  // Ignore list helpers (to remember cleared notifications)
  function getIgnoreList() {
    try {
      const data = localStorage.getItem(IGNORE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn('Failed to load ignore list', e);
      return [];
    }
  }

  function saveIgnoreList(list) {
    try {
      localStorage.setItem(IGNORE_KEY, JSON.stringify(list));
    } catch (e) {
      console.warn('Failed to save ignore list', e);
    }
  }

  function cleanupIgnoreList() {
    const now = new Date();
    const list = getIgnoreList().filter(i => new Date(i.expiry) > now);
    saveIgnoreList(list);
    return list;
  }

  function addIgnored(id) {
    const list = cleanupIgnoreList();
    // don't duplicate
    if (list.some(i => i.id === id)) return;
    const rd = getRetentionDays();
    const expiry = new Date(new Date().getTime() + rd*24*60*60*1000).toISOString();
    list.push({id, expiry});
    saveIgnoreList(list);
  }

  // Add a notification
  function addNotification(id, message, type = 'info') {
    const notifications = getAllNotifications();
    // Check if notification already exists
    if (notifications.some(n => n.id === id)) {
      return;
    }
    const notification = {
      id: id,
      message: message,
      type: type,
      timestamp: new Date().toISOString(),
      read: false  // New notifications start as unread
    };
    notifications.push(notification);
    saveNotifications(notifications);
    updateBadge();
  }

  // Mark notification as read
  function markAsRead(id) {
    const notifications = getAllNotifications();
    const notification = notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
      saveNotifications(notifications);
      updateBadge();
    }
  }

  // Mark all as read
  function markAllAsRead() {
    const notifications = getAllNotifications();
    notifications.forEach(n => n.read = true);
    saveNotifications(notifications);
    updateBadge();
  }

  // Get unread notification count (for badge)
  function getNotificationCount() {
    const notifications = getAllNotifications();
    return notifications.filter(n => !n.read).length;
  }

  // Update badge on bell icon
  function updateBadge() {
    const badge = document.getElementById('notification-badge');
    if (badge) {
      const count = getNotificationCount();
      if (count > 0) {
        badge.textContent = count;
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    }
  }

  // Show notifications modal/popup - separate unread and history (read)
  function showNotificationsModal() {
    const allNotifications = getAllNotifications();
    const unreadNotifications = allNotifications.filter(n => !n.read).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const readNotifications = allNotifications.filter(n => n.read).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    const overlay = document.createElement('div');
    overlay.className = 'notifications-overlay';
    
    let content = `
      <div class="notifications-modal">
        <div class="notifications-header">
          <h3>Notifications</h3>
          <button class="notifications-close" aria-label="Close">&times;</button>
        </div>
        <div class="notifications-list">
    `;
    
    // Show unread notifications
    if (unreadNotifications.length === 0) {
      content += '<p class="no-notifications">No new notifications</p>';
    } else {
      content += unreadNotifications.map(n => `
        <div class="notification-item unread-notification" data-id="${n.id}">
          <div class="notification-content">
            <p>${n.message}</p>
            <small>${new Date(n.timestamp).toLocaleDateString()}</small>
          </div>
        </div>
      `).join('');
    }
    
    // Show separator and history if there are read notifications
    if (readNotifications.length > 0) {
      content += `
        <div class="notification-separator">
          <span>History</span>
        </div>
      `;
      content += readNotifications.map(n => `
        <div class="notification-item read-notification" data-id="${n.id}">
          <div class="notification-content">
            <p>${n.message}</p>
            <small>${new Date(n.timestamp).toLocaleDateString()}</small>
          </div>
        </div>
      `).join('');
    }
    
    content += `
        </div>
    `;
    
    // Show Mark all as read button only if there are unread notifications
    if (unreadNotifications.length > 0) {
      content += `
        <div class="notifications-actions">
          <button class="primary-btn" id="mark-all-read">Mark all as read</button>
        </div>
      `;
    }
    
    // Show Clear History button only if there are read notifications
    if (readNotifications.length > 0) {
      content += `
        <div class="notifications-actions">
          <button class="danger-btn" id="clear-history">Clear History</button>
        </div>
      `;
    }
    
    content += `
      </div>
    `;
    
    overlay.innerHTML = content;
    document.body.appendChild(overlay);

    overlay.querySelector('.notifications-close').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });

    const markAllBtn = overlay.querySelector('#mark-all-read');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', () => {
        markAllAsRead();
        overlay.remove();
        showNotificationsModal(); // Refresh to show moved items
      });
    }

    const clearBtn = overlay.querySelector('#clear-history');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        clearReadNotifications();
        overlay.remove();
        showNotificationsModal(); // Refresh to show empty state
      });
    }
  }

  // Generate notifications for COMPLETED maturity and interest events (history)
  function generateNotifications() {
    const { getSavings } = window.SavingsStore;
    const FY = window.InterestFY;
    
    if (!getSavings || !FY) return;
    
    const savings = getSavings();
    const now = new Date();
    const rd = getRetentionDays();
    const thirtyDaysAgo = new Date(now.getTime() - rd*24*60*60*1000);
    const ignoreList = cleanupIgnoreList().map(i => i.id);
    
    // Get existing notifications to maintain timestamps
    const existingNotifications = getAllNotifications();
    
    // Maturity alerts - ONLY for dates that have PASSED
    for (const s of savings) {
      if (!s.maturityDate) continue;
      const maturityDate = new Date(s.maturityDate);
      const diffDays = Math.ceil((maturityDate - now) / (1000*60*60*24));
      
      // Only create notification if maturity date has PASSED (negative or zero diffDays)
      if (diffDays < 0) {
        const amt = s.amount ? '₹' + Number(s.amount).toLocaleString() : '';
        const type = s.savingType || 'investment';
        const date = s.maturityDate;
        const who = s.person || '';
        const message = `${amt} ${type} matured on ${date} for ${who}`;
        const id = ['maturity_completed', amt, type, date, who].join('|');
        
        // skip if ignored or already present
        if (ignoreList.includes(id)) continue;
        const existing = existingNotifications.find(n => n.id === id);
        if (!existing) {
          addNotification(id, message, 'maturity_completed');
        }
      }
    }
    
    // Interest alerts - ONLY for dates that have PASSED
    const events = FY.generateAllInterestEvents(savings);
    for (const ev of events) {
      const evDate = new Date(ev.date);
      const diffDays = Math.ceil((evDate - now) / (1000*60*60*24));
      
      // Only create notification if interest date has PASSED (negative or zero diffDays)
      if (diffDays < 0) {
        const saving = savings.find(x => x.id === ev.savingId);
        const who = saving?.person || '';
        const type = ev.savingType || saving?.savingType || 'investment';
        const date = ev.date;
        const amount = ev.amount || 0;
        const amt = '₹' + Number(amount).toLocaleString();
        const message = `Interest of ${amt} for ${type} was due on ${date} for ${who}`;
        const id = ['interest_completed', amt, type, date, who].join('|');
        
        // skip if ignored or already present
        if (ignoreList.includes(id)) continue;
        const existing = existingNotifications.find(n => n.id === id);
        if (!existing) {
          addNotification(id, message, 'interest_completed');
        }
      }
    }
    
    // Clean up old notifications (older than 30 days)
    cleanupOldNotifications(thirtyDaysAgo);
  }

  // Remove notifications older than 30 days
  function cleanupOldNotifications(thirtyDaysAgo) {
    const notifications = getAllNotifications();
    const filtered = [];
    const now = new Date();
    notifications.forEach(n => {
      const notificationDate = new Date(n.timestamp);
      if (notificationDate > thirtyDaysAgo) {
        filtered.push(n);
      } else {
        // add to ignore list so that event does not regenerate
        addIgnored(n.id);
      }
    });
    saveNotifications(filtered);
    updateBadge();
  }

  // Clear all history notifications (read ones)
  function clearReadNotifications() {
    const notifications = getAllNotifications();
    const toClear = notifications.filter(n => n.read);
    toClear.forEach(n => addIgnored(n.id));
    const unreadOnly = notifications.filter(n => !n.read);
    saveNotifications(unreadOnly);
    updateBadge();
  }

  // Clear all notifications (including unread)
  function clearAllHistory() {
    const all = getAllNotifications();
    all.forEach(n => addIgnored(n.id));
    saveNotifications([]);
    updateBadge();
  }

  // Initialize on page load
  function init() {
    // cleanup any expired ignore entries
    cleanupIgnoreList();
    updateBadge();
    const bellButton = document.getElementById('notification-bell');
    if (bellButton) {
      bellButton.addEventListener('click', (e) => {
        e.preventDefault();
        showNotificationsModal();
      });
    }
    
    // Generate notifications if needed; do it when the browser is idle so
    // the initial render isn't blocked by potentially expensive loops.
    if (typeof window.SavingsStore !== 'undefined') {
      const schedule = window.requestIdleCallback || function(cb){ return setTimeout(cb, 0); };
      schedule(generateNotifications);
    }
  }

  return {
    addNotification: addNotification,
    markAsRead: markAsRead,
    markAllAsRead: markAllAsRead,
    getNotificationCount: getNotificationCount,
    getAllNotifications: getAllNotifications,
    updateBadge: updateBadge,
    showNotificationsModal: showNotificationsModal,
    generateNotifications: generateNotifications,
    clearReadNotifications: clearReadNotifications,
    clearAllHistory: clearAllHistory,
    cleanupOldNotifications: cleanupOldNotifications,
    init: init
  };
})();

// Initialize notification system on page load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', NotificationSystem.init);
} else {
  NotificationSystem.init();
}
