/* =====================================================================
   Piringku — Pelacak kalori & makro harian, tiap makanan jadi struk.
   Kelompok 7 · Sistem Multimedia (CBK2CAB3)
   HTML + CSS + JavaScript murni, tanpa framework, pustaka, atau API luar.
   Semua proses & penyimpanan terjadi di browser (localStorage).
   ===================================================================== */
/* Piringku — Konstanta & database nutrisi lokal (D1)
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting. */
'use strict';

/* ------------------------------------------------------------------
   1. KONSTANTA
   ------------------------------------------------------------------ */
// Kunci v2: build sebelumnya pernah mengisi data contoh (streak, lencana, profil
// 43 kg / 156 cm) ke 'piringku:v1'. Kunci baru = mulai benar-benar kosong.
const STORAGE_KEY = 'piringku:v3'; // v3: semua pengunjung mulai kosong (data lama v2 dibuang)
const LEGACY_KEYS = ['piringku:v1', 'piringku:v1:backup', 'piringku:photos:v1', 'piringku:v2', 'piringku:v2:backup', 'piringku:photos:v2'];
const MAX_NAME = 40;       // batas nama makanan kustom / kebiasaan
const FACTOR_MIN = 0.1;    // batas faktor jumlah
const FACTOR_MAX = 50;

const MEALS = [
  { id: 'sarapan', label: 'Sarapan' },
  { id: 'siang', label: 'Makan Siang' },
  { id: 'malam', label: 'Makan Malam' },
  { id: 'camilan', label: 'Camilan' },
];
const MEAL_IDS = MEALS.map(m => m.id);
const mealLabel = id => (MEALS.find(m => m.id === id) || MEALS[0]).label;

const ACTIVITY = {
  sedentary: { factor: 1.2, label: 'Jarang bergerak (banyak duduk)' },
  light: { factor: 1.375, label: 'Ringan (olahraga 1–3 hari/minggu)' },
  moderate: { factor: 1.55, label: 'Sedang (olahraga 3–5 hari/minggu)' },
  active: { factor: 1.725, label: 'Aktif (olahraga berat 6–7 hari/minggu)' },
};

// Penyesuaian tujuan (Tabel 4 proposal) + rasio protein g/kg BB
const GOALS = {
  cut: { label: 'Cutting', icon: '✂️', delta: -500, proteinPerKg: 2.2, desc: 'Defisit 500 kkal untuk menurunkan lemak tubuh sambil menjaga massa otot.' },
  cut_light: { label: 'Cutting ringan', icon: '🥗', delta: -250, proteinPerKg: 2.0, desc: 'Defisit kecil 250 kkal, penurunan lebih pelan dan mudah dijaga.' },
  maintenance: { label: 'Maintenance', icon: '⚖️', delta: 0, proteinPerKg: 1.8, desc: 'Menjaga berat badan tetap stabil dengan energi seimbang.' },
  lean_bulk: { label: 'Lean bulk', icon: '📈', delta: 250, proteinPerKg: 2.0, desc: 'Surplus kecil 250 kkal untuk menambah otot dengan lemak minimal.' },
  bulk: { label: 'Bulking', icon: '💪', delta: 500, proteinPerKg: 2.0, desc: 'Surplus 500 kkal untuk membangun massa otot lebih cepat.' },
};

// DEFAULT_PROFILE hanya cadangan internal agar rumus tidak error (mis. data lama
// yang tidak lengkap). TIDAK pernah ditampilkan sebagai isian awal.
const DEFAULT_PROFILE = { gender: 'female', age: 20, weight: 55, height: 160, activity: 'moderate', goal: 'maintenance' };
// Profil saat aplikasi pertama dibuka: semua isian kosong sampai diisi pengguna.
const EMPTY_PROFILE = { gender: '', age: null, weight: null, height: null, activity: '', goal: '' };

const DEFAULT_HABITS = [
  { id: 'h-water', label: 'Minum Air Cukup (Target 2.000 ml)', type: 'water' },
  { id: 'h-sleep', label: 'Tidur Cukup 7 - 8 Jam', type: 'sleep' },
  { id: 'h-exercise', label: 'Aktivitas Fisik / Olahraga Ringan (30 menit)', type: 'exercise' },
  { id: 'h-veggie', label: 'Konsumsi Sayur & Serat Seimbang', type: 'habit' },
  { id: 'h-sugar', label: 'Batasi Makanan Manis / Gula Berlebih', type: 'habit' },
];
const WATER_TARGET = 2000;
const WATER_GLASS = 250;   // satu gelas, dipakai pengingat minum

/* ---------- Pengingat makan & minum (fitur 2) ---------- */
// days: 1 = Senin … 7 = Minggu (ISO). type menentukan ke mana "sudah dilakukan" dicatat.
const REMINDER_TYPES = {
  meal: { label: 'Waktu makan', icon: 'sparkles', cls: 'c-amber' },
  water: { label: 'Minum air', icon: 'droplets', cls: 'c-sky' },
};
const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

// Pengingat makan bawaan: Sarapan, Makan Siang, Makan Malam masing-masing SATU kali
// (+ pengingat minum air). Tidak ada entri "Sarapan" kedua.
const DEFAULT_REMINDERS = [
  { id: 'r-sarapan', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '07:00', days: ALL_DAYS.slice(), enabled: true },
  { id: 'r-siang', type: 'meal', meal: 'siang', label: 'Makan Siang', time: '12:00', days: ALL_DAYS.slice(), enabled: true },
  { id: 'r-malam', type: 'meal', meal: 'malam', label: 'Makan Malam', time: '19:00', days: ALL_DAYS.slice(), enabled: true },
  { id: 'r-air-pagi', type: 'water', label: 'Minum air pagi', time: '09:00', days: ALL_DAYS.slice(), enabled: true, ml: WATER_GLASS },
  { id: 'r-air-siang', type: 'water', label: 'Minum air siang', time: '13:30', days: ALL_DAYS.slice(), enabled: true, ml: WATER_GLASS },
  { id: 'r-air-sore', type: 'water', label: 'Minum air sore', time: '16:30', days: ALL_DAYS.slice(), enabled: true, ml: WATER_GLASS },
];
const MAX_REMINDERS = 20;

/* ---------- Pengaturan foto & notifikasi ---------- */
// Kompresi: sisi terpanjang (px) + mutu 0–1. Nilai bawaan dipilih supaya foto
// makanan masih jelas dikenali tapi muat di localStorage (lihat js/media.js).
const PHOTO_PRESETS = {
  hemat: { label: 'Hemat ruang', maxEdge: 480, quality: 0.6 },
  seimbang: { label: 'Seimbang (disarankan)', maxEdge: 720, quality: 0.72 },
  jelas: { label: 'Utamakan kejelasan', maxEdge: 1024, quality: 0.82 },
};
const PHOTO_STORE_KEY = 'piringku:photos:v3';
const PHOTO_STORE_BUDGET = 3_000_000; // ± 3 MB untuk seluruh foto (localStorage ± 5 MB)
const PHOTO_MAX_INPUT = 25 * 1024 * 1024; // tolak berkas di atas 25 MB sebelum dibaca

const DEFAULT_SETTINGS = {
  photos: { enabled: true, preset: 'seimbang', keepDays: 30 },
  notify: { enabled: true, sound: true },
};

/* ---------- Pilihan otomatis saat mencatat ----------
   Dipakai bila riwayat masih sedikit. Setelah ada catatan, urutan saran
   diambil dari kebiasaan makan pengguna sendiri (lihat suggestFoods). */
const MEAL_STARTERS = {
  sarapan: ['nasi_uduk', 'bubur_ayam', 'telur_ceplok', 'roti_tawar', 'oatmeal', 'kopi_susu_gula_aren', 'teh_manis', 'pisang_ambon'],
  siang: ['nasi_putih', 'ayam_goreng_paha', 'tempe_goreng', 'tahu_goreng', 'sayur_sop', 'mie_ayam', 'gado_gado', 'es_jeruk'],
  malam: ['nasi_putih', 'ikan_lele_goreng', 'sate_ayam', 'bakso_kuah', 'nasi_goreng', 'tumis_kangkung', 'soto_ayam', 'telur_dadar'],
  camilan: ['gorengan_bakwan', 'pisang_goreng', 'martabak_manis', 'apel', 'kopi_susu_gula_aren', 'bubble_tea_boba', 'klepon', 'jeruk_manis'],
};

