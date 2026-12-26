/* Pasang tema sebelum CSS dimuat supaya halaman tidak berkedip.
   Kalau belum ada pilihan, tema mengikuti sistem. */
(function () {
  'use strict';
  try {
    var t = window.localStorage.getItem('piringku:theme');
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  } catch (e) { /* pakai tema sistem */ }
})();
