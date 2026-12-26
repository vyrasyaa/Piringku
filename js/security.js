/* Keamanan dan privasi: status izin, ekspor, impor, dan hapus data */
'use strict';

/* === Status izin dan penyimpanan === */
function permissionOverview() {
  return {
    secure: isSecureCtx(),
    fileProto: isFileProtocol(),
    camera: supportsLiveCamera() ? 'tersedia' : (isFileProtocol() ? 'butuh server (http/https)' : 'tidak tersedia'),
    notify: notifyPermission(),
    network: 'tidak ada',
    crypto: !!(typeof crypto !== 'undefined' && crypto.subtle),
  };
}

// Perkiraan pemakaian localStorage (1 karakter = 2 byte)
function storageUsage() {
  let main = 0, photos = 0;
  try { main = (localStorage.getItem(STORAGE_KEY) || '').length * 2; } catch (_) { /* abaikan */ }
  try { photos = (localStorage.getItem(PHOTO_STORE_KEY) || '').length * 2; } catch (_) { /* abaikan */ }
  return { main, photos, total: main + photos };
}

/* === Ekspor dan hapus data === */
function backupPayload(includePhotos) {
  return {
    app: 'Piringku', schema: STATE_VERSION, exportedAt: new Date().toISOString(),
    state, photos: includePhotos ? photosLoad() : undefined,
  };
}
function exportAllData(includePhotos) {
  const ok = downloadText('piringku-data-' + todayKey() + '.json', JSON.stringify(backupPayload(includePhotos), null, 2), 'application/json');
  if (ok) showToast('', 'Data diekspor' + (includePhotos ? ' beserta foto.' : ' tanpa foto.') + ' Berkas ini TIDAK terenkripsi.');
}

/* Cadangan terenkripsi (Web Crypto).
   Kunci dari kata sandi memakai PBKDF2-SHA256, datanya dienkripsi AES-GCM 256-bit. */
