/* Scoped Service Worker for Firebase Cloud Messaging Web Push (isolated from VitePWA root SW) */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'Nimat - Live with Islam', body: event.data.text() } };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || 'Nimat Reminder';
  const body = notification.body || data.body || 'Time for remembrance and reflection.';
  const targetTab = data.tab || 'worship';
  const section = data.section || 'prayer';
  const isFard = data.urgency === 'fard';
  const isSilent = data.silent === 'true' || data.silent === true;
  const prayerKey = data.prayerKey || '';

  const actions = isFard
    ? [
        ...(prayerKey ? [{ action: 'mark_prayed', title: 'Mark Prayed' }] : []),
        { action: 'open_worship', title: 'Open Prayer Times' },
      ]
    : [{ action: 'open_worship', title: 'Open Nimat' }];

  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: data.tag || (isFard ? `fard-${prayerKey || 'salah'}` : 'noor-reminder'),
    requireInteraction: isFard,
    renotify: isFard,
    silent: isSilent,
    vibrate: isSilent ? undefined : isFard ? [220, 120, 220] : [120],
    actions,
    data: {
      url: `/?tab=${encodeURIComponent(targetTab)}&section=${encodeURIComponent(section)}`,
      tab: targetTab,
      section,
      prayerKey,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetTab = typeof data.tab === 'string' && data.tab ? data.tab : 'worship';
  const targetSection = typeof data.section === 'string' && data.section ? data.section : 'prayer';
  const prayerKey = typeof data.prayerKey === 'string' ? data.prayerKey : '';
  const baseUrl =
    data.url ||
    `/?tab=${encodeURIComponent(targetTab)}&section=${encodeURIComponent(targetSection)}`;
  const targetUrl =
    event.action === 'mark_prayed' && prayerKey
      ? `${baseUrl}&markPrayed=${encodeURIComponent(prayerKey)}`
      : baseUrl;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'NIMAT_PUSH_ACTION',
            action: event.action || 'open',
            tab: targetTab,
            section: targetSection,
            prayerKey: prayerKey || null,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