/* ---------- Laporan kesehatan ---------- */
const REPORT_PERIODS = [
  { id: '7', days: 7, label: '7 hari' },
  { id: '14', days: 14, label: '14 hari' },
  { id: '30', days: 30, label: '30 hari' },
];

/* ------------------------------------------------------------------
   2. DATABASE NUTRISI LOKAL (D1)
   PERHATIAN: semua nilai gizi di bawah adalah PERKIRAAN (src 'est'),
   belum diverifikasi ke TKPI (Kemenkes RI, 2017) / panganku.org.
   Hidangan campuran bisa meleset ±20–30%.
   Format: [id, nama, satuan, gram/porsi, kkal, protein, karbo, lemak,
            kata kunci (huruf kecil), gula tambahan (g), kategori]
   ------------------------------------------------------------------ */
const FOOD_CATEGORIES = [
  { id: 'karbo', label: 'Nasi & karbohidrat' },
  { id: 'hewani', label: 'Lauk hewani' },
  { id: 'nabati', label: 'Lauk nabati' },
  { id: 'sayur', label: 'Sayur & kuah' },
  { id: 'campuran', label: 'Hidangan campuran' },
  { id: 'buah', label: 'Buah' },
  { id: 'minuman', label: 'Minuman' },
  { id: 'camilan', label: 'Camilan' },
];

