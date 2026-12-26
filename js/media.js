/* Pengambilan foto, kompresi, dan penyimpanan foto.
   Foto disimpan di kunci localStorage terpisah dari catatan harian. */
'use strict';

/* === Kompresi gambar (Canvas) === */
const PHOTO_TARGET_BYTES = 120 * 1024; // target ukuran per foto
const PHOTO_MIN_QUALITY = 0.4;         // mutu terendah
const PHOTO_MIN_EDGE = 320;

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif', 'image/heic', 'image/heif'];

// Contoh hasil: "820 B", "9,5 KB", "2,34 MB"
function formatBytes(n) {
  const b = Math.max(0, num(n, 0));
  if (b < 1024) return fmt(b) + ' B';
  if (b < 1024 * 1024) {
    const kb = b / 1024;
    return (kb >= 100 ? fmt(kb) : fmt1(kb)) + ' KB';
  }
  return (Math.round(b / (1024 * 1024) * 100) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' MB';
}

// Nama format dari MIME type hasil kompresi
function formatLabel(mime) {
  const t = String(mime || '').toLowerCase();
  if (t === 'image/webp') return 'WebP';
  if (t === 'image/jpeg' || t === 'image/jpg') return 'JPEG';
  if (t === 'image/png') return 'PNG';
  if (t.startsWith('image/')) return t.slice(6).toUpperCase();
  return 'Tidak diketahui';
}

// Data ukuran sebelum dan sesudah kompresi
function compressionMeta(origBytes, outBytes, mime) {
  return {
    originalBytes: Math.max(0, num(origBytes, 0)),
    compressedBytes: Math.max(0, num(outBytes, 0)),
    originalSize: formatBytes(origBytes),
    compressedSize: formatBytes(outBytes),
    savedPct: savingPct(origBytes, outBytes),
    compressionFormat: formatLabel(mime),
    mimeType: String(mime || ''),
  };
}

// Hitung ukuran baru dengan rasio tetap. Gambar kecil tidak diperbesar.
function fitDimensions(w, h, maxEdge) {
  w = Math.max(1, Math.round(num(w, 1)));
  h = Math.max(1, Math.round(num(h, 1)));
  const longest = Math.max(w, h);
  const edge = Math.max(1, num(maxEdge, 720));
  if (longest <= edge) return { w, h, scaled: false };
  const k = edge / longest;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), scaled: true };
}

// Persentase penghematan, negatif kalau hasilnya lebih besar
function savingPct(origBytes, outBytes) {
  const o = num(origBytes, 0);
  if (o <= 0) return 0;
  return Math.round((1 - num(outBytes, 0) / o) * 1000) / 10;
}

// Ukuran byte dari data URL base64
function dataUrlBytes(dataUrl) {
  const s = String(dataUrl || '');
  const i = s.indexOf(',');
  if (i === -1) return 0;
  const b64 = s.slice(i + 1);
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(b64.length * 3 / 4) - pad);
}

/* Fungsi bantu untuk API browser */
const hasDOM = () => typeof document !== 'undefined' && !!document.createElement;
const toBlobAsync = (canvas, type, q) => new Promise(res => {
  try { canvas.toBlob(b => res(b), type, q); } catch (_) { res(null); }
});
const blobToDataUrl = blob => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onload = () => res(String(fr.result));
  fr.onerror = () => rej(new Error('Gagal membaca hasil kompresi.'));
  fr.readAsDataURL(blob);
});