const KDF_ITER = 600000;
const KDF_MAX_ITER = 1000000;
const KDF_MIN_ITER = 10000;
const b64 = buf => {
  const bytes = new Uint8Array(buf);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)));
  return btoa(chunks.join(''));
};
const unb64 = str => {
  if (typeof str !== 'string' || !str) throw new Error('Base64 tidak valid.');
  return Uint8Array.from(atob(str), ch => ch.charCodeAt(0));
};
async function deriveKey(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptBackup(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, KDF_ITER);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { app: 'Piringku', enc: 'AES-GCM-256', kdf: 'PBKDF2-SHA256', iter: KDF_ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
}
async function decryptBackup(pack, password) {
  if (!isPlainObj(pack) || pack.enc !== 'AES-GCM-256' || pack.kdf !== 'PBKDF2-SHA256') {
    throw new Error('Format cadangan terenkripsi tidak dikenali.');
  }
  const iter = Number(pack.iter);
  if (!Number.isFinite(iter) || iter < KDF_MIN_ITER || iter > KDF_MAX_ITER) {
    throw new Error('Parameter keamanan cadangan di luar batas aman.');
  }
  const salt = unb64(pack.salt), iv = unb64(pack.iv), cipher = unb64(pack.data);
  if (salt.length !== 16 || iv.length !== 12 || !cipher.length) {
    throw new Error('Header kriptografi cadangan tidak valid.');
  }
  const key = await deriveKey(password, salt, Math.round(iter));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
async function exportEncrypted(password, includePhotos) {
  if (!permissionOverview().crypto) { showToast('', 'Enkripsi butuh http://localhost atau https.'); return false; }
  if (String(password == null ? '' : password).trim().length < 8) { showToast('', 'Kata sandi minimal 8 karakter.'); return false; }
  try {
    const pack = await encryptBackup(backupPayload(includePhotos), password);
    if (downloadText('piringku-terenkripsi-' + todayKey() + '.json', JSON.stringify(pack), 'application/json')) {
      showToast('', 'Cadangan terenkripsi diunduh. Simpan kata sandinya baik-baik.');
      return true;
    }
  } catch (e) {
    console.warn('Gagal mengenkripsi cadangan.', e);
    showToast('', 'Gagal mengenkripsi cadangan. Coba tanpa foto atau periksa ruang memori.');
  }
  return false;
}
// Impor cadangan biasa atau terenkripsi
async function importBackup(file, password) {
  if (!file || file.size > 15 * 1024 * 1024) { showToast('', 'Berkas cadangan tidak valid atau terlalu besar.'); return false; }
  let obj;
  try { obj = JSON.parse(await file.text()); } catch (_) { showToast('', 'Berkas bukan JSON Piringku.'); return false; }
  if (obj && obj.enc) {
    if (!permissionOverview().crypto) { showToast('', 'Membuka berkas terenkripsi butuh http://localhost atau https.'); return false; }
    try { obj = await decryptBackup(obj, password || ''); } catch (_) { showToast('', 'Kata sandi salah atau berkas sudah diubah.'); return false; }
  }
  if (!obj || obj.app !== 'Piringku' || !isPlainObj(obj.state)) { showToast('', 'Berkas bukan cadangan Piringku.'); return false; }
  const next = sanitize(obj.state);
  // Minta konfirmasi kalau sudah ada data
  const nOld = Object.keys(state.logs).length, nNew = Object.keys(next.logs).length;
  if ((nOld || state.profileSet) && !window.confirm('Ganti semua data Piringku di perangkat ini (' + nOld + ' hari catatan) dengan isi cadangan (' + nNew + ' hari catatan)? Tidak bisa diurungkan.')) {
    showToast('', 'Pemulihan dibatalkan. Data kamu tidak berubah.');
    return false;
  }
  state = next;
  if (typeof clearSessionPhotos === 'function') clearSessionPhotos();
  let photoNote = '';
  if (isPlainObj(obj.photos) && isPlainObj(obj.photos.items)) {
    photoStore = { v: 1, items: cleanPhotoItems(obj.photos.items) };
    const res = photosSaveFit(usedPhotoIds());
    if (!res.ok) { photosRefresh(); photoNote = ' Fotonya gagal disimpan karena penyimpanan peramban penuh.'; }
    else if (res.removed) photoNote = ' ' + res.removed + ' foto terlama tidak ikut karena penyimpanan penuh.';
  }
  setTheme(state.theme);
  commit();
  if (typeof onThemeChanged === 'function') onThemeChanged();
  showToast('', storageStatus.saveFailed ? 'Cadangan terbuka, tetapi gagal disimpan karena penyimpanan peramban penuh.' : 'Data dipulihkan dari cadangan.' + photoNote);
  return true;
}

function deleteLogsOnly() {
  state.logs = {};
  state.achievements = {};
  deleteAllPhotos();
  photoStore = { v: 1, items: Object.create(null) };
  try { localStorage.removeItem(PHOTO_STORE_KEY); } catch (_) { /* abaikan */ }
  state.mediaStats = { count: 0, origBytes: 0, outBytes: 0 };
  userChanged = true;
  commit();
}

// Kosongkan data di memori, dipakai juga saat tab lain menghapus semua data
function resetMemory() {
  stopCamera();
  if (typeof resetReminderState === 'function') resetReminderState();
  if (typeof hideToast === 'function') hideToast();
  if (typeof storageStatus === 'object' && storageStatus) {
    storageStatus.status = 'empty';
    storageStatus.backupOk = false;
    storageStatus.saveFailed = false;
  }
  if (typeof storageWarned !== 'undefined') storageWarned = false;
  if (typeof clearSessionPhotos === 'function') clearSessionPhotos();
  photoStore = { v: 1, items: Object.create(null) };
  state = blankState();
  userChanged = false;
  if (typeof ui === 'object' && ui) {
    ui.date = todayKey();
    ui.lastToday = ui.date;
    ui.weekOffset = 0;
    ui.moodKey = null;
    ui.exType = '';
    ui.exMinDraft = '';
    ui.addingHabit = false;
    ui.habitDraft = '';
    ui.noticeDismissed = false;
  }
  applyTheme(state.theme);
  if (typeof onThemeChanged === 'function') onThemeChanged();
}

function deleteEverything() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PHOTO_STORE_KEY);
    localStorage.removeItem(STORAGE_KEY + ':backup');
    localStorage.removeItem(THEME_KEY);
  } catch (_) { /* abaikan */ }
  resetMemory();
}