const FOOD_DB_RAW = [
  // Nasi & karbohidrat
  ['nasi_putih', 'Nasi putih', 'piring', 150, 263, 4.5, 59.6, 0.5, ['nasi', 'nasi putih', 'nasi pth', 'sego', 'nasi beras'], 0, 'karbo'],
  ['nasi_putih_centong', 'Nasi putih (centong)', 'centong', 100, 175, 3, 39.7, 0.3, ['centong nasi', 'sendok nasi'], 0, 'karbo'],
  ['nasi_merah', 'Nasi merah', 'piring', 150, 224, 4.4, 48, 1.2, ['nasi merah', 'beras merah'], 0, 'karbo'],
  ['nasi_uduk', 'Nasi uduk', 'piring', 150, 300, 4.8, 52, 8, ['nasi uduk', 'nasi gurih'], 0, 'karbo'],
  ['nasi_kuning', 'Nasi kuning', 'piring', 150, 290, 4.8, 50, 7.5, ['nasi kuning', 'naskun'], 0, 'karbo'],
  ['lontong', 'Lontong', 'potong', 100, 144, 2.6, 31.6, 0.2, ['lontong', 'lontong sayur polos'], 0, 'karbo'],
  ['ketupat', 'Ketupat', 'buah', 100, 144, 2.6, 31.6, 0.2, ['ketupat', 'kupat'], 0, 'karbo'],
  ['bubur_nasi', 'Bubur nasi', 'mangkok', 200, 144, 2.6, 31, 0.4, ['bubur nasi polos', 'bubur putih'], 0, 'karbo'],
  ['kentang_rebus', 'Kentang rebus', 'buah sedang', 150, 125, 3, 29, 0.2, ['kentang', 'kentang rebus'], 0, 'karbo'],
  ['singkong_rebus', 'Singkong rebus', 'potong', 100, 146, 1.2, 34.9, 0.3, ['singkong rebus', 'ubi kayu', 'kasepe'], 0, 'karbo'],
  ['ubi_jalar_rebus', 'Ubi jalar rebus', 'buah sedang', 135, 119, 1.4, 27.7, 0.4, ['ubi jalar', 'ubi rebus', 'ketela rambat', 'telo'], 0, 'karbo'],
  ['jagung_rebus', 'Jagung rebus', 'tongkol', 100, 108, 3.3, 22.8, 1.4, ['jagung rebus', 'jagung manis'], 0, 'karbo'],
  ['roti_tawar', 'Roti tawar', 'lembar', 25, 62, 2, 12.5, 0.5, ['roti tawar', 'roti putih', 'roti'], 1, 'karbo'],
  ['roti_gandum', 'Roti gandum', 'lembar', 30, 75, 3, 13.5, 1, ['roti gandum', 'whole wheat'], 1, 'karbo'],
  ['mi_instan_goreng', 'Mi instan goreng', 'bungkus', 85, 380, 7, 52, 16, ['indomie goreng', 'mie instan goreng', 'mi goreng instan'], 3, 'karbo'],
  ['mi_instan_kuah', 'Mi instan kuah', 'bungkus', 75, 330, 7, 45, 13, ['indomie kuah', 'mie instan kuah', 'mie rebus instan'], 2, 'karbo'],
  ['bihun', 'Bihun', 'gelas', 50, 180, 2.4, 41, 0.1, ['bihun', 'mihun'], 0, 'karbo'],
  ['mi_basah_rebus', 'Mi basah rebus', 'gelas', 100, 87, 0.6, 14, 3.3, ['mie basah', 'mi kuning'], 0, 'karbo'],
  ['oatmeal', 'Oatmeal', 'mangkok', 40, 150, 5.4, 26, 2.8, ['oatmeal', 'havermut', 'oat'], 0, 'karbo'],
  ['sagu_papeda', 'Sagu / papeda', 'mangkok', 200, 140, 0.2, 34, 0.2, ['papeda', 'sagu'], 0, 'karbo'],
  ['sereal_jagung', 'Sereal jagung', 'mangkok', 30, 114, 2.1, 25, 0.3, ['cornflakes', 'sereal'], 3, 'karbo'],
  ['kentang_goreng', 'Kentang goreng', 'porsi', 100, 312, 3.4, 41, 15, ['kentang goreng', 'french fries', 'fries'], 0, 'karbo'],
  ['nasi_tim', 'Nasi tim', 'mangkok', 200, 180, 3.6, 39, 0.6, ['nasi tim polos'], 0, 'karbo'],
  ['talas_rebus', 'Talas rebus', 'potong', 100, 98, 1.9, 23.7, 0.2, ['talas', 'keladi'], 0, 'karbo'],
  ['roti_burger_bun', 'Roti burger / bun', 'buah', 60, 160, 5, 29, 2.5, ['roti burger', 'bun'], 3, 'karbo'],
  // Lauk hewani
  ['telur_ayam_rebus', 'Telur ayam rebus', 'butir', 60, 93, 7.5, 0.4, 6.4, ['telur rebus', 'endog rebus', 'telur ayam'], 0, 'hewani'],
  ['telur_ceplok', 'Telur ceplok', 'butir', 60, 120, 7.5, 0.4, 9.5, ['telur ceplok', 'telur mata sapi', 'telur goreng'], 0, 'hewani'],
  ['telur_dadar', 'Telur dadar', 'butir', 65, 150, 8, 1.5, 12.5, ['telur dadar', 'dadar telur', 'omelet'], 0, 'hewani'],
  ['telur_balado', 'Telur balado', 'butir', 70, 150, 7.6, 4, 11.5, ['telur balado'], 1, 'hewani'],
  ['telur_puyuh', 'Telur puyuh', 'butir', 10, 18, 1.3, 0.1, 1.3, ['telur puyuh', 'puyuh'], 0, 'hewani'],
  ['telur_asin', 'Telur asin', 'butir', 70, 136, 9.6, 1, 10, ['telur asin', 'telur bebek asin'], 0, 'hewani'],
  ['ayam_goreng_paha', 'Ayam goreng paha', 'potong', 80, 230, 18, 3, 16, ['ayam goreng', 'paha goreng', 'ayam goreng paha'], 0, 'hewani'],
  ['ayam_goreng_dada', 'Ayam goreng dada', 'potong', 100, 260, 25, 3.5, 16, ['dada goreng', 'ayam goreng dada'], 0, 'hewani'],
  ['ayam_goreng_tepung', 'Ayam goreng tepung', 'potong', 110, 300, 20, 12, 19, ['ayam krispi', 'ayam crispy', 'fried chicken', 'kfc'], 0, 'hewani'],
  ['ayam_bakar', 'Ayam bakar', 'potong', 90, 200, 22, 4, 10.5, ['ayam bakar', 'ayam panggang'], 4, 'hewani'],
  ['ayam_geprek', 'Ayam geprek', 'potong', 120, 350, 22, 14, 23, ['ayam geprek', 'geprek'], 0, 'hewani'],
  ['ayam_penyet', 'Ayam penyet', 'potong', 100, 280, 22, 4, 19.5, ['ayam penyet'], 0, 'hewani'],
  ['dada_ayam_rebus', 'Dada ayam rebus', 'potong', 100, 165, 31, 0, 3.6, ['dada ayam rebus', 'chicken breast', 'ayam rebus'], 0, 'hewani'],
  ['opor_ayam', 'Opor ayam', 'potong + kuah', 150, 250, 18, 4, 18, ['opor ayam', 'opor'], 0, 'hewani'],
  ['ayam_kecap', 'Ayam kecap', 'potong', 100, 220, 19, 9, 12, ['ayam kecap'], 6, 'hewani'],
  ['rendang_sapi', 'Rendang sapi', 'potong', 50, 195, 11, 4, 15, ['rendang', 'randang', 'rendang daging'], 0, 'hewani'],
  ['empal_daging', 'Empal daging', 'potong', 50, 150, 12, 5, 9, ['empal', 'empal gepuk', 'gepuk'], 4, 'hewani'],
  ['semur_daging', 'Semur daging', 'potong + kuah', 100, 190, 14, 8, 11, ['semur daging', 'semur'], 6, 'hewani'],
  ['daging_sapi_rebus', 'Daging sapi rebus', 'potong', 50, 100, 9.5, 0, 7, ['daging sapi', 'daging rebus'], 0, 'hewani'],
  ['sate_ayam', 'Sate ayam', '10 tusuk + bumbu', 150, 380, 30, 15, 22, ['sate ayam', 'sate madura', 'satay'], 8, 'hewani'],
  ['sate_kambing', 'Sate kambing', '10 tusuk', 150, 420, 32, 10, 28, ['sate kambing'], 6, 'hewani'],
  ['ikan_goreng_kembung', 'Ikan goreng (kembung)', 'ekor', 80, 170, 16, 1, 11, ['ikan goreng', 'ikan kembung goreng', 'kembung'], 0, 'hewani'],
  ['ikan_lele_goreng', 'Ikan lele goreng', 'ekor', 100, 240, 18, 3, 17, ['lele goreng', 'pecel lele', 'lele'], 0, 'hewani'],
  ['ikan_bandeng_presto', 'Ikan bandeng presto', 'ekor sedang', 100, 296, 20, 0, 24, ['bandeng presto', 'bandeng'], 0, 'hewani'],
  ['ikan_nila_bakar', 'Ikan nila bakar', 'ekor', 150, 230, 30, 4, 10, ['nila bakar', 'ikan nila', 'ikan bakar'], 3, 'hewani'],
  ['ikan_tongkol_balado', 'Ikan tongkol balado', 'potong', 70, 150, 16, 4, 7.5, ['tongkol balado', 'tongkol', 'ikan tongkol'], 1, 'hewani'],
  ['ikan_asin_goreng', 'Ikan asin goreng', 'potong', 15, 60, 6, 0, 4, ['ikan asin', 'gereh', 'jambal'], 0, 'hewani'],
  ['ikan_teri_goreng', 'Ikan teri goreng', 'sdm', 10, 45, 4.5, 0.5, 2.8, ['teri goreng', 'teri', 'ikan teri'], 0, 'hewani'],
  ['udang_goreng', 'Udang goreng', '5 ekor', 50, 120, 10, 4, 7, ['udang goreng', 'udang'], 0, 'hewani'],
  ['cumi_goreng_tepung', 'Cumi goreng tepung', 'porsi', 80, 220, 12, 15, 12, ['cumi goreng', 'calamari', 'cumi tepung'], 0, 'hewani'],
  ['pindang_ikan', 'Pindang ikan', 'ekor', 70, 130, 17, 1, 6, ['pindang', 'ikan pindang'], 0, 'hewani'],
  ['sosis_ayam', 'Sosis ayam', 'buah', 25, 60, 2.8, 2.5, 4.3, ['sosis', 'sosis ayam'], 0, 'hewani'],
  ['nugget_ayam', 'Nugget ayam', 'potong', 20, 55, 2.6, 3.5, 3.4, ['nugget', 'naget'], 0, 'hewani'],
  ['kornet_sapi', 'Kornet sapi', 'sdm', 20, 45, 3.2, 0.6, 3.4, ['kornet', 'corned beef'], 0, 'hewani'],
  ['hati_ayam_goreng', 'Hati ayam goreng', 'buah', 40, 95, 10, 1, 5.5, ['hati ayam', 'ati ampela', 'ampela'], 0, 'hewani'],
  ['bakso_daging_butir', 'Bakso daging (butir)', 'butir', 20, 40, 2.5, 4, 1.5, ['butir bakso', 'pentol'], 0, 'hewani'],
  ['abon_sapi', 'Abon sapi', 'sdm', 10, 49, 1.8, 5, 2.6, ['abon', 'abon sapi'], 3, 'hewani'],
  ['ikan_salmon_panggang', 'Ikan salmon panggang', 'potong', 100, 206, 22, 0, 12, ['salmon'], 0, 'hewani'],
  ['dendeng_balado', 'Dendeng balado', 'potong', 30, 130, 8, 8, 7, ['dendeng', 'dendeng balado'], 4, 'hewani'],
  ['ayam_suwir', 'Ayam suwir', 'sdm', 20, 45, 5, 1, 2.4, ['ayam suwir'], 0, 'hewani'],
  // Lauk nabati
  ['tempe_goreng', 'Tempe goreng', 'potong', 50, 170, 10, 8, 11, ['tempe goreng', 'tempe', 'tempeh'], 0, 'nabati'],
  ['tempe_bacem', 'Tempe bacem', 'potong', 50, 160, 9, 14, 8, ['tempe bacem', 'bacem tempe'], 8, 'nabati'],
  ['tempe_mendoan', 'Tempe mendoan', 'potong', 60, 200, 8, 15, 12, ['mendoan', 'tempe mendoan'], 0, 'nabati'],
  ['orek_tempe', 'Orek tempe', 'sdm', 25, 70, 3.5, 5.5, 4, ['orek tempe', 'kering tempe'], 4, 'nabati'],
  ['tahu_goreng', 'Tahu goreng', 'potong', 50, 115, 5.5, 2.5, 9, ['tahu goreng', 'tahu'], 0, 'nabati'],
  ['tahu_bacem', 'Tahu bacem', 'potong', 50, 100, 5, 8, 5.5, ['tahu bacem'], 6, 'nabati'],
  ['tahu_kukus_rebus', 'Tahu kukus/rebus', 'potong', 50, 40, 5.4, 0.8, 2.3, ['tahu kukus', 'tahu rebus', 'tahu putih'], 0, 'nabati'],
  ['tahu_isi', 'Tahu isi', 'buah', 60, 150, 5, 12, 9, ['tahu isi', 'tahu berontak', 'tahu sumedang isi'], 0, 'nabati'],
  ['perkedel_kentang', 'Perkedel kentang', 'buah', 50, 110, 2.5, 10, 6.5, ['perkedel', 'bergedel', 'perkedel kentang'], 0, 'nabati'],
  ['perkedel_jagung', 'Perkedel jagung', 'buah', 40, 120, 2.5, 13, 6.5, ['perkedel jagung', 'bakwan jagung', 'dadar jagung'], 0, 'nabati'],
  ['oncom_goreng', 'Oncom goreng', 'potong', 50, 130, 6, 12, 6.5, ['oncom'], 0, 'nabati'],
  ['kacang_merah_rebus', 'Kacang merah rebus', 'sdm', 25, 30, 2.1, 5.5, 0.1, ['kacang merah'], 0, 'nabati'],
  ['kacang_hijau_rebus', 'Kacang hijau rebus', 'sdm', 25, 30, 2, 5.5, 0.1, ['kacang hijau rebus'], 0, 'nabati'],
  ['edamame_rebus', 'Edamame rebus', 'mangkok', 100, 121, 11, 9, 5, ['edamame', 'kedelai muda'], 0, 'nabati'],
  ['sambal_goreng_tempe_kering', 'Sambal goreng tempe kering', 'sdm', 25, 110, 4, 10, 6, ['sambal goreng tempe', 'kering kentang tempe'], 6, 'nabati'],
  // Sayur & kuah
  ['sayur_bayam_bening', 'Sayur bayam bening', 'mangkok', 150, 40, 2.5, 6, 0.5, ['sayur bening', 'bayam bening', 'sayur bayam'], 0, 'sayur'],
  ['sayur_sop', 'Sayur sop', 'mangkok', 200, 80, 3, 12, 2, ['sayur sop', 'sop sayur', 'sup sayur'], 0, 'sayur'],
  ['sayur_asem', 'Sayur asem', 'mangkok', 200, 80, 2.5, 14, 1.5, ['sayur asem', 'sayur asam'], 3, 'sayur'],
  ['sayur_lodeh', 'Sayur lodeh', 'mangkok', 200, 150, 4, 10, 11, ['sayur lodeh', 'lodeh'], 0, 'sayur'],
  ['tumis_kangkung', 'Tumis kangkung', 'piring kecil', 100, 95, 3, 5, 7, ['kangkung', 'tumis kangkung', 'cah kangkung', 'plecing kangkung'], 0, 'sayur'],
  ['capcay', 'Capcay', 'piring kecil', 150, 120, 6, 10, 6.5, ['capcay', 'cap cay'], 1, 'sayur'],
  ['tumis_buncis', 'Tumis buncis', 'piring kecil', 100, 80, 2, 7, 5, ['tumis buncis', 'buncis'], 0, 'sayur'],
  ['tumis_tauge', 'Tumis tauge', 'piring kecil', 100, 70, 3, 5, 4.5, ['tauge', 'toge', 'tumis toge'], 0, 'sayur'],
  ['sayur_nangka_gulai', 'Sayur nangka (gulai)', 'mangkok', 150, 140, 3, 12, 9.5, ['gulai nangka', 'sayur nangka'], 8, 'sayur'],
  ['gudeg', 'Gudeg', 'porsi', 150, 200, 3.5, 30, 7.5, ['gudeg', 'gudeg jogja'], 15, 'sayur'],
  ['urap_sayur', 'Urap sayur', 'piring kecil', 100, 110, 3.5, 10, 6.5, ['urap', 'urapan', 'kluban'], 1, 'sayur'],
  ['lalapan_timun_kol_kemangi', 'Lalapan (timun, kol, kemangi)', 'porsi', 50, 10, 0.6, 2, 0.1, ['lalapan', 'lalap'], 0, 'sayur'],
  ['sambal_terasi', 'Sambal terasi', 'sdm', 15, 25, 0.4, 2.5, 1.5, ['sambal', 'sambel', 'sambal terasi'], 1, 'sayur'],
  ['brokoli_rebus', 'Brokoli rebus', 'mangkok', 100, 35, 2.4, 7, 0.4, ['brokoli'], 0, 'sayur'],
  ['wortel_rebus', 'Wortel rebus', 'mangkok', 100, 36, 0.8, 8, 0.2, ['wortel'], 0, 'sayur'],
  ['sayur_labu_siam', 'Sayur labu siam', 'mangkok', 150, 60, 1.5, 7, 3, ['labu siam', 'sayur labu'], 0, 'sayur'],
  ['sayur_daun_singkong', 'Sayur daun singkong', 'mangkok', 150, 130, 5, 9, 9, ['daun singkong', 'gulai daun singkong'], 0, 'sayur'],
  ['sup_jagung', 'Sup jagung', 'mangkok', 200, 140, 4, 20, 4.5, ['sup jagung', 'sop jagung'], 2, 'sayur'],
  ['sayur_kangkung_bening_sayur_bayam_merah', 'Sayur kangkung bening / sayur bayam merah', 'mangkok', 150, 40, 2.5, 6, 0.5, ['bayam merah'], 0, 'sayur'],
  ['pare_tumis', 'Pare tumis', 'piring kecil', 100, 70, 1.5, 5, 5, ['pare', 'paria'], 0, 'sayur'],
  ['terong_balado', 'Terong balado', 'piring kecil', 100, 110, 1.5, 8, 8, ['terong balado', 'terong', 'terung'], 2, 'sayur'],
  ['kuah_bakso_tanpa_isi', 'Kuah bakso (tanpa isi)', 'mangkok', 250, 40, 1.5, 3, 2.5, ['kuah bakso'], 0, 'sayur'],
  // Hidangan campuran
  ['nasi_goreng', 'Nasi goreng', 'piring', 250, 450, 12, 60, 17, ['nasi goreng', 'nasgor', 'nasi goreng biasa'], 3, 'campuran'],
  ['nasi_goreng_telur', 'Nasi goreng telur', 'piring', 300, 550, 18, 62, 25, ['nasgor telur', 'nasi goreng telur'], 3, 'campuran'],
  ['mie_goreng_warung', 'Mie goreng (warung)', 'piring', 250, 450, 11, 55, 20, ['mie goreng', 'mi goreng', 'bakmi goreng'], 4, 'campuran'],
  ['mie_ayam', 'Mie ayam', 'mangkok', 300, 450, 18, 60, 15, ['mie ayam', 'mi ayam', 'bakmi ayam'], 5, 'campuran'],
  ['mie_ayam_bakso', 'Mie ayam bakso', 'mangkok', 380, 530, 25, 65, 18, ['mie ayam bakso', 'mi ayam bakso'], 5, 'campuran'],
  ['bakso_kuah', 'Bakso kuah', 'mangkok', 350, 350, 20, 35, 14, ['bakso', 'baso', 'bakso kuah', 'bakso sapi'], 1, 'campuran'],
  ['soto_ayam', 'Soto ayam', 'mangkok', 350, 250, 18, 15, 13, ['soto ayam', 'soto', 'soto lamongan'], 0, 'campuran'],
  ['soto_ayam_nasi', 'Soto ayam + nasi', 'porsi', 500, 510, 22, 75, 13.5, ['soto nasi', 'nasi soto'], 0, 'campuran'],
  ['soto_betawi', 'Soto betawi', 'mangkok', 350, 400, 20, 12, 30, ['soto betawi'], 0, 'campuran'],
  ['rawon', 'Rawon', 'mangkok', 350, 300, 22, 10, 19, ['rawon'], 0, 'campuran'],
  ['gado_gado', 'Gado-gado', 'piring', 300, 400, 14, 35, 24, ['gado gado'], 10, 'campuran'],
  ['ketoprak', 'Ketoprak', 'piring', 300, 420, 14, 50, 18, ['ketoprak'], 10, 'campuran'],
  ['pecel_sayur', 'Pecel sayur', 'piring', 250, 300, 10, 30, 16, ['pecel', 'nasi pecel sayur', 'sayur pecel'], 10, 'campuran'],
  ['karedok', 'Karedok', 'piring', 200, 250, 8, 20, 15, ['karedok'], 8, 'campuran'],
  ['lotek', 'Lotek', 'piring', 250, 320, 11, 30, 18, ['lotek'], 10, 'campuran'],
  ['nasi_padang_rendang', 'Nasi padang (rendang)', 'bungkus', 400, 750, 25, 85, 34, ['nasi padang', 'nasi bungkus padang'], 0, 'campuran'],
  ['nasi_campur', 'Nasi campur', 'piring', 350, 600, 22, 75, 23, ['nasi campur', 'nasi rames', 'nasi warteg'], 3, 'campuran'],
  ['nasi_kucing', 'Nasi kucing', 'bungkus', 100, 170, 4, 32, 3, ['nasi kucing', 'sego kucing'], 1, 'campuran'],
  ['nasi_uduk_komplit', 'Nasi uduk komplit', 'piring', 300, 600, 20, 65, 29, ['nasi uduk komplit'], 2, 'campuran'],
  ['nasi_kuning_komplit', 'Nasi kuning komplit', 'piring', 300, 580, 19, 65, 27, ['nasi kuning komplit', 'tumpeng'], 3, 'campuran'],
  ['nasi_liwet', 'Nasi liwet', 'piring', 300, 520, 16, 65, 21, ['nasi liwet'], 0, 'campuran'],
  ['nasi_pecel', 'Nasi pecel', 'piring', 350, 500, 14, 80, 14, ['nasi pecel'], 10, 'campuran'],
  ['lontong_sayur', 'Lontong sayur', 'piring', 350, 420, 10, 55, 18, ['lontong sayur'], 2, 'campuran'],
  ['bubur_ayam', 'Bubur ayam', 'mangkok', 350, 370, 15, 50, 12, ['bubur ayam'], 2, 'campuran'],
  ['kwetiau_goreng', 'Kwetiau goreng', 'piring', 250, 480, 12, 60, 21, ['kwetiau', 'kwetiaw goreng'], 4, 'campuran'],
  ['capcay_kuah_nasi', 'Capcay kuah + nasi', 'porsi', 400, 450, 15, 70, 12, ['nasi capcay'], 2, 'campuran'],
  ['siomay', 'Siomay', 'porsi', 250, 350, 15, 40, 14, ['siomay', 'somay'], 10, 'campuran'],
  ['batagor', 'Batagor', 'porsi', 200, 400, 13, 35, 23, ['batagor'], 10, 'campuran'],
  ['pempek_kapal_selam', 'Pempek kapal selam', 'buah + cuko', 200, 380, 15, 55, 11, ['pempek', 'empek empek', 'kapal selam'], 18, 'campuran'],
  ['ketupat_sayur', 'Ketupat sayur', 'piring', 350, 420, 10, 55, 18, ['ketupat sayur'], 2, 'campuran'],
  ['gulai_kambing', 'Gulai kambing', 'mangkok', 200, 330, 18, 6, 26, ['gulai kambing', 'gule kambing'], 0, 'campuran'],
  ['tongseng', 'Tongseng', 'mangkok', 200, 300, 18, 12, 20, ['tongseng'], 8, 'campuran'],
  ['sop_buntut', 'Sop buntut', 'mangkok', 350, 400, 25, 15, 27, ['sop buntut', 'sup buntut'], 0, 'campuran'],
  ['coto_makassar', 'Coto Makassar', 'mangkok', 300, 350, 25, 8, 24, ['coto makassar', 'coto'], 0, 'campuran'],
  ['konro', 'Konro', 'mangkok', 350, 420, 28, 8, 30, ['konro', 'sop konro'], 2, 'campuran'],
  ['martabak_telur', 'Martabak telur', 'potong', 75, 200, 7, 15, 12.5, ['martabak telur', 'martabak asin'], 0, 'campuran'],
  ['nasi_goreng_seafood', 'Nasi goreng seafood', 'piring', 300, 520, 20, 62, 21, ['nasgor seafood'], 3, 'campuran'],
  ['mie_rebus_warung', 'Mie rebus (warung)', 'mangkok', 350, 400, 12, 50, 16, ['mie rebus', 'mi rebus', 'mie kuah'], 3, 'campuran'],
  ['nasi_ayam_geprek', 'Nasi + ayam geprek', 'porsi', 300, 610, 26, 74, 24, ['paket geprek', 'nasi geprek'], 0, 'campuran'],
  ['nasi_pecel_lele', 'Nasi + pecel lele', 'porsi', 300, 550, 22, 65, 22, ['paket pecel lele'], 1, 'campuran'],
  ['seblak', 'Seblak', 'mangkok', 300, 400, 10, 50, 18, ['seblak'], 2, 'campuran'],
  ['cilok_kuah_bumbu', 'Cilok kuah/bumbu', 'porsi', 150, 280, 4, 50, 7, ['cilok'], 8, 'campuran'],
  ['mie_aceh', 'Mie Aceh', 'piring', 300, 520, 18, 60, 23, ['mie aceh'], 2, 'campuran'],
  ['nasi_ayam_hainan', 'Nasi ayam hainan', 'piring', 350, 580, 28, 70, 20, ['nasi hainan', 'nasi ayam'], 1, 'campuran'],
  ['burger_fast_food', 'Burger (fast food)', 'buah', 150, 390, 18, 40, 17, ['burger', 'hamburger'], 6, 'campuran'],
  ['pizza', 'Pizza', 'potong', 100, 270, 11, 33, 10, ['pizza'], 3, 'campuran'],
  ['sushi_roll', 'Sushi roll', '8 potong', 200, 300, 9, 55, 5, ['sushi'], 8, 'campuran'],
  ['ayam_taliwang', 'Ayam taliwang', 'potong + nasi', 350, 600, 30, 70, 22, ['ayam taliwang'], 3, 'campuran'],
  // Buah
  ['pisang_ambon', 'Pisang ambon', 'buah', 100, 92, 1, 24, 0.2, ['pisang', 'pisang ambon', 'gedang'], 0, 'buah'],
  ['pisang_raja', 'Pisang raja', 'buah', 75, 90, 0.9, 23, 0.2, ['pisang raja'], 0, 'buah'],
  ['apel', 'Apel', 'buah sedang', 150, 87, 0.4, 22, 0.3, ['apel', 'apple'], 0, 'buah'],
  ['jeruk_manis', 'Jeruk manis', 'buah', 110, 50, 1, 12, 0.2, ['jeruk', 'jeruk manis', 'jeruk medan'], 0, 'buah'],
  ['pepaya', 'Pepaya', 'potong', 100, 46, 0.5, 12.2, 0, ['pepaya', 'kates'], 0, 'buah'],
  ['semangka', 'Semangka', 'potong', 180, 50, 0.9, 12, 0.2, ['semangka', 'watermelon'], 0, 'buah'],
  ['mangga_harum_manis', 'Mangga harum manis', 'buah', 200, 104, 0.8, 26, 0.4, ['mangga', 'mangga harum manis'], 0, 'buah'],
  ['melon', 'Melon', 'potong', 190, 70, 1.1, 16, 0.2, ['melon'], 0, 'buah'],
  ['nanas', 'Nanas', 'potong', 95, 38, 0.4, 9.9, 0.2, ['nanas', 'nenas', 'pineapple'], 0, 'buah'],
  ['salak', 'Salak', 'buah', 50, 39, 0.2, 10, 0, ['salak'], 0, 'buah'],
  ['rambutan', 'Rambutan', '8 buah', 75, 52, 0.7, 13, 0.1, ['rambutan'], 0, 'buah'],
  ['jambu_biji', 'Jambu biji', 'buah', 100, 49, 0.9, 12.2, 0.3, ['jambu biji', 'jambu klutuk', 'guava'], 0, 'buah'],
  ['anggur', 'Anggur', '10 buah', 50, 35, 0.3, 9, 0.1, ['anggur'], 0, 'buah'],
  ['alpukat', 'Alpukat', 'buah sedang', 150, 128, 1.4, 11, 10.5, ['alpukat', 'avokad', 'apokat'], 0, 'buah'],
  ['durian', 'Durian', '4 biji', 100, 134, 2.5, 28, 3, ['durian', 'duren'], 0, 'buah'],
  ['belimbing', 'Belimbing', 'buah', 125, 45, 0.5, 11, 0.5, ['belimbing'], 0, 'buah'],
  ['sawo', 'Sawo', 'buah', 55, 51, 0.3, 13, 0.6, ['sawo'], 0, 'buah'],
  ['nangka', 'Nangka', '5 biji', 50, 53, 0.6, 14, 0.2, ['buah nangka'], 0, 'buah'],
  ['duku_langsat', 'Duku/langsat', '10 buah', 80, 50, 0.8, 13, 0.2, ['duku', 'langsat'], 0, 'buah'],
  ['kurma', 'Kurma', '3 buah', 24, 67, 0.6, 18, 0.1, ['kurma', 'dates'], 0, 'buah'],
  // Minuman
  ['air_putih', 'Air putih', 'gelas', 250, 0, 0, 0, 0, ['air', 'air putih', 'air mineral', 'aqua'], 0, 'minuman'],
  ['teh_manis', 'Teh manis', 'gelas', 250, 80, 0, 20, 0, ['teh manis', 'es teh manis', 'es teh', 'esteh'], 20, 'minuman'],
  ['teh_tawar', 'Teh tawar', 'gelas', 250, 2, 0, 0.3, 0, ['teh tawar', 'teh tanpa gula'], 0, 'minuman'],
  ['kopi_hitam_manis', 'Kopi hitam manis', 'gelas', 200, 60, 0.3, 15, 0, ['kopi', 'kopi hitam', 'kopi tubruk'], 15, 'minuman'],
  ['kopi_susu_gula_aren', 'Kopi susu (gula aren)', 'gelas', 250, 180, 4, 28, 5.5, ['kopi susu', 'es kopi susu', 'kopi kekinian'], 20, 'minuman'],
  ['kopi_sachet_3in1', 'Kopi sachet 3in1', 'gelas', 200, 110, 1, 18, 4, ['kopi sachet', 'kopi instan', 'good day', 'kapal api mix'], 14, 'minuman'],
  ['susu_sapi_full_cream', 'Susu sapi full cream', 'gelas', 200, 122, 6.4, 9.4, 6.6, ['susu', 'susu sapi', 'susu uht'], 0, 'minuman'],
  ['susu_kental_manis', 'Susu kental manis', 'sdm', 20, 64, 1.6, 11, 1.7, ['skm', 'susu kental manis', 'kental manis'], 9, 'minuman'],
  ['teh_botol_kemasan', 'Teh botol kemasan', 'botol', 350, 140, 0, 35, 0, ['teh botol', 'teh kotak', 'teh pucuk'], 34, 'minuman'],
  ['es_jeruk', 'Es jeruk', 'gelas', 250, 110, 0.5, 27, 0.1, ['es jeruk', 'jus jeruk manis'], 18, 'minuman'],
  ['jus_alpukat', 'Jus alpukat', 'gelas', 250, 250, 2, 30, 14, ['jus alpukat', 'jus apokat'], 20, 'minuman'],
  ['jus_jambu', 'Jus jambu', 'gelas', 250, 130, 0.8, 32, 0.3, ['jus jambu'], 18, 'minuman'],
  ['es_cendol_dawet', 'Es cendol/dawet', 'gelas', 250, 250, 1.5, 45, 7, ['cendol', 'dawet', 'es dawet'], 30, 'minuman'],
  ['es_campur', 'Es campur', 'mangkok', 300, 300, 2, 60, 6, ['es campur', 'es teler'], 40, 'minuman'],
  ['wedang_jahe', 'Wedang jahe', 'gelas', 200, 70, 0, 18, 0, ['wedang jahe', 'jahe anget'], 17, 'minuman'],
  ['minuman_bersoda', 'Minuman bersoda', 'kaleng', 330, 140, 0, 35, 0, ['soda', 'coca cola', 'sprite', 'fanta'], 35, 'minuman'],
  ['bubble_tea_boba', 'Bubble tea/boba', 'cup', 500, 350, 2, 60, 10, ['boba', 'bubble tea', 'thai tea', 'milk tea'], 40, 'minuman'],
  ['susu_kedelai_manis', 'Susu kedelai manis', 'gelas', 250, 120, 7, 14, 4, ['susu kedelai', 'sari kedelai', 'soya'], 10, 'minuman'],
  ['es_kelapa_muda', 'Es kelapa muda', 'gelas', 300, 110, 0.6, 26, 0.6, ['es kelapa', 'air kelapa', 'degan'], 15, 'minuman'],
  ['jamu_kunyit_asam', 'Jamu kunyit asam', 'botol', 250, 90, 0, 22, 0, ['jamu', 'kunyit asam'], 20, 'minuman'],
  ['cokelat_panas', 'Cokelat panas', 'gelas', 250, 190, 6, 28, 6, ['coklat panas', 'milo', 'hot chocolate'], 18, 'minuman'],
  ['minuman_isotonik', 'Minuman isotonik', 'botol', 500, 130, 0, 32, 0, ['pocari', 'isotonik', 'mizone'], 32, 'minuman'],
  ['yakult', 'Yakult', 'botol', 65, 50, 0.8, 11, 0, ['yakult'], 10, 'minuman'],
  ['bajigur_bandrek', 'Bajigur/bandrek', 'gelas', 200, 150, 1.5, 22, 6.5, ['bajigur', 'bandrek'], 18, 'minuman'],
  ['wedang_ronde', 'Wedang ronde', 'mangkok', 250, 200, 2.5, 40, 3.5, ['ronde', 'wedang ronde'], 25, 'minuman'],
  // Camilan
  ['gorengan_bakwan', 'Gorengan bakwan', 'buah', 40, 130, 2, 12, 8, ['bakwan', 'bala bala', 'ote ote', 'heci'], 0, 'camilan'],
  ['pisang_goreng', 'Pisang goreng', 'buah', 60, 160, 1.2, 24, 6.5, ['pisang goreng', 'gedang goreng', 'pisgor'], 2, 'camilan'],
  ['tahu_goreng_tepung_gorengan', 'Tahu goreng tepung (gorengan)', 'buah', 40, 110, 3.5, 8, 7, ['tahu crispy', 'tahu krispi'], 0, 'camilan'],
  ['tempe_goreng_tepung', 'Tempe goreng tepung', 'potong', 40, 140, 6, 9, 9, ['tempe tepung', 'tempe goreng tepung'], 0, 'camilan'],
  ['cireng', 'Cireng', 'buah', 30, 100, 0.2, 15, 4, ['cireng'], 0, 'camilan'],
  ['risoles', 'Risoles', 'buah', 50, 150, 4, 15, 8, ['risol', 'risoles'], 0, 'camilan'],
  ['lumpia_lunpia_goreng', 'Lumpia/lunpia goreng', 'buah', 60, 170, 4.5, 18, 9, ['lumpia', 'lunpia', 'spring roll'], 2, 'camilan'],
  ['pastel', 'Pastel', 'buah', 50, 170, 3.5, 18, 9.5, ['pastel', 'pastel goreng'], 1, 'camilan'],
  ['martabak_manis', 'Martabak manis', 'potong', 75, 280, 5, 38, 12, ['martabak manis', 'terang bulan', 'kue bandung'], 15, 'camilan'],
  ['kue_lapis', 'Kue lapis', 'potong', 50, 120, 1, 22, 3.5, ['kue lapis', 'lapis'], 12, 'camilan'],
  ['lapis_legit', 'Lapis legit', 'potong', 30, 130, 2, 12, 8.5, ['lapis legit', 'spekkoek'], 8, 'camilan'],
  ['klepon', 'Klepon', '5 buah', 50, 110, 1, 22, 2, ['klepon'], 8, 'camilan'],
  ['onde_onde', 'Onde-onde', 'buah', 50, 180, 3.5, 25, 7.5, ['onde onde'], 8, 'camilan'],
  ['kue_cucur', 'Kue cucur', 'buah', 50, 180, 1.5, 30, 6, ['kue cucur', 'cucur'], 15, 'camilan'],
  ['serabi', 'Serabi', 'buah', 60, 140, 2, 25, 3.5, ['serabi', 'surabi'], 8, 'camilan'],
  ['dadar_gulung', 'Dadar gulung', 'buah', 50, 130, 1.5, 22, 4, ['dadar gulung', 'kue dadar'], 9, 'camilan'],
  ['kue_putu', 'Kue putu', '5 buah', 60, 120, 1.2, 24, 2, ['putu', 'kue putu'], 8, 'camilan'],
  ['lemper_ayam', 'Lemper ayam', 'buah', 60, 140, 4.5, 22, 4, ['lemper'], 1, 'camilan'],
  ['arem_arem', 'Arem-arem', 'buah', 100, 180, 4.5, 30, 4.5, ['arem arem'], 0, 'camilan'],
  ['kue_lumpur', 'Kue lumpur', 'buah', 50, 140, 2.5, 18, 6.5, ['kue lumpur'], 10, 'camilan'],
  ['bolu_kukus', 'Bolu kukus', 'buah', 40, 120, 2, 22, 2.5, ['bolu kukus', 'bolu mekar'], 12, 'camilan'],
  ['bolu_cake', 'Bolu/cake', 'potong', 50, 190, 3, 27, 8, ['bolu', 'cake', 'kue bolu'], 15, 'camilan'],
  ['brownies_kukus', 'Brownies kukus', 'potong', 50, 200, 2.5, 27, 9.5, ['brownies', 'brownis'], 17, 'camilan'],
  ['donat_gula', 'Donat gula', 'buah', 50, 200, 3, 24, 10, ['donat', 'donut'], 8, 'camilan'],
  ['roti_manis_isi_cokelat', 'Roti manis isi cokelat', 'buah', 70, 250, 6, 38, 8, ['roti coklat', 'roti manis', 'roti isi'], 12, 'camilan'],
  ['kue_nastar', 'Kue nastar', 'biji', 10, 50, 0.5, 6, 2.8, ['nastar'], 3, 'camilan'],
  ['kastengel', 'Kastengel', 'biji', 8, 40, 1, 3.5, 2.5, ['kastengel', 'kaasstengels'], 0, 'camilan'],
  ['putri_salju', 'Putri salju', 'biji', 8, 40, 0.5, 5, 2, ['putri salju'], 3, 'camilan'],
  ['keripik_singkong', 'Keripik singkong', 'genggam', 30, 150, 0.5, 20, 7.5, ['keripik singkong', 'kripik singkong', 'balado singkong'], 1, 'camilan'],
  ['keripik_kentang', 'Keripik kentang', 'bungkus kecil', 35, 190, 2.3, 18, 12, ['chitato', 'keripik kentang', 'potato chips'], 0, 'camilan'],
  ['keripik_tempe', 'Keripik tempe', 'genggam', 30, 160, 5, 10, 11, ['keripik tempe', 'kripik tempe'], 0, 'camilan'],
  ['kerupuk_udang', 'Kerupuk udang', 'buah besar', 10, 50, 0.6, 6.5, 2.5, ['kerupuk', 'krupuk', 'kerupuk udang'], 0, 'camilan'],
  ['kerupuk_kulit', 'Kerupuk kulit', 'genggam', 15, 80, 9, 0, 5, ['kerupuk kulit', 'rambak', 'krecek'], 0, 'camilan'],
  ['emping_melinjo', 'Emping melinjo', 'genggam', 20, 100, 2, 13, 4.5, ['emping'], 0, 'camilan'],
  ['rempeyek_kacang', 'Rempeyek kacang', 'buah', 20, 100, 2.5, 9, 6, ['rempeyek', 'peyek'], 0, 'camilan'],
  ['kacang_tanah_goreng', 'Kacang tanah goreng', 'genggam', 25, 145, 6, 4, 12, ['kacang goreng', 'kacang tanah', 'kacang atom'], 0, 'camilan'],
  ['makaroni_pedas', 'Makaroni pedas', 'bungkus kecil', 30, 150, 1.5, 18, 8, ['makaroni pedas', 'makaroni goreng'], 0, 'camilan'],
  ['basreng', 'Basreng', 'genggam', 30, 140, 3, 14, 8, ['basreng', 'baso goreng'], 0, 'camilan'],
  ['kue_cubit', 'Kue cubit', '5 buah', 50, 160, 3, 24, 6, ['kue cubit'], 10, 'camilan'],
  ['kue_pukis', 'Kue pukis', 'buah', 35, 100, 2, 15, 3.5, ['pukis', 'kue pukis'], 5, 'camilan'],
  ['kue_apem', 'Kue apem', 'buah', 50, 120, 2, 24, 1.5, ['apem', 'kue apem'], 8, 'camilan'],
  ['getuk', 'Getuk', 'potong', 50, 120, 0.5, 28, 1, ['getuk', 'gethuk'], 8, 'camilan'],
  ['tiwul', 'Tiwul', 'porsi', 100, 170, 1, 40, 0.5, ['tiwul'], 5, 'camilan'],
  ['kolak_pisang', 'Kolak pisang', 'mangkok', 200, 250, 2, 45, 8, ['kolak', 'kolak pisang'], 25, 'camilan'],
  ['bubur_kacang_hijau', 'Bubur kacang hijau', 'mangkok', 200, 230, 7, 40, 5, ['burjo', 'bubur kacang hijau', 'kacang ijo'], 20, 'camilan'],
  ['bubur_sumsum', 'Bubur sumsum', 'mangkok', 150, 180, 1.5, 32, 5.5, ['bubur sumsum'], 18, 'camilan'],
  ['es_krim', 'Es krim', 'scoop/cup', 70, 140, 2.5, 17, 7, ['es krim', 'ice cream'], 14, 'camilan'],
  ['cokelat_batang', 'Cokelat batang', 'batang kecil', 30, 160, 2, 17, 9.5, ['coklat', 'cokelat', 'silverqueen', 'chocolate'], 15, 'camilan'],
  ['biskuit_kelapa_marie', 'Biskuit kelapa/marie', '4 keping', 30, 135, 2, 21, 4.5, ['biskuit', 'roma kelapa', 'marie', 'regal'], 7, 'camilan'],
  ['wafer', 'Wafer', '2 keping', 20, 105, 1, 13, 5.5, ['wafer', 'tango', 'nabati'], 7, 'camilan'],
  ['biskuit_krim_sandwich', 'Biskuit krim (sandwich)', '3 keping', 30, 150, 1.5, 20, 7, ['oreo', 'biskuit krim', 'sandwich cookies'], 10, 'camilan'],
  ['roti_bakar_cokelat_keju', 'Roti bakar cokelat keju', 'porsi', 150, 450, 12, 55, 20, ['roti bakar', 'roti bakar coklat'], 15, 'camilan'],
  ['pisang_molen', 'Pisang molen', 'buah', 40, 140, 2, 19, 6.5, ['molen', 'pisang molen'], 3, 'camilan'],
  ['tahu_walik_tahu_bakso', 'Tahu walik/tahu bakso', 'buah', 40, 90, 4, 6, 5.5, ['tahu bakso', 'tahu walik'], 0, 'camilan'],
  ['otak_otak', 'Otak-otak', '5 buah', 75, 130, 6, 16, 4.5, ['otak otak'], 3, 'camilan'],
  ['bakpia', 'Bakpia', 'buah', 35, 130, 3, 22, 3.5, ['bakpia', 'pia'], 8, 'camilan'],
  ['kue_kering_cokelat_chip', 'Kue kering cokelat chip', '3 keping', 30, 150, 1.5, 19, 7.5, ['cookies', 'good time', 'kue kering'], 9, 'camilan'],
  ['gemblong_getas', 'Gemblong/getas', 'buah', 40, 140, 1, 25, 4, ['gemblong', 'getas'], 10, 'camilan'],
  ['kue_talam', 'Kue talam', 'potong', 50, 110, 1, 20, 3, ['talam', 'kue talam'], 9, 'camilan'],
  ['kue_mangkok', 'Kue mangkok', 'buah', 40, 110, 1.5, 24, 0.5, ['kue mangkok', 'bolu mangkok'], 10, 'camilan'],
  ['popcorn_manis', 'Popcorn manis', 'mangkok', 30, 140, 1.5, 24, 4.5, ['popcorn', 'berondong'], 10, 'camilan'],
  ['singkong_goreng', 'Singkong goreng', 'potong', 70, 180, 1, 30, 6.5, ['singkong goreng', 'sukun goreng'], 0, 'camilan'],
  ['ubi_goreng', 'Ubi goreng', 'potong', 70, 160, 1, 26, 6, ['ubi goreng', 'ketela goreng', 'telo goreng'], 0, 'camilan'],
  ['combro', 'Combro', 'buah', 50, 150, 1.5, 18, 8, ['combro', 'gemet'], 0, 'camilan'],
  ['misro', 'Misro', 'buah', 40, 140, 0.5, 20, 6.5, ['misro'], 6, 'camilan'],
  ['kacang_rebus', 'Kacang rebus', 'mangkok', 100, 145, 6.5, 13, 7.5, ['kacang rebus', 'kacang tanah rebus'], 0, 'camilan'],
  ['telur_gulung', 'Telur gulung', 'tusuk', 30, 70, 3.5, 3, 5, ['telur gulung'], 0, 'camilan'],
  ['sempol_ayam', 'Sempol ayam', 'tusuk', 40, 90, 3, 10, 4, ['sempol'], 0, 'camilan'],
  ['rujak_buah_bumbu', 'Rujak buah + bumbu', 'porsi', 200, 200, 2, 40, 4, ['rujak', 'rujak buah'], 15, 'camilan'],
  ['asinan_bogor', 'Asinan Bogor', 'porsi', 200, 150, 3, 28, 3, ['asinan', 'asinan bogor'], 15, 'camilan'],
];
// FOOD_DB dibentuk di nutrition.js (butuh normKey).

