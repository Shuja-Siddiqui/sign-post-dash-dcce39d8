const CACHE_NAME = 'estate-sign-manager-v1';
const urlsToCache = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/favicon.ico',
  '/placeholder.svg'
];

// Install event - cache essential resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .catch((error) => {
        console.log('Cache install failed:', error);
      })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version or fetch from network
        if (response) {
          return response;
        }
        
        return fetch(event.request).then((response) => {
          // Don't cache non-successful responses
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          // Clone the response
          const responseToCache = response.clone();

          caches.open(CACHE_NAME)
            .then((cache) => {
              cache.put(event.request, responseToCache);
            });

          return response;
        });
      })
      .catch(() => {
        // Return offline fallback for navigation requests
        if (event.request.destination === 'document') {
          return caches.match('/');
        }
      })
  );
});

// Push event - handle incoming push notifications
self.addEventListener('push', (event) => {
  console.log('Push event received:', event);
  console.log('Push data available:', !!event.data);
  
  let notificationData = {
    title: 'New Notification',
    body: 'You have a new message',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    data: {},
    tag: undefined,
    renotify: false,
    requireInteraction: false
  };

  if (event.data) {
    try {
      console.log('Raw push data:', event.data.text());
      const payload = event.data.json();
      console.log('Parsed push payload:', payload);
      
      notificationData = {
        title: payload.title || notificationData.title,
        body: payload.body || notificationData.body,
        icon: payload.icon || notificationData.icon,
        badge: payload.badge || notificationData.badge,
        data: payload.data || {},
        tag: payload.tag,
        renotify: payload.renotify || false,
        requireInteraction: payload.requireInteraction || false
      };
    } catch (error) {
      console.error('Error parsing push data:', error);
      console.log('Attempting to use raw text data');
      notificationData.body = event.data.text() || 'Push notification received';
    }
  }

  console.log('Final notification data:', notificationData);

  // Update badge if Web App Badge API is supported
  const updateBadge = async () => {
    try {
      if ('setAppBadge' in navigator) {
        const badgeCount = (notificationData.data && notificationData.data.badgeCount) || 1;
        await navigator.setAppBadge(badgeCount);
        console.log('Badge updated to:', badgeCount);
      }
    } catch (error) {
      console.error('Error updating badge:', error);
    }
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(notificationData.title, {
        body: notificationData.body,
        icon: notificationData.icon,
        badge: notificationData.badge,
        data: notificationData.data,
        tag: notificationData.tag,
        renotify: notificationData.renotify,
        requireInteraction: notificationData.requireInteraction,
        actions: [
          {
            action: 'open',
            title: 'Open App'
          },
          {
            action: 'close',
            title: 'Dismiss'
          }
        ]
      }),
      updateBadge()
    ]).then(() => {
      console.log('Notification displayed successfully');
    }).catch(error => {
      console.error('Error displaying notification:', error);
    })
  );
});

// Notification click event - handle user clicking on notifications
self.addEventListener('notificationclick', (event) => {
  console.log('Notification clicked:', event);
  console.log('Notification action:', event.action);
  console.log('Notification data:', event.notification.data);
  
  event.notification.close();

  if (event.action === 'close') {
    console.log('Notification dismissed by user');
    return;
  }

  // Clear badge when notification is clicked
  const clearBadge = async () => {
    try {
      if ('clearAppBadge' in navigator) {
        await navigator.clearAppBadge();
        console.log('Badge cleared');
      }
    } catch (error) {
      console.error('Error clearing badge:', error);
    }
  };

  // Default action or 'open' action
  event.waitUntil(
    Promise.all([
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          const data = event.notification.data || {};
          const url = data.url || '/';

          console.log('Looking for existing client for URL:', url);
          console.log('Found clients:', clientList.length);

          // Check if app is already open
          for (const client of clientList) {
            if (client.url.includes(url) && 'focus' in client) {
              console.log('Focusing existing client');
              return client.focus();
            }
          }

          // Open new window if app is not open
          if (clients.openWindow) {
            console.log('Opening new window for URL:', url);
            return clients.openWindow(url);
          }
        }),
      clearBadge()
    ]).then(() => {
      console.log('Notification click handled successfully');
    }).catch(error => {
      console.error('Error handling notification click:', error);
    })
  );
});