/* === Modal keamanan dan privasi === */
function openPrivacyModal() {
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Keamanan dan privasi' });
  const body = h('div', { class: 'modal-body stack-5' });
  let confirmWipe = false;
  const incPhotos = { on: false };

  const paint = (refocusSel) => {
    const perm = permissionOverview();
    const use = storageUsage();
    const cs = compressionSummary();

    const statusRow = (label, value, cls) => h('div', { class: 'perm-row' },
      h('span', { class: 'fs-11 t-400', text: label }),
      h('span', { class: 'fs-11 b ' + (cls || ''), text: value }));

    const dataFlow = h('div', { class: 'info-box' },
      h('div', { class: 'row gap-2' },
        h('div', { class: 'rem-icon c-emerald' }, icon('shield', 'ic-4')),
        h('div', { class: 'min-w-0' },
          h('h4', { class: 'h4', text: 'Ke mana data kamu pergi?' }),
          h('p', { class: 'fs-11 t-400', text: 'Tidak ada data yang keluar dari perangkat ini. Piringku tidak memakai API luar; Content-Security-Policy (connect-src \'self\') bahkan melarang halaman mengirim data ke server lain.' }))),
      h('div', { class: 'perm-list mt-3' },
        statusRow('Lalu lintas keluar', perm.network, perm.network === 'tidak ada' ? 'c-emerald' : 'c-amber'),
        statusRow('Akun / login', 'tidak diperlukan', 'c-emerald'),
        statusRow('Pelacak & iklan', 'tidak ada', 'c-emerald'),
        statusRow('Penyimpanan', 'localStorage peramban ini', '')),
    );

    const permBlock = h('div', { class: 'info-box' },
      h('h4', { class: 'h4', text: 'Izin Perangkat' }),
      h('p', { class: 'fs-10 t-500 mt-1', text: 'Izin hanya diminta saat fiturnya dipakai.' }),
      h('div', { class: 'perm-list mt-2' },
        statusRow('Kamera (pemindai foto)', perm.camera, perm.camera === 'tersedia' ? 'c-emerald' : 't-400'),
        statusRow('Enkripsi cadangan (Web Crypto)', perm.crypto ? 'tersedia' : 'butuh localhost/https', perm.crypto ? 'c-emerald' : 'c-amber'),
        statusRow('Notifikasi (pengingat)', perm.notify === 'granted' ? 'diizinkan' : perm.notify === 'denied' ? 'ditolak' : perm.notify === 'unsupported' ? 'tidak didukung' : 'belum diminta',
          perm.notify === 'granted' ? 'c-emerald' : perm.notify === 'denied' ? 'c-rose' : 't-400'),
        statusRow('Konteks aman (https/localhost)', perm.secure ? 'ya' : 'tidak', perm.secure ? 'c-emerald' : 'c-amber')),
      !perm.secure && h('p', { class: 'fs-10 c-amber mt-2', text: 'Halaman ini tidak berjalan di konteks aman, jadi kamera langsung, notifikasi, dan enkripsi dimatikan peramban. Jalankan lewat http://localhost atau hosting https.' }),
      h('div', { class: 'row gap-2 mt-3 wrap' },
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: openRemindersModal, text: 'Atur notifikasi' }),
),
    );

    const storageBlock = h('div', { class: 'info-box' },
      h('h4', { class: 'h4', text: 'Pemakaian Penyimpanan' }),
      h('div', { class: 'perm-list mt-2' },
        statusRow('Catatan & pengaturan', formatBytes(use.main), ''),
        statusRow('Foto makanan', formatBytes(use.photos) + ' (' + cs.storedCount + ' foto)', ''),
        statusRow('Total', formatBytes(use.total), 'c-amber')),
      cs.count > 0 && h('p', { class: 'fs-10 t-500 mt-2', text: 'Tanpa kompresi, ' + cs.count + ' foto itu akan memakan ' + formatBytes(cs.origBytes) + ' — kompresi menghemat ' + formatBytes(cs.saved) + ' (' + fmt1(cs.savedPct) + '%).' }),
    );

    // Pengaturan foto
    const ph = state.settings.photos;
    const saveSet = () => { userChanged = true; save(); };
    const storeCb = h('input', { type: 'checkbox', checked: ph.enabled, 'aria-label': 'Simpan foto makanan di perangkat' });
    storeCb.addEventListener('change', () => { ph.enabled = storeCb.checked; saveSet(); });
    const keepInput = h('input', { type: 'number', min: '1', max: '365', step: '1', class: 'input-xs mono', value: String(ph.keepDays), 'aria-label': 'Simpan foto berapa hari' });
    keepInput.addEventListener('change', () => { ph.keepDays = Math.round(clamp(num(keepInput.value, ph.keepDays), 1, 365)); keepInput.value = String(ph.keepDays); saveSet(); });
    const compBlock = h('div', { class: 'info-box' },
      h('h4', { class: 'h4', text: 'Kompresi Foto' }),
      h('p', { class: 'fs-10 t-500 mt-1', text: 'Untuk foto saat mencatat.' }),
      h('div', { class: 'row gap-2 wrap mt-2' }, Object.keys(PHOTO_PRESETS).map(k => {
        const P = PHOTO_PRESETS[k], on = ph.preset === k;
        return h('button', { type: 'button', class: 'chip' + (on ? ' chip-on' : ''), 'data-fk': 'preset-' + k, 'aria-pressed': on ? 'true' : 'false', onclick: () => { ph.preset = k; saveSet(); paint('[data-fk="preset-' + k + '"]'); },
          text: P.label + ' · ' + P.maxEdge + 'px / mutu ' + Math.round(P.quality * 100) + '%' });
      })),
      h('div', { class: 'row gap-2 mt-3 wrap' },
        h('label', { class: 'switch' }, storeCb, h('span', { class: 'switch-ui', 'aria-hidden': 'true' })),
        h('span', { class: 'fs-11', text: 'Simpan foto di perangkat · hapus otomatis setelah' }), keepInput, h('span', { class: 'fs-11', text: 'hari, atau lebih cepat (mulai dari yang terlama) bila penyimpanan penuh' })),
      cs.count > 0 && h('div', { class: 'comp-stats mt-3' },
        h('div', null, h('span', { class: 'stat-label', text: 'Foto diproses' }), h('span', { class: 'mono b', text: fmt(cs.count) })),
        h('div', null, h('span', { class: 'stat-label', text: 'Ukuran asli' }), h('span', { class: 'mono b', text: formatBytes(cs.origBytes) })),
        h('div', null, h('span', { class: 'stat-label', text: 'Setelah kompresi' }), h('span', { class: 'mono b c-emerald', text: formatBytes(cs.outBytes) })),
        h('div', null, h('span', { class: 'stat-label', text: 'Penghematan' }), h('span', { class: 'mono b c-emerald', text: fmt1(cs.savedPct) + '%' }))));

    const cbPhotos = h('input', { type: 'checkbox', checked: incPhotos.on, 'aria-label': 'Sertakan foto dalam ekspor' });
    cbPhotos.addEventListener('change', () => { incPhotos.on = cbPhotos.checked; });

    const pwInput = h('input', { type: 'password', class: 'input mt-2', placeholder: 'Kata sandi cadangan (min. 8 karakter)', autocomplete: 'new-password', 'aria-label': 'Kata sandi cadangan' });
    const importInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', 'aria-label': 'Pilih berkas cadangan' });
    importInput.addEventListener('change', async () => {
      const f = importInput.files && importInput.files[0];
      const pw = pwInput.value;
      importInput.value = '';
      pwInput.value = '';
      if (f && await importBackup(f, pw)) closeModal();
    });
    const exportBlock = h('div', { class: 'info-box' },
      h('h4', { class: 'h4', text: 'Ekspor Data' }),
      h('p', { class: 'fs-10 t-500 mt-1', text: 'Cadangan bisa dikunci dengan kata sandi (AES-GCM 256).' }),
      h('label', { class: 'row gap-2 fs-11 mt-2' }, cbPhotos, h('span', { text: 'Sertakan foto (berkas jadi jauh lebih besar)' })),
      pwInput,
      h('div', { class: 'row gap-2 wrap mt-2' },
        h('button', { type: 'button', class: 'btn-grad', onclick: async () => { const pw = pwInput.value; if (await exportEncrypted(pw, incPhotos.on)) pwInput.value = ''; } }, icon('shield', 'ic-4'), h('span', { text: 'Unduh Terenkripsi' })),
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => exportAllData(incPhotos.on) }, icon('download', 'ic-4'), h('span', { text: 'JSON biasa' })),
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => importInput.click() }, icon('refresh', 'ic-4'), h('span', { text: 'Pulihkan dari berkas' })),
        importInput),
    );

    const delBtn = (label, desc, onclick, danger) => h('div', { class: 'del-row' },
      h('div', { class: 'min-w-0' },
        h('span', { class: 'fs-11 b block', text: label }),
        h('span', { class: 'fs-10 t-400', text: desc })),
      h('button', { type: 'button', class: danger ? 'btn-danger shrink-0' : 'rem-btn ghost shrink-0', onclick, text: danger ? 'Hapus' : 'Hapus' }));

    const deleteBlock = h('div', { class: 'info-box danger-box' },
      h('div', { class: 'row gap-2' },
        h('div', { class: 'rem-icon c-rose' }, icon('trash', 'ic-4')),
        h('div', null, h('h4', { class: 'h4', text: 'Hapus Data' }), h('p', { class: 'fs-10 t-500', text: 'Penghapusan bersifat permanen dan tidak bisa diurungkan.' }))),
      h('div', { class: 'stack-2 mt-3' },
        delBtn('Hapus semua foto', cs.storedCount + ' foto · ' + formatBytes(cs.stored) + '. Catatan makanan tetap ada.', () => {
          if (!cs.storedCount) { showToast('', 'Tidak ada foto yang tersimpan.'); return; }
          const n = deleteAllPhotos();
          showToast('', 'Semua foto dihapus' + (n ? ' dan ' + n + ' catatan dilepaskan dari fotonya.' : '.'));
          paint();
        }),
        delBtn('Hapus foto kedaluwarsa', 'Foto lebih tua dari ' + state.settings.photos.keepDays + ' hari.', () => {
          const n = photosPruneExpired();
          showToast('', n ? n + ' foto kedaluwarsa dihapus.' : 'Tidak ada foto kedaluwarsa.');
          paint();
        }),
        delBtn('Hapus seluruh catatan harian', Object.keys(state.logs).length + ' hari catatan, lencana, dan foto. Profil & pengaturan tetap.', () => {
          if (!window.confirm('Hapus seluruh catatan harian, lencana, dan foto? Tindakan ini tidak bisa diurungkan.')) return;
          deleteLogsOnly();
          showToast('', 'Seluruh catatan harian dihapus.');
          paint();
        }),
        h('div', { class: 'del-row' },
          h('div', { class: 'min-w-0' },
            h('span', { class: 'fs-11 b block c-rose', text: 'Hapus semua data Piringku' }),
            h('span', { class: 'fs-10 t-400', text: 'Catatan, profil, pengaturan, pengingat, foto, dan tema dikembalikan ke awal.' })),
          h('button', { type: 'button', class: 'btn-danger shrink-0', onclick: () => {
            if (!confirmWipe) { confirmWipe = true; showToast('', 'Ketuk sekali lagi untuk menghapus SEMUA data Piringku.'); paint(); return; }
            if (!window.confirm('Benar-benar hapus SEMUA data Piringku di perangkat ini? Tidak bisa diurungkan.')) { confirmWipe = false; paint(); return; }
            deleteEverything();
            closeModal();
            render();
            showToast('', 'Semua data Piringku dihapus. Aplikasi kembali seperti baru.');
          }, text: confirmWipe ? 'Ketuk lagi untuk hapus' : 'Hapus Semua' })),
      ),
    );

    body.replaceChildren(dataFlow, permBlock, compBlock, storageBlock, exportBlock, deleteBlock);
    if (refocusSel) { const el = body.querySelector(refocusSel); if (el) el.focus(); }
  };

  box.append(modalHeader('shield', 'bg-emerald-soft c-emerald', 'Data, Foto & Keamanan', 'Kompresi foto, izin, validasi, cadangan terenkripsi, dan hapus data'), body);
  paint();
  openModal(box);
}