/* ------------------------------------------------------------------
   3. DATABASE OLAHRAGA (MET, 2024 Adult Compendium of Physical Activities)
   kkal (perkiraan) = MET × berat (kg) × menit ÷ 60.
   Zumba & SKJ memakai kode proksi; kode tenis 15675 perlu dicek ulang.
   ------------------------------------------------------------------ */
const EXERCISE_DB = [
  { id: 'lari_santai', name: 'Lari santai (~8 km/j)', met: 8.5, code: '12030', aliases: ['jogging', 'joging', 'lari pelan'] },
  { id: 'lari_sedang', name: 'Lari sedang (~10 km/j)', met: 9.3, code: '12050', aliases: ['lari', 'running'] },
  { id: 'lari_cepat', name: 'Lari cepat (~12 km/j)', met: 11.8, code: '12080', aliases: ['sprint', 'lari kencang'] },
  { id: 'jogging_umum', name: 'Jogging (tempo bebas)', met: 7.5, code: '12020', aliases: ['jogging umum'] },
  { id: 'jalan_santai', name: 'Jalan santai (~4 km/j)', met: 3, code: '17170', aliases: ['jalan kaki', 'jalan pagi'] },
  { id: 'jalan_sedang', name: 'Jalan sedang (~5 km/j)', met: 3.8, code: '17190', aliases: ['jalan biasa'] },
  { id: 'jalan_cepat', name: 'Jalan cepat (~6 km/j)', met: 4.8, code: '17200', aliases: ['brisk walk', 'power walk'] },
  { id: 'jalan_sangat_cepat', name: 'Jalan sangat cepat (6,5-7 km/j)', met: 5.5, code: '17220', aliases: ['speed walk'] },
  { id: 'sepeda_santai', name: 'Bersepeda santai (~9 km/j)', met: 3.5, code: '01018', aliases: ['gowes santai', 'sepeda'] },
  { id: 'sepeda_sedang', name: 'Bersepeda sedang (16-19 km/j)', met: 6.8, code: '01020', aliases: ['gowes', 'cycling'] },
  { id: 'sepeda_cepat', name: 'Bersepeda cepat (22-25 km/j)', met: 10, code: '01040', aliases: ['road bike', 'balap sepeda'] },
  { id: 'sepeda_statis', name: 'Sepeda statis (sedang)', met: 6, code: '01220', aliases: ['stationary bike', 'spinning'] },
  { id: 'renang_santai', name: 'Renang santai', met: 6, code: '18310', aliases: ['berenang', 'swimming'] },
  { id: 'renang_sedang', name: 'Renang gaya bebas pelan', met: 5.8, code: '18240', aliases: ['renang gaya bebas'] },
  { id: 'renang_dada', name: 'Renang gaya dada (rekreasi)', met: 5.3, code: '18265', aliases: ['gaya katak'] },
  { id: 'renang_cepat', name: 'Renang gaya bebas cepat', met: 9.8, code: '18230', aliases: ['renang laps'] },
  { id: 'gym_ringan', name: 'Angkat beban / gym (sedang)', met: 3.5, code: '02054', aliases: ['fitness', 'weight training', 'nge-gym'] },
  { id: 'gym_berat', name: 'Angkat beban berat', met: 6, code: '02050', aliases: ['bodybuilding', 'powerlifting'] },
  { id: 'sirkuit', name: 'Circuit training', met: 5, code: '02035', aliases: ['sirkuit'] },
  { id: 'hiit_sedang', name: 'HIIT (sedang)', met: 7, code: '02210', aliases: ['interval'] },
  { id: 'hiit_berat', name: 'HIIT (berat / Tabata)', met: 11, code: '02214', aliases: ['tabata', 'burpees'] },
  { id: 'kalistenik', name: 'Push-up / sit-up (kalistenik)', met: 3.8, code: '02022', aliases: ['calisthenics', 'senam lantai'] },
  { id: 'badminton_santai', name: 'Badminton santai', met: 5.5, code: '15030', aliases: ['bulu tangkis', 'bultang'] },
  { id: 'badminton_kompetitif', name: 'Badminton kompetitif', met: 7, code: '15020', aliases: ['bulu tangkis tanding'] },
  { id: 'futsal', name: 'Futsal', met: 7.8, code: '15195', aliases: [] },
  { id: 'sepak_bola', name: 'Sepak bola (santai)', met: 7, code: '15610', aliases: ['soccer'] },
  { id: 'sepak_bola_kompetitif', name: 'Sepak bola (pertandingan)', met: 9.5, code: '15605', aliases: [] },
  { id: 'basket', name: 'Basket', met: 7.5, code: '15055', aliases: ['bola basket', 'basketball'] },
  { id: 'voli', name: 'Voli (santai)', met: 3, code: '15720', aliases: ['bola voli', 'volleyball'] },
  { id: 'voli_kompetitif', name: 'Voli (kompetitif)', met: 6, code: '15711', aliases: [] },
  { id: 'voli_pantai', name: 'Voli pantai', met: 8, code: '15725', aliases: [] },
  { id: 'yoga', name: 'Yoga (hatha)', met: 2.3, code: '02150', aliases: ['yoga'] },
  { id: 'power_yoga', name: 'Power yoga', met: 4, code: '02160', aliases: ['vinyasa'] },
  { id: 'pilates', name: 'Pilates', met: 2.8, code: '02105', aliases: [] },
  { id: 'lompat_tali', name: 'Lompat tali', met: 11, code: '02068', aliases: ['skipping', 'jump rope'] },
  { id: 'senam_aerobik', name: 'Senam aerobik (high impact)', met: 8, code: '02006', aliases: ['aerobik'] },
  { id: 'senam_low_impact', name: 'Senam aerobik (low impact)', met: 4.8, code: '02005', aliases: ['senam'] },
  { id: 'zumba', name: 'Zumba (proksi: aerobik umum)', met: 7.3, code: '02000', aliases: ['dance fitness'] },
  { id: 'senam_skj', name: 'Senam SKJ / senam pagi (proksi)', met: 4.8, code: '02005', aliases: ['skj', 'senam pagi', 'senam lansia'] },
  { id: 'hiking', name: 'Mendaki / hiking', met: 6, code: '17080', aliases: ['naik gunung', 'trekking'] },
  { id: 'hiking_ringan', name: 'Jalan di bukit (tanpa beban)', met: 5.3, code: '17082', aliases: [] },
  { id: 'naik_tangga', name: 'Naik tangga', met: 6.8, code: '17131', aliases: ['stairs'] },
  { id: 'tenis_meja', name: 'Tenis meja', met: 4, code: '15660', aliases: ['pingpong'] },
  { id: 'tenis', name: 'Tenis lapangan', met: 6.8, code: '15675', aliases: ['tennis'] },
  { id: 'silat_latihan', name: 'Silat / bela diri (latihan ringan)', met: 5.3, code: '15425', aliases: ['pencak silat', 'karate', 'taekwondo'] },
  { id: 'silat', name: 'Silat / bela diri (sedang)', met: 10.3, code: '15430', aliases: ['judo', 'martial arts'] },
  { id: 'panjat_tebing', name: 'Panjat tebing', met: 8, code: '15533', aliases: ['climbing'] },
  { id: 'bouldering', name: 'Bouldering / panjat ringan', met: 5.8, code: '15537', aliases: [] },
  { id: 'menari', name: 'Menari (tari tradisional)', met: 4.5, code: '03025', aliases: ['tari', 'dansa'] },
  { id: 'menari_kontemporer', name: 'Menari kontemporer / umum', met: 3.8, code: '03070', aliases: ['dance'] },
  { id: 'lainnya', name: 'Olahraga lain', met: 5.0, code: '', aliases: [] }, // untuk data lama hasil migrasi
];
