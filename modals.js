/* Piringku — Modal
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting. */
'use strict';

/* ------------------------------------------------------------------
   12. MODAL
   ------------------------------------------------------------------ */
let activeModal = null;
let lastFocus = null;
let modalSeq = 0;
// Dijalankan sekali saat modal ditutup — dipakai mode Foto untuk mematikan kamera
let modalCleanup = null;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function openModal(content) {
  closeModal(true);
  lastFocus = focusKey(document.activeElement);
  const backdrop = h('div', { class: 'modal-backdrop', onmousedown: e => { if (e.target === backdrop) closeModal(); } }, content);
  // Judul dialog: aria-labelledby → h3 di header modal; .modal bisa difokus sebagai cadangan
  const title = content.querySelector('.modal-head h3');
  if (title) {
    if (!title.id) title.id = 'modalTitle-' + (++modalSeq);
    content.setAttribute('aria-labelledby', title.id);
    content.removeAttribute('aria-label');
  }
  content.setAttribute('tabindex', '-1');
  content.addEventListener('keydown', trapTab);
  $('modalRoot').replaceChildren(backdrop);
  document.body.classList.add('modal-open');
  setInert(true);
  activeModal = { el: backdrop, box: content };
  const first = content.querySelector('[data-autofocus]') || content.querySelector('textarea') || content.querySelector('.modal-body input, .modal-body select') || content.querySelector('button');
  setTimeout(() => { (first || content).focus(); }, 0);
}
function closeModal(silent) {
  if (!activeModal) return;
  if (modalCleanup) { const fn = modalCleanup; modalCleanup = null; try { fn(); } catch (_) { /* jangan halangi penutupan */ } }
  activeModal = null;
  $('modalRoot').replaceChildren();
  document.body.classList.remove('modal-open');
  setInert(false);
  if (silent === true) return; // modal lain langsung dibuka; fokus diatur olehnya
  // Tunggu render ulang, lalu cari lagi elemen asal (bisa sudah diganti oleh render())
  const key = lastFocus;
  setTimeout(() => { const el = findFocus(key); if (el && !activeModal) el.focus(); }, 0);
}
// Fokus tetap di dalam dialog: Tab dari elemen terakhir kembali ke pertama (dan sebaliknya)
function trapTab(e) {
  if (e.key !== 'Tab' || !activeModal) return;
  const box = activeModal.box;
  const items = Array.from(box.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null || el === document.activeElement);
  if (!items.length) { e.preventDefault(); box.focus(); return; }
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
// Semua anak <body> kecuali #modalRoot (header, main, nav + tombol tambah, toast, ...) dibuat inert
function setInert(on) {
  Array.from(document.body.children).forEach(el => {
    if (el.id === 'modalRoot' || el.tagName === 'SCRIPT') return;
    el.inert = on;
    if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');
  });
}
function focusKey(el) {
  if (!el || el === document.body) return null;
  return { el, id: el.id, label: el.getAttribute('aria-label'), text: (el.textContent || '').trim().slice(0, 60), tag: el.tagName };
}
function findFocus(k) {
  if (!k) return null;
  if (k.el.isConnected) return k.el;
  if (k.id && document.getElementById(k.id)) return document.getElementById(k.id);
  return Array.from(document.querySelectorAll(k.tag)).find(e => (k.label && e.getAttribute('aria-label') === k.label) || (!k.label && k.text && (e.textContent || '').trim().slice(0, 60) === k.text)) || null;
}
function modalHeader(iconName, iconCls, title, subtitle) {
  return h('div', { class: 'modal-head' },
    h('div', { class: 'row gap-2' },
      h('div', { class: 'modal-icon ' + iconCls }, icon(iconName, 'ic-4')),
      h('div', null, h('h3', { class: 'card-title-lg', text: title }), h('p', { class: 'sub', text: subtitle }))),
    h('button', { type: 'button', class: 'close-btn', 'aria-label': 'Tutup', onclick: closeModal }, icon('x', 'ic-4')),
  );
}

// --- Modal catat makanan: Saran Otomatis / Daftar Makanan / Foto + panel konfirmasi porsi ---
// Tidak ada lagi kolom "ketik kalimat": pengguna cukup memilih. Waktu makan
// dipilih otomatis dari jam, dan daftar saran disusun dari kebiasaan sendiri.
const CATALOG_PAGE = 60;
const FOOD_MODES = ['suggest', 'catalog', 'photo', 'manual'];
// Format kompresi foto yang bisa dipilih. WebP utama (cadangan otomatis JPEG), PNG lossless.
const PHOTO_FORMATS = [
  { id: 'image/webp', label: 'WebP (cadangan JPEG)' },
  { id: 'image/jpeg', label: 'JPEG (paling kompatibel)' },
  { id: 'image/png', label: 'PNG (tanpa kehilangan)' },
];

/* ALUR WAJIB 2 TAHAP (tanpa ML/AI):
   Tahap 1 — Upload / ambil foto makanan. Selama foto belum ada, daftar menu
             (Saran, Daftar, Manual) dan tombol simpan TERKUNCI.
   Tahap 2 — Setelah foto dikompresi (media.js) & pratinjau tampil, barulah
             pengguna sendiri memilih menu & porsinya. Foto terkompresi
             disimpan bersama setiap entri di sesi makan tersebut. */
const PHOTO_FIRST_MSG = 'Unggah atau ambil foto makananmu terlebih dahulu untuk memilih menu.';

function openFoodModal(meal, opts) {
  opts = opts || {};
  const fm = {
    // Selalu mulai di tahap foto; mode lain baru terbuka setelah ada foto
    meal: MEAL_IDS.includes(meal) ? meal : defaultMeal(), mode: 'photo', wantMode: FOOD_MODES.includes(opts.mode) ? opts.mode : 'suggest',
    picked: [], query: opts.query || '', cat: opts.cat || '', limit: CATALOG_PAGE,
    photo: null, photoBusy: false, photoError: null, camOn: false, camError: null,
    format: 'image/webp',
    // Draf isian manual (nama, porsi, gram, kalori & makro) — diisi pengguna dari foto yang diunggah
    draft: { name: '', serving: '', grams: '', kcal: '', p: '', c: '', f: '' },
  };
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Catat makanan' });
  const body = h('div', { class: 'modal-body' });
  const mealBar = h('div', { class: 'modal-bar' });

  const hasPhoto = () => !!(fm.photo && fm.photo.ok);
  function setMode(mode) {
    // Kunci keras: tanpa foto, hanya tahap foto yang boleh dibuka
    if (mode !== 'photo' && !hasPhoto()) { showToast('', PHOTO_FIRST_MSG); mode = 'photo'; }
    if (fm.mode === 'photo' && mode !== 'photo') shutCamera();
    fm.mode = mode;
    renderAll();
    setTimeout(() => {
      const el = body.querySelector(fm.mode === 'catalog' ? '.catalog-search' : fm.mode === 'photo' ? '.scan-actions button' : fm.mode === 'manual' ? '.manual-form input' : '.sugg-item');
      if (el) el.focus();
    }, 0);
  }

  function renderBar() {
    const mb = (id, label, ic) => {
      const locked = id !== 'photo' && !hasPhoto();
      return h('button', {
        type: 'button', class: 'mode-btn' + (fm.mode === id ? (id === 'suggest' ? ' on-amber' : ' on-white') : '') + (locked ? ' is-locked' : ''),
        'aria-pressed': fm.mode === id ? 'true' : 'false', 'aria-disabled': locked ? 'true' : null,
        title: locked ? PHOTO_FIRST_MSG : label, onclick: () => setMode(id),
      }, icon(locked ? 'lock' : ic, 'ic-3'), h('span', { text: label }));
    };
    mealBar.replaceChildren(
      h('div', { class: 'row-between mb-2' },
        h('span', { class: 'fs-12 t-400 medium', id: 'mealBarLabel', text: 'Waktu Makan:' }),
        h('div', { class: 'mode-toggle', role: 'group', 'aria-label': 'Cara mencatat' },
          mb('photo', 'Foto', 'camera'), mb('suggest', 'Saran', 'sparkles'), mb('catalog', 'Daftar', 'book'), mb('manual', 'Manual', 'edit'))),
      h('div', { class: 'grid-4', role: 'group', 'aria-labelledby': 'mealBarLabel' }, MEALS.map(m => h('button', { type: 'button', class: 'meal-btn' + (fm.meal === m.id ? ' active' : ''), 'aria-pressed': fm.meal === m.id ? 'true' : 'false', onclick: () => { fm.meal = m.id; renderAll(); }, text: m.label }))),
    );
  }

  // Satu ketukan = masuk panel konfirmasi. Makanan yang sama diketuk lagi → porsi +1.
  function pickFood(food, preset, source, addAll) {
    if (!hasPhoto()) { showToast('', PHOTO_FIRST_MSG); setMode('photo'); return; }
    // addAll ("Sama seperti kemarin"): porsi aslinya dijumlahkan, dan kadar gula berbeda jadi item sendiri
    const ex = fm.picked.find(x => x.foodId === food.id && (!addAll || (x.sugarMod || null) === (preset.sugarMod || null)));
    if (ex) {
      const add = addAll ? factorOf(food, preset.mode, preset.amount) : 1;
      ex.amount = r1(ex.amount + (ex.mode === 'gram' ? add * food.grams : add));
      delete ex.raw;
    } else {
      fm.picked.push({ foodId: food.id, mode: preset ? preset.mode : 'unit', amount: preset ? preset.amount : 1, sugarMod: preset ? preset.sugarMod : null, source: source || 'catalog', notes: [], key: uid('p') });
    }
    renderBody();
    showToast('', displayName(food, preset ? preset.sugarMod : null) + ' ditambahkan');
  }

  // Rentang jumlah yang sah. it.raw = ketikan terakhir yang TIDAK sah (selama ada, item belum boleh disimpan)
  const amountBounds = it => { const g = findFood(it.foodId).grams; return it.mode === 'gram' ? [FACTOR_MIN * g, FACTOR_MAX * g] : [FACTOR_MIN, FACTOR_MAX]; };
  function amountError(it) {
    if (it.manual) return '';
    const [lo, hi] = amountBounds(it);
    const v = it.raw == null ? it.amount : NaN;
    return v >= lo && v <= hi ? '' : 'Jumlah harus antara ' + fmt1(lo) + ' dan ' + fmt1(hi) + (it.mode === 'gram' ? ' g.' : ' ' + findFood(it.foodId).unit + '.');
  }

  function confirmSave() {
    if (!fm.picked.length) return;
    const bad = fm.picked.find(amountError);
    if (bad) {
      showToast('', displayName(findFood(bad.foodId), bad.sugarMod) + ': ' + amountError(bad) + ' Perbaiki dulu sebelum menyimpan.');
      const el = body.querySelector('[aria-describedby="amtErr-' + bad.key + '"]');
      if (el) el.focus();
      return;
    }
    // Tanpa foto tidak ada yang disimpan (alur foto wajib)
    if (!hasPhoto()) { showToast('', PHOTO_FIRST_MSG); setMode('photo'); return; }
    const time = ui.date === todayKey() ? new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':') : '';
    const saved = savePhotoResult(fm.photo, ui.date);
    if (!saved.ok) {
      // Foto gagal disimpan (penyimpanan penuh) → catatan juga ditahan, supaya
      // tidak ada sesi makan tanpa foto.
      showToast('', saved.error.replace(' Catatan makanannya tetap tersimpan.', '') + ' Hapus foto lama di "Data, Foto & Keamanan" lalu coba lagi.');
      return;
    }
    const photoId = saved.id;
    const entries = fm.picked.map(it => {
      // Menu dipilih/diisi MANUAL oleh pengguna berdasarkan foto (tanpa ML/AI)
      const e = it.manual
        ? { id: uid('f'), meal: fm.meal, name: it.name, serving: it.serving, kcal: it.kcal, p: it.p, c: it.c, f: it.f, time, at: Date.now() }
        : buildEntry(fm.meal, it, time);
      // Semua entri berasal dari foto; foto terkompresi ditautkan ke setiap entri
      e.origin = 'photo';
      e.photo = photoId;
      return e;
    });
    const meal = fm.meal;
    closeModal();
    mutateLog(ui.date, log => { log.foods.push(...entries); });
    // Struk TIDAK langsung dicetak: pengguna memilih sendiri kapan mencetak
    showToast('', entries.length + ' item tersimpan ke ' + mealLabel(meal) + '. ' + (saved.removed ? saved.removed + ' foto terlama dihapus karena penyimpanan penuh. ' : ''), null, { label: 'Cetak Struk', run: () => openPrintModal(meal, ui.date) });
  }

  function removeItem(it) { fm.picked = fm.picked.filter(x => x !== it); renderBody(); }

  // Kartu konfirmasi untuk menu yang diisi manual
  function manualCard(it) {
    return h('div', { class: 'parsed-card' },
      h('div', { class: 'row-between gap-2' },
        h('div', { class: 'row gap-2 min-w-0' }, h('span', { class: 'food-emoji sm', text: foodIcon(it.name) }),
          h('div', { class: 'min-w-0' }, h('div', { class: 'parsed-name', text: it.name }),
            h('div', { class: 'fs-10 t-500 truncate', text: 'input manual · ' + it.serving }))),
        h('button', { type: 'button', class: 'x-btn', 'aria-label': 'Hapus item ' + it.name, onclick: () => removeItem(it) }, icon('x', 'ic-4'))),
      h('div', { class: 'parsed-nutri' }, h('span', { class: 'mono b t-white', text: fmt(it.kcal) + ' kkal' }),
        h('span', { class: 'row gap-2 fs-11' }, h('span', { class: 'mono c-amber', text: 'L ' + fmt1(it.f) + 'g' }), h('span', { class: 'mono c-sky', text: 'K ' + fmt1(it.c) + 'g' }), h('span', { class: 'mono c-purple', text: 'P ' + fmt1(it.p) + 'g' }))));
  }

  function itemCard(it) {
    if (it.manual) return manualCard(it);
    const food = findFood(it.foodId);
    const kcalEl = h('span', { class: 'mono b t-white' });
    const fEl = h('span', { class: 'mono c-amber' }), cEl = h('span', { class: 'mono c-sky' }), pEl = h('span', { class: 'mono c-purple' });
    const nameEl = h('div', { class: 'parsed-name' });
    const refresh = () => {
      const n = computeNutrition(food, it.mode, it.amount, it.sugarMod);
      nameEl.textContent = displayName(food, it.sugarMod);
      updateTotal();
      // Jumlah tidak sah → jangan tampilkan angka gizi yang tidak akan disimpan
      if (amountError(it)) { kcalEl.textContent = '— kkal'; fEl.textContent = 'L —'; cEl.textContent = 'K —'; pEl.textContent = 'P —'; return; }
      kcalEl.textContent = fmt(n.kcal) + ' kkal';
      fEl.textContent = 'L ' + fmt1(n.f) + 'g'; cEl.textContent = 'K ' + fmt1(n.c) + 'g'; pEl.textContent = 'P ' + fmt1(n.p) + 'g';
    };
    const errId = 'amtErr-' + it.key;
    const errEl = h('p', { class: 'fs-11 c-rose', id: errId, 'aria-live': 'polite' });
    const amountInput = h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', class: 'edit-input mono', value: it.raw == null ? String(r1(it.amount)) : it.raw, 'aria-label': 'Jumlah ' + food.name, 'aria-describedby': errId });
    const setErr = msg => { amountInput.setCustomValidity(msg); errEl.textContent = msg; amountInput.setAttribute('aria-invalid', msg ? 'true' : 'false'); };
    amountInput.addEventListener('input', () => {
      const v = num(amountInput.value, NaN); const [lo, hi] = amountBounds(it);
      if (v >= lo && v <= hi) { it.amount = v; delete it.raw; setErr(''); } else it.raw = amountInput.value;
      refresh();
    });
    // Pesan baru muncul setelah selesai mengetik, supaya "0" pada "0,5" tidak langsung dianggap salah
    amountInput.addEventListener('change', () => setErr(amountError(it)));
    const unitSel = h('select', { class: 'edit-input', 'aria-label': 'Satuan ' + food.name },
      h('option', { value: 'unit', text: food.unit + ' (' + fmt(food.grams) + ' g)' }), h('option', { value: 'gram', text: 'gram' }));
    unitSel.value = it.mode;
    unitSel.addEventListener('change', () => {
      const factor = factorOf(food, it.mode, it.amount);
      delete it.raw;
      it.mode = unitSel.value;
      it.amount = it.mode === 'gram' ? Math.round(factor * food.grams) : r1(factor);
      amountInput.value = String(it.amount);
      setErr(''); refresh();
    });
    // Minuman bergula: pilih kadar gula tanpa perlu mengetik "tanpa gula"
    const sugarSel = food.sugar ? h('select', { class: 'edit-input', 'aria-label': 'Gula ' + food.name },
      h('option', { value: '', text: 'gula biasa' }), h('option', { value: 'less', text: 'sedikit gula' }), h('option', { value: 'none', text: 'tanpa gula' })) : null;
    if (sugarSel) { sugarSel.value = it.sugarMod || ''; sugarSel.addEventListener('change', () => { it.sugarMod = sugarSel.value || null; refresh(); }); }
    const card = h('div', { class: 'parsed-card' },
      h('div', { class: 'row-between gap-2' },
        h('div', { class: 'row gap-2 min-w-0' }, h('span', { class: 'food-emoji sm', text: foodIcon(food.name) }),
          h('div', { class: 'min-w-0' }, nameEl,
            h('div', { class: 'fs-10 t-500 truncate', text: (it.source === 'suggest' ? 'saran otomatis' : 'dari Daftar Makanan') + ' · estimasi' }))),
        h('button', { type: 'button', class: 'x-btn', 'aria-label': 'Hapus item ' + food.name, onclick: () => removeItem(it) }, icon('x', 'ic-4'))),
      h('div', { class: 'parsed-grid' + (sugarSel ? ' three' : '') },
        h('label', null, h('span', { class: 'fs-10 t-400 block', text: 'Jumlah' }), amountInput),
        h('label', null, h('span', { class: 'fs-10 t-400 block', text: 'Satuan' }), unitSel),
        sugarSel && h('label', null, h('span', { class: 'fs-10 t-400 block', text: 'Gula' }), sugarSel)),
      errEl,
      h('div', { class: 'parsed-nutri' }, kcalEl, h('span', { class: 'row gap-2 fs-11' }, fEl, cEl, pEl)),
    );
    refresh();
    setErr(amountError(it));
    return card;
  }

  const totalEl = h('span', { class: 'mono fs-12 b t-white' });
  function updateTotal() {
    const total = fm.picked.reduce((a, it) => a + (it.manual ? it.kcal : computeNutrition(findFood(it.foodId), it.mode, it.amount, it.sugarMod).kcal), 0);
    totalEl.textContent = fm.picked.some(amountError) ? 'Total: —' : 'Total: ' + fmt(total) + ' kkal';
  }

  function renderResults() {
    if (!fm.picked.length || !hasPhoto()) return null;
    const res = h('div', { class: 'results' },
      h('div', { class: 'row-between' },
        h('span', { class: 'fs-12 b c-amber2', text: 'Konfirmasi Porsi (' + fm.picked.length + ' item)' }),
        totalEl),
      h('div', { class: 'stack-2' }, fm.picked.map(itemCard)),
      fm.photo && h('div', { class: 'row gap-2 fs-10 t-500' },
        h('img', { class: 'food-thumb sm', src: fm.photo.dataUrl, alt: '' }),
        h('span', { text: '📷 Foto ini ikut disimpan dan tampil di struk ' + mealLabel(fm.meal) + '.' })),
      h('button', { type: 'button', class: 'btn-green btn-block', onclick: confirmSave }, icon('check', 'ic-4 sw-3'), h('span', { text: 'Simpan ke ' + mealLabel(fm.meal) })));
    updateTotal();
    return res;
  }

  // --- Saran otomatis (pengganti ketik kalimat) ---
  function yesterdayItems() {
    const y = state.logs[addDays(ui.date, -1)];
    if (!y) return [];
    return y.foods.filter(f => f.meal === fm.meal).map(f => {
      const id = foodIdOf(f);
      return id ? { food: findFood(id), mode: f.fid ? f.mode || 'unit' : 'unit', amount: f.fid ? f.amt : 1, sugarMod: f.sug || null } : null;
    }).filter(Boolean);
  }
  function suggestList(limit) {
    const sugg = suggestFoods(fm.meal, limit || 8, ui.date);
    return h('ul', { class: 'sugg-list' }, sugg.map(s => {
      const n = computeNutrition(s.food, s.mode, s.amount, s.sugarMod);
      const inTray = fm.picked.find(x => x.foodId === s.food.id);
      return h('li', null, h('button', { type: 'button', class: 'sugg-item' + (inTray ? ' on' : ''), onclick: () => pickFood(s.food, s, 'suggest') },
        h('span', { class: 'food-emoji sm', text: foodIcon(s.food.name) }),
        h('span', { class: 'sugg-main' },
          h('span', { class: 'sugg-name' }, displayName(s.food, s.sugarMod), s.fromHistory ? h('span', { class: 'sugg-tag', text: 'sering' }) : null),
          h('span', { class: 'sugg-meta mono', text: servingText(s.food, s.mode, s.amount) + ' · ' + fmt(n.kcal) + ' kkal' })),
        h('span', { class: 'sugg-add', 'aria-hidden': 'true' }, inTray ? h('span', { class: 'mono fs-11', text: '×' + fmt1(inTray.mode === 'gram' ? inTray.amount / s.food.grams : inTray.amount) }) : icon('plus', 'ic-4 sw-3'))));
    }));
  }
  function photoStrip() {
    return fm.photo && h('div', { class: 'row gap-2 fs-11 t-400 photo-strip' },
      h('img', { class: 'food-thumb', src: fm.photo.dataUrl, alt: 'Foto makanan' }),
      h('span', { text: 'Pilih menu sesuai foto ini.' }),
      h('button', { type: 'button', class: 'link-amber', onclick: () => setMode('photo'), text: 'Ganti foto' }));
  }
  function renderSuggestMode() {
    const yest = yesterdayItems();
    const hasHist = Object.keys(state.logs).some(k => state.logs[k].foods.length);
    return [
      photoStrip(),
      h('div', { class: 'row-between' },
        h('span', { class: 'fs-12 t-300 b', text: 'Saran untuk ' + mealLabel(fm.meal) }),
        yest.length ? h('button', { type: 'button', class: 'chip', onclick: () => yest.forEach(x => pickFood(x.food, x, 'suggest', true)) }, icon('refresh', 'ic-3'), h('span', { text: 'Sama seperti kemarin (' + yest.length + ')' })) : null),
      h('p', { class: 'fs-10 t-500', text: hasHist ? 'Disusun dari yang paling sering kamu makan di waktu ini; porsi terakhirmu sudah terisi.' : 'Belum ada riwayat, jadi ini menu umum. Saran akan menyesuaikan kebiasaanmu.' }),
      suggestList(8),
      h('button', { type: 'button', class: 'link-amber', onclick: () => setMode('catalog'), text: 'Tidak ada di saran? Cari di Daftar Makanan' }),
      renderResults(),
    ];
  }

  // --- Daftar Makanan (katalog) ---
  let searchTimer = null;
  function renderCatalogMode() {
    const listEl = h('ul', { class: 'catalog-list', 'aria-label': 'Hasil pencarian makanan' });
    const countEl = h('p', { class: 'fs-11 t-400', 'aria-live': 'polite' });
    const search = h('input', { type: 'search', class: 'catalog-search', placeholder: 'Cari nama makanan, mis. "rendang"', 'aria-label': 'Cari di Daftar Makanan', autocomplete: 'off', value: fm.query });
    const chipWrap = h('div', { class: 'catalog-chips', role: 'group', 'aria-label': 'Kategori' });
    const moreBtn = h('button', { type: 'button', class: 'more-btn', onclick: () => { fm.limit += CATALOG_PAGE; fill(); }, text: 'Tampilkan lebih banyak' });
    const fill = () => {
      const res = searchFoods(fm.query, fm.cat || undefined);
      const shown = res.slice(0, fm.limit);
      listEl.replaceChildren(...shown.map(f => h('li', null,
        h('button', { type: 'button', class: 'catalog-item', 'aria-label': f.name + ', ' + fmt(f.kcal) + ' kkal. Tambahkan', onclick: () => pickFood(f, null, 'catalog') },
          h('span', { class: 'catalog-name', text: f.name }),
          h('span', { class: 'catalog-meta', text: servingText(f, 'unit', 1) + ' (' + fmt(f.grams) + ' g) · P ' + fmt1(f.p) + ' · K ' + fmt1(f.c) + ' · L ' + fmt1(f.f) + ' g' }),
          h('span', { class: 'catalog-kcal' }, fmt(f.kcal), h('span', { class: 'kcal-unit', text: 'kkal' }))))));
      if (!res.length) listEl.replaceChildren(h('li', { class: 'empty', text: 'Tidak ada makanan yang cocok.' }));
      countEl.textContent = res.length ? shown.length + ' dari ' + res.length + ' makanan · ketuk untuk menambah' : '';
      moreBtn.hidden = shown.length >= res.length;
    };
    const renderChips = () => chipWrap.replaceChildren(
      ...[{ id: '', label: 'Semua' }].concat(FOOD_CATEGORIES).map(c => h('button', { type: 'button', class: 'chip', 'aria-pressed': fm.cat === c.id ? 'true' : 'false', onclick: () => { fm.cat = c.id; fm.limit = CATALOG_PAGE; renderChips(); fill(); }, text: c.label })));
    search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { fm.query = search.value.slice(0, 60); fm.limit = CATALOG_PAGE; fill(); }, 150); });
    search.addEventListener('keydown', e => { if (e.key === 'Escape' && search.value) { e.preventDefault(); search.value = ''; fm.query = ''; fill(); } });
    renderChips(); fill();
    // Item terpilih ditaruh di atas supaya tidak tenggelam di bawah daftar panjang
    return [photoStrip(), renderResults(), h('div', { class: 'catalog' }, search, chipWrap, countEl, listEl, moreBtn)];
  }

  /* ---------- Mode Foto: AKUISISI (kamera/galeri) → KOMPRESI (Canvas) ----------
     Foto hanya ditempel ke catatan & struk. Tidak ada pengenalan lewat
     layanan luar, jadi tidak ada data yang meninggalkan perangkat. */
  const videoEl = h('video', { class: 'scan-video', playsinline: true, muted: true, 'aria-label': 'Pratinjau kamera' });
  function shutCamera() { if (fm.camOn) { stopCamera(); fm.camOn = false; } }
  async function openCam() {
    fm.camError = null;
    try { await startCamera(videoEl); fm.camOn = true; modalCleanup = shutCamera; } catch (e) { fm.camOn = false; fm.camError = e.message; }
    renderBody();
  }
  async function processFile(file) {
    fm.photoBusy = true; fm.photoError = null; renderBody();
    const res = await compressImageFile(file, { preset: state.settings.photos.preset, format: fm.format });
    fm.photoBusy = false;
    if (!res.ok) { fm.photo = null; fm.photoError = res.error; renderBody(); return; }
    fm.photo = res;
    recordCompression(res); save();
    // Tombol Saran / Daftar / Manual kini terbuka. Bila modal dibuka dari
    // "Daftar Makanan" atau mode manual, langsung lanjut ke mode itu.
    if (fm.wantMode === 'catalog' || fm.wantMode === 'manual') { shutCamera(); fm.mode = fm.wantMode; fm.wantMode = null; }
    renderAll();
    showToast('', 'Foto siap. Sekarang pilih menu yang ada di foto.');
  }
  // Ringkasan kompresi HANYA di menu upload ini (ukuran asli, sesudah
  // kompresi + penghematan, format). Kompresi berjalan otomatis di media.js
  // dan TIDAK pernah dicetak di struk.
  function compressionPanel(p) {
    const rows = [
      ['Ukuran asli (sebelum kompresi)', p.originalSize],
      ['Ukuran setelah kompresi', p.compressedSize + (p.savedPct > 0 ? ' (hemat ' + fmt1(p.savedPct) + '%)' : '')],
      ['Format kompresi', p.compressionFormat],
    ];
    return h('div', { class: 'comp-panel' },
      h('div', { class: 'row-between' },
        h('span', { class: 'fs-11 b', text: 'Info kompresi foto' }),
        h('span', { class: 'badge-emerald', text: p.compressed ? 'berhasil' : 'EXIF dibuang' })),
      h('dl', { class: 'comp-rows' }, rows.map(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: v })])));
  }
  /* Alur foto (TANPA ML/AI, tidak ada deteksi otomatis):
     1. Ambil / unggah foto menu  →  2. Kompresi Canvas + pratinjau
     3. Pengguna SENDIRI memilih jenis makanan dari database ATAU mengisi manual
     4. Simpan → foto tampil di struk (tanpa metadata kompresi) */
  function stepBar(active) {
    const steps = ['Foto menu', 'Pilih / isi menu', 'Simpan & cetak'];
    return h('ol', { class: 'flow-steps', 'aria-label': 'Langkah mencatat' }, steps.map((t, i) =>
      h('li', { class: 'flow-step' + (i + 1 < active ? ' done' : i + 1 === active ? ' on' : '') },
        h('span', { class: 'flow-num mono', text: String(i + 1) }), h('span', { text: t }))));
  }
  function formatPicker() {
    const sel = h('select', { class: 'input-xs', 'aria-label': 'Format kompresi foto' },
      PHOTO_FORMATS.map(f => h('option', { value: f.id, text: f.label })));
    sel.value = fm.format;
    sel.addEventListener('change', () => { fm.format = sel.value; });
    return h('label', { class: 'row gap-2 fs-11 t-400 wrap' }, h('span', { text: 'Format kompresi:' }), sel);
  }
  function renderPhotoMode() {
    const sup = supportsLiveCamera();
    const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', 'aria-label': 'Unggah foto makanan dari galeri atau file' });
    fileInput.addEventListener('change', () => { const f = fileInput.files && fileInput.files[0]; if (f) processFile(f); fileInput.value = ''; });
    const actions = h('div', { class: 'scan-actions' },
      sup && !fm.camOn && h('button', { type: 'button', class: 'btn-grad', onclick: openCam }, icon('camera', 'ic-4'), h('span', { text: 'Buka Kamera' })),
      fm.camOn && h('button', { type: 'button', class: 'btn-green', onclick: async () => {
        try { const f = await captureFrame(videoEl); shutCamera(); processFile(f); } catch (e) { fm.camError = e.message; renderBody(); }
      } }, icon('camera', 'ic-4'), h('span', { text: 'Jepret' })),
      fm.camOn && h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => { shutCamera(); renderBody(); }, text: 'Tutup kamera' }),
      h('button', { type: 'button', class: 'btn-orange', onclick: () => fileInput.click() }, icon('image', 'ic-4'), h('span', { text: fm.photo ? 'Ganti Foto' : 'Unggah Foto' })),
      fileInput);
    return [
      stepBar(fm.picked.length ? 3 : fm.photo ? 2 : 1),
      h('p', { class: 'fs-11 t-400 scan-intro', text: fm.photo
        ? 'Tahap 2: pilih sendiri makanan yang ada di foto — tidak ada deteksi otomatis.'
        : 'Tahap 1: ' + PHOTO_FIRST_MSG + (sup ? '' : ' (Kamera langsung butuh http://localhost atau https; pakai tombol "Unggah Foto" untuk memilih foto dari galeri atau file.)') }),
      !fm.photo && formatPicker(),
      fm.camError && h('div', { class: 'error-box', role: 'alert', text: fm.camError }),
      fm.camOn && h('div', { class: 'scan-cam' }, videoEl),
      actions,
      fm.photoBusy && h('div', { class: 'scan-note' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', { class: 'fs-11', text: 'Mengompresi foto…' })),
      fm.photoError && h('div', { class: 'error-box', role: 'alert', text: fm.photoError }),
      fm.photo && h('figure', { class: 'scan-preview' }, h('img', { src: fm.photo.dataUrl, alt: 'Pratinjau foto makanan', class: 'scan-img' })),
      fm.photo && compressionPanel(fm.photo),
      !fm.photo && !fm.photoBusy && lockedPanel(),
      fm.photo && h('span', { class: 'fs-12 t-300 b', text: 'Makanan apa di foto ini? Pilih sendiri:' }),
      fm.photo && suggestList(6),
      fm.photo && h('div', { class: 'row gap-2 wrap' },
        h('button', { type: 'button', class: 'chip', onclick: () => setMode('catalog') }, icon('book', 'ic-3'), h('span', { text: 'Cari di Daftar Makanan' })),
        h('button', { type: 'button', class: 'chip', onclick: () => setMode('manual') }, icon('edit', 'ic-3'), h('span', { text: 'Isi manual (nama, porsi, kalori, makro)' }))),
      renderResults(),
    ];
  }

  /* ---------- Input manual: nama, porsi/gramasi, kalori & makro ---------- */
  function manualForm() {
    const d = fm.draft;
    const errEl = h('p', { class: 'fs-11 c-rose', 'aria-live': 'polite' });
    const field = (key, label, attrs) => {
      const el = h('input', Object.assign({ class: 'input-sm', value: d[key], 'aria-label': label }, attrs));
      el.addEventListener('input', () => { d[key] = el.value; });
      return h('label', { class: 'manual-field' }, h('span', { class: 'fs-10 t-400 block mb-1', text: label }), el);
    };
    const numAttrs = (max, ph) => ({ type: 'number', min: '0', max: String(max), step: 'any', inputmode: 'decimal', placeholder: ph });
    return h('form', { class: 'manual-form', novalidate: true, onsubmit: e => {
      e.preventDefault();
      const name = String(d.name || '').trim().slice(0, 60);
      const kcal = num(d.kcal, NaN), grams = num(d.grams, NaN);
      const mac = k => num(d[k], 0); // kosong = 0
      if (!name) { errEl.textContent = 'Nama makanan wajib diisi.'; return; }
      if (!Number.isFinite(kcal) || kcal < 0 || kcal > 5000) { errEl.textContent = 'Kalori wajib diisi (0–5.000 kkal).'; return; }
      if (d.grams !== '' && (!Number.isFinite(grams) || grams < 1 || grams > 5000)) { errEl.textContent = 'Gramasi harus 1–5.000 g.'; return; }
      const badMac = [['p', 'Protein'], ['c', 'Karbo'], ['f', 'Lemak']].find(([k]) => mac(k) < 0 || mac(k) > 500);
      if (badMac) { errEl.textContent = badMac[1] + ' harus 0–500 g.'; return; }
      const porsi = String(d.serving || '').trim().slice(0, 24) || '1 porsi';
      const serving = (Number.isFinite(grams) && grams > 0 ? porsi + ' (' + fmt1(grams) + ' g)' : porsi).slice(0, 40);
      if (!hasPhoto()) { errEl.textContent = PHOTO_FIRST_MSG; return; }
      fm.picked.push({ manual: true, key: uid('m'), name, serving, kcal: Math.round(kcal), p: r1(mac('p')), c: r1(mac('c')), f: r1(mac('f')) });
      fm.draft = { name: '', serving: '', grams: '', kcal: '', p: '', c: '', f: '' };
      showToast('', name + ' ditambahkan');
      renderBody();
    } },
      h('div', { class: 'manual-grid' },
        field('name', 'Nama makanan *', { type: 'text', maxlength: '60', placeholder: 'mis. Nasi campur', autocomplete: 'off' }),
        field('serving', 'Porsi', { type: 'text', maxlength: '24', placeholder: 'mis. 1 piring' }),
        field('grams', 'Gramasi (g)', numAttrs(5000, 'opsional')),
        field('kcal', 'Kalori (kkal) *', numAttrs(5000, 'mis. 450')),
        field('p', 'Protein (g)', numAttrs(500, '0')),
        field('c', 'Karbo (g)', numAttrs(500, '0')),
        field('f', 'Lemak (g)', numAttrs(500, '0'))),
      errEl,
      h('button', { type: 'submit', class: 'btn-emerald btn-block' }, icon('plus', 'ic-4 sw-3'), h('span', { text: 'Tambahkan ke daftar' })));
  }
  function renderManualMode() {
    return [
      stepBar(fm.picked.length ? 3 : 2),
      h('p', { class: 'fs-11 t-400', text: 'Isi sendiri menu sesuai foto/makananmu. Nilai gizi yang kamu isi dipakai apa adanya (estimasi).' }),
      fm.photo && h('figure', { class: 'scan-preview sm' }, h('img', { src: fm.photo.dataUrl, alt: 'Foto makanan yang diunggah', class: 'scan-img' })),
      manualForm(),
      renderResults(),
    ];
  }

  // Panel terkunci: ditampilkan di tempat daftar menu selama foto belum ada
  function lockedPanel() {
    return h('div', { class: 'photo-lock', role: 'note' },
      h('span', { class: 'photo-lock-icon', 'aria-hidden': 'true' }, icon('lock', 'ic-5')),
      h('p', { class: 'fs-12 b', text: PHOTO_FIRST_MSG }),
      h('p', { class: 'fs-11 t-400', text: 'Daftar menu, input porsi, dan tombol simpan akan terbuka setelah foto berhasil diunggah.' }));
  }
  function renderBody() {
    if (fm.mode !== 'photo' && !hasPhoto()) fm.mode = 'photo';
    const parts = fm.mode === 'catalog' ? renderCatalogMode() : fm.mode === 'photo' ? renderPhotoMode() : fm.mode === 'manual' ? renderManualMode() : renderSuggestMode();
    body.replaceChildren(...parts.filter(Boolean));
  }
  function renderAll() { renderBar(); renderBody(); }

  box.append(modalHeader('sparkles', 'bg-amber-soft c-amber', 'Catat Makanan', 'Wajib foto makanan dulu, lalu pilih menunya sendiri'), mealBar, body);
  renderAll();
  openModal(box);
}

