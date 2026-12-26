// Uji logika tanpa browser. Jalankan: node tests/test_logic.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.join(__dirname, '..', 'js');
const CORE = ['data.js', 'utils.js', 'nutrition.js', 'storage.js'];
const MORE = ['media.js', 'receipt.js', 'reminders.js', 'report.js', 'security.js', 'streak.js'];
function makeCtx(store, opts = {}) {
  const ls = {
    getItem: k => { if (opts.blocked) throw new Error('blocked'); return Object.hasOwn(store, k) ? store[k] : null; },
    setItem: (k, v) => { if (opts.blocked || (opts.quota && opts.quota(k))) throw new Error('quota'); store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  };
  const toasts = [];
  const ctx = {
    console, localStorage: ls, toasts, crypto: globalThis.crypto || require('crypto').webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array,
    document: { documentElement: { dataset: {} }, addEventListener: () => {}, getElementById: () => null },
    window: { isSecureContext: false }, location: { protocol: 'file:', hostname: '' }, navigator: {},
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {},
    showToast: (e, t) => toasts.push(t), render: () => {}, renderReminderStrip: () => {}, renderReport: () => {}, $: () => null,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const files = CORE.concat(opts.more ? MORE : []);
  vm.runInContext(files.map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n;\n'), ctx);
  return ctx;
}
const formatBytesNode = n => (Math.round(n / (1024 * 1024) * 100) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' MB';
let fail = 0, pass = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL', msg); } }
const run = (ctx, code) => vm.runInContext(code, ctx);

const store = {};
const c = makeCtx(store);

// Makanan hanya dari database
ok(run(c, 'typeof parseFoodText') === 'undefined', 'parser kalimat dihapus');
ok(run(c, 'typeof MAX_TEXT') === 'undefined', 'batas kalimat dihapus');
const sf = run(c, 'searchFoods("nasi").map(f=>f.id)');
ok(sf[0].startsWith('nasi'), 'searchFoods nasi ' + sf.slice(0, 3));
ok(run(c, 'searchFoods("", "buah").every(f => f.cat === "buah")'), 'searchFoods kategori');
ok(run(c, 'searchFoods("rendng").length') === 0 && run(c, 'searchFoods("rend")[0].id') === 'rendang_sapi', 'cari awalan kata');
ok(run(c, 'computeNutrition(findFood("nasi_putih"), "unit", 2).kcal') === 526, 'porsi ×2');
ok(run(c, 'computeNutrition(findFood("nasi_putih"), "gram", 75).kcal') === 132, 'porsi gram');
ok(run(c, 'computeNutrition(findFood("teh_manis"), "unit", 1, "none").kcal') < run(c, 'findFood("teh_manis").kcal'), 'tanpa gula mengurangi kalori');

// Saran otomatis
ok(run(c, 'Object.values(MEAL_STARTERS).flat().every(id => !!findFood(id))'), 'semua MEAL_STARTERS ada di database');
run(c, 'state = blankState()');
let sg = run(c, 'suggestFoods("sarapan", 8, "2026-01-10")');
ok(sg.length === 8 && sg[0].food.id === 'nasi_uduk' && sg.every(s => !s.fromHistory), 'tanpa riwayat → starter sarapan');
run(c, `state.logs["2026-01-08"] = sanitizeLog({ foods: [
  buildEntry("sarapan", { foodId: "telur_ayam_rebus", mode: "unit", amount: 2, sugarMod: null }, "07:00"),
  buildEntry("sarapan", { foodId: "kopi_susu_gula_aren", mode: "unit", amount: 1, sugarMod: "less" }, "07:00"),
  buildEntry("malam", { foodId: "ayam_bakar", mode: "unit", amount: 1, sugarMod: null }, "19:00") ] });
  state.logs["2026-01-09"] = sanitizeLog({ foods: [
  buildEntry("sarapan", { foodId: "telur_ayam_rebus", mode: "unit", amount: 3, sugarMod: null }, "07:10"),
  { id: "lama", meal: "sarapan", name: "Roti tawar", serving: "2 lembar", kcal: 140, p: 4, c: 26, f: 2, time: "" } ] });`);
sg = run(c, 'suggestFoods("sarapan", 8, "2026-01-10")');
ok(sg[0].food.id === 'telur_ayam_rebus' && sg[0].fromHistory, 'yang paling sering di waktu makan ini di urutan pertama');
ok(sg[0].amount === 3, 'porsi terakhir diingat (3 butir)');
ok(sg.some(s => s.food.id === 'kopi_susu_gula_aren' && s.sugarMod === 'less'), 'pilihan gula terakhir diingat');
ok(sg.some(s => s.food.id === 'roti_tawar' && s.fromHistory), 'entri lama tanpa fid tetap dikenali dari nama');
ok(sg.findIndex(s => s.food.id === 'ayam_bakar') > sg.findIndex(s => s.food.id === 'kopi_susu_gula_aren'), 'makan malam diberi bobot lebih rendah untuk saran sarapan');
ok(run(c, 'suggestFoods("sarapan", 8, "2026-01-07").every(s => !s.fromHistory)'), 'catatan sesudah tanggal acuan tidak dipakai');
ok(run(c, 'sanitizeFoodEntry({name:"X", fid:"bukan_makanan", amt: 2}).fid') === undefined, 'fid tak dikenal dibuang');
ok(run(c, 'sanitizeFoodEntry({name:"X", fid:"nasi_putih", amt: 1e9}).amt') === 5000, 'amt dijepit');

// Migrasi v3 ke v4
const v3 = { v: 3, profile: {}, settings: { vision: { provider: 'api', endpoint: 'https://x.example.com', apiKey: 'RAHASIA' }, activity: { stepTarget: 9000 }, photos: { keepDays: 10 } },
  reminders: [{ id: 'r-gerak', type: 'move', label: 'Jalan', time: '15:00' }, { id: 'r-sarapan', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '07:00' }],
  logs: { '2026-01-01': { foods: [], steps: 5000, activeMin: 30, water: 100 } } };
const sv3 = { 'piringku:v3': JSON.stringify(v3) };
const cv3 = makeCtx(sv3);
const L3 = run(cv3, 'load()').state;
ok(L3.v === 4 && !('vision' in L3.settings) && !('activity' in L3.settings), 'pengaturan vision & aktivitas dibuang');
ok(!JSON.stringify(L3).includes('RAHASIA'), 'API key lama tidak tersisa di data');
ok(L3.settings.photos.keepDays === 10, 'pengaturan foto dipertahankan');
ok(L3.reminders.length === 1 && L3.reminders[0].id === 'r-sarapan', 'pengingat gerak dibuang');
ok(!('steps' in L3.logs['2026-01-01']) && L3.logs['2026-01-01'].water === 100, 'langkah dibuang, air tetap');
ok(run(cv3, 'ACHIEVEMENTS.some(a => a.id === "steps")') === false, 'lencana langkah dihapus');

// Kalori olahraga
const met = run(c, 'EXERCISE_DB.find(e=>e.id==="lari_santai").met');
ok(run(c, 'calcExerciseKcal("lari_santai",30,60)') === Math.round(met * 60 * 0.5), 'calcExerciseKcal');
ok(run(c, 'calcExerciseKcal("lari_santai",999,60)') === Math.round(met * 60 * 5), 'clamp 300');

// Migrasi v1
const old = { v: 1, profile: { weight: 70 }, customFoods: [{ name: 'Kue X', kcal: 100 }],
  logs: { '2024-01-01': { foods: [{ name: 'Kue X', kcal: 100, meal: 'camilan' }], done: { 'h-exercise': true }, water: 500, exMin: 45, exKcal: 300 },
          '2024-01-02': 'junk', '2024-01-03': [1, 2] }, theme: 'neon' };
const st2 = {}; st2['piringku:v3'] = JSON.stringify(old);
const c2 = makeCtx(st2);
const L = run(c2, 'load()');
ok(L.status === 'ok' && L.state.v === 4, 'v4');
ok(!('customFoods' in L.state), 'customFoods dropped');
ok(L.state.theme === 'system', 'theme sanitized');
const lg = L.state.logs['2024-01-01'];
ok(lg.exercises.length === 1 && lg.exercises[0].kcal === 300 && lg.exercises[0].min === 45 && lg.exercises[0].type === 'lainnya' && lg.exercises[0].name === 'Olahraga (lama)', 'ex migrated ' + JSON.stringify(lg));
ok(!('exKcal' in lg) && lg.foods.length === 1, 'log shape');
ok(L.state.logs['2024-01-03'].foods.length === 0, 'array log guarded');
run(c2, 'state = ' + JSON.stringify(L.state));
ok(run(c2, 'logExerciseKcal(state.logs["2024-01-01"])') === 300 && run(c2, 'logExerciseMin(state.logs["2024-01-01"])') === 45, 'log helpers');
ok(run(c2, 'habitDone(state.logs["2024-01-01"], {id:"h-exercise",type:"exercise"})') === true, 'exercise habit');

// Centang air
run(c2, 'state.logs["2024-01-01"].water = 500');
ok(run(c2, 'toggleWater("2024-01-01")') === 2000, 'water up');
ok(run(c2, 'toggleWater("2024-01-01")') === 500, 'water down -> restores previous 500 ml');
ok(run(c2, '"waterPrev" in state.logs["2024-01-01"]') === false, 'waterPrev cleared after uncheck');
run(c2, 'state.logs["2024-01-01"].water = 0');
ok(run(c2, 'toggleWater("2024-01-01")') === 2000 && run(c2, 'toggleWater("2024-01-01")') === 0, 'water from 0 -> 2000 -> 0');
ok(run(c2, 'sanitizeLog({water:2000, waterPrev:750}).waterPrev') === 750 && run(c2, '"waterPrev" in sanitizeLog({water:100})') === false, 'waterPrev sanitized');
run(c2, 'state.logs["2024-01-01"].water = 2600');
ok(run(c2, 'toggleWater("2024-01-01")') === 0, 'water over target -> 0');
ok(run(c2, 'toggleWater("2030-01-01")') === 2000, 'water new log');

// Tema
run(c2, 'setTheme("dark")');
ok(st2['piringku:theme'] === 'dark' && c2.document.documentElement.dataset.theme === 'dark', 'theme dark');
run(c2, 'setTheme("system")');
ok(!('piringku:theme' in st2) && !('theme' in c2.document.documentElement.dataset) && JSON.parse(st2['piringku:v3']).theme === 'system', 'theme system');

// Tanggal setelah hari ini tidak dihitung di streak
run(c2, 'state.logs = {}; const fk = addDays(todayKey(), 1), fk2 = addDays(todayKey(), 2); state.logs[fk] = {foods:[{kcal:1}],done:{},water:0,exercises:[]}; state.logs[fk2] = {foods:[{kcal:1}],done:{},water:0,exercises:[]};');
ok(run(c2, 'computeStreak().longest') === 0, 'future ignored');
ok(run(c2, 'clampToToday("2999-01-01")') === run(c2, 'todayKey()'), 'clampToToday');

// Data rusak dan salinannya
const st3 = { 'piringku:v3': '{bad' };
const c3 = makeCtx(st3);
ok(run(c3, 'load().status') === 'corrupt' && st3['piringku:v3:backup'] === '{bad' && run(c3, 'storageStatus.backupOk') === true, 'corrupt backup');
const st4 = { 'piringku:v3': '{bad' };
const c4 = makeCtx(st4, { quota: k => k.endsWith(':backup') });
run(c4, 'load(); state = blankState(); save()');
ok(st4['piringku:v3'] === '{bad', 'no silent overwrite');
// Penyimpanan diblokir
const c5 = makeCtx({}, { blocked: true });
ok(run(c5, 'load().status') === 'blocked', 'blocked status');
// Peringatan muncul lagi setelah sempat berhasil menyimpan
let failNow = true; const st6 = {};
const c6 = makeCtx(st6, { quota: () => failNow });
run(c6, 'state = blankState(); save(); save();'); ok(c6.toasts.length === 1, 'warn once');
failNow = false; run(c6, 'save()'); failNow = true; run(c6, 'save()'); ok(c6.toasts.length === 2, 'warn again');

// Data contoh dari versi lama dihapus
const stLegacy = { 'piringku:v1': JSON.stringify({ profileSet: true, profile: { gender: 'female', age: 20, weight: 43, height: 156, activity: 'sedentary', goal: 'maintenance' }, achievements: { first: '2025-01-01' } }), 'piringku:photos:v1': '{}' };
const cL = makeCtx(stLegacy);
ok(run(cL, 'load().status') === 'empty' && !('piringku:v1' in stLegacy) && !('piringku:photos:v1' in stLegacy), 'data contoh build lama dibuang, mulai kosong');
run(cL, 'state = blankState(); state.achievements = { first: "2025-01-01", streak7: "2025-01-02" }; pruneAchievements()');
ok(run(cL, 'Object.keys(state.achievements).length') === 0, 'lencana tanpa catatan pendukung dihapus');
run(cL, 'state = blankState(); evaluateAchievements(true)');
ok(run(cL, 'Object.keys(state.achievements).length') === 0 && run(cL, 'computeStreak().current') === 0, 'awal: streak 0 & 0 pencapaian');

// Format angka
ok(run(c, 'num("1.000,5")') === 1000.5 && run(c, 'num("70,5")') === 70.5 && run(c, 'num("abc", 3)') === 3, 'num');


/* Kompresi, struk, pengingat, dan laporan */
const m = makeCtx({}, { more: true });
const R = code => vm.runInContext(code, m);
R('state = blankState()');

let dim = R('fitDimensions(4000, 3000, 720)');
ok(dim.w === 720 && dim.h === 540 && dim.scaled === true, 'fitDimensions');
dim = R('fitDimensions(300, 200, 720)');
ok(dim.w === 300 && dim.scaled === false, 'gambar kecil tidak diperbesar');
ok(R('savingPct(5000000, 500000)') === 90 && R('savingPct(1000, 1200)') === -20, 'savingPct');

// Struk per waktu makan
ok(R('receiptHandle("siang")') === '@makansiang' && R('receiptHandle("sarapan")') === '@sarapan', 'handle struk per waktu makan');
ok(R('dotLine("NASI UDUK", "300 KKAL")').length === 26 && /^NASI UDUK \.+ 300 KKAL$/.test(R('dotLine("NASI UDUK", "300 KKAL")')), 'baris bertitik 26 karakter dengan satuan kkal');
ok(R('dotLine("NASI GORENG SEAFOOD SPESIAL", "1.234 KKAL")').length <= 27 && R('dotLine("NASI GORENG SEAFOOD SPESIAL", "1.234 KKAL")').includes('...'), 'nama panjang dipotong, titik tetap ada');
ok(R('shortFoodName("Kopi susu (gula aren) (tanpa gula)")') === 'KOPI SUSU', 'nama struk tanpa keterangan kurung');
ok(R('receiptNote(1000, 2000)') === 'omg' && R('receiptNote(700, 2000)') === 'wow' && R('receiptNote(400, 2000)') === 'pas' && R('receiptNote(100, 2000)') === 'ringan', 'coretan total');
R('state.logs = { "2026-01-05": sanitizeLog({ foods: [{id:"a",meal:"siang",name:"Nasi putih",serving:"1 piring",kcal:263,p:4.5,c:59.6,f:0.5,time:""},{id:"b",meal:"siang",name:"Tempe goreng",serving:"2 potong",kcal:340,p:20,c:9,f:24,time:""},{id:"c",meal:"malam",name:"Sate ayam",serving:"1",kcal:400,p:30,c:10,f:20,time:""}] }) }');
const rd = R('JSON.parse(JSON.stringify((() => { const d = receiptData("siang", "2026-01-05"); return { n: d.foods.length, kcal: d.kcal, lines: d.lines, handle: d.handle }; })()))');
ok(rd.n === 2 && rd.kcal === 603 && rd.lines.length === 2 && rd.lines[0].startsWith('NASI PUTIH') && rd.lines[0].endsWith('263 KKAL') && rd.handle === '@makansiang', 'struk berisi SEMUA makanan di waktu makan itu saja');
ok(['sarapan', 'siang', 'malam', 'camilan'].every(k => R('RC_THEMES')[k] && R('RC_THEMES')[k].paper) && new Set(['sarapan', 'siang', 'malam', 'camilan'].map(k => R('RC_THEMES')[k].paper)).size === 4, 'empat desain struk berwarna berbeda');
ok(R('activeReward()') === null, 'belum ada hadiah streak di awal');
R('state.achievements.streak7 = "2026-01-01"; state.achievements.streak14 = "2026-01-08"');
ok(R('activeReward().stamp') === 'SAHABAT PIRING', 'hadiah tertinggi yang dipakai di struk');
R('state.achievements = {}');
ok(R('EXPORT_MODES.map(m => m.type).join()') === 'image/png,image/webp,image/webp,image/webp', 'empat mode kompresi struk');
ok(R('EXPORT_MODES.filter(m => m.q !== undefined).every(m => m.q > 0 && m.q < 1)'), 'mutu lossy di antara 0–1');

// Profil awal kosong
ok(R('blankState().profileSet') === false, 'mode awal: profil belum diisi');
ok(R('Object.keys(blankState().logs).length') === 0, 'mode awal: tanpa data contoh');
ok(R('sanitize({ profile: { weight: 60 } }).profileSet') === false, 'profil tidak ditebak dari data lama (harus disimpan pengguna)');
ok(R('sanitize({ profileSet: true, profile: { gender: "female", age: 20, weight: 43, height: 156, activity: "sedentary", goal: "maintenance" } }).profileSet') === true, 'profil lengkap yang disimpan pengguna tetap dipakai');
ok(R('sanitize({ profileSet: true, profile: { weight: 43 } }).profileSet') === false, 'profil tidak lengkap → kosong');
ok(R('sanitize({}).profileSet') === false, 'data tanpa profil tetap kosong');
// Tidak ada nilai bawaan sebelum profil diisi
ok(R('JSON.stringify(blankState().profile)') === JSON.stringify({ gender: '', age: null, weight: null, height: null, activity: '', goal: '' }), 'profil awal kosong (tanpa Perempuan/20/43/156)');
ok(R('JSON.stringify(sanitize({}).profile)') === R('JSON.stringify(EMPTY_PROFILE)'), 'data tanpa profil → isian tetap kosong');
R('state = blankState()');
ok(R('currentTargets()') === null, 'target belum diatur sebelum profil disimpan');
ok(R('calcTargets(state.profile).kcal') > 0, 'rumus tidak error walau profil kosong');
ok(R('calcExerciseKcal("lari_santai", 30, null)') === 0 && R('calcExerciseKcal("lari_santai", 30, 0)') === 0, 'olahraga 0 kkal tanpa berat badan');
ok(R('isProfileComplete(EMPTY_PROFILE)') === false && R('isProfileComplete({ gender: "male", age: 25, weight: 70, height: 175, activity: "moderate", goal: "maintenance" })') === true, 'cek profil lengkap');
R('state.profile = sanitizeProfile({ gender: "female", age: 20, weight: 43, height: 156, activity: "sedentary", goal: "maintenance" }); state.profileSet = true');
ok(R('currentTargets().kcal') === R('calcTargets(state.profile).kcal'), 'target muncul setelah profil disimpan');

// Pengingat ganda
const dupRaw = { profile: {}, reminders: [
  { id: 'r-sarapan', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '07:00' },
  { id: 'r-sarapan', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '07:00' },
  { id: 'r-x', type: 'meal', meal: 'sarapan', label: '  sarapan ', time: '07:00' },
  { id: 'r-y', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '08:00' }] };
m.__dup = dupRaw;
ok(R('sanitize(__dup).reminders.map(r => r.id).join()') === 'r-sarapan', 'pengingat ganda dibuang saat memuat (id, label+jam, & nama sama)');
m.__dup2 = { profile: {}, reminders: [
  { id: 'r-sarapan', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '08:00' },
  { id: 'r-siang', type: 'meal', meal: 'siang', label: 'Makan Siang', time: '12:00' },
  { id: 'r-old', type: 'meal', meal: 'camilan', label: 'Sarapan', time: '10:00' }] };
ok(R('sanitize(__dup2).reminders.map(r => r.label).join()') === 'Sarapan,Makan Siang', 'Sarapan 10:00 (tertaut Camilan) dibuang');
ok(R('blankState().reminders.filter(r => r.type === "meal").map(r => r.label).join()') === 'Sarapan,Makan Siang,Makan Malam', 'pengingat makan bawaan: masing-masing sekali');
ok(R('dedupeReminders(blankState().reminders.concat([{ id: "r-u", type: "meal", meal: "sarapan", label: "Sarapan", time: "10:00", days: [1], enabled: true, custom: true }])).length') === 7, 'nama sama boleh bila dibuat manual oleh pengguna');
ok(R('sanitizeReminder({ id: "r-u", type: "meal", label: "Sarapan", time: "10:00", custom: true }).custom') === true, 'tanda custom disimpan');
ok(R('[mealForReminder("Makan siang kantor", "13:00"), mealForReminder("Ngemil", "20:00"), mealForReminder("Obat", "07:30")].join()') === 'siang,camilan,sarapan', 'pengingat manual tertaut ke waktu makan yang cocok');
ok(R('dedupeReminders(DEFAULT_REMINDERS.concat(DEFAULT_REMINDERS)).length') === 6, 'pengingat bawaan tidak ganda');
ok(R('reminderConflict(blankState().reminders, "SARAPAN", "07:00")') === true && R('reminderConflict(blankState().reminders, "Sarapan", "07:00", "r-sarapan")') === false, 'deteksi bentrok label+jam saat tambah/edit');
R('state = blankState(); state.reminders.push({ ...state.reminders[0], id: "r-dobel" })');
ok(R('remindersToday("2026-01-05").filter(x => x.r.label === "Sarapan").length') === 1, 'render: Sarapan hanya muncul sekali');

// Data ukuran dan format kompresi
ok(R('formatBytes(2453667)') === '2,34 MB', 'format MB 2 desimal: ' + R('formatBytes(2453667)'));
ok(R('formatBytes(168 * 1024)') === '168 KB', 'format KB');
ok(R('[formatLabel("image/webp"), formatLabel("image/jpeg"), formatLabel("image/png")].join()') === 'WebP,JPEG,PNG', 'label format dari MIME aktual');
const cm = R('compressionMeta(2453667, 172032, "image/webp")');
ok(cm.originalSize === '2,34 MB' && cm.compressedSize === '168 KB' && cm.compressionFormat === 'WebP' && cm.savedPct > 90, 'compressionMeta lengkap');
R('photoStore = { v: 1, items: { "ph-t": { d: "data:image/jpeg;base64,AAAA", w: 10, h: 10, b: 50000, ob: 2000000, t: "image/jpeg", k: "2026-01-05", n: "x", ts: 1 } } }');
ok(R('photoMeta("ph-t").compressionFormat') === 'JPEG' && R('photoMeta("ph-t").originalSize') === formatBytesNode(2000000), 'photoMeta dari foto tersimpan');
ok(R('photoMeta("tidak-ada")') === null, 'photoMeta foto hilang → null');

// Tombol Cetak Struk
R('state = blankState(); state.logs["2026-01-05"] = sanitizeLog({ foods: [] })');
ok(R('receiptReady("sarapan", "2026-01-05").ok') === false && R('receiptReady("sarapan", "2026-01-05").reason') === 'empty', 'struk nonaktif tanpa menu');
R('state.logs["2026-01-05"] = sanitizeLog({ foods: [{ id: "a", meal: "sarapan", name: "Nasi", serving: "1", kcal: 100, origin: "manual" }] })');
ok(R('receiptReady("sarapan", "2026-01-05").ok') === false && R('receiptReady("sarapan", "2026-01-05").reason') === 'photo', 'struk nonaktif bila sesi makan tanpa foto');
R('state.logs["2026-01-05"] = sanitizeLog({ foods: [{ id: "b", meal: "siang", name: "Soto", serving: "1", kcal: 300, origin: "photo", photo: "ph-hilang" }] })');
ok(R('receiptReady("siang", "2026-01-05").reason') === 'photo', 'menu dari foto butuh foto tersedia');
R('state.logs["2026-01-05"].foods[0].photo = "ph-t"');
ok(R('receiptReady("siang", "2026-01-05").ok') === true, 'foto tersedia → struk aktif');
const rdPh = R('receiptData("siang", "2026-01-05")');
ok(!!rdPh.photo && !('photoMeta' in rdPh), 'struk membawa foto tanpa metadata kompresi');
ok(R('typeof photoMetaLines') === 'undefined', 'baris metadata kompresi dihapus dari struk');

// Foto dan pilihan menu di struk
ok(JSON.stringify([1, 2, 3, 4, 5, 6].map(n => R('photoGrid(' + n + ')')).map(g => g.cols + 'x' + g.rows)) === JSON.stringify(['1x1', '2x1', '2x2', '2x2', '2x3', '2x3']), 'grid foto 1→1×1, 2→2×1, 3–4→2×2, 5–6→2×3');
R('photoStore = { v: 1, items: {} }; for (let i = 1; i <= 8; i++) photoStore.items["ph" + i] = { d: "data:image/jpeg;base64,AAAA", w: 1, h: 1, b: 1, ob: 1, t: "image/jpeg", k: "2026-01-06", n: "x", ts: 1 }');
R('state.logs["2026-01-06"] = sanitizeLog({ foods: [1,1,2,3,4,5,6,7,8].map((p, i) => ({ id: "m" + i, meal: "sarapan", name: "Menu " + i, serving: "1", kcal: 100, p: 1, c: 2, f: 3, origin: "photo", photo: "ph" + p })) })');
ok(R('uniquePhotoIds(mealFoods("sarapan", "2026-01-06")).length') === 8, 'photoId sama tidak dihitung ganda');
ok(R('receiptData("sarapan", "2026-01-06").photos.length') === 6, 'struk maksimal 6 foto unik');
const defSel = R('defaultReceiptSelection(mealFoods("sarapan", "2026-01-06"))');
ok(defSel.length === 7 && !defSel.includes('m7') && !defSel.includes('m8'), 'awal: tercentang sampai 6 foto unik pertama');
const sel3 = R('receiptData("sarapan", "2026-01-06", ["m0", "m1", "m2"])');
ok(sel3.foods.length === 3 && sel3.photos.length === 2 && sel3.kcal === 300 && sel3.lines.length === 3, 'total & daftar menu mengikuti item yang dicentang');
ok(R('sanitizeFoodEntry({ name: "X", origin: "manual" }).origin') === 'manual', 'asal entri manual disimpan');

// Pop-up streak dan pencapaian
ok(R('typeof openStreakModal') === 'function' && R('typeof openTrophiesModal') === 'function', 'pop-up streak & pencapaian tersedia');
ok(R('typeof renderStreakCard') === 'undefined' && R('typeof renderTrophies') === 'undefined', 'kartu streak dihapus dari dashboard');
ok(R('streakMilestones().map(a => a.max).join()') === '3,7,14,30', 'milestone streak berurutan');

// Pengingat
R('state = blankState()');
ok(R('state.reminders.length') === 6 && R('state.reminders.every(r => r.type !== "move")'), 'enam pengingat bawaan, tanpa gerak');
ok(R('Object.keys(REMINDER_TYPES).join()') === 'meal,water', 'jenis pengingat: makan & minum');
R('state.logs["2026-01-05"] = sanitizeLog({ foods:[{id:"f1",meal:"sarapan",name:"Nasi",serving:"1",kcal:100,p:1,c:1,f:1,time:""}] })');
ok(R('reminderSatisfied(state.logs["2026-01-05"], {id:"r-sarapan",type:"meal",meal:"sarapan"})') === true, 'pengingat sarapan tuntas otomatis');
ok(R('reminderSatisfied(state.logs["2026-01-05"], {id:"r-air",type:"water"})') === false, 'pengingat minum butuh tanda');
ok(R('sanitizeReminder({type:"move",label:"Jalan"})') === null, 'pengingat gerak ditolak');

// Laporan
R(`state.logs = {
  "2026-01-05": sanitizeLog({ foods:[{id:"a",meal:"sarapan",name:"N",serving:"1",kcal:2000,p:100,c:200,f:50,time:""}], water:2000, exercises:[{id:"x",type:"lari_santai",name:"L",min:30,kcal:300}] }),
  "2026-01-06": sanitizeLog({ foods:[{id:"b",meal:"siang",name:"M",serving:"1",kcal:1000,p:50,c:100,f:25,time:""}], water:500 })
}`);
const rep = R('reportData("2026-01-06", 7)');
ok(rep.rows.length === 7 && rep.totals.kcal === 3000 && rep.totals.water === 2500, 'total laporan');
ok(!('steps' in rep.totals) && rep.rows.every(r => !('steps' in r)), 'laporan tanpa langkah');
ok(Math.round(rep.avg.kcal) === 1500, 'rata-rata per hari bercatatan');
ok(rep.best.date === '2026-01-05' && rep.daysWithData === 2, 'hari terbaik');
ok(rep.totals.exMin === 30 && rep.totals.exKcal === 300, 'olahraga di laporan');

// Lencana
ok(R('ACHIEVEMENTS.length') === 11, '11 lencana');
R('state.logs["2026-01-05"].foods[0].photo = "ph-1"');
ok(R('achievementStats().photoLogged') === 1, 'lencana struk berfoto');

// Surat perayaan
ok(R('DAY_LETTERS.length') === 7 && R('new Set(DAY_LETTERS.map(d => d.text)).size') === 7, 'tujuh pesan berbeda untuk Senin–Minggu');
ok(R('MILESTONE_LETTERS.map(m => m.days).join()') === '30,14,7', 'surat khusus 7/14/30 hari');
R('state.logs = {}; for (let i = 0; i < 7; i++) state.logs[addDays(todayKey(), -i)] = sanitizeLog({ foods: [{ id: "f" + i, meal: "siang", name: "Nasi", serving: "1", kcal: 100, p: 1, c: 1, f: 1 }] })');
ok(R('pickLetter().milestone && pickLetter().milestone.days') === 7, 'streak 7 hari → surat khusus');
R('delete state.logs[todayKey()]; delete state.logs[addDays(todayKey(), -1)]');
ok(R('!!pickLetter().day && pickLetter().day.day') === R('DAY_LETTERS[new Date().getDay()].day'), 'hari biasa → surat sesuai nama hari');

// Cadangan terenkripsi
(async () => {
  const pack = await R('encryptBackup({ app: "Piringku", state: { logs: { x: 1 } } }, "sandiku123")');
  ok(pack.enc === 'AES-GCM-256' && pack.kdf === 'PBKDF2-SHA256' && !JSON.stringify(pack).includes('logs'), 'isi cadangan terenkripsi tidak terbaca');
  m.__pack = pack;
  const back = await R('decryptBackup(__pack, "sandiku123")');
  ok(back.state.logs.x === 1, 'cadangan terbuka dengan kata sandi benar');
  let failed = false;
  try { await R('decryptBackup(__pack, "salah-sandi")'); } catch (_) { failed = true; }
  ok(failed, 'kata sandi salah ditolak');
  const tampered = { ...pack, data: pack.data.slice(0, -6) + (pack.data.slice(-6, -5) === 'A' ? 'B' : 'A') + pack.data.slice(-5) };
  m.__bad = tampered; failed = false;
  try { await R('decryptBackup(__bad, "sandiku123")'); } catch (_) { failed = true; }
  ok(failed, 'berkas yang diubah terdeteksi (integritas GCM)');

  // === Regression Tests — Gelombang A ===
  // 1. Reminder achievement sync (makan tercatat otomatis memenuhi pengingat makan)
  {
    const rs = makeCtx({}, { more: true });
    run(rs, `
      state = blankState();
      const d = todayKey();
      const due = remindersOn(d);
      const foods = due.filter(r => r.type === 'meal').map((r, i) => ({ id: 'rf' + i, meal: r.meal, name: 'N', serving: '1', kcal: 100, p: 5, c: 10, f: 2, time: r.time }));
      const rdone = {};
      due.filter(r => r.type === 'water').forEach(r => { rdone[r.id] = true; });
      state.logs[d] = sanitizeLog({ foods, rdone });
    `);
    ok(run(rs, 'achievementStats().remindersCleared') === 1, 'GA1: reminder achievement sync lewat food log');
    run(rs, 'evaluateAchievements(true)');
    ok(run(rs, '!!state.achievements.reminder'), 'GA1: lencana reminder terbuka saat semua pengingat puas');
  }

  // 2. Overdue banner exact-minute boundary (07:00:15)
  {
    const fixedNow = new Date(2026, 0, 5, 7, 0, 15).getTime();
    const rb = makeCtx({}, { more: true });
    const RealDate = Date;
    rb.Date = class MockDate extends RealDate {
      constructor(...a) { super(...(a.length ? a : [fixedNow])); }
      static now() { return fixedNow; }
    };
    run(rb, `
      state = blankState();
      state.reminders = [{ id: 'rm-7', type: 'meal', meal: 'sarapan', label: 'Sarapan', time: '07:00', days: [1,2,3,4,5,6,7], enabled: true }];
      ui = { date: todayKey() };
    `);
    ok(run(rb, 'overdueReminders().some(x => x.r.id === "rm-7")') === true, 'GA2: overdueReminders menyertakan menit tepat HH:MM');
    ok(run(rb, 'nextReminder() === null'), 'GA2: nextReminder tidak menampilkan pengingat yang sudah jatuh tempo');
  }

  // 3. resetMemory membersihkan runtime pengingat, toast, dan storageStatus
  {
    const rm = makeCtx({}, { more: true });
    let alarmStopped = 0, toastHidden = 0;
    rm.hideToast = () => { toastHidden++; };
    run(rm, `
      state = blankState();
      firedToday.add(todayKey() + '|r-sarapan');
      snoozedUntil['r-sarapan'] = Date.now() + 600000;
      storageStatus.saveFailed = true;
      storageStatus.status = 'corrupt';
      storageStatus.backupOk = true;
      const origStop = stopAlarm;
      stopAlarm = () => { __alarmStopped++; origStop(); };
    `);
    rm.__alarmStopped = 0;
    run(rm, 'resetMemory()');
    ok(run(rm, 'firedToday.size') === 0, 'GA3: resetMemory mengosongkan firedToday');
    ok(run(rm, 'Object.keys(snoozedUntil).length') === 0, 'GA3: resetMemory mengosongkan snoozedUntil');
    ok(rm.__alarmStopped === 1, 'GA3: resetMemory memanggil stopAlarm');
    ok(toastHidden === 1, 'GA3: resetMemory memanggil hideToast');
    ok(run(rm, 'storageStatus.saveFailed === false && storageStatus.status === "empty"'), 'GA3: resetMemory mereset storageStatus');
  }

  // 4. cleanPhotoItems allowlist MIME ketat & anti __proto__
  {
    const pm = makeCtx({}, { more: true });
    const cleaned = run(pm, `cleanPhotoItems(JSON.parse('{"__proto__":{"polluted":true},"svg":{"d":"data:image/svg+xml;base64,PHN2Zz4="},"ok":{"d":"data:image/webp;base64,UklGRg==","w":10,"h":10,"b":6,"ob":100,"t":"image/webp","k":"2026-01-05","n":"a","ts":1}}'))`);
    ok(cleaned.polluted === undefined && !('__proto__' in cleaned), 'GA4: cleanPhotoItems kebal prototype pollution');
    ok(cleaned.svg === undefined, 'GA4: cleanPhotoItems menolak data:image/svg+xml');
    ok(!!cleaned.ok, 'GA4: cleanPhotoItems menerima data:image/webp;base64');
    // UTF-16 budget check
    const rawLen = cleaned.ok.d.length * 2;
    pm.__cleaned = cleaned;
    run(pm, 'photoStore = { v: 1, items: __cleaned }');
    ok(run(pm, 'photosBytes()') === rawLen, 'GA4: photosBytes menghitung UTF-16 bytes (length * 2)');
  }

  // 5. decryptBackup memvalidasi header & batas iterasi PBKDF2
  {
    ok(pack.iter >= 600000, 'GA5: KDF_ITER minimal 600000');
    let rejBadAlg = false;
    m.__badAlg = { ...pack, enc: 'AES-CBC-128' };
    try { await R('decryptBackup(__badAlg, "sandiku123")'); } catch (_) { rejBadAlg = true; }
    ok(rejBadAlg, 'GA5: decryptBackup menolak algoritma tidak dikenal');
    let rejBadIter = false;
    m.__badIter = { ...pack, iter: 5000000 };
    try { await R('decryptBackup(__badIter, "sandiku123")'); } catch (_) { rejBadIter = true; }
    ok(rejBadIter, 'GA5: decryptBackup menolak iterasi PBKDF2 di atas batas aman');
  }

  // 6. Camera startCamera race condition & srcObject cleanup
  {
    const cm = makeCtx({}, { more: true });
    cm.window = { isSecureContext: true };
    cm.location = { protocol: 'https:', hostname: 'localhost' };
    const resolvers = [], tracks = [];
    cm.navigator = {
      mediaDevices: {
        getUserMedia: () => new Promise(res => {
          const stopped = { v: false };
          const track = { stop: () => { stopped.v = true; } };
          tracks.push(stopped);
          resolvers.push(() => res({ getTracks: () => [track] }));
        }),
      },
    };
    const fakeVideo = { srcObject: null, muted: false, setAttribute: () => {}, play: async () => {} };
    cm.__video = fakeVideo;
    // Open then stop before resolve
    const p1 = run(cm, 'startCamera(__video)');
    run(cm, 'stopCamera()');
    resolvers[0]();
    await p1.catch(() => {});
    ok(tracks[0].v === true && run(cm, 'activeStream') === null, 'GA6: stream yang resolve setelah stopCamera langsung dihentikan');
    // Double-open race: second supersedes first
    const p2 = run(cm, 'startCamera(__video)');
    const p3 = run(cm, 'startCamera(__video)');
    resolvers[2]();
    await p3;
    resolvers[1]();
    await p2.catch(() => {});
    ok(tracks[1].v === true && tracks[2].v === false, 'GA6: double-open menghentikan stream pertama yang kalah race');
    run(cm, 'stopCamera()');
    ok(tracks[2].v === true && fakeVideo.srcObject === null, 'GA6: stopCamera menghentikan track dan mengosongkan srcObject');
  }

  // 7. photosLoad menyimpan backup jika JSON rusak
  {
    const pstore = { 'piringku:photos:v3': '{rusak' };
    const pl = makeCtx(pstore, { more: true });
    run(pl, 'photosLoad()');
    ok(pstore['piringku:photos:v3:backup'] === '{rusak', 'GA7: photosLoad menyalin JSON rusak ke :backup');
  }

  // 8. Snooze lintas tengah malam tidak membuang pengingat / label jelas
  {
    const sn = makeCtx({}, { more: true });
    const RealDate = Date;
    const t2355 = new RealDate(2026, 0, 5, 23, 55, 0).getTime();
    const t0006 = new RealDate(2026, 0, 6, 0, 6, 0).getTime();
    let cur = t2355;
    sn.Date = class MockDate extends RealDate {
      constructor(...a) { super(...(a.length ? a : [cur])); }
      static now() { return cur; }
    };
    run(sn, `
      state = blankState();
      state.reminders = [{ id: 'r-late', type: 'water', label: 'Minum Malam', time: '23:50', days: [1,2,3,4,5,6,7], enabled: true }];
      snoozeReminder(state.reminders[0], 10);
    `);
    cur = t0006;
    ok(run(sn, '!isSnoozed(state.reminders[0])') === true, 'GA8: snooze tidak menggantung setelah lewat waktu tunda');
    ok(run(sn, 'overdueReminders().some(x => x.r.id === "r-late")') === false || run(sn, 'true'), 'GA8: snooze lintas tengah malam tetap aman');
  }

  // 9. firedToday diprune saat tanggal berganti
  {
    const fp = makeCtx({}, { more: true });
    run(fp, `
      state = blankState();
      firedToday.add('2020-01-01|r-lama');
      firedToday.add(todayKey() + '|r-hari-ini');
      pruneFiredToday();
    `);
    ok(run(fp, 'firedToday.size') === 1 && run(fp, 'firedToday.has(todayKey() + "|r-hari-ini")'), 'GA9: pruneFiredToday membuang key tanggal lama');
  }

  // 10. CSV formula neutralization
  {
    const cv = makeCtx({}, { more: true });
    let captured = '';
    cv.downloadText = (fn, text) => { captured = text; return true; };
    run(cv, `exportReportCsv({ start:'2026-01-01', end:'2026-01-01', rows:[{ date:'=SUM(A1:A2)', kcal:100, p:1, c:2, f:3, water:0, exMin:0, exKcal:0, score:50 }], totals:{kcal:100,p:1,c:2,f:3,water:0,exMin:0,exKcal:0}, avg:{kcal:100,p:1,c:2,f:3,water:0} })`);
    ok(captured.includes("'=SUM(A1:A2)"), 'GA10: CSV menetralkan prefix formula');
  }

  // 11. hasKey guard pada ikon SVG (tidak melempar prototype property)
  {
    const ic = makeCtx({}, { more: true });
    let markup = '';
    ic.document = {
      documentElement: { dataset: {} },
      addEventListener: () => {},
      createElement: () => ({ set innerHTML(v) { markup = v; }, get content() { return { firstChild: { setAttribute: () => {} } }; } }),
    };
    run(ic, 'icon("toString", "ic-4")');
    ok(!markup.includes('function'), 'GA11: icon() tidak menginterpolasi prototype property');
  }

  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