// createImageBitmap lebih hemat memori, <img> dipakai kalau tidak tersedia
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file); } catch (_) { /* coba cara kedua */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Berkas ini tidak bisa dibaca sebagai gambar.'));
      im.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
const imgW = im => im.width || im.naturalWidth || 0;
const imgH = im => im.height || im.naturalHeight || 0;

/* Kompresi foto.
   Hasil: { ok, name, type, origBytes, outBytes, saved, savedPct, w, h,
            origW, origH, quality, dataUrl, compressed, note, error }
   compressed = false kalau hasilnya tidak lebih kecil dari foto asli. */
async function compressImageFile(file, opts) {
  opts = opts || {};
  const preset = hasKey(PHOTO_PRESETS, opts.preset) ? PHOTO_PRESETS[opts.preset] : PHOTO_PRESETS.seimbang;
  // Format utama WebP, cadangannya JPEG. PNG hanya kalau dipilih.
  const wantPng = opts.format === 'image/png';
  const budget = num(opts.targetBytes, PHOTO_TARGET_BYTES);
  const name = String((file && file.name) || 'foto-makanan');
  const origBytes = num(file && file.size, 0);
  const fail = msg => ({ ok: false, name, origBytes, error: msg });

  if (!file) return fail('Tidak ada berkas yang dipilih.');
  if (origBytes > PHOTO_MAX_INPUT) return fail('Berkas terlalu besar (' + formatBytes(origBytes) + '). Maksimal ' + formatBytes(PHOTO_MAX_INPUT) + '.');
  // Hanya terima berkas gambar
  const ftype = String(file.type || '').toLowerCase();
  if (ftype && !ACCEPTED_IMAGE_TYPES.includes(ftype) && !ftype.startsWith('image/')) {
    return fail('Berkas harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (!hasDOM()) return fail('Kompresi butuh peramban dengan Canvas API.');

  let im;
  try { im = await decodeImage(file); } catch (e) { return fail(e.message || 'Gambar gagal dibaca.'); }

  const origW = imgW(im), origH = imgH(im);
  if (!origW || !origH) return fail('Ukuran gambar tidak terbaca.');

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return fail('Canvas tidak tersedia di peramban ini.');

  // Turunkan mutu dulu, baru ukurannya
  let maxEdge = preset.maxEdge;
  let best = null;

  for (let round = 0; round < 3; round++) {
    const dim = fitDimensions(origW, origH, maxEdge);
    canvas.width = dim.w;
    canvas.height = dim.h;
    ctx.clearRect(0, 0, dim.w, dim.h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Beri latar putih supaya PNG transparan tidak jadi hitam di JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dim.w, dim.h);
    ctx.drawImage(im, 0, 0, dim.w, dim.h);

    let hitBudget = false;
    for (let q = preset.quality; q >= PHOTO_MIN_QUALITY - 0.001; q -= 0.12) {
      const qq = Math.round(q * 100) / 100;
      let blob;
      if (wantPng) {
        blob = await toBlobAsync(canvas, 'image/png');
      } else {
        // Pilih format keluaran
        blob = await toBlobAsync(canvas, opts.format === 'image/jpeg' ? 'image/jpeg' : 'image/webp', qq);
        // Browser yang tidak mendukung WebP mengembalikan PNG
        if (!blob || (blob.type !== 'image/webp' && blob.type !== 'image/jpeg')) blob = await toBlobAsync(canvas, 'image/jpeg', qq);
      }
      if (!blob) continue;
      // Pakai format asli dari hasil canvas
      const type = blob.type || (wantPng ? 'image/png' : 'image/jpeg');
      // Simpan hasil yang paling kecil
      if (!best || blob.size < best.outBytes) {
        best = { blob, type, quality: qq, w: dim.w, h: dim.h, outBytes: blob.size };
      }
      if (blob.size <= budget) { hitBudget = true; break; }
      if (wantPng) break; // PNG tidak punya pengaturan mutu
    }
    if (hitBudget) break;
    if (maxEdge <= PHOTO_MIN_EDGE) break;
    maxEdge = Math.max(PHOTO_MIN_EDGE, Math.round(maxEdge * 0.75));
  }

  if (im.close) im.close();
  if (!best || !best.blob) return fail('Peramban gagal mengompresi gambar ini.');

  const outBytes = best.blob.size;
  // Foto asli tidak disimpan karena bisa berisi lokasi GPS
  const used = { outBytes, type: best.type, w: best.w, h: best.h, quality: best.quality, compressed: !origBytes || outBytes < origBytes };
  let dataUrl;
  try {
    dataUrl = await blobToDataUrl(best.blob);
  } catch (e) { return fail(e.message || 'Hasil kompresi gagal dibaca.'); }

  const meta = compressionMeta(origBytes, used.outBytes, used.type);
  return {
    ok: true, name, origBytes, origW, origH, dataUrl,
    // Data untuk modal dan struk
    originalSize: meta.originalSize, compressedSize: meta.compressedSize,
    compressionFormat: meta.compressionFormat, mimeType: meta.mimeType,
    outBytes: used.outBytes, type: used.type, w: used.w, h: used.h,
    quality: used.quality, compressed: used.compressed,
    saved: Math.max(0, origBytes - used.outBytes),
    savedPct: savingPct(origBytes, used.outBytes),
    note: used.compressed
      ? (used.w === origW && used.h === origH ? 'Mutu diturunkan tanpa mengubah dimensi.' : 'Dimensi ' + origW + '×' + origH + ' → ' + used.w + '×' + used.h + ' piksel.')
      : 'Berkas asli sudah sangat kecil; foto digambar ulang untuk membuang data lokasi/EXIF.',
  };
}

/* === Penyimpanan foto === */
let photoStore = null; // { v, items: { id: rec } }

const SAFE_PHOTO_RE = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Cek data foto dari localStorage atau berkas cadangan
function cleanPhotoItems(items) {
  const out = Object.create(null);
  if (!isPlainObj(items)) return out;
  for (const id of Object.keys(items)) {
    const key = String(id).slice(0, 60);
    if (!key || UNSAFE_KEYS.has(key)) continue;
    const r = items[id];
    if (!r || typeof r.d !== 'string' || !SAFE_PHOTO_RE.test(r.d)) continue;
    out[key] = {
      d: r.d, w: Math.round(num(r.w, 0)), h: Math.round(num(r.h, 0)),
      b: Math.round(num(r.b, 0)), ob: Math.round(num(r.ob, 0)),
      t: String(r.t || 'image/webp').slice(0, 30),
      k: isDateKey(r.k) ? r.k : todayKey(),
      n: String(r.n || '').slice(0, 80),
      ts: Math.round(num(r.ts, 0)),
    };
  }
  return out;
}

function photosLoad() {
  if (photoStore) return photoStore;
  photoStore = { v: 1, items: Object.create(null) };
  let raw = null;
  try { raw = localStorage.getItem(PHOTO_STORE_KEY); } catch (_) { return photoStore; }
  if (!raw) return photoStore;
  try {
    const p = JSON.parse(raw);
    if (isPlainObj(p)) photoStore.items = cleanPhotoItems(p.items);
  } catch (e) {
    // Data foto rusak: simpan salinan ke :backup dan beri peringatan
    let backed = false;
    try { localStorage.setItem(PHOTO_STORE_KEY + ':backup', raw); backed = true; } catch (_) { backed = false; }
    console.warn('Data foto Piringku rusak' + (backed ? ', salinan disimpan di ' + PHOTO_STORE_KEY + ':backup.' : ' dan salinan gagal disimpan.'), e);
    if (typeof showToast === 'function') showToast('', 'Data foto rusak.' + (backed ? ' Salinan disimpan otomatis.' : ''));
    photoStore = { v: 1, items: Object.create(null) };
  }
  return photoStore;
}

function photosSave() {
  const st = photosLoad();
  try {
    localStorage.setItem(PHOTO_STORE_KEY, JSON.stringify(st));
    return true;
  } catch (_) {
    return false;
  }
}

// Baca ulang dulu sebelum mengubah, supaya foto dari tab lain tidak tertimpa
function photosRefresh() {
  try { localStorage.getItem(PHOTO_STORE_KEY); } catch (_) { return photosLoad(); }
  photoStore = null;
  return photosLoad();
}

// Ukuran tersimpan di localStorage dalam UTF-16 bytes (1 karakter = 2 byte)
const photoStoredBytes = r => (r && typeof r.d === 'string' ? r.d.length * 2 : num(r && r.b, 0) * 2);
const photosBytes = () => Object.values(photosLoad().items).reduce((a, r) => a + photoStoredBytes(r), 0);
const photosCount = () => Object.keys(photosLoad().items).length;
const sessionPhotos = new Map(); // foto sementara sesi ketika settings.photos.enabled === false
function clearSessionPhotos() { sessionPhotos.clear(); }
function saveSessionPhoto(res, dateK) {
  if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Foto tidak tersedia.' };
  const id = uid('sph');
  sessionPhotos.set(id, {
    d: res.dataUrl, w: res.w, h: res.h, b: res.outBytes, ob: res.origBytes,
    t: res.type, k: isDateKey(dateK) ? dateK : todayKey(), n: String(res.name || '').slice(0, 80), ts: Date.now(),
  });
  return { ok: true, id, removed: 0, sessionOnly: true };
}

function getPhoto(id) {
  if (!id) return null;
  if (sessionPhotos.has(id)) return sessionPhotos.get(id);
  return photosLoad().items[id] || null;
}
const photoUrl = id => { const r = getPhoto(id); return r ? r.d : null; };
// Info ukuran dan format foto yang tersimpan
function photoMeta(id) {
  const r = getPhoto(id);
  if (!r) return null;
  const ob = r.ob > 0 ? r.ob : r.b;
  return compressionMeta(ob, r.b || dataUrlBytes(r.d), r.t || (String(r.d).match(/^data:([^;,]+)/) || [])[1]);
}

// Foto hari ini tidak dihapus otomatis
const photoIsToday = r => r.k === todayKey() || (r.ts > 0 && dateKey(new Date(r.ts)) === todayKey());
// Urutan hapus: foto yang tidak dipakai, lalu foto paling lama
function photosEvictable(usedIds) {
  const st = photosLoad();
  const used = new Set(usedIds || []);
  return Object.keys(st.items)
    .filter(id => !photoIsToday(st.items[id]))
    .sort((a, b) => (used.has(a) - used.has(b)) || num(st.items[a].ts, 0) - num(st.items[b].ts, 0));
}

// Hapus foto lama sampai foto baru muat (dalam UTF-16 bytes)
function photosPrune(needBytes, usedIds) {
  const st = photosLoad();
  const limit = PHOTO_STORE_BUDGET - Math.max(0, num(needBytes, 0));
  let removed = 0;
  let total = photosBytes();
  for (const id of photosEvictable(usedIds)) {
    if (total <= limit) break;
    total -= photoStoredBytes(st.items[id]);
    delete st.items[id];
    removed++;
  }
  return removed;
}

// Simpan foto. Kalau penyimpanan penuh, hapus foto terlama lalu coba lagi.
// Hasil: { ok, removed }
function photosSaveFit(usedIds) {
  const st = photosLoad();
  let removed = 0;
  if (photosSave()) return { ok: true, removed };
  for (const id of photosEvictable(usedIds)) {
    delete st.items[id];
    removed++;
    if (photosSave()) return { ok: true, removed };
  }
  return { ok: false, removed };
}

// Hapus foto yang melewati batas hari penyimpanan
function photosPruneExpired() {
  const st = photosRefresh();
  const days = state && state.settings ? state.settings.photos.keepDays : 30;
  const cutoff = addDays(todayKey(), -days);
  let removed = 0;
  for (const id of Object.keys(st.items)) {
    if (st.items[id].k < cutoff) { delete st.items[id]; removed++; }
  }
  if (removed) photosSave();
  return removed;
}

// Simpan hasil kompresi. Hasil: { ok, id, removed, error }
// removed = jumlah foto lama yang dihapus
function savePhotoResult(res, dateK) {
  if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Foto tidak tersedia.' };
  const st = photosRefresh();
  const id = uid('ph');
  const used = usedPhotoIds();
  const needUtf16 = typeof res.dataUrl === 'string' ? res.dataUrl.length * 2 : num(res.outBytes, 0) * 2;
  const pruned = photosPrune(needUtf16, used);
  st.items[id] = {
    d: res.dataUrl, w: res.w, h: res.h, b: res.outBytes, ob: res.origBytes,
    t: res.type, k: isDateKey(dateK) ? dateK : todayKey(), n: res.name.slice(0, 80), ts: Date.now(),
  };
  const saved = photosSaveFit(used);
  if (!saved.ok) {
    photosRefresh(); // gagal, kembali ke data terakhir yang tersimpan
    return { ok: false, error: 'Penyimpanan peramban penuh, jadi foto tidak disimpan. Catatan makanannya tetap tersimpan.' };
  }
  return { ok: true, id, removed: pruned + saved.removed };
}

function deletePhoto(id) {
  const st = photosRefresh();
  if (!st.items[id]) return false;
  delete st.items[id];
  return photosSave();
}

function deleteAllPhotos() {
  clearSessionPhotos();
  photoStore = { v: 1, items: Object.create(null) };
  try { localStorage.removeItem(PHOTO_STORE_KEY); } catch (_) { /* abaikan */ }
  // Hapus id foto dari catatan makanan
  let touched = 0;
  for (const k of Object.keys(state.logs)) {
    for (const f of state.logs[k].foods) if (f.photo) { delete f.photo; touched++; }
  }
  if (touched) { userChanged = true; save(); }
  return touched;
}

// Semua id foto yang masih dipakai
function usedPhotoIds() {
  const ids = [];
  for (const k of Object.keys(state.logs)) {
    for (const f of state.logs[k].foods) if (f.photo) ids.push(f.photo);
  }
  return ids;
}

// Hapus foto yang tidak dipakai catatan mana pun
function photosCollectOrphans() {
  const st = photosRefresh();
  const used = new Set(usedPhotoIds());
  let removed = 0;
  for (const id of Object.keys(st.items)) if (!used.has(id)) { delete st.items[id]; removed++; }
  if (removed) photosSave();
  return removed;
}

/* === Kamera dan unggah foto === */
// getUserMedia hanya jalan di https atau localhost
const isSecureCtx = () => typeof window !== 'undefined' && (window.isSecureContext === true || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
const supportsLiveCamera = () => !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && isSecureCtx();
const isFileProtocol = () => typeof location !== 'undefined' && location.protocol === 'file:';

let activeStream = null;
let activeVideoEl = null;
let camSeq = 0;

// Minta izin kamera lalu tampilkan ke elemen video
async function startCamera(videoEl) {
  if (!supportsLiveCamera()) {
    throw new Error(isFileProtocol()
      ? 'Kamera langsung butuh website dijalankan lewat server (http://localhost atau https), bukan dibuka dari berkas. Pakai tombol "Unggah Foto" sebagai gantinya.'
      : 'Peramban ini tidak menyediakan akses kamera. Pakai tombol "Unggah Foto" sebagai gantinya.');
  }
  stopCamera();
  const seq = ++camSeq;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
  } catch (e) {
    if (seq !== camSeq) throw new Error('Kamera dibatalkan.');
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') throw new Error('Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan peramban, atau pakai tombol "Unggah Foto".');
    if (n === 'NotFoundError' || n === 'OverconstrainedError') throw new Error('Tidak ada kamera yang terdeteksi di perangkat ini.');
    if (n === 'NotReadableError') throw new Error('Kamera sedang dipakai aplikasi lain.');
    throw new Error('Kamera gagal dibuka: ' + (e && e.message ? e.message : 'penyebab tidak diketahui') + '.');
  }
  // Jika stopCamera() atau startCamera() lain dipanggil saat menunggu izin
  if (seq !== camSeq) {
    stream.getTracks().forEach(t => { try { t.stop(); } catch (_) { /* abaikan */ } });
    return null;
  }
  activeStream = stream;
  activeVideoEl = videoEl || null;
  if (videoEl) {
    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', '');
    videoEl.muted = true;
    try { await videoEl.play(); } catch (_) { /* video tidak bisa diputar otomatis */ }
    if (seq !== camSeq) {
      stream.getTracks().forEach(t => { try { t.stop(); } catch (_) { /* abaikan */ } });
      if (videoEl.srcObject === stream) videoEl.srcObject = null;
      return null;
    }
  }
  return stream;
}

function stopCamera() {
  camSeq++;
  if (activeStream) {
    activeStream.getTracks().forEach(t => { try { t.stop(); } catch (_) { /* abaikan */ } });
    activeStream = null;
  }
  if (activeVideoEl) {
    try { activeVideoEl.srcObject = null; } catch (_) { /* abaikan */ }
    activeVideoEl = null;
  }
}

// Ambil satu gambar dari video sebagai File
async function captureFrame(videoEl) {
  const w = (videoEl && videoEl.videoWidth) || 0, h = (videoEl && videoEl.videoHeight) || 0;
  if (!w || !h) throw new Error('Kamera belum siap. Tunggu gambar muncul lalu coba lagi.');
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(videoEl, 0, 0, w, h);
  // Ukurannya diperkecil nanti di compressImageFile
  const blob = await toBlobAsync(canvas, 'image/jpeg', 0.95);
  if (!blob) throw new Error('Bingkai kamera gagal diambil.');
  const d = new Date();
  const stamp = dateKey(d) + '-' + pad(d.getHours()) + '-' + pad(d.getMinutes()) + '-' + pad(d.getSeconds());
  return new File([blob], 'kamera-' + stamp + '.jpg', { type: 'image/jpeg' });
}

/* Statistik kompresi */
function recordCompression(res) {
  if (!res || !res.ok) return;
  const m = state.mediaStats || (state.mediaStats = { count: 0, origBytes: 0, outBytes: 0 });
  m.count++;
  m.origBytes += res.origBytes;
  m.outBytes += res.outBytes;
  userChanged = true;
}
function compressionSummary() {
  const m = state.mediaStats || { count: 0, origBytes: 0, outBytes: 0 };
  return {
    count: m.count, origBytes: m.origBytes, outBytes: m.outBytes,
    saved: Math.max(0, m.origBytes - m.outBytes),
    savedPct: savingPct(m.origBytes, m.outBytes),
    stored: photosBytes(), storedCount: photosCount(), budget: PHOTO_STORE_BUDGET,
  };
}
