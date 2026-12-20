/* Piringku — State UI & render
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting. */
'use strict';

/* ------------------------------------------------------------------
   10. STATE UI (tidak disimpan)
   ------------------------------------------------------------------ */
const ui = {
  date: todayKey(),
  tab: 'dashboard',
  nutTab: 'daily',
  weekOffset: 0,
  showAll: false,
  addingHabit: false,
  habitDraft: '',
  focusHabit: false,
  exType: '',          // kosong = placeholder "-- Pilih jenis olahraga --"
  exMinDraft: '',      // kosong: pengguna mengetik sendiri durasinya (placeholder "0")
  moodKey: null,       // sapaan Piri terakhir; animasi masuk hanya saat isinya berubah
  lastToday: todayKey(),
  noticeDismissed: null,
  reportPeriod: '7', // periode laporan kesehatan: '7' | '14' | '30'
};

/* ------------------------------------------------------------------
   11. RENDER
   ------------------------------------------------------------------ */
const TABS = ['dashboard', 'checklist', 'report'];
function render() {
  if (!TABS.includes(ui.tab)) ui.tab = 'dashboard'; // tab lama (nutrisi/streak) kini bagian beranda / pop-up
  ui.date = clampToToday(ui.date);
  ui.lastToday = todayKey();
  renderNotice();
  renderHeader();
  renderReminderStrip();
  renderBudget();
  renderMeals();
  renderNutrients();
  renderChecklist();
  renderReport();
  // Streak & Pencapaian kini pop-up (lihat streak.js), bukan kartu dashboard
  document.body.dataset.tab = ui.tab;
  document.querySelectorAll('.nav-btn').forEach(b => {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}

// Angka kkal + satuan kecil (".kcal-unit")
function kcalText(n, cls) {
  return h('span', { class: cls || '' }, fmt(n), h('span', { class: 'kcal-unit', text: 'kkal' }));
}

// Baca token warna CSS (tema aktif); fallback ke var() agar tetap mengikuti tema
function cssToken(name, fallback) {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch (_) { return fallback; }
}

// --- Pemberitahuan penyimpanan (persisten, bukan toast) ---
function renderNotice() {
  const el = $('notice');
  if (!el) return;
  let msg = null;
  if (storageStatus.status === 'blocked') msg = 'Penyimpanan browser diblokir. Catatan hanya bertahan sampai halaman ditutup.';
  else if (storageStatus.status === 'corrupt' && !userChanged) {
    msg = storageStatus.backupOk
      ? 'Data lama tidak bisa dibaca, jadi Piringku mulai dari awal. Salinan data lama disimpan di "' + STORAGE_KEY + ':backup".'
      : 'Data lama tidak bisa dibaca dan belum bisa dicadangkan. Data lama tidak ditimpa sampai kamu mencatat sesuatu.';
  } else if (storageStatus.saveFailed) msg = 'Gagal menyimpan ke browser (penyimpanan penuh atau diblokir). Perubahan terbaru bisa hilang.';
  if (!msg || ui.noticeDismissed === msg) { el.replaceChildren(); el.hidden = true; return; }
  storageStatus.noticeShown = true;
  el.hidden = false;
  el.replaceChildren(h('div', { class: 'notice danger', role: 'alert' },
    icon('alert', 'ic-4 shrink-0'),
    h('span', { text: msg }),
    h('button', { type: 'button', 'aria-label': 'Tutup pemberitahuan', onclick: () => { ui.noticeDismissed = msg; renderNotice(); }, text: 'Tutup' })));
}

function foodIcon(name) {
  const n = name.toLowerCase();
  const map = [
    [['soto', 'mi ', 'mie', 'bakso', 'sop', 'sup'], '🍜'], [['telur', 'telor'], '🥚'], [['kopi', 'americano', 'latte'], '☕'],
    [['teh'], '🍵'], [['oat', 'bubur'], '🥣'], [['ayam', 'sate'], '🍗'], [['nasi', 'lontong'], '🍚'], [['rendang', 'daging'], '🥩'],
    [['ikan', 'lele', 'nila'], '🐟'], [['pisang'], '🍌'], [['apel'], '🍎'], [['jeruk'], '🍊'], [['semangka', 'pepaya'], '🍉'],
    [['roti', 'martabak'], '🍞'], [['susu', 'yogurt'], '🥛'], [['sayur', 'bayam', 'kangkung', 'capcay', 'gado', 'pecel'], '🥗'],
    [['tempe', 'tahu'], '🥢'], [['air'], '💧'], [['kentang'], '🍟'], [['gorengan', 'bakwan', 'kerupuk'], '🍘'], [['sambal'], '🌶️'],
  ];
  // Kata kunci yang muncul paling awal di nama menang ("nasi goreng telur" → 🍚)
  const hay = ' ' + n + ' ';
  let best = null, bestPos = Infinity;
  for (const [keys, ic] of map) for (const k of keys) {
    const i = hay.indexOf(' ' + k);
    if (i !== -1 && i < bestPos) { bestPos = i; best = ic; }
  }
  return best || '🍽️';
}

// --- Header ---
function renderHeader() {
  const st = computeStreak();
  const t = currentTargets();
  $('btnStreak').replaceChildren(icon('flame', 'ic-4 flame-pulse'), h('span', { text: String(st.current) }), h('span', { class: 'streak-unit', text: 'Hari' }));
  $('btnStreak').setAttribute('aria-label', 'Streak ' + st.current + ' hari, buka pop-up streak');
  const dl = parseKey(ui.date);
  $('dateLabel').replaceChildren(
    h('span', { class: 'date-long', text: shortDate(ui.date) }),
    h('span', { class: 'date-short', text: dl.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) }));
  const isPast = ui.date !== todayKey();
  $('btnToday').hidden = !isPast;
  document.querySelector('.datenav').classList.toggle('is-past', isPast);
  $('btnNextDay').disabled = ui.date >= todayKey();
  // Sebelum profil diisi: tidak ada angka kkal bawaan di header
  $('goalPill').replaceChildren(...(t ? [
    h('span', { class: 'goal-pill-name', text: GOALS[state.profile.goal].label }),
    h('span', { class: 't-400', text: '·' }),
    h('span', { class: 'mono', text: fmt(t.kcal) + ' kkal' }),
  ] : [h('span', { class: 'goal-pill-name', text: 'Target belum diatur' })]));
}

// --- Indikator sisa kalori + batang makro ---
function svgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function macroPercents(p, c, f, fallback) {
  const pc = p * 4, cc = c * 4, fc = f * 9, tot = pc + cc + fc;
  if (tot <= 0) return fallback;
  const fat = Math.round(fc / tot * 100), carbs = Math.round(cc / tot * 100);
  return { fat, carbs, protein: Math.max(0, 100 - fat - carbs) };
}
function targetPercents(t) {
  const fat = Math.round(t.fat * 9 / t.kcal * 100), protein = Math.round(t.protein * 4 / t.kcal * 100);
  return { fat, protein, carbs: Math.max(0, 100 - fat - protein) };
}

// --- Piri, maskot piring: ekspresi mengikuti status kalori (hiasan; angka tetap di teks) ---
function mascot(mood, cls) {
  const A = (tag, attrs) => svgEl(tag, attrs);
  const svg = A('svg', { viewBox: '0 0 64 64', class: 'piri ' + (cls || ''), 'aria-hidden': 'true', focusable: 'false' });
  svg.append(
    A('ellipse', { cx: 32, cy: 58, rx: 17, ry: 3.2, class: 'pm-shadow' }),
    A('circle', { cx: 32, cy: 31, r: 27, class: 'pm-rim' }),
    A('circle', { cx: 32, cy: 31, r: 20.5, class: 'pm-plate' }),
    A('ellipse', { cx: 20, cy: 35.5, rx: 4, ry: 2.6, class: 'pm-cheek' }),
    A('ellipse', { cx: 44, cy: 35.5, rx: 4, ry: 2.6, class: 'pm-cheek' }));
  const line = d => A('path', { d, class: 'pm-line', fill: 'none' });
  if (mood === 'yay') {            // mata tertawa + senyum lebar
    svg.append(line('M22.5 29.5q3-4.5 6 0'), line('M35.5 29.5q3-4.5 6 0'),
      A('path', { d: 'M25.5 36.5h13a6.5 6.5 0 0 1-13 0z', class: 'pm-mouth' }));
  } else if (mood === 'oops') {    // alis cemas + mulut bergelombang + keringat
    svg.append(A('circle', { cx: 25.5, cy: 30, r: 2.4, class: 'pm-eye' }), A('circle', { cx: 38.5, cy: 30, r: 2.4, class: 'pm-eye' }),
      line('M21.5 25l7 -1.6'), line('M42.5 25l-7 -1.6'), line('M26.5 40.5q2.8-2.6 5.5 0t5.5 0'),
      A('path', { d: 'M50.5 14c2.4 3.4 3.4 5.2 3.4 7a3.4 3.4 0 0 1-6.8 0c0-1.8 1-3.6 3.4-7z', class: 'pm-drop' }));
  } else if (mood === 'hungry') {  // mata bulat besar + mulut "o"
    svg.append(A('circle', { cx: 25.5, cy: 30, r: 2.8, class: 'pm-eye' }), A('circle', { cx: 38.5, cy: 30, r: 2.8, class: 'pm-eye' }),
      A('ellipse', { cx: 32, cy: 39, rx: 2.6, ry: 3, class: 'pm-mouth' }));
  } else {                         // happy
    svg.append(A('circle', { cx: 25.5, cy: 30, r: 2.4, class: 'pm-eye' }), A('circle', { cx: 38.5, cy: 30, r: 2.4, class: 'pm-eye' }),
      line('M27 37q5 5.2 10 0'));
  }
  return svg;
}
/* ---------- Sapaan Piri: efek MESIN KETIK (typewriter) ----------
   Huruf muncul satu per satu dari kiri ke kanan seperti diketik di komputer,
   dengan kursor "|" berkedip (CSS @keyframes twBlink di style.css).
   Baris 1 (judul) diketik dulu, lalu baris 2. Animasi hanya diputar saat isi
   sapaan berubah (mis. dashboard baru dimuat / piring masih kosong), bukan di
   setiap render ulang. Teks lengkap selalu tersedia untuk pembaca layar
   lewat aria-label, jadi animasi tidak mengganggu aksesibilitas. */
const TW_SPEED = 45;       // ms per huruf
const TW_LINE_PAUSE = 320; // jeda antara baris 1 dan baris 2
let twTimer = null;
const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function typewrite(lines, cursor) {
  clearTimeout(twTimer);
  let li = 0, ci = 0;
  const step = () => {
    if (!cursor.isConnected) return;               // kartu sudah dirender ulang
    const L = lines[li];
    if (!L) { cursor.classList.add('tw-done'); return; }
    if (ci === 0) L.el.after(cursor);              // kursor pindah ke baris yang sedang diketik
    ci++;
    L.el.textContent = L.text.slice(0, ci);
    if (ci >= L.text.length) { li++; ci = 0; twTimer = setTimeout(step, TW_LINE_PAUSE); return; }
    twTimer = setTimeout(step, TW_SPEED);
  };
  twTimer = setTimeout(step, 250);
}

function piriGreeting(mood, title, text) {
  const key = mood + '|' + title + '|' + text;
  const fresh = ui.moodKey !== key;
  ui.moodKey = key;
  const animate = fresh && !prefersReducedMotion();
  const t1 = h('strong', { class: 'tw-line', 'aria-hidden': 'true', text: animate ? '' : title });
  const t2 = h('span', { class: 'tw-line', 'aria-hidden': 'true', text: animate ? '' : text });
  const cursor = h('span', { class: 'tw-cursor' + (animate ? '' : ' tw-done'), 'aria-hidden': 'true', text: '|' });
  const l1 = h('div', { class: 'tw-row' }, t1);
  const l2 = h('div', { class: 'tw-row' }, t2);
  (animate ? l1 : l2).append(cursor);
  const bubble = h('div', { class: 'piri-bubble typewriter bubble-' + mood, role: 'status', 'aria-label': title + '. ' + text }, l1, l2);
  if (animate) typewrite([{ el: t1, text: title }, { el: t2, text: text }], cursor);
  return h('div', { class: 'piri-row piri-live' },
    h('span', { class: 'piri-still', 'aria-hidden': 'true' }, mascot(mood)),
    bubble);
}

function budgetMood(hasFood, ex, net, target, isToday) {
  if (!hasFood && ex === 0) {
    return isToday
      ? { mood: 'hungry', title: 'Piring masih kosong', text: 'Yuk catat makanan pertamamu hari ini.' }
      : { mood: 'hungry', title: 'Belum ada catatan', text: 'Tidak ada makanan tercatat di hari ini.' };
  }
  const ratio = net / (target || 1);
  const left = Math.round(target - net);
  if (ratio > 1.05) return { mood: 'oops', title: 'Sedikit berlebih', text: 'Lewat ' + fmt(-left) + ' kkal dari target. Tenang, seimbangkan di hari berikutnya.' };
  if (ratio >= 0.85) return { mood: 'yay', title: ratio >= 1 ? 'Target tercapai!' : 'Hampir pas!', text: ratio >= 1 ? 'Asupanmu pas dengan target hari ini.' : 'Tinggal ' + fmt(left) + ' kkal lagi menuju target.' };
  return { mood: 'happy', title: 'Masih aman', text: 'Masih ada ruang ' + fmt(left) + ' kkal untuk hari ini.' };
}

function renderBudget() {
  // Target hanya ada setelah Profil & Tujuan disimpan; sebelum itu null
  // (tidak ada angka bawaan seperti 1.373 kkal / BMR 1.144 kkal / 77·181·38 g).
  if (!state.profileSet) { renderBudgetEmpty(); return; }
  const t = calcTargets(state.profile);
  const log = getLog(ui.date);
  const food = Math.round(sum(log.foods, 'kcal'));
  const P = r1(sum(log.foods, 'p')), C = r1(sum(log.foods, 'c')), F = r1(sum(log.foods, 'f'));
  const ex = logExerciseKcal(log);
  const remaining = t.kcal - (food - ex);
  const under = remaining >= 0;
  const pct = macroPercents(P, C, F, targetPercents(t));
  const mood = budgetMood(log.foods.length > 0, ex, food - ex, t.kcal, ui.date === todayKey());

  // Lingkaran tiga perempat: panjang busur ∝ asupan / target
  const R = 44, CIRC = 2 * Math.PI * R, ARC = CIRC * 0.75;
  const frac = clamp((food - ex) / (t.kcal || 1), 0, 1);
  const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'ring-svg' });
  // Warna dari token CSS (ikut tema); kelas .over menandai kondisi berlebih
  const track = svgEl('circle', { cx: 50, cy: 50, r: R, fill: 'none', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': ARC + ' ' + CIRC, transform: 'rotate(135 50 50)', class: 'ring-track' });
  const prog = svgEl('circle', { cx: 50, cy: 50, r: R, fill: 'none', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': (ARC * (under ? frac : 1)) + ' ' + CIRC, transform: 'rotate(135 50 50)', class: 'ring-progress' + (under ? '' : ' over') });
  track.style.stroke = cssToken('--ring-track', 'var(--ring-track)');
  prog.style.stroke = cssToken(under ? '--ring-fill' : '--ring-over', under ? 'var(--ring-fill)' : 'var(--ring-over)');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(track, prog);

  const macroBar = (label, cls, tcls, eaten, target) => h('div', { class: 'macro-mini' },
    h('div', { class: 'macro-mini-top' },
      h('span', { class: 'macro-mini-label ' + tcls, text: label }),
      h('span', { class: 'mono macro-mini-val' + (eaten > target ? ' over' : ''), text: fmt1(eaten) + ' / ' + fmt(target) + ' g' })),
    h('div', { class: 'track-sm' }, h('div', { class: 'fill ' + cls, style: { width: clamp(eaten / (target || 1) * 100, 0, 100) + '%' } })),
  );

  mount('budgetCard', h('div', { class: 'card card-hero' },
    h('div', { class: 'row-between mb-4' },
      h('h2', { class: 'card-title-lg' }, 'Target: ', h('span', { class: 'mono t-100', text: fmt(t.kcal) + ' kkal' })),
      h('button', { type: 'button', class: 'icon-btn', title: 'Atur Target Kalori & Tujuan', 'aria-label': 'Atur Target Kalori', onclick: openProfileModal }, icon('settings', 'ic-5')),
    ),
    piriGreeting(mood.mood, mood.title, mood.text),
    h('div', { class: 'budget-grid' },
      h('div', { class: 'budget-stat' }, h('span', { class: 'stat-label', text: 'Dimakan' }), kcalText(food, 'stat-num mono')),
      h('div', { class: 'ring-wrap' }, svg,
        h('div', { class: 'ring-center' },
          kcalText(Math.abs(remaining), 'ring-num mono' + (under ? '' : ' over')),
          h('span', { class: 'ring-sub ' + (under ? 'under' : 'over'), text: under ? 'tersisa' : 'berlebih' }))),
      h('div', { class: 'budget-stat' }, h('span', { class: 'stat-label', text: 'Olahraga terbakar' }), kcalText(ex, 'stat-num mono')),
    ),
    h('div', { class: 'legend' },
      h('span', { class: 'legend-item c-protein' }, h('i', { class: 'dot bg-purple' }), pct.protein + '% Protein'),
      h('span', { class: 'legend-item c-carb' }, h('i', { class: 'dot bg-sky' }), pct.carbs + '% Karbo'),
      h('span', { class: 'legend-item c-fat' }, h('i', { class: 'dot bg-amber' }), pct.fat + '% Lemak'),
    ),
    h('div', { class: 'seg-bar', role: 'img', 'aria-label': 'Komposisi kalori: protein ' + pct.protein + '%, karbohidrat ' + pct.carbs + '%, lemak ' + pct.fat + '%' },
      h('div', { class: 'bg-purple', style: { width: pct.protein + '%' }, title: 'Protein: ' + pct.protein + '% (' + fmt1(P) + ' g)' }),
      h('div', { class: 'bg-sky', style: { width: pct.carbs + '%' }, title: 'Karbo: ' + pct.carbs + '% (' + fmt1(C) + ' g)' }),
      h('div', { class: 'bg-amber', style: { width: pct.fat + '%' }, title: 'Lemak: ' + pct.fat + '% (' + fmt1(F) + ' g)' }),
    ),
    h('div', { class: 'macro-minis' },
      macroBar('Protein', 'bg-purple', 'c-protein', P, t.protein),
      macroBar('Karbo', 'bg-sky', 'c-carb', C, t.carbs),
      macroBar('Lemak', 'bg-amber', 'c-fat', F, t.fat),
    ),
    h('div', { class: 'quick-row' },
      h('div', { class: 'quick-hint' }, icon('receipt', 'ic-4 shrink-0'), h('span', { text: 'Foto/pilih menu di tiap waktu makan, lalu cetak jadi struk.' })),
      h('button', { type: 'button', class: 'btn-grad btn-cta', onclick: () => openFoodModal(defaultMeal()) }, icon('plus', 'ic-4 sw-3'), h('span', { text: 'Catat Makanan' })),
    ),
  ));
}

// Ringkasan kalori sebelum profil diisi: Target —, Dimakan & Olahraga dari catatan
// (awalnya 0), makro "x / — g", cincin kosong, ajakan mengisi profil.
function renderBudgetEmpty() {
  const log = getLog(ui.date);
  const food = Math.round(sum(log.foods, 'kcal'));
  const P = r1(sum(log.foods, 'p')), C = r1(sum(log.foods, 'c')), F = r1(sum(log.foods, 'f'));
  const ex = logExerciseKcal(log);
  const pct = macroPercents(P, C, F, { protein: 0, carbs: 0, fat: 0 });
  const greet = log.foods.length || ex
    ? { mood: 'hungry', title: 'Target belum diatur', text: 'Atur profil untuk melihat target kalori.' }
    : budgetMood(false, 0, 0, 0, ui.date === todayKey());

  const R = 44, CIRC = 2 * Math.PI * R, ARC = CIRC * 0.75;
  const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'ring-svg', 'aria-hidden': 'true' });
  const track = svgEl('circle', { cx: 50, cy: 50, r: R, fill: 'none', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': ARC + ' ' + CIRC, transform: 'rotate(135 50 50)', class: 'ring-track' });
  track.style.stroke = cssToken('--ring-track', 'var(--ring-track)');
  svg.append(track);

  const macroBar = (label, cls, tcls, eaten) => h('div', { class: 'macro-mini' },
    h('div', { class: 'macro-mini-top' },
      h('span', { class: 'macro-mini-label ' + tcls, text: label }),
      h('span', { class: 'mono macro-mini-val', text: fmt1(eaten) + ' / — g' })),
    h('div', { class: 'track-sm' }, h('div', { class: 'fill ' + cls, style: { width: '0%' } })));

  mount('budgetCard', h('div', { class: 'card card-hero' },
    h('div', { class: 'row-between mb-4' },
      h('h2', { class: 'card-title-lg' }, 'Target: ', h('span', { class: 'mono t-400', text: '— kkal' })),
      h('button', { type: 'button', class: 'icon-btn', title: 'Atur Profil & Tujuan', 'aria-label': 'Atur Profil dan Tujuan', onclick: openProfileModal }, icon('settings', 'ic-5'))),
    piriGreeting(greet.mood, greet.title, greet.text),
    h('div', { class: 'budget-grid' },
      h('div', { class: 'budget-stat' }, h('span', { class: 'stat-label', text: 'Dimakan' }), kcalText(food, 'stat-num mono')),
      h('div', { class: 'ring-wrap' }, svg,
        h('div', { class: 'ring-center' },
          h('span', { class: 'ring-num mono t-400', text: '—' }),
          h('span', { class: 'ring-sub', text: 'target belum diatur' }))),
      h('div', { class: 'budget-stat' }, h('span', { class: 'stat-label', text: 'Olahraga terbakar' }), kcalText(ex, 'stat-num mono'))),
    h('div', { class: 'legend' },
      h('span', { class: 'legend-item c-protein' }, h('i', { class: 'dot bg-purple' }), pct.protein + '% Protein'),
      h('span', { class: 'legend-item c-carb' }, h('i', { class: 'dot bg-sky' }), pct.carbs + '% Karbo'),
      h('span', { class: 'legend-item c-fat' }, h('i', { class: 'dot bg-amber' }), pct.fat + '% Lemak')),
    h('div', { class: 'seg-bar', role: 'img', 'aria-label': 'Komposisi kalori: protein ' + pct.protein + '%, karbohidrat ' + pct.carbs + '%, lemak ' + pct.fat + '%' },
      h('div', { class: 'bg-purple', style: { width: pct.protein + '%' } }),
      h('div', { class: 'bg-sky', style: { width: pct.carbs + '%' } }),
      h('div', { class: 'bg-amber', style: { width: pct.fat + '%' } })),
    h('div', { class: 'macro-minis' },
      macroBar('Protein', 'bg-purple', 'c-protein', P),
      macroBar('Karbo', 'bg-sky', 'c-carb', C),
      macroBar('Lemak', 'bg-amber', 'c-fat', F)),
    h('div', { class: 'quick-row' },
      h('div', { class: 'quick-hint' }, icon('user', 'ic-4 shrink-0'), h('span', { text: 'Atur profil untuk melihat target kalori.' })),
      h('button', { type: 'button', class: 'btn-grad btn-cta', onclick: openProfileModal }, icon('user', 'ic-4'), h('span', { text: 'Atur Profil & Tujuan' })))));
}

function defaultMeal() {
  const hr = new Date().getHours();
  if (ui.date !== todayKey()) return 'sarapan';
  return hr < 10 ? 'sarapan' : hr < 15 ? 'siang' : hr < 18 ? 'camilan' : 'malam';
}

/// --- Catatan per waktu makan (grid 2×2: Sarapan, Makan Siang, Makan Malam, Camilan) ---
const MEAL_EMOJI = { sarapan: '🌤️', siang: '🍛', malam: '🌙', camilan: '🍪' };
function renderMeals() {
  const log = getLog(ui.date);
  mount('meals', MEALS.map(m => {
    const foods = log.foods.filter(f => f.meal === m.id);
    const kcal = Math.round(sum(foods, 'kcal'));
    const macroDot = (cls, val, word) => h('span', { class: 'mm' }, h('i', { class: 'dot ' + cls }), fmt1(val) + 'g ' + word);
    // Tombol Cetak Struk WAJIB disabled bila sesi makan ini belum punya foto makanan
    const ready = receiptReady(m.id, ui.date);
    const hintId = 'struk-hint-' + m.id;
    const struk = h('button', {
      type: 'button', class: 'btn-struk', disabled: !ready.ok,
      'aria-describedby': ready.ok ? null : hintId,
      title: ready.ok ? 'Cetak struk ' + m.label : ready.hint,
      onclick: () => { if (receiptReady(m.id, ui.date).ok) openPrintModal(m.id, ui.date); },
    }, icon('receipt', 'ic-4'), h('span', { text: 'Cetak Struk' }));
    return h('section', { class: 'card meal meal-' + m.id, 'aria-label': m.label },
      h('div', { class: 'row-between meal-head' },
        h('div', { class: 'row gap-3 min-w-0' },
          h('span', { class: 'meal-badge', 'aria-hidden': 'true', text: MEAL_EMOJI[m.id] || '🍽️' }),
          h('div', { class: 'min-w-0' },
            h('h3', { class: 'card-title-lg', text: m.label }),
            h('p', { class: 'sub meal-sum' }, kcalText(kcal, 'mono b t-100'),
              foods.length ? h('span', { class: 'mono fs-11 meal-pk', text: 'P ' + fmt1(sum(foods, 'p')) + ' · K ' + fmt1(sum(foods, 'c')) + ' · L ' + fmt1(sum(foods, 'f')) + ' g' }) : null))),
        h('div', { class: 'row gap-1 shrink-0' },
          h('button', { type: 'button', class: 'add-round add-photo', 'aria-label': 'Foto menu ' + m.label, title: 'Foto / unggah menu ' + m.label, onclick: () => openFoodModal(m.id, { mode: 'photo' }) }, icon('camera', 'ic-5')),
          h('button', { type: 'button', class: 'add-round', 'aria-label': 'Catat ke ' + m.label, title: 'Foto dulu, lalu pilih menu ' + m.label, onclick: () => openFoodModal(m.id, { mode: 'photo' }) }, icon('plus', 'ic-5 sw-3')))),
      foods.length === 0
        ? h('button', { type: 'button', class: 'meal-empty', onclick: () => openFoodModal(m.id, { mode: 'photo' }) },
          h('span', { class: 'meal-empty-t', text: 'Belum ada makanan' }),
          h('span', { class: 'meal-empty-s', text: 'Ketuk untuk memotret / mengunggah foto menu ' + m.label.toLowerCase() }))
        : h('div', { class: 'food-list' }, foods.map(f => h('div', { class: 'food-row' },
          h('div', { class: 'food-left' },
            f.photo && photoUrl(f.photo)
              ? h('img', { class: 'food-thumb', src: photoUrl(f.photo), alt: '' })
              : h('span', { class: 'food-emoji', text: foodIcon(f.name) }),
            h('div', { class: 'min-w-0' },
              h('h4', { class: 'food-name', text: f.name }),
              h('p', { class: 'food-serving', text: f.serving + (f.time ? ' · ' + f.time : '') + (f.origin === 'manual' ? ' · input manual' : '') }),
              (f.p > 0 || f.c > 0 || f.f > 0) && h('p', { class: 'food-macros mono' }, macroDot('bg-purple', f.p, 'protein'), macroDot('bg-sky', f.c, 'karbo'), macroDot('bg-amber', f.f, 'lemak')))),
          h('div', { class: 'food-right' },
            kcalText(f.kcal, 'food-kcal mono'),
            h('button', { type: 'button', class: 'del-btn', title: 'Hapus makanan', 'aria-label': 'Hapus ' + f.name, onclick: () => deleteFood(f.id) }, icon('trash', 'ic-4')))))),
      h('div', { class: 'meal-foot' },
        h('div', { class: 'add-row' },
          foods.length > 0 && h('button', { type: 'button', class: 'btn-orange', onclick: () => openFoodModal(m.id) }, icon('plus', 'ic-4 sw-3'), h('span', { text: 'Tambah' })),
          struk),
        !ready.ok && h('p', { class: 'struk-hint', id: hintId }, icon('alert', 'ic-3 shrink-0'), h('span', { text: ready.hint }))),
    );
  }));
}

function deleteFood(id) {
  const date = ui.date;
  let removed = null, idx = -1;
  mutateLog(date, log => {
    idx = log.foods.findIndex(f => f.id === id);
    if (idx !== -1) removed = log.foods.splice(idx, 1)[0];
  });
  if (removed) {
    showToast('', removed.name + ' dihapus. ', null, {
      label: 'Urungkan',
      run: () => mutateLog(date, log => { if (!log.foods.some(f => f.id === removed.id)) log.foods.splice(Math.min(idx, log.foods.length), 0, removed); }),
    });
  }
}

// --- Nutrisi harian & mingguan ---
function macroRow(dotCls, label, eaten, target, pctVal, unit) {
  return h('div', { class: 'macro-row' },
    h('div', { class: 'macro-row-name' }, h('i', { class: 'dot-lg ' + dotCls }), h('span', { text: label })),
    h('div', { class: 'macro-row-vals mono' },
      h('span', { class: 'w-eaten', text: fmt1(eaten) + (unit || ' g') }),
      h('span', { class: 'w-target t-500', text: target != null ? '/ ' + fmt(target) + (unit || ' g') : '/ —' + (unit || ' g') }),
      h('span', { class: 'w-pct t-400', text: pctVal != null ? pctVal + '%' : '' })),
  );
}

function weekData(mondayKey) {
  const labels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  return labels.map((label, i) => {
    const date = addDays(mondayKey, i);
    const log = state.logs[date];
    const foods = log ? log.foods : [];
    return { label, date, has: foods.length > 0, kcal: Math.round(sum(foods, 'kcal')), p: sum(foods, 'p'), c: sum(foods, 'c'), f: sum(foods, 'f') };
  });
}

function renderNutrients() {
  // Profil belum diisi → t null: angka asupan tetap tampil, kolom target berisi "–"
  const t = currentTargets();
  const tPct = t ? targetPercents(t) : null;
  const tv = k => (t ? t[k] : null);
  const tKcalText = () => (t ? '/ ' + fmt(t.kcal) + ' kkal' : '/ — kkal');
  const seg = h('div', { class: 'seg' },
    h('button', { type: 'button', class: 'seg-btn' + (ui.nutTab === 'daily' ? ' active' : ''), onclick: () => { ui.nutTab = 'daily'; renderNutrients(); }, text: 'Harian' }),
    h('button', { type: 'button', class: 'seg-btn' + (ui.nutTab === 'weekly' ? ' active' : ''), onclick: () => { ui.nutTab = 'weekly'; renderNutrients(); }, text: 'Mingguan' }),
  );

  let body;
  if (ui.nutTab === 'daily') {
    const log = getLog(ui.date);
    const P = r1(sum(log.foods, 'p')), C = r1(sum(log.foods, 'c')), F = r1(sum(log.foods, 'f'));
    const kcal = Math.round(sum(log.foods, 'kcal'));
    const has = log.foods.length > 0 && P + C + F > 0;
    const pct = macroPercents(P, C, F, { fat: 0, carbs: 0, protein: 0 });
    // Diagram lingkaran dengan conic-gradient: sudut ∝ kontribusi kalori
    const a1 = pct.protein * 3.6, a2 = a1 + pct.carbs * 3.6;
    const pie = h('div', { class: 'pie', role: 'img', 'aria-label': has ? 'Protein ' + pct.protein + '%, karbohidrat ' + pct.carbs + '%, lemak ' + pct.fat + '%' : 'Belum ada data makro' });
    const cF = cssToken('--c-fat', 'var(--c-fat)'), cC = cssToken('--c-carb', 'var(--c-carb)'), cP = cssToken('--c-protein', 'var(--c-protein)');
    pie.style.background = has
      ? 'conic-gradient(' + cP + ' 0deg ' + a1 + 'deg, ' + cC + ' ' + a1 + 'deg ' + a2 + 'deg, ' + cF + ' ' + a2 + 'deg 360deg)'
      : cssToken('--ring-track', 'var(--ring-track)');
    body = h('div', { class: 'stack-6' },
      h('div', { class: 'pie-wrap' }, pie, has
        ? h('div', { class: 'pie-center' },
          t ? h('span', { class: 'pie-pct' + (kcal > t.kcal ? ' over' : ''), text: Math.round(kcal / (t.kcal || 1) * 100) + '%' }) : h('span', { class: 'pie-pct', text: fmt(kcal) }),
          h('span', { class: 'pie-sub', text: t ? fmt(kcal) + ' kkal' : 'kkal' }),
          h('span', { class: 'sr-only', text: t ? ' dari target ' + fmt(t.kcal) + ' kkal' : ', target belum diatur' }))
        : h('span', { class: 'pie-empty', text: 'Belum ada catatan' })),
      h('div', { class: 'macro-table' },
        h('div', { class: 'macro-head' }, h('span', { text: 'Makro' }), h('div', { class: 'macro-row-vals' }, h('span', { class: 'w-eaten', text: 'Dimakan' }), h('span', { class: 'w-target', text: 'Target' }), h('span', { class: 'w-pct', text: '% kalori' }))),
        macroRow('bg-purple', 'Protein', P, tv('protein'), has ? pct.protein : 0),
        macroRow('bg-sky', 'Karbohidrat', C, tv('carbs'), has ? pct.carbs : 0),
        macroRow('bg-amber', 'Lemak', F, tv('fat'), has ? pct.fat : 0),
        h('div', { class: 'macro-row total' },
          h('div', { class: 'macro-row-name' }, h('span', { text: 'Kalori' })),
          h('div', { class: 'macro-row-vals mono' },
            h('span', { class: 'w-eaten' + (t && kcal > t.kcal ? ' c-red' : ''), text: fmt(kcal) + ' kkal' }),
            h('span', { class: 'w-target t-500', text: tKcalText() }),
            h('span', { class: 'w-pct' }))),
      ),
    );
  } else {
    const monday = addDays(mondayOf(ui.date), ui.weekOffset * 7);
    const days = weekData(monday);
    const maxKcal = Math.max(t ? t.kcal * 1.15 : 1, ...days.map(d => d.kcal));
    const recorded = days.filter(d => d.has);
    const n = Math.max(1, recorded.length);
    const avg = { kcal: sum(recorded, 'kcal') / n, p: sum(recorded, 'p') / n, c: sum(recorded, 'c') / n, f: sum(recorded, 'f') / n };
    const avgPct = macroPercents(avg.p, avg.c, avg.f, { fat: 0, carbs: 0, protein: 0 });
    const targetLine = t ? h('div', { class: 'wk-target', style: { bottom: (t.kcal / maxKcal * 100) + '%' } }, h('span', { text: 'target ' + fmt(t.kcal) })) : null;

    body = h('div', { class: 'stack-6' },
      h('div', { class: 'wk-nav' },
        h('button', { type: 'button', class: 'datenav-btn', 'aria-label': 'Minggu sebelumnya', onclick: () => { ui.weekOffset--; renderNutrients(); } }, icon('chevronLeft', 'ic-4')),
        h('span', { class: 'wk-range', text: shortDate(monday) + ' – ' + shortDate(addDays(monday, 6)) }),
        h('button', { type: 'button', class: 'datenav-btn', 'aria-label': 'Minggu berikutnya', disabled: ui.weekOffset >= 0 && monday >= mondayOf(todayKey()), onclick: () => { ui.weekOffset++; renderNutrients(); } }, icon('chevronRight', 'ic-4')),
      ),
      h('div', { class: 'wk-chart' },
        h('div', { class: 'wk-plot' },
          targetLine,
          days.map(d => {
            const tot = d.p * 4 + d.c * 4 + d.f * 9 || 1;
            const bar = h('div', { class: 'wk-bar' + (d.date === ui.date ? ' selected' : ''), title: d.has ? d.label + ': ' + fmt(d.kcal) + ' kkal' : d.label + ': belum ada catatan' });
            if (d.has) {
              bar.append(h('div', { class: 'wk-stack', style: { height: (d.kcal / maxKcal * 100) + '%' } },
                h('div', { class: 'bg-purple5', style: { height: (d.p * 4 / tot * 100) + '%' } }),
                h('div', { class: 'bg-sky', style: { height: (d.c * 4 / tot * 100) + '%' } }),
                h('div', { class: 'bg-amber', style: { height: (d.f * 9 / tot * 100) + '%' } })));
            }
            return h('button', { type: 'button', class: 'wk-col', 'aria-label': 'Buka ' + shortDate(d.date), onclick: () => { ui.date = d.date; ui.weekOffset = 0; ui.nutTab = 'weekly'; render(); } }, bar);
          }),
        ),
        h('div', { class: 'wk-labels' }, days.map(d => h('div', { class: 'wk-label' },
          h('span', { class: 'wk-day', text: d.label }),
          h('span', { class: 'wk-kcal mono' + (t && d.has && d.kcal > t.kcal ? ' c-red' : ''), text: d.has ? fmt(d.kcal) : '–' })))),
      ),
      h('div', { class: 'center' },
        h('h4', { class: 'h4', text: 'Rata-rata Harian' }),
        h('p', { class: 'sub', text: recorded.length ? 'Dihitung dari ' + recorded.length + ' hari yang tercatat minggu ini' : 'Belum ada hari yang tercatat minggu ini' })),
      h('div', { class: 'macro-table' },
        h('div', { class: 'macro-head' }, h('span', { text: 'Makro' }), h('div', { class: 'macro-row-vals' }, h('span', { class: 'w-eaten', text: 'Rata-rata' }), h('span', { class: 'w-target', text: 'Target' }), h('span', { class: 'w-pct', text: '% kalori' }))),
        macroRow('bg-purple', 'Protein', avg.p, tv('protein'), avgPct.protein),
        macroRow('bg-sky', 'Karbohidrat', avg.c, tv('carbs'), avgPct.carbs),
        macroRow('bg-amber', 'Lemak', avg.f, tv('fat'), avgPct.fat),
        h('div', { class: 'macro-row total' },
          h('div', { class: 'macro-row-name' }, h('span', { text: 'Kalori' })),
          h('div', { class: 'macro-row-vals mono' },
            h('span', { class: 'w-eaten' + (t && avg.kcal > t.kcal ? ' c-red' : ''), text: fmt(avg.kcal) + ' kkal' }),
            h('span', { class: 'w-target t-500', text: tKcalText() }),
            h('span', { class: 'w-pct' }))),
      ),
    );
  }

  mount('nutrientsCard', h('div', { class: 'card card-hero' },
    h('div', { class: 'row-between mb-3 nut-head' },
      h('h2', { class: 'card-title-lg', text: 'Ringkasan Grafik' }),
      h('div', { class: 'seg-wrap' }, seg)),
    body,
    !t ? h('p', { class: 'fs-11 t-400 center', text: 'Target belum diatur — kolom target terisi setelah Profil & Tujuan disimpan.' }) : h('div', { class: 'more-wrap' },
      h('button', { type: 'button', class: 'more-btn', onclick: () => { ui.showAll = !ui.showAll; renderNutrients(); } },
        h('span', { text: ui.showAll ? 'Sembunyikan Detail Target' : 'Lihat Detail Target' }),
        icon('chevronRight', 'ic-4 chev' + (ui.showAll ? ' rot-90' : ''))),
      ui.showAll && h('div', { class: 'detail-box' },
        detailRow('BMR (Mifflin-St Jeor)', fmt(t.bmr) + ' kkal', 't-white'),
        detailRow('TDEE (× ' + String(ACTIVITY[state.profile.activity].factor).replace('.', ',') + ')', fmt(t.tdee) + ' kkal', 'c-sky'),
        detailRow('Target Harian (' + GOALS[state.profile.goal].label + ')', fmt(t.kcal) + ' kkal', 'c-amber b'),
        detailRow('Protein (' + String(GOALS[state.profile.goal].proteinPerKg).replace('.', ',') + ' g × BB)', fmt(t.protein) + ' g · ' + tPct.protein + '%', 'c-purple'),
        detailRow('Karbohidrat (sisa kalori)', fmt(t.carbs) + ' g · ' + tPct.carbs + '%', 'c-sky'),
        detailRow('Lemak (25% kalori)', fmt(t.fat) + ' g · ' + tPct.fat + '%', 'c-fat'),
      ),
    ),
  ));
}
function detailRow(label, value, cls) {
  return h('div', { class: 'detail-row' }, h('span', { class: 't-400', text: label }), h('span', { class: 'mono ' + (cls || ''), text: value }));
}

// --- Checklist kebiasaan ---
function renderChecklist() {
  const log = getLog(ui.date);
  const habits = state.habits;
  const doneCount = habits.filter(hb => habitDone(log, hb)).length;
  const pct = habits.length ? Math.round(doneCount / habits.length * 100) : 0;

  const toggle = id => {
    const hb = habits.find(x => x.id === id);
    if (!hb) return;
    if (hb.type === 'water') { toggleWater(ui.date); return; } // centang = isi target; batal = kembali ke ml sebelumnya
    mutateLog(ui.date, l => { l.done[id] = !habitDone(l, hb); });
  };
  const checkBtn = (id, done, color, label) => h('button', { type: 'button', class: 'check-btn ' + color, 'aria-pressed': done ? 'true' : 'false', 'aria-label': (done ? 'Batalkan centang ' : 'Centang ') + label, onclick: () => toggle(id) },
    done ? icon('circleCheck', 'ic-5 check-filled') : icon('circle', 'ic-5 t-500'));

  const items = habits.map(hb => {
    const done = habitDone(log, hb);
    if (hb.type === 'water') {
      const w = log.water || 0;
      return h('div', { class: 'habit ' + (done ? 'habit-sky' : '') },
        h('div', { class: 'row-between' },
          h('div', { class: 'row gap-3' }, checkBtn(hb.id, done, 'c-sky', hb.label),
            h('div', null,
              h('h4', { class: 'habit-title' }, icon('droplets', 'ic-4 c-sky'), h('span', { text: 'Minum Air Cukup' })),
              h('p', { class: 'sub mono', text: fmt(w) + ' / ' + fmt(WATER_TARGET) + ' ml (' + Math.round(w / WATER_TARGET * 100) + '%)' }))),
          h('div', { class: 'row gap-1' },
            h('button', { type: 'button', class: 'water-btn', 'aria-label': 'Tambah 250 ml air', onclick: () => addWater(250), text: '+250ml' }),
            h('button', { type: 'button', class: 'water-btn', 'aria-label': 'Tambah 500 ml air', onclick: () => addWater(500), text: '+500ml' }))),
        h('div', { class: 'track-xs' }, h('div', { class: 'fill bg-sky', style: { width: Math.min(100, w / WATER_TARGET * 100) + '%' } })),
      );
    }
    if (hb.type === 'exercise') return exerciseHabit(hb, log, done);
    if (hb.type === 'sleep') {
      return h('div', { class: 'habit ' + (done ? 'habit-indigo' : '') },
        h('div', { class: 'row-between' },
          h('div', { class: 'row gap-3' }, checkBtn(hb.id, done, 'c-indigo', hb.label),
            h('div', null,
              h('h4', { class: 'habit-title' }, icon('moon', 'ic-4 c-indigo'), h('span', { text: 'Tidur Cukup (7 - 8 Jam)' })),
              h('p', { class: 'sub', text: 'Istirahat berkualitas untuk pemulihan otot & metabolisme' }))),
          h('button', { type: 'button', class: 'mark-btn' + (done ? ' on' : ''), 'aria-pressed': done ? 'true' : 'false', 'aria-label': (done ? 'Batalkan tanda ' : 'Tandai ') + hb.label, onclick: () => toggle(hb.id), text: done ? 'Tercapai' : 'Tandai' })),
      );
    }
    return h('div', { class: 'habit habit-row ' + (done ? 'habit-emerald' : '') },
      h('div', { class: 'row gap-3 min-w-0' }, checkBtn(hb.id, done, 'c-emerald', hb.label),
        h('span', { class: 'habit-label' + (done ? ' done' : ''), text: hb.label })),
      hb.type === 'custom' && h('button', { type: 'button', class: 'del-btn', title: 'Hapus kebiasaan', 'aria-label': 'Hapus kebiasaan ' + hb.label, onclick: () => deleteHabit(hb.id) }, icon('trash', 'ic-4')),
    );
  });

  let form = null;
  if (ui.addingHabit) {
    const input = h('input', { type: 'text', maxlength: String(MAX_NAME), placeholder: 'Tambah kebiasaan harian (misal: Minum multivitamin)...', class: 'input-sm flex-1', 'aria-label': 'Nama kebiasaan baru', value: ui.habitDraft || '' });
    input.addEventListener('input', () => { ui.habitDraft = input.value; });
    form = h('form', { class: 'habit-form', onsubmit: e => {
      e.preventDefault();
      const label = input.value.trim().slice(0, MAX_NAME);
      if (!label) return;
      state.habits.push({ id: uid('h'), label, type: 'custom' });
      ui.addingHabit = false;
      ui.habitDraft = '';
      commit();
    } }, input, h('button', { type: 'submit', class: 'btn-emerald', text: 'Tambah' }));
    // Fokus hanya saat form baru dibuka, bukan setiap render ulang
    if (ui.focusHabit) { ui.focusHabit = false; setTimeout(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }, 0); }
  }

  mount('checklistCard', h('div', { class: 'card' },
    h('div', { class: 'row-between mb-4' },
      h('div', null,
        h('div', { class: 'row gap-2 wrap' },
          h('h3', { class: 'card-title-lg', text: 'Checklist Kebiasaan Harian' }),
          h('span', { class: 'badge-emerald', text: doneCount + '/' + habits.length + ' Selesai' })),
        h('p', { class: 'sub', text: 'Bangun kebiasaan konsisten setiap hari untuk hasil optimal' })),
      h('button', { type: 'button', class: 'icon-btn-sm', title: 'Tambah kebiasaan baru', 'aria-label': 'Tambah kebiasaan baru', onclick: () => { ui.addingHabit = !ui.addingHabit; ui.focusHabit = ui.addingHabit; renderChecklist(); } }, icon('plus', 'ic-4'))),
    h('div', { class: 'track-md mb-5' }, h('div', { class: 'fill grad-emerald', style: { width: pct + '%' } })),
    h('div', { class: 'stack-3' }, items),
    form,
  ));
}

// Status "selesai" air diturunkan dari total ml (lihat habitDone), tidak disimpan di done.
function addWater(ml) {
  mutateLog(ui.date, l => { l.water = clamp((l.water || 0) + ml, 0, 6000); delete l.waterPrev; }); // input manual = nilai baru, lupakan ml sebelum centang
}

// --- Olahraga: pilih jenis + durasi, kkal = MET × berat × jam (perkiraan) ---
const exerciseChoices = () => EXERCISE_DB.filter(e => e.id !== 'lainnya');
const EX_MIN_MSG = 'Durasi harus antara ' + EX_MIN_MIN + ' dan ' + EX_MIN_MAX + ' menit.';

function exerciseHabit(hb, log, done) {
  const choices = exerciseChoices();
  // Tidak ada pilihan otomatis: placeholder sampai pengguna memilih sendiri
  if (ui.exType && !choices.some(e => e.id === ui.exType)) ui.exType = '';
  // Berat hanya dipakai bila profil sudah diisi; sebelum itu estimasi 0 kkal
  const weight = state.profileSet ? num(state.profile.weight, 0) : 0;
  const exs = log.exercises || [];
  const totalKcal = logExerciseKcal(log), totalMin = logExerciseMin(log);

  const sel = h('select', { class: 'input', 'aria-label': 'Jenis olahraga' },
    h('option', { value: '', text: '-- Pilih jenis olahraga --' }),
    choices.map(e => h('option', { value: e.id, text: e.name })));
  sel.value = ui.exType;
  const minInput = h('input', { type: 'number', min: String(EX_MIN_MIN), max: String(EX_MIN_MAX), step: '1', inputmode: 'numeric', class: 'input', value: ui.exMinDraft, placeholder: '0', 'aria-label': 'Durasi olahraga dalam menit (' + EX_MIN_MIN + '–' + EX_MIN_MAX + ')' });
  const preview = h('span', { class: 'ex-preview', 'aria-live': 'polite' });
  const minValid = () => { const m = num(minInput.value, NaN); return Number.isFinite(m) && m >= EX_MIN_MIN && m <= EX_MIN_MAX; };
  const updatePreview = () => {
    // Belum diisi → estimasi 0 kkal (bukan pesan galat)
    if (minInput.value.trim() !== '' && !minValid()) { preview.className = 'ex-preview err'; preview.replaceChildren(h('span', { text: EX_MIN_MSG })); return; }
    const kcal = sel.value && weight > 0 && minValid() ? calcExerciseKcal(sel.value, num(minInput.value, 0), weight) : 0;
    preview.className = 'ex-preview';
    preview.replaceChildren(h('span', { text: '≈ ' + fmt(kcal) }), h('span', { class: 'kcal-unit', text: 'kkal' }));
  };
  sel.addEventListener('change', () => { ui.exType = sel.value; updatePreview(); });
  minInput.addEventListener('input', () => { ui.exMinDraft = minInput.value; minInput.setCustomValidity(''); updatePreview(); });
  minInput.addEventListener('change', () => { minInput.setCustomValidity(minInput.value.trim() === '' || minValid() ? '' : EX_MIN_MSG); });

  const form = h('form', { class: 'ex-form', novalidate: true, 'aria-label': 'Catat olahraga', onsubmit: e => {
    e.preventDefault();
    if (!sel.value) { showToast('', 'Pilih jenis olahraga dulu.'); sel.focus(); return; }
    if (!state.profileSet) { showToast('', 'Isi berat badan di Profil & Tujuan dulu agar kalori olahraga bisa dihitung.', null, { label: 'Isi Profil', run: openProfileModal }); return; }
    if (minInput.value.trim() === '') { showToast('', 'Isi durasi olahraga (menit) dulu.'); minInput.focus(); return; }
    if (!minValid()) { minInput.setCustomValidity(EX_MIN_MSG); minInput.reportValidity(); return; }
    const ex = exerciseById(sel.value);
    if (!ex) return;
    const min = Math.round(num(minInput.value, 0));
    const entry = { id: uid('x'), type: ex.id, name: ex.name, min, kcal: calcExerciseKcal(ex.id, min, weight) };
    ui.exMinDraft = ''; ui.exType = ''; // form kembali kosong setelah ditambahkan
    mutateLog(ui.date, l => { if (!Array.isArray(l.exercises)) l.exercises = []; l.exercises.push(entry); });
  } },
    sel,
    h('label', { class: 'ex-min' }, minInput, h('span', { text: 'mnt' })),
    h('button', { type: 'submit', class: 'btn-grad ex-add', 'aria-label': 'Tambah olahraga' }, icon('plus', 'ic-4 sw-3'), h('span', { text: 'Tambah' })));
  updatePreview();

  const list = exs.length ? h('div', { class: 'ex-list' }, exs.map(x => h('div', { class: 'ex-item' },
    h('div', { class: 'min-w-0' }, h('span', { text: x.name }), h('small', { text: ' · ' + x.min + ' mnt' })),
    h('div', { class: 'row gap-2' },
      kcalText(x.kcal, 'food-kcal mono'),
      h('button', { type: 'button', class: 'del-btn', title: 'Hapus olahraga', 'aria-label': 'Hapus ' + x.name + ' ' + x.min + ' menit', onclick: () => deleteExercise(x.id) }, icon('trash', 'ic-4')))))) : null;

  return h('div', { class: 'habit ' + (done ? 'habit-orange' : '') },
    h('div', { class: 'row gap-3' },
      h('span', { class: 'check-btn c-orange', role: 'img', 'aria-label': hb.label + (done ? ': sudah tercatat' : ': belum tercatat') },
        done ? icon('circleCheck', 'ic-5 check-filled') : icon('circle', 'ic-5 t-500')),
      h('div', null,
        h('h4', { class: 'habit-title' }, icon('dumbbell', 'ic-4 c-orange'), h('span', { text: 'Aktivitas / Olahraga' })),
        h('p', { class: 'sub' }, exs.length
          ? [kcalText(totalKcal, 'mono'), ' terbakar (' + totalMin + ' mnt)']
          : 'Pilih jenis olahraga dan durasinya'))),
    form,
    h('div', { class: 'ex-meta' }, preview,
      h('span', { class: 'ex-caption', text: weight > 0 ? 'Estimasi MET × ' + fmt1(weight) + ' kg × durasi' : 'Estimasi MET × berat badan (isi profil) × durasi' })),
    list,
  );
}
function deleteExercise(id) {
  mutateLog(ui.date, l => { l.exercises = (l.exercises || []).filter(x => x.id !== id); });
}
function deleteHabit(id) {
  state.habits = state.habits.filter(x => x.id !== id);
  commit();
}

