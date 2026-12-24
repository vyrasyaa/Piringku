/* Piringku — Akuisisi & kompresi media (konsep Multimedia: Akuisisi + Kompresi)
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting.

   Isi berkas ini:
   - Kompresi gambar memakai Canvas API: ubah dimensi + mutu, keluaran WebP
     (atau JPEG bila WebP tidak didukung peramban).
   - Pelaporan ukuran sebelum/sesudah. SEMUA angka diambil dari ukuran berkas
     yang benar-benar diproses (File.size dan Blob.size), bukan perkiraan.
   - Penyimpanan foto terpisah dari state utama (kunci localStorage sendiri)
     supaya menyimpan catatan harian tidak ikut menulis ulang seluruh foto.
   - Akuisisi: kamera langsung (getUserMedia) dan unggah berkas/galeri.
   ------------------------------------------------------------------ */
'use strict';

/* ------------------------------------------------------------------
   15. KOMPRESI GAMBAR (Canvas API)
   ------------------------------------------------------------------ */
const PHOTO_TARGET_BYTES = 120 * 1024; // sasaran per foto agar banyak foto muat
const PHOTO_MIN_QUALITY = 0.4;         // di bawah ini makanan mulai sulit dikenali
const PHOTO_MIN_EDGE = 320;

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif', 'image/heic', 'image/heif'];

// Ukuran terbaca otomatis: "820 B", "168 KB", "9,5 KB", "2,34 MB"
function formatBytes(n) {
  const b = Math.max(0, num(n, 0));
  if (b < 1024) return fmt(b) + ' B';
  if (b < 1024 * 1024) {
    const kb = b / 1024;
    return (kb >= 100 ? fmt(kb) : fmt1(kb)) + ' KB';
  }
  return (Math.round(b / (1024 * 1024) * 100) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' MB';
}

// Label format dari MIME type AKTUAL hasil kompresi (bukan yang diminta)
function formatLabel(mime) {
  const t = String(mime || '').toLowerCase();
  if (t === 'image/webp') return 'WebP';
  if (t === 'image/jpeg' || t === 'image/jpg') return 'JPEG';
  if (t === 'image/png') return 'PNG';
  if (t.startsWith('image/')) return t.slice(6).toUpperCase();
  return 'Tidak diketahui';
}

// Metadata ringkas sebuah hasil kompresi / rekaman foto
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

// Hitung dimensi tujuan: sisi terpanjang dibatasi maxEdge, rasio dijaga,
// dan gambar kecil TIDAK diperbesar (memperbesar hanya menambah ukuran berkas).
function fitDimensions(w, h, maxEdge) {
  w = Math.max(1, Math.round(num(w, 1)));
  h = Math.max(1, Math.round(num(h, 1)));
  const longest = Math.max(w, h);
  const edge = Math.max(1, num(maxEdge, 720));
  if (longest <= edge) return { w, h, scaled: false };
  const k = edge / longest;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), scaled: true };
}

// Persentase penghematan ukuran. Negatif berarti hasil justru lebih besar.
function savingPct(origBytes, outBytes) {
  const o = num(origBytes, 0);
  if (o <= 0) return 0;
  return Math.round((1 - num(outBytes, 0) / o) * 1000) / 10;
}

// Ukuran byte asli dari data URL base64 (untuk foto lama yang hanya punya data URL)
function dataUrlBytes(dataUrl) {
  const s = String(dataUrl || '');
  const i = s.indexOf(',');
  if (i === -1) return 0;
  const b64 = s.slice(i + 1);
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(b64.length * 3 / 4) - pad);
}

/* ---------- Pembungkus API peramban (dipisah agar mudah diuji) ---------- */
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

// createImageBitmap jauh lebih hemat memori; <img> dipakai bila tidak tersedia.
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file); } catch (_) { /* lanjut ke cadangan */ }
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

/* ---------- Kompresi utama ----------
   Hasil: { ok, name, type, origBytes, outBytes, saved, savedPct, w, h,
            origW, origH, quality, dataUrl, compressed, note, error }
   Yang disimpan SELALU hasil gambar ulang Canvas, tidak pernah berkas aslinya,
   supaya EXIF/GPS pasti terbuang. compressed=false berarti hasilnya tidak lebih
   kecil dari berkas asli (asli memang sudah sangat kecil). */
