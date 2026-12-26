/* Service worker untuk notifikasi pengingat dan cache offline.
   Hanya aktif di https atau localhost. */
'use strict';

const CACHE = 'piringku-v18'; // naikkan versi kalau ada berkas yang berubah
const ASSETS = [
  './', 'index.html', 'style.css', 'favicon.svg', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon-180.png', 'icons/badge-96.png',
  'js/theme-init.js', 'js/data.js', 'js/utils.js', 'js/nutrition.js', 'js/storage.js',
  'js/media.js', 'js/receipt.js', 'js/reminders.js',
  'js/report.js', 'js/security.js', 'js/streak.js', 'js/render.js', 'js/modals.js', 'js/main.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // Disimpan satu per satu supaya satu berkas gagal tidak membatalkan semuanya
      .then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Ambil dari jaringan dulu, kalau gagal pakai cache
self.addEventListener('fetch', e => {
  const req = e.request;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (req.method !== 'GET' || (url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin !== self.location.origin) return;
  const isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => null);
        }
        return res;
      })
      .catch(() => caches.match(req, isNav ? { ignoreSearch: true } : undefined).then(hit => hit || (isNav ? caches.match('index.html') : new Response('', { status: 503, statusText: 'Offline' }))))
  );
});

// Klik notifikasi membuka tab Piringku
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow ? self.clients.openWindow('index.html') : null;
    })
  );
});
