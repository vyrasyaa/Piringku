/* Piringku — Service Worker
   Hanya terdaftar bila Piringku dijalankan di konteks aman (https atau
   http://localhost). Dari file:// berkas ini tidak pernah dipakai.

   Tugasnya dua:
   1. Menampilkan notifikasi pengingat lewat registration.showNotification,
      yang di Android lebih andal daripada konstruktor Notification biasa, dan
      membuat notifikasi bisa diketuk untuk kembali ke Piringku.
   2. Cache sederhana agar Piringku tetap terbuka saat offline.

   Yang TIDAK bisa dilakukan berkas ini: membangunkan pengingat ketika seluruh
   tab Piringku sudah ditutup. Itu butuh Push API dengan server push, dan
   Piringku memang tidak punya server. Service Worker tanpa push hanya hidup
   saat dipanggil halaman atau kejadian notifikasi.
   ------------------------------------------------------------------ */
'use strict';

const CACHE = 'piringku-v15'; // v15: tundaan lama tetap berbunyi, hapus semua antar tab; // v14: perbaikan hasil pengujian; // v13: saklar notifikasi berfungsi di iPhone/iPad; // v10: struk multi-foto grid 1:1 (maks. 6), pilih menu cetak, toast tanpa emoji, header 2 baris di HP
const ASSETS = [
  './', 'index.html', 'style.css', 'favicon.svg',
  'js/theme-init.js', 'js/data.js', 'js/utils.js', 'js/nutrition.js', 'js/storage.js',
  'js/media.js', 'js/receipt.js', 'js/reminders.js',
  'js/report.js', 'js/security.js', 'js/streak.js', 'js/render.js', 'js/modals.js', 'js/main.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // addAll gagal total kalau satu berkas hilang, jadi disimpan satu per satu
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

// Jaringan dulu, cache sebagai cadangan: pengguna selalu dapat versi terbaru,
// tapi aplikasi tetap bisa dibuka tanpa koneksi.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => null);
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('index.html')))
  );
});

// Ketuk notifikasi → fokuskan tab Piringku yang sudah ada, atau buka baru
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
