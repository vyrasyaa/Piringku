/* Piringku — Tema awal
   Dimuat sinkron di <head> sebelum style.css agar tidak ada kedipan tema.
   Membaca pilihan tema dari localStorage 'piringku:theme' ('light' | 'dark').
   Tanpa nilai (atau 'system') → tidak ada data-theme, CSS mengikuti prefers-color-scheme. */
(function () {
  'use strict';
  try {
    var t = window.localStorage.getItem('piringku:theme');
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  } catch (e) { /* penyimpanan diblokir: pakai tema sistem */ }
})();
