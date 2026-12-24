/* Piringku — Toast, konfeti & inisialisasi
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting. */
'use strict';

/* ------------------------------------------------------------------
   13. TOAST & KONFETI (canvas, tanpa pustaka)
   ------------------------------------------------------------------ */
// #toastRegion (role=status) selalu ada di DOM; hanya isi #toast yang berganti (Q35).
// action opsional: { label, run } → tombol mis. "Urungkan".
// Toast TANPA emoji: parameter emoji dipertahankan agar pemanggil lama tetap
// jalan, tapi tidak ditampilkan; emoji yang terselip di teks pesan juga dibuang.
// Ikon/emoji di komponen UI lain (kartu tujuan, checklist, badge) tidak terpengaruh.
let toastTimer = null;
const TOAST_EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const stripEmoji = v => String(v == null ? '' : v).replace(TOAST_EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
function showToast(emoji, text, strong, action) {
  const t = $('toast');
  const btn = action ? h('button', { type: 'button', class: 'toast-action link-amber', onclick: () => { hideToast(); action.run(); }, text: stripEmoji(action.label) }) : null;
  const msg = stripEmoji(text);
  t.replaceChildren(h('span', { class: 'fs-12' }, msg + (strong ? ' ' : ''), strong ? h('u', { text: stripEmoji(strong) + '!' }) : null), ...(btn ? [btn] : [])); // replaceChildren mencetak null sebagai teks
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 8000 : 5000);
}
function hideToast() {
  clearTimeout(toastTimer);
  const t = $('toast');
  t.hidden = true;
  t.replaceChildren();
}

function confetti(opts) {
  opts = opts || {};
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(c);
  const ctx = c.getContext('2d');
  const W = c.width = window.innerWidth, H = c.height = window.innerHeight;
  const colors = opts.colors || ['#f59e0b', '#38bdf8', '#a855f7', '#22c55e', '#ec4899'];
  const ps = Array.from({ length: opts.count || 90 }, () => ({
    x: W / 2, y: H * 0.6, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 13 - 6,
    s: Math.random() * 6 + 5, col: colors[Math.floor(Math.random() * colors.length)], r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
  }));
  let frame = 0;
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - frame / 150);
      ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (++frame < 150) requestAnimationFrame(tick); else c.remove();
  })();
}

/* ------------------------------------------------------------------
   14. INISIALISASI
   ------------------------------------------------------------------ */