async function compressImageFile(file, opts) {
  opts = opts || {};
  const preset = hasKey(PHOTO_PRESETS, opts.preset) ? PHOTO_PRESETS[opts.preset] : PHOTO_PRESETS.seimbang;
  // Format utama WebP → cadangan otomatis JPEG. PNG hanya bila diminta (lossless, tanpa mutu).
  const wantPng = opts.format === 'image/png';
  const budget = num(opts.targetBytes, PHOTO_TARGET_BYTES);
  const name = String((file && file.name) || 'foto-makanan');
  const origBytes = num(file && file.size, 0);
  const fail = msg => ({ ok: false, name, origBytes, error: msg });

  if (!file) return fail('Tidak ada berkas yang dipilih.');
  if (origBytes > PHOTO_MAX_INPUT) return fail('Berkas terlalu besar (' + formatBytes(origBytes) + '). Maksimal ' + formatBytes(PHOTO_MAX_INPUT) + '.');
  // Validasi masukan (konsep Keamanan): hanya tipe gambar yang diterima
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

  // Turunkan mutu dulu, baru dimensi: menjaga detail makanan lebih lama.
  let maxEdge = preset.maxEdge;
  let best = null;

  for (let round = 0; round < 3; round++) {
    const dim = fitDimensions(origW, origH, maxEdge);
    canvas.width = dim.w;
    canvas.height = dim.h;
    ctx.clearRect(0, 0, dim.w, dim.h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Latar putih supaya PNG transparan tidak jadi hitam saat dijadikan JPEG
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
        // JPEG dipilih langsung; WebP dengan cadangan JPEG bila tidak didukung
        blob = await toBlobAsync(canvas, opts.format === 'image/jpeg' ? 'image/jpeg' : 'image/webp', qq);
        // WebP tidak didukung (mis. Safari lama) → peramban mengembalikan PNG
        if (!blob || (blob.type !== 'image/webp' && blob.type !== 'image/jpeg')) blob = await toBlobAsync(canvas, 'image/jpeg', qq);
      }
      if (!blob) continue;
      // Label format selalu dari MIME type aktual blob hasil canvas
      const type = blob.type || (wantPng ? 'image/png' : 'image/jpeg');
      // Simpan kandidat terkecil yang pernah dihasilkan
      if (!best || blob.size < best.outBytes) {
        best = { blob, type, quality: qq, w: dim.w, h: dim.h, outBytes: blob.size };
      }
      if (blob.size <= budget) { hitBudget = true; break; }
      if (wantPng) break; // PNG tidak punya parameter mutu
    }
    if (hitBudget) break;
    if (maxEdge <= PHOTO_MIN_EDGE) break;
    maxEdge = Math.max(PHOTO_MIN_EDGE, Math.round(maxEdge * 0.75));
  }

  if (im.close) im.close();
  if (!best || !best.blob) return fail('Peramban gagal mengompresi gambar ini.');

  const outBytes = best.blob.size;
  // Berkas asli tidak pernah disimpan walau lebih kecil: metadatanya bisa memuat lokasi GPS.
  const used = { outBytes, type: best.type, w: best.w, h: best.h, quality: best.quality, compressed: !origBytes || outBytes < origBytes };
  let dataUrl;
  try {
    dataUrl = await blobToDataUrl(best.blob);
  } catch (e) { return fail(e.message || 'Hasil kompresi gagal dibaca.'); }

  const meta = compressionMeta(origBytes, used.outBytes, used.type);
  return {
    ok: true, name, origBytes, origW, origH, dataUrl,
    // Metadata lengkap untuk modal & struk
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

/* ------------------------------------------------------------------
   16. PENYIMPANAN FOTO (kunci localStorage terpisah + kuota)
   ------------------------------------------------------------------ */
let photoStore = null; // { v, items: { id: rec } }

// Periksa rekaman foto satu per satu. Dipakai untuk localStorage DAN berkas cadangan.
function cleanPhotoItems(items) {
  const out = {};
  if (!isPlainObj(items)) return out;
  for (const id of Object.keys(items)) {
    const r = items[id];
    if (!r || typeof r.d !== 'string' || r.d.slice(0, 11) !== 'data:image/') continue;
    out[String(id).slice(0, 60)] = {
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
  photoStore = { v: 1, items: {} };
  let raw = null;
  try { raw = localStorage.getItem(PHOTO_STORE_KEY); } catch (_) { return photoStore; }
  if (!raw) return photoStore;
  try {
    const p = JSON.parse(raw);
    if (isPlainObj(p)) photoStore.items = cleanPhotoItems(p.items);
  } catch (_) {
    // Simpanan foto rusak → mulai kosong. Catatan makanan tidak terpengaruh.
    photoStore = { v: 1, items: {} };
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

// Baca ulang dari localStorage sebelum mengubah isinya: tab lain bisa saja baru
// menyimpan foto, dan menulis salinan lama dari memori akan menghapus foto itu.
function photosRefresh() {
  try { localStorage.getItem(PHOTO_STORE_KEY); } catch (_) { return photosLoad(); }
  photoStore = null;
  return photosLoad();
}

const photosBytes = () => Object.values(photosLoad().items).reduce((a, r) => a + num(r.b, 0), 0);
const photosCount = () => Object.keys(photosLoad().items).length;
function getPhoto(id) {
  if (!id) return null;
  return photosLoad().items[id] || null;
}
const photoUrl = id => { const r = getPhoto(id); return r ? r.d : null; };
// Metadata foto tersimpan: ukuran sebelum/sesudah + format kompresi aktual
function photoMeta(id) {
  const r = getPhoto(id);
  if (!r) return null;
  const ob = r.ob > 0 ? r.ob : r.b;
  return compressionMeta(ob, r.b || dataUrlBytes(r.d), r.t || (String(r.d).match(/^data:([^;,]+)/) || [])[1]);
}

// Foto hari ini (dicatat hari ini atau untuk tanggal hari ini) tidak pernah dibuang otomatis
const photoIsToday = r => r.k === todayKey() || (r.ts > 0 && dateKey(new Date(r.ts)) === todayKey());
// Urutan pembuangan: foto tak terpakai dulu, lalu foto catatan lama, masing-masing dari yang tertua
function photosEvictable(usedIds) {
  const st = photosLoad();
  const used = new Set(usedIds || []);
  return Object.keys(st.items)
    .filter(id => !photoIsToday(st.items[id]))
    .sort((a, b) => (used.has(a) - used.has(b)) || num(st.items[a].ts, 0) - num(st.items[b].ts, 0));
}

// Buang foto terlama sampai muat dalam kuota. Catatan makanannya sendiri tetap utuh.
function photosPrune(needBytes, usedIds) {
  const st = photosLoad();
  const limit = PHOTO_STORE_BUDGET - Math.max(0, num(needBytes, 0));
  let removed = 0;
  let total = photosBytes();
  for (const id of photosEvictable(usedIds)) {
    if (total <= limit) break;
    total -= num(st.items[id].b, 0);
    delete st.items[id];
    removed++;
  }
  return removed;
}

// Simpan; bila peramban menolak karena penuh, buang foto terlama satu per satu lalu coba lagi.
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

// Hapus foto yang lebih tua dari settings.photos.keepDays (konsep Keamanan:
// data pribadi tidak disimpan lebih lama dari yang diperlukan).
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
// removed = jumlah foto lama yang dibuang supaya foto baru muat
function savePhotoResult(res, dateK) {
  if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Foto tidak tersedia.' };
  const st = photosRefresh();
  const id = uid('ph');
  const used = usedPhotoIds();
  const pruned = photosPrune(res.outBytes, used);
  st.items[id] = {
    d: res.dataUrl, w: res.w, h: res.h, b: res.outBytes, ob: res.origBytes,
    t: res.type, k: isDateKey(dateK) ? dateK : todayKey(), n: res.name.slice(0, 80), ts: Date.now(),
  };
  const saved = photosSaveFit(used);
  if (!saved.ok) {
    photosRefresh(); // batal: kembali ke isi terakhir yang benar-benar tersimpan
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
  photoStore = { v: 1, items: {} };
  try { localStorage.removeItem(PHOTO_STORE_KEY); } catch (_) { /* abaikan */ }
  // Lepaskan rujukan foto dari catatan makanan agar tidak ada tautan menggantung
  let touched = 0;
  for (const k of Object.keys(state.logs)) {
    for (const f of state.logs[k].foods) if (f.photo) { delete f.photo; touched++; }
  }
  if (touched) { userChanged = true; save(); }
  return touched;
}

// Semua id foto yang masih dirujuk catatan makanan
function usedPhotoIds() {
  const ids = [];
  for (const k of Object.keys(state.logs)) {
    for (const f of state.logs[k].foods) if (f.photo) ids.push(f.photo);
  }
  return ids;
}

// Foto yang tidak dirujuk catatan mana pun (mis. sisa pembatalan) dibuang
function photosCollectOrphans() {
  const st = photosRefresh();
  const used = new Set(usedPhotoIds());
  let removed = 0;
  for (const id of Object.keys(st.items)) if (!used.has(id)) { delete st.items[id]; removed++; }
  if (removed) photosSave();
  return removed;
}

/* ------------------------------------------------------------------
   17. AKUISISI: KAMERA & UNGGAHAN
   ------------------------------------------------------------------ */
// getUserMedia hanya tersedia di konteks aman (https atau localhost), jadi
// membuka index.html langsung dari file:// tidak bisa memakai kamera langsung.
const isSecureCtx = () => typeof window !== 'undefined' && (window.isSecureContext === true || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
const supportsLiveCamera = () => !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && isSecureCtx();
const isFileProtocol = () => typeof location !== 'undefined' && location.protocol === 'file:';

let activeStream = null;

// Izin kamera selalu diminta peramban lewat getUserMedia; pesan penjelasan
// ditampilkan lebih dulu di UI (lihat openPhotoScanner di js/modals.js).
async function startCamera(videoEl) {
  if (!supportsLiveCamera()) {
    throw new Error(isFileProtocol()
      ? 'Kamera langsung butuh website dijalankan lewat server (http://localhost atau https), bukan dibuka dari berkas. Pakai tombol "Unggah Foto" sebagai gantinya.'
      : 'Peramban ini tidak menyediakan akses kamera. Pakai tombol "Unggah Foto" sebagai gantinya.');
  }
  stopCamera();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
  } catch (e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') throw new Error('Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan peramban, atau pakai tombol "Unggah Foto".');
    if (n === 'NotFoundError' || n === 'OverconstrainedError') throw new Error('Tidak ada kamera yang terdeteksi di perangkat ini.');
    if (n === 'NotReadableError') throw new Error('Kamera sedang dipakai aplikasi lain.');
    throw new Error('Kamera gagal dibuka: ' + (e && e.message ? e.message : 'penyebab tidak diketahui') + '.');
  }
  activeStream = stream;
  if (videoEl) {
    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', '');
    videoEl.muted = true;
    try { await videoEl.play(); } catch (_) { /* autoplay ditahan; pengguna bisa ketuk */ }
  }
  return stream;
}

function stopCamera() {
  if (!activeStream) return;
  activeStream.getTracks().forEach(t => { try { t.stop(); } catch (_) { /* abaikan */ } });
  activeStream = null;
}

// Ambil satu bingkai dari video jadi File, lalu alirkan ke kompresi yang sama
async function captureFrame(videoEl) {
  const w = (videoEl && videoEl.videoWidth) || 0, h = (videoEl && videoEl.videoHeight) || 0;
  if (!w || !h) throw new Error('Kamera belum siap. Tunggu gambar muncul lalu coba lagi.');
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(videoEl, 0, 0, w, h);
  // Bingkai mentah diambil pada mutu tinggi; pengecilan dilakukan di compressImageFile
  const blob = await toBlobAsync(canvas, 'image/jpeg', 0.95);
  if (!blob) throw new Error('Bingkai kamera gagal diambil.');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return new File([blob], 'kamera-' + stamp + '.jpg', { type: 'image/jpeg' });
}

/* ---------- Statistik kompresi kumulatif (bukti konsep Kompresi) ---------- */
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