// --- Modal profil & tujuan ---
// Pilihan tema: Terang / Gelap / Sistem (langsung diterapkan & disimpan)
function themeSwitch() {
  const opts = [['light', 'Terang'], ['dark', 'Gelap'], ['system', 'Sistem']];
  const wrap = h('div', { class: 'theme-switch', role: 'group', 'aria-label': 'Tema tampilan' });
  const paint = () => wrap.replaceChildren(...opts.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': (state.theme || 'system') === id ? 'true' : 'false', onclick: () => { setTheme(id); paint(); onThemeChanged(); wrap.querySelector('[aria-pressed="true"]').focus(); }, text: label })));
  paint();
  return wrap;
}

function openProfileModal() {
  // Profil kosong (pertama kali) → semua isian kosong; tidak ada angka bawaan:
  // goal null (tidak ada kartu tujuan aktif), jenis kelamin "-- Pilih --",
  // usia/berat/tinggi kosong, aktivitas "-- Pilih tingkat aktivitas --",
  // BMR/TDEE/Target/Makro menampilkan "—" sampai semua isian diisi.
  const p = state.profileSet ? { ...state.profile } : { ...EMPTY_PROFILE };
  // Mode awal: semua isian kosong, tidak ada angka contoh. Target baru
  // dihitung setelah semua isian diisi pengguna sendiri.
  const fresh = !state.profileSet;
  const filled = { gender: !fresh, age: !fresh, weight: !fresh, height: !fresh, activity: !fresh, goal: !fresh };
  const allFilled = () => Object.values(filled).every(Boolean);
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Profil dan tujuan' });

  const bmrEl = h('span', { class: 'mono fs-14 b t-200' }), tdeeEl = h('span', { class: 'mono fs-14 b c-sky' }), kcalEl = h('span', { class: 'mono fs-14 black c-amber' });
  const pG = h('span', { class: 'fs-14 mono b t-white' }), cG = h('span', { class: 'fs-14 mono b t-white' }), fG = h('span', { class: 'fs-14 mono b t-white' });
  const pP = h('span', { class: 'fs-10 t-400 block mono' }), cP = h('span', { class: 'fs-10 t-400 block mono' }), fP = h('span', { class: 'fs-10 t-400 block mono' });
  const descEl = h('p', { class: 'fs-11 c-amber mt-2' });
  const minNote = h('p', { class: 'fs-10 t-500 mt-1' });

  const update = () => {
    goalBtns.forEach(b => b.classList.toggle('active', filled.goal && b.dataset.goal === p.goal));
    if (!allFilled()) {
      [bmrEl, tdeeEl, kcalEl, pG, cG, fG].forEach(el => { el.textContent = '—'; });
      [pP, cP, fP].forEach(el => { el.textContent = ''; });
      descEl.textContent = filled.goal ? GOALS[p.goal].desc : '';
      minNote.textContent = 'Lengkapi semua isian untuk menghitung target.';
      return;
    }
    const sp = sanitizeProfile(p);
    const t = calcTargets(sp);
    const tp = targetPercents(t);
    bmrEl.textContent = fmt(t.bmr) + ' kkal';
    tdeeEl.textContent = fmt(t.tdee) + ' kkal';
    kcalEl.textContent = fmt(t.kcal) + ' kkal';
    pG.textContent = fmt(t.protein) + 'g'; cG.textContent = fmt(t.carbs) + 'g'; fG.textContent = fmt(t.fat) + 'g';
    pP.textContent = '(' + tp.protein + '%)'; cP.textContent = '(' + tp.carbs + '%)'; fP.textContent = '(' + tp.fat + '%)';
    descEl.textContent = GOALS[sp.goal].desc;
    minNote.textContent = t.kcal === t.minKcal && t.tdee + GOALS[sp.goal].delta < t.minKcal ? 'Target dibatasi minimal ' + fmt(t.minKcal) + ' kkal.' : '';
    if (t.proteinCapped) minNote.textContent += (minNote.textContent ? ' ' : '') + 'Protein dibatasi ' + fmt(t.protein) + ' g agar muat dalam target kalori (karbo ' + fmt(t.carbs) + ' g).';
  };

  const goalBtns = Object.keys(GOALS).map(g => {
    const G = GOALS[g];
    const b = h('button', { type: 'button', class: 'goal-btn', onclick: () => { p.goal = g; filled.goal = true; update(); } },
      h('span', { class: 'goal-btn-title', text: G.icon + ' ' + G.label }),
      h('span', { class: 'fs-10 t-400 block mt-05', text: (G.delta > 0 ? '+' : G.delta < 0 ? '−' : '±') + Math.abs(G.delta) + ' kkal' }));
    b.dataset.goal = g;
    return b;
  });

  // Nilai di luar rentang tidak diubah diam-diam: isian dibiarkan, diberi pesan, dan belum bisa disimpan
  const numErrs = {};
  const numErrEl = h('p', { class: 'fs-11 c-rose mt-1', id: 'profileNumErr', role: 'alert' });
  const numInput = (key, min, max, step, label, ph) => {
    const setErr = (el, msg) => { numErrs[key] = msg; el.setAttribute('aria-invalid', msg ? 'true' : 'false'); numErrEl.textContent = Object.values(numErrs).filter(Boolean).join(' '); };
    const el = h('input', { type: 'number', min: String(min), max: String(max), step: String(step), inputmode: step === 1 ? 'numeric' : 'decimal', class: 'input-xs mono', 'aria-describedby': 'profileNumErr', value: fresh || p[key] == null ? '' : String(p[key]), placeholder: ph, 'aria-label': label });
    el.addEventListener('input', () => { const v = num(el.value, NaN); filled[key] = Number.isFinite(v) && v >= min && v <= max; if (filled[key]) { p[key] = v; setErr(el, ''); } update(); });
    el.addEventListener('change', () => { if (el.value.trim() === '') { filled[key] = false; setErr(el, ''); update(); return; }
      const v = num(el.value, NaN);
      if (!(v >= min && v <= max)) { filled[key] = false; setErr(el, label + ' harus antara ' + min + ' dan ' + max + '.'); update(); return; }
      setErr(el, ''); p[key] = step === 1 ? Math.round(v) : r1(v); el.value = String(p[key]); filled[key] = true; update(); });
    return el;
  };
  const genderSel = h('select', { class: 'input-xs', 'aria-label': 'Jenis kelamin' }, h('option', { value: '', text: '-- Pilih --' }), h('option', { value: 'female', text: 'Perempuan' }), h('option', { value: 'male', text: 'Laki-laki' }));
  genderSel.value = fresh ? '' : p.gender;
  genderSel.addEventListener('change', () => { filled.gender = !!genderSel.value; if (genderSel.value) p.gender = genderSel.value; update(); });
  const actSel = h('select', { class: 'input', 'aria-label': 'Tingkat aktivitas' }, h('option', { value: '', text: '-- Pilih tingkat aktivitas --' }), Object.keys(ACTIVITY).map(k => h('option', { value: k, text: ACTIVITY[k].label + ' · ×' + String(ACTIVITY[k].factor).replace('.', ',') })));
  actSel.value = fresh ? '' : p.activity;
  actSel.addEventListener('change', () => { filled.activity = !!actSel.value; if (actSel.value) p.activity = actSel.value; update(); });

  const form = h('form', { class: 'modal-body stack-5', novalidate: true, onsubmit: e => {
    e.preventDefault();
    if (numErrEl.textContent) { showToast('', numErrEl.textContent); const el = form.querySelector('[aria-invalid="true"]'); if (el) el.focus(); return; }
    if (!allFilled()) { showToast('', 'Lengkapi jenis kelamin, usia, berat, tinggi, aktivitas, dan tujuan dulu.'); return; }
    state.profile = sanitizeProfile(p);
    state.profileSet = true;
    closeModal();
    commit();
  } },
    h('div', null,
      h('label', { class: 'field-label b', text: 'Pilih Tujuan:' }),
      h('div', { class: 'goal-grid' }, goalBtns),
      descEl),
    h('div', { class: 'metric-box' },
      h('div', null, h('span', { class: 'fs-10 t-400 block', text: 'BMR (Mifflin-St Jeor)' }), bmrEl),
      h('div', null, h('span', { class: 'fs-10 t-400 block', text: 'TDEE (Kebutuhan)' }), tdeeEl),
      h('div', null, h('span', { class: 'fs-10 c-amber b block', text: 'Target Kalori' }), kcalEl, minNote)),
    h('div', null,
      h('label', { class: 'field-label b', text: 'Profil Fisik:' }),
      h('div', { class: 'grid-4-sm' },
        h('label', null, h('span', { class: 'fs-10 t-400 block mb-1', text: 'Jenis kelamin' }), genderSel),
        h('label', null, h('span', { class: 'fs-10 t-400 block mb-1', text: 'Usia (15–80 th)' }), numInput('age', 15, 80, 1, 'Usia', 'Usia dalam tahun')),
        h('label', null, h('span', { class: 'fs-10 t-400 block mb-1', text: 'Berat (30–250 kg)' }), numInput('weight', 30, 250, 0.1, 'Berat badan', 'Berat dalam kg')),
        h('label', null, h('span', { class: 'fs-10 t-400 block mb-1', text: 'Tinggi (120–230 cm)' }), numInput('height', 120, 230, 0.1, 'Tinggi badan', 'Tinggi dalam cm'))),
      numErrEl),
    h('div', null, h('label', { class: 'field-label b', text: 'Tingkat Aktivitas Harian:' }), actSel),
    h('div', null,
      h('div', { class: 'row-between mb-2' }, h('span', { class: 'fs-12 b t-300', text: 'Target Makronutrien Harian:' }), h('span', { class: 'fs-10 t-400', text: 'Protein g×BB · Lemak 25% · Karbo sisa' })),
      h('div', { class: 'grid-3 center' },
        h('div', { class: 'macro-target b-purple' }, h('span', { class: 'c-purple b block', text: 'Protein' }), pG, pP),
        h('div', { class: 'macro-target b-sky' }, h('span', { class: 'c-sky b block', text: 'Karbohidrat' }), cG, cP),
        h('div', { class: 'macro-target b-amber' }, h('span', { class: 'c-amber b block', text: 'Lemak' }), fG, fP))),
    h('div', null, h('span', { class: 'field-label b', text: 'Tema Tampilan:' }), themeSwitch(),
      h('p', { class: 'fs-10 t-500 mt-1', text: 'Sistem mengikuti pengaturan terang/gelap perangkatmu. Tema langsung disimpan.' })),
    h('div', null,
      h('span', { class: 'field-label b', text: 'Pengaturan Lain:' }),
      h('div', { class: 'settings-links' },
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: openRemindersModal }, icon('bell', 'ic-4'), h('span', { text: 'Pengingat' })),
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: openPrivacyModal }, icon('shield', 'ic-4'), h('span', { text: 'Data, Foto & Keamanan' })))),
    h('p', { class: 'fs-10 t-500', text: 'Hasil ini perkiraan berdasarkan persamaan Mifflin-St Jeor, bukan saran medis. Piringku tidak ditujukan untuk diet klinis.' }),
    h('button', { type: 'submit', class: 'btn-grad btn-block' }, icon('check', 'ic-4 sw-3'), h('span', { text: 'Simpan Profil & Target' })),
  );

  box.append(modalHeader('target', 'bg-amber-soft c-amber', 'Profil & Tujuan', 'Target kalori dan makro menyesuaikan tujuanmu'), form);
  update();
  openModal(box);
}