function init() {
  const loaded = load();
  // Tidak ada data contoh / seed: pengguna baru selalu mulai dari blankState()
  // (streak 0, pencapaian 0, makanan/air/olahraga kosong, profil kosong).
  if (loaded.state) {
    state = loaded.state;
  } else {
    state = blankState();
  }
  state.theme = applyTheme(state.theme);
  pruneAchievements();
  evaluateAchievements(true);
  // Simpan hanya bila sudah ada data; state kosong tidak perlu ditulis
  if (loaded.state) save();

  // Ikon statis di header & navigasi
  $('btnAward').append(icon('trophy', 'ic-4 c-amber'));
  $('btnCatalog').prepend(icon('book', 'ic-4'));
  paintThemeButton();
  $('btnPrevDay').append(icon('chevronLeft', 'ic-4'));
  $('btnNextDay').append(icon('chevronRight', 'ic-4'));
  $('dateIcon').append(icon('calendar', 'ic-35 c-amber'));
  $('btnProfile').append(icon('user', 'ic-4'));
  $('navAdd').append(icon('plus', 'ic-5 sw-3'));
  document.querySelectorAll('[data-icon]').forEach(el => el.replaceWith(icon(el.dataset.icon, 'ic-5')));

  $('btnReminders').append(icon('bell', 'ic-4 c-sky'));

  // 🔥 dan 🏆 di header membuka pop-up khusus (bukan kartu di dashboard)
  $('btnStreak').addEventListener('click', openStreakModal);
  $('btnAward').addEventListener('click', openTrophiesModal);
  $('btnReminders').addEventListener('click', openRemindersModal);
  $('btnPrevDay').addEventListener('click', () => { ui.date = addDays(ui.date, -1); ui.weekOffset = 0; render(); });
  // Tidak bisa melewati hari ini (Q15)
  $('btnNextDay').addEventListener('click', () => { ui.date = clampToToday(addDays(ui.date, 1)); ui.weekOffset = 0; render(); });
  // Toggle cepat tema di header: Terang → Gelap → Sistem → Terang
  $('btnTheme').addEventListener('click', () => {
    const order = ['light', 'dark', 'system'];
    setTheme(order[(order.indexOf(state.theme || 'system') + 1) % order.length]);
    onThemeChanged();
  });
  $('btnCatalog').addEventListener('click', () => openFoodModal(defaultMeal(), { mode: 'catalog' }));
  $('btnToday').addEventListener('click', () => { ui.date = todayKey(); ui.weekOffset = 0; render(); });
  $('goalPill').addEventListener('click', openProfileModal);
  $('btnProfile').addEventListener('click', openProfileModal);
  $('navAdd').addEventListener('click', () => openFoodModal(defaultMeal()));
  document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.action === 'trophies') { openTrophiesModal(); return; }
    if (b.dataset.action === 'streak') { openStreakModal(); return; }
    ui.tab = b.dataset.tab; render(); window.scrollTo({ top: 0 });
  }));
  // Esc menutup modal, kecuali sudah ditangani elemen lain (mis. dropdown/kolom cari) (Q16)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !activeModal) return;
    closeModal();
  });

  // Data diubah di tab lain → tutup modal (hindari menimpa data baru, Q17) lalu muat ulang
  window.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY || e.key === null) {
      const l = load();
      if (l.state) {
        if (activeModal) { closeModal(); showToast('', 'Data diperbarui dari tab lain.'); }
        state = l.state;
        pruneAchievements();
        applyTheme(state.theme);
        render();
      } else if (l.status === 'empty') {
        // Tab lain menghapus semua data → kosongkan juga di sini, supaya data
        // lama tidak tertulis kembali dari tab ini
        if (activeModal) closeModal();
        resetMemory();
        render();
        showToast('', 'Semua data Piringku dihapus dari tab lain.');
      }
      paintThemeButton();
    } else if (e.key === PHOTO_STORE_KEY) {
      photosRefresh(); // foto dari tab lain langsung ikut terbaca di sini
      render();
    } else if (e.key === THEME_KEY) {
      onThemeChanged();
    }
  });

  // Aplikasi tetap terbuka lewat tengah malam → geser tanggal ke hari baru (Q18)
  const rollDay = () => {
    const today = todayKey();
    if (ui.lastToday !== today) {
      if (ui.date === ui.lastToday) ui.date = today;
      render();
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rollDay(); });
  window.addEventListener('focus', rollDay);

  // Tema sistem berubah → warna grafik (dibaca dari token CSS) dirender ulang
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => { if ((state.theme || 'system') === 'system') onThemeChanged(); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  // --- Fitur multimedia tambahan ---
  // Kebersihan data: foto kedaluwarsa & foto tanpa pemilik dibuang saat dibuka
  photosPruneExpired();
  photosCollectOrphans();
  // Mesin pengingat makan & minum mulai berjalan (lihat batasannya di reminders.js)
  startReminderEngine();
  // Kamera dilepas saat halaman ditinggalkan
  window.addEventListener('pagehide', () => stopCamera());

  render();
  // Mode awal: profil masih kosong → langsung ajak mengisi
  if (!state.profileSet && !Object.keys(state.logs).length) setTimeout(openProfileModal, 300);
}

// Pembantu uji dari konsol peramban
window.Piringku = {
  saran: meal => suggestFoods(meal || defaultMeal(), 8, ui.date).map(x => ({ nama: x.food.name, porsi: servingText(x.food, x.mode, x.amount), dariRiwayat: x.fromHistory })),
  cari: q => searchFoods(q, undefined, 10).map(f => f.name),
  targets: p => calcTargets(sanitizeProfile(p)),
  laporan: (days) => reportData(ui.date, days || 7),
  kompresi: () => compressionSummary(),
  pengingat: () => remindersToday().map(x => ({ nama: x.r.label, jam: x.r.time, selesai: x.done })),
  struk: meal => receiptData(meal || defaultMeal(), ui.date),
};

// Setelah tema berganti: render ulang grafik (ring & pie membaca token warna saat render)
const THEME_UI = { light: ['sun', 'Terang'], dark: ['moon', 'Gelap'], system: ['monitor', 'Sistem'] };
function paintThemeButton() {
  const btn = document.getElementById('btnTheme');
  if (!btn || !state) return;
  const t = state.theme || 'system';
  const [ic, label] = THEME_UI[t] || THEME_UI.system;
  const next = THEME_UI[{ light: 'dark', dark: 'system', system: 'light' }[t]][1];
  btn.replaceChildren(icon(ic, 'ic-4'), h('span', { class: 'lbl-wide', text: label }));
  btn.setAttribute('aria-label', 'Tema: ' + label + '. Ketuk untuk ganti ke ' + next);
  btn.title = 'Tema: ' + label;
}

function onThemeChanged() {
  if (!state) return;
  paintThemeButton();
  // Sinkronkan switcher di modal profil bila sedang terbuka
  document.querySelectorAll('.theme-switch button').forEach((b, i) => b.setAttribute('aria-pressed', ['light', 'dark', 'system'][i] === (state.theme || 'system') ? 'true' : 'false'));
  renderBudget();
  renderNutrients();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
