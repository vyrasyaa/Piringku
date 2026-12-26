/* Penyimpanan data, catatan harian, streak, dan pencapaian */
'use strict';

/* === Penyimpanan (localStorage) === */
const STATE_VERSION = 4;
const THEME_KEY = 'piringku:theme';
const THEMES = ['light', 'dark', 'system'];
const EX_MIN_MIN = 1, EX_MIN_MAX = 300;
let state;

// Status penyimpanan
// status: 'ok' | 'empty' | 'corrupt' | 'blocked'
// backupOk: data rusak berhasil disalin ke STORAGE_KEY + ':backup'
// saveFailed: penyimpanan terakhir gagal
// noticeShown: pesan sudah ditampilkan
const storageStatus = { status: 'ok', backupOk: false, saveFailed: false, noticeShown: false };
let userChanged = false; // true kalau pengguna sudah mengubah data

function blankState() {
  return {
    v: STATE_VERSION, profile: { ...EMPTY_PROFILE }, logs: {},
    habits: DEFAULT_HABITS.map(x => ({ ...x })), achievements: {}, theme: 'system',
    profileSet: false, // profil awal kosong
    settings: cloneSettings(DEFAULT_SETTINGS),
    reminders: dedupeReminders(DEFAULT_REMINDERS.map(r => ({ ...r, days: r.days.slice() }))),
    mediaStats: { count: 0, origBytes: 0, outBytes: 0 },
  };
}
function blankLog() { return { foods: [], done: {}, water: 0, exercises: [], rdone: {} }; }

// Salin pengaturan per grup
function cloneSettings(s) {
  const out = {};
  for (const k of Object.keys(s)) out[k] = { ...s[k] };
  return out;
}

const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
const isPlainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const sanitizeTheme = t => (THEMES.includes(t) ? t : 'system');

// Cek apakah semua isian profil sudah lengkap
function isProfileComplete(p) {
  if (!isPlainObj(p)) return false;
  const n = k => Number.isFinite(Number(p[k])) && p[k] !== null && p[k] !== '';
  return (p.gender === 'male' || p.gender === 'female') && n('age') && n('weight') && n('height') && hasKey(ACTIVITY, p.activity) && hasKey(GOALS, p.goal);
}
// Bernilai null kalau profil belum diisi
function currentTargets() {
  return state && state.profileSet ? calcTargets(state.profile) : null;
}

function sanitizeProfile(p) {
  p = isPlainObj(p) ? p : {};
  return {
    gender: p.gender === 'male' ? 'male' : 'female',
    age: Math.round(clamp(num(p.age, DEFAULT_PROFILE.age), 15, 80)),
    weight: r1(clamp(num(p.weight, DEFAULT_PROFILE.weight), 30, 250)),
    height: r1(clamp(num(p.height, DEFAULT_PROFILE.height), 120, 230)),
    activity: hasKey(ACTIVITY, p.activity) ? p.activity : DEFAULT_PROFILE.activity,
    goal: hasKey(GOALS, p.goal) ? p.goal : DEFAULT_PROFILE.goal,
  };
}

/* Validasi pengaturan */
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isTime = t => typeof t === 'string' && HHMM_RE.test(t);

/* Buang pengingat ganda.
   Pengingat bawaan tidak boleh punya nama yang sama. Pengingat buatan pengguna
   boleh sama namanya asal jamnya berbeda. */
const reminderName = r => String(r && r.label || '').toLowerCase().replace(/\s+/g, ' ').trim();
const reminderKey = r => reminderName(r) + '|' + String(r && r.time || '');
function dedupeReminders(list) {
  const ids = new Set(), keys = new Set(), autoNames = new Set(), out = [];
  for (const r of Array.isArray(list) ? list : []) {
    if (!r) continue;
    const k = reminderKey(r), n = reminderName(r);
    if (ids.has(r.id) || keys.has(k)) continue;
    if (!r.custom && autoNames.has(n)) continue;
    ids.add(r.id); keys.add(k);
    if (!r.custom) autoNames.add(n);
    out.push(r);
  }
  return out;
}
// Cek pengingat lain dengan label dan jam yang sama
function reminderConflict(list, label, time, exceptId) {
  const k = reminderKey({ label, time });
  return (list || []).some(r => r.id !== exceptId && reminderKey(r) === k);
}
const clampInt = (v, d, lo, hi) => Math.round(clamp(num(v, d), lo, hi));

function sanitizeSettings(raw) {
  const d = DEFAULT_SETTINGS;
  const s = isPlainObj(raw) ? raw : {};
  const ph = isPlainObj(s.photos) ? s.photos : {};
  const nt = isPlainObj(s.notify) ? s.notify : {};
  // API key dan pengaturan sensor dari versi lama tidak dibawa
  return {
    photos: {
      enabled: ph.enabled !== false,
      preset: hasKey(PHOTO_PRESETS, ph.preset) ? ph.preset : d.photos.preset,
      keepDays: clampInt(ph.keepDays, d.photos.keepDays, 1, 365),
    },
    notify: { enabled: nt.enabled !== false, sound: nt.sound !== false },
  };
}

function sanitizeReminder(x) {
  if (!isPlainObj(x)) return null;
  if (x.type === 'move') return null; // pengingat gerak sudah tidak ada
  const type = hasKey(REMINDER_TYPES, x.type) ? x.type : 'meal';
  const label = str(x.label, MAX_NAME + 20).trim();
  if (!label) return null;
  let days = Array.isArray(x.days) ? x.days.map(d => Math.round(num(d, 0))).filter(d => d >= 1 && d <= 7) : [];
  days = [...new Set(days)].sort();
  if (!days.length) days = ALL_DAYS.slice();
  return {
    id: str(x.id, 60) || uid('r'), type, label,
    time: isTime(x.time) ? x.time : '08:00',
    days, enabled: x.enabled !== false,
    ...(x.custom === true ? { custom: true } : {}),
    ...(type === 'meal' ? { meal: MEAL_IDS.includes(x.meal) ? x.meal : 'sarapan' } : {}),
    ...(type === 'water' ? { ml: clampInt(x.ml, WATER_GLASS, 50, 1500) } : {}),
  };
}

function sanitizeFoodEntry(x) {
  if (!isPlainObj(x)) return null;
  const name = str(x.name, 60).trim();
  if (!name) return null;
  // fid/amt/mode/sug: asal entri, dipakai untuk saran otomatis
  const food = typeof x.fid === 'string' ? findFood(x.fid) : null;
  return {
    id: str(x.id, 60) || uid('f'),
    ...(food ? { fid: food.id, amt: r1(clamp(num(x.amt, 1), 0.1, 5000)), mode: x.mode === 'gram' ? 'gram' : 'unit' } : {}),
    ...(x.sug === 'none' || x.sug === 'less' ? { sug: x.sug } : {}),
    ...(str(x.photo, 60) ? { photo: str(x.photo, 60) } : {}),
    ...(['pick', 'text', 'catalog', 'photo', 'manual'].includes(x.origin) ? { origin: x.origin } : {}),
    at: Math.round(clamp(num(x.at, 0), 0, 4102444800000)),
    meal: MEAL_IDS.includes(x.meal) ? x.meal : 'sarapan',
    name,
    serving: str(x.serving, 40),
    kcal: Math.round(clamp(num(x.kcal, 0), 0, 20000)),
    p: r1(clamp(num(x.p, 0), 0, 2000)),
    c: r1(clamp(num(x.c, 0), 0, 2000)),
    f: r1(clamp(num(x.f, 0), 0, 2000)),
    time: str(x.time, 5),
  };
}

const clampExMin = m => Math.round(clamp(num(m, EX_MIN_MIN), EX_MIN_MIN, EX_MIN_MAX));

function sanitizeExercise(x) {
  if (!isPlainObj(x)) return null;
  const ex = EXERCISE_DB.find(e => e.id === x.type);
  const type = ex ? ex.id : 'lainnya';
  const name = str(x.name, 60).trim() || (ex ? ex.name : 'Olahraga lain');
  return {
    id: str(x.id, 60) || uid('x'), type, name,
    min: clampExMin(x.min),
    kcal: Math.round(clamp(num(x.kcal, 0), 0, 5000)),
  };
}

function isSafeMapKey(k) {
  return k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
}

function isQuotaError(e) {
  return !!(e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014));
}

function sanitizeLog(l) {
  if (!isPlainObj(l)) return blankLog();
  const done = {};
  if (isPlainObj(l.done)) for (const hk of Object.keys(l.done)) { const sk = str(hk, 60); if (isSafeMapKey(sk) && l.done[hk] === true) done[sk] = true; }
  const exercises = Array.isArray(l.exercises) ? l.exercises.map(sanitizeExercise).filter(Boolean).slice(0, 50) : [];
  // Data v1: exMin/exKcal diubah jadi satu entri olahraga
  const oldMin = num(l.exMin, 0), oldKcal = num(l.exKcal, 0);
  if (!Array.isArray(l.exercises) && (oldKcal > 0 || oldMin > 0)) {
    exercises.push({ id: uid('x'), type: 'lainnya', name: 'Olahraga (lama)', min: clampExMin(oldMin), kcal: Math.round(clamp(oldKcal, 0, 5000)) });
  }
  // Pengingat yang sudah ditandai selesai
  const rdone = {};
  if (isPlainObj(l.rdone)) for (const rk of Object.keys(l.rdone)) { const sk = str(rk, 60); if (isSafeMapKey(sk) && l.rdone[rk] === true) rdone[sk] = true; }
  // Jumlah ml dari tiap pengingat minum
  const rml = {};
  if (isPlainObj(l.rml)) for (const rk of Object.keys(l.rml)) { const sk = str(rk, 60); if (isSafeMapKey(sk) && rdone[sk]) rml[sk] = clampInt(l.rml[rk], 0, 0, 1500); }
  return {
    foods: Array.isArray(l.foods) ? l.foods.map(sanitizeFoodEntry).filter(Boolean) : [],
    done,
    water: Math.round(clamp(num(l.water, 0), 0, 6000)),
    ...(l.waterPrev != null && isFinite(Number(l.waterPrev)) ? { waterPrev: Math.round(clamp(Number(l.waterPrev), 0, WATER_TARGET - 1)) } : {}),
    exercises,
    rdone,
    ...(Object.keys(rml).length ? { rml } : {}),
  };
}

// Validasi seluruh data, sekaligus mengubah data versi lama ke format sekarang
function sanitize(raw) {
  const s = blankState();
  if (!isPlainObj(raw)) return s;
  // Profil dianggap terisi kalau pernah disimpan dan isinya lengkap
  s.profileSet = raw.profileSet === true && isProfileComplete(raw.profile);
  // Profil belum diisi tetap kosong
  s.profile = s.profileSet ? sanitizeProfile(raw.profile) : { ...EMPTY_PROFILE };
  s.theme = sanitizeTheme(raw.theme);
  if (Array.isArray(raw.habits) && raw.habits.length) {
    s.habits = raw.habits.filter(x => isPlainObj(x) && str(x.label, MAX_NAME + 40).trim()).map(x => ({
      id: str(x.id, 60) || uid('h'), label: str(x.label, MAX_NAME + 40).trim(),
      type: ['water', 'sleep', 'exercise', 'habit', 'custom'].includes(x.type) ? x.type : 'custom',
    }));
  }
  if (isPlainObj(raw.logs)) {
    for (const k of Object.keys(raw.logs)) {
      if (!isDateKey(k)) continue;
      s.logs[k] = sanitizeLog(raw.logs[k]);
    }
  }
  if (isPlainObj(raw.achievements)) {
    for (const id of Object.keys(raw.achievements)) { const sk = str(id, 40); if (isSafeMapKey(sk) && isDateKey(raw.achievements[id])) s.achievements[sk] = raw.achievements[id]; }
  }
  // Pengaturan versi lama dibentuk ulang
  s.settings = sanitizeSettings(raw.settings);
  if (Array.isArray(raw.reminders)) {
    s.reminders = dedupeReminders(raw.reminders.map(sanitizeReminder).filter(Boolean)).slice(0, MAX_REMINDERS);
  }
  if (isPlainObj(raw.mediaStats)) {
    s.mediaStats = {
      count: Math.round(clamp(num(raw.mediaStats.count, 0), 0, 1e6)),
      origBytes: Math.round(clamp(num(raw.mediaStats.origBytes, 0), 0, 1e12)),
      outBytes: Math.round(clamp(num(raw.mediaStats.outBytes, 0), 0, 1e12)),
    };
  }
  // Buang data contoh dari versi lama
  if (raw.sample === true || raw.seeded === true || raw.demo === true) { s.logs = {}; s.achievements = {}; }
  return s;
}

// Hasil: { state, fresh, status }
// Data rusak disalin dulu ke ':backup' sebelum ditimpa
function load() {
  let raw = null;
  storageStatus.backupOk = false;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (e) {
    storageStatus.status = 'blocked';
    console.warn('Penyimpanan browser tidak tersedia (diblokir).', e);
    return { state: null, fresh: true, status: 'blocked' };
  }
  if (!raw) {
    // Hapus data dari versi lama
    for (const k of LEGACY_KEYS) { try { localStorage.removeItem(k); } catch (_) { /* abaikan */ } }
    storageStatus.status = 'empty';
    return { state: null, fresh: true, status: 'empty' };
  }
  try {
    const st = sanitize(JSON.parse(raw));
    storageStatus.status = 'ok';
    return { state: st, fresh: false, status: 'ok' };
  } catch (e) {
    storageStatus.status = 'corrupt';
    try { localStorage.setItem(STORAGE_KEY + ':backup', raw); storageStatus.backupOk = true; } catch (_) { storageStatus.backupOk = false; }
    console.warn('Data Piringku rusak' + (storageStatus.backupOk ? ', salinan disimpan di ' + STORAGE_KEY + ':backup.' : ' dan salinan gagal disimpan; data lama tidak ditimpa sampai ada perubahan.'), e);
    return { state: null, fresh: true, status: 'corrupt' };
  }
}

let storageWarned = false;
function save() {
  // Jangan timpa data rusak yang belum ada salinannya
  if (storageStatus.status === 'corrupt' && !storageStatus.backupOk && !userChanged) return false;
  if (storageStatus.status === 'blocked') {
    storageStatus.saveFailed = true;
    if (userChanged && !storageWarned) { storageWarned = true; notify('⚠️', 'Penyimpanan browser diblokir. Data hanya bertahan sampai halaman ditutup.'); }
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageStatus.saveFailed = false;
    storageWarned = false; // reset supaya peringatan bisa muncul lagi
    return true;
  } catch (e) {
    storageStatus.saveFailed = true;
    if (!storageWarned) {
      storageWarned = true;
      notify('⚠️', isQuotaError(e)
        ? 'Penyimpanan peramban penuh. Hapus foto lama atau cadangkan data di "Keamanan & Privasi".'
        : 'Gagal menyimpan ke browser. Data hanya bertahan sampai halaman ditutup.');
    }
    return false;
  }
}
function notify(emoji, text) { if (typeof showToast === 'function') showToast(emoji, text); }

let uidCounter = 0;
function uid(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + (uidCounter++).toString(36); }

function getLog(date) {
  return state.logs[date] || blankLog();
}
function mutateLog(date, fn) {
  if (!state.logs[date]) state.logs[date] = blankLog();
  fn(state.logs[date]);
  commit();
}
function commit() {
  userChanged = true;
  evaluateAchievements(false);
  save();
  if (typeof render === 'function') render();
}

/* Tanggal tidak boleh melewati hari ini */
const isFutureKey = k => k > todayKey();
const clampToToday = k => (isDateKey(k) && !isFutureKey(k) ? k : todayKey());

/* Olahraga: kkal = MET x berat (kg) x jam */
function calcExerciseKcal(type, min, weight) {
  const ex = EXERCISE_DB.find(e => e.id === type) || EXERCISE_DB.find(e => e.id === 'lainnya');
  const m = clampExMin(min);
  // Berat belum diisi, hasilnya 0 kkal
  const w = num(weight, 0);
  if (!(w > 0)) return 0;
  return Math.max(0, Math.round((ex ? ex.met : 5) * w * m / 60));
}
const logExerciseKcal = log => sum((log && log.exercises) || [], 'kcal');
const logExerciseMin = log => sum((log && log.exercises) || [], 'min');

/* Centang air mengisi sampai target, batal centang mengembalikan jumlah sebelumnya */
function toggleWater(date) {
  let val = 0;
  mutateLog(date, l => {
    if ((l.water || 0) >= WATER_TARGET) {
      l.water = typeof l.waterPrev === 'number' && l.waterPrev < WATER_TARGET ? l.waterPrev : 0;
      delete l.waterPrev;
    } else {
      l.waterPrev = l.water || 0; // simpan jumlah sebelum dicentang
      l.water = WATER_TARGET;
    }
    val = l.water;
  });
  return val;
}

/* Pengingat */
const reminderDone = (log, id) => !!(log && log.rdone && log.rdone[id] === true);
function setReminderDone(date, id, on) {
  mutateLog(date, l => {
    if (!isPlainObj(l.rdone)) l.rdone = {};
    if (on) { l.rdone[id] = true; return; }
    if (l.rdone[id] === true) undoReminderWater(l, id);
    delete l.rdone[id];
  });
}
// Kurangi lagi air dari pengingat minum yang dibatalkan
function undoReminderWater(l, id) {
  const r = (state.reminders || []).find(x => x.id === id);
  const noted = isPlainObj(l.rml) && hasKey(l.rml, id);
  const ml = noted ? num(l.rml[id], 0) : (r && r.type === 'water' ? r.ml || WATER_GLASS : 0);
  if (noted) delete l.rml[id];
  if (!ml) return;
  // Target sedang dicentang, jadi yang dikurangi jumlah sebelum centang
  if (typeof l.waterPrev === 'number') l.waterPrev = Math.max(0, l.waterPrev - ml);
  else l.water = Math.max(0, (l.water || 0) - ml);
}
// Pengingat yang aktif di tanggal ini
function remindersOn(date) {
  const dow = ((parseKey(date).getDay() + 6) % 7) + 1; // 1 = Senin
  return dedupeReminders(state.reminders || []).filter(r => r.enabled && r.days.includes(dow));
}

/* Tema: 'light' | 'dark' | 'system' */
function applyTheme(t) {
  t = sanitizeTheme(t);
  const root = typeof document !== 'undefined' && document.documentElement;
  if (root) { if (t === 'system') delete root.dataset.theme; else root.dataset.theme = t; }
  return t;
}
function setTheme(t) {
  t = sanitizeTheme(t);
  state.theme = t;
  try { if (t === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, t); } catch (_) { /* abaikan */ }
  applyTheme(t);
  userChanged = true;
  save();
  return t;
}

/* === Membuat entri catatan === */
function buildEntry(meal, item, time) {
  const food = findFood(item.foodId);
  const n = computeNutrition(food, item.mode, item.amount, item.sugarMod);
  return {
    id: uid('f'), meal, name: displayName(food, item.sugarMod), serving: servingText(food, item.mode, item.amount),
    kcal: n.kcal, p: n.p, c: n.c, f: n.f, time, at: Date.now(),
    fid: food.id, amt: item.amount, mode: item.mode, ...(item.sugarMod ? { sug: item.sugarMod } : {}),
  };
}

/* Saran makanan dari riwayat.
   Makanan yang sering, baru dimakan, dan di waktu makan yang sama didahulukan.
   Kalau riwayat masih sedikit, ditambah dari MEAL_STARTERS. */
function foodIdOf(entry) {
  if (entry.fid && findFood(entry.fid)) return entry.fid;
  // Entri lama hanya punya nama, jadi dicari di database
  const k = normKey(String(entry.name || '').replace(/\s*\((tanpa|sedikit) gula\)$/, ''));
  const f = FOOD_DB.find(x => normKey(x.name) === k);
  return f ? f.id : null;
}

function suggestFoods(meal, limit, refDate) {
  limit = limit || 8;
  const ref = isDateKey(refDate) ? refDate : todayKey();
  const score = new Map(), last = new Map();
  for (const k of Object.keys(state.logs)) {
    if (k > ref) continue;
    const age = (parseKey(ref) - parseKey(k)) / 86400000;
    if (age > 60) continue;
    const w = age <= 7 ? 1 : age <= 30 ? 0.6 : 0.3;
    for (const e of state.logs[k].foods) {
      const id = foodIdOf(e);
      if (!id) continue;
      score.set(id, (score.get(id) || 0) + w * (e.meal === meal ? 3 : 1));
      const prev = last.get(id);
      const stamp = k + '|' + String(e.at || 0).padStart(14, '0');
      if (!prev || stamp > prev.stamp) {
        const f = findFood(id);
        last.set(id, {
          stamp,
          mode: e.fid ? (e.mode === 'gram' ? 'gram' : 'unit') : 'unit',
          amount: e.fid ? e.amt : 1,
          sugarMod: e.sug || null,
          food: f,
        });
      }
    }
  }
  const ranked = Array.from(score.entries()).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const ids = ranked.concat((MEAL_STARTERS[meal] || []).filter(id => !score.has(id))).filter(id => findFood(id)).slice(0, limit);
  return ids.map(id => {
    const L = last.get(id);
    return {
      food: findFood(id),
      mode: L ? L.mode : 'unit',
      amount: L ? L.amount : 1,
      sugarMod: L ? L.sugarMod : null,
      fromHistory: score.has(id),
    };
  });
}

/* === Streak dan pencapaian === */
const ACHIEVEMENTS = [
  { id: 'first', icon: '🍽️', title: 'Suapan Pertama', desc: 'Catat makanan pertamamu di Piringku.', max: 1, metric: s => s.daysLogged },
  { id: 'streak3', icon: '🔥', title: 'Pemanasan', desc: 'Catat makanan 3 hari berturut-turut.', max: 3, metric: s => s.longest },
  { id: 'streak7', icon: '⭐', title: 'Seminggu Penuh', desc: 'Pertahankan streak 7 hari tanpa putus.', max: 7, metric: s => s.longest },
  { id: 'streak14', icon: '🛡️', title: 'Dua Minggu Konsisten', desc: 'Capai streak pencatatan 14 hari.', max: 14, metric: s => s.longest },
  { id: 'streak30', icon: '👑', title: 'Legenda 30 Hari', desc: 'Selesaikan 30 hari pencatatan berturut-turut.', max: 30, metric: s => s.longest },
  { id: 'protein', icon: '🥩', title: 'Protein Master', desc: 'Capai minimal 90% target protein dalam sehari.', max: 1, basis: 'pengaturan', metric: s => s.proteinHit },
  { id: 'ontarget', icon: '🎯', title: 'Tepat Sasaran', desc: 'Asupan kalori harian dalam ±10% dari target.', max: 1, basis: 'pengaturan', metric: s => s.onTarget },
  { id: 'hydration', icon: '💧', title: 'Hydration Hero', desc: 'Minum minimal 2.000 ml air dalam satu hari.', max: 1, metric: s => s.hydrated },
  { id: 'balanced', icon: '✨', title: 'Disiplin Seimbang', desc: 'Centang semua checklist kebiasaan dalam satu hari.', max: 1, basis: 'pengaturan', metric: s => s.allDone },
  { id: 'photo', icon: '📸', title: 'Struk Berfoto', desc: 'Tempel foto pada struk makananmu.', max: 1, metric: s => s.photoLogged },
  { id: 'reminder', icon: '⏰', title: 'Patuh Pengingat', desc: 'Tuntaskan semua pengingat aktif dalam satu hari.', max: 1, basis: 'pengaturan', metric: s => s.remindersCleared },
];

// Tanggal setelah hari ini tidak dihitung
const hasFood = date => !isFutureKey(date) && !!(state.logs[date] && state.logs[date].foods.length);

function computeStreak() {
  const today = todayKey();
  let d = hasFood(today) ? today : addDays(today, -1);
  let current = 0;
  while (hasFood(d)) { current++; d = addDays(d, -1); }
  const dates = Object.keys(state.logs).filter(hasFood).sort();
  let longest = 0, run = 0, prev = null;
  for (const k of dates) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest: Math.max(longest, current), daysLogged: dates.length, loggedToday: hasFood(today) };
}

function habitDone(log, habit) {
  if (habit.type === 'water') return log.water >= WATER_TARGET; // dari total ml
  if (habit.type === 'exercise') return !!(log.exercises && log.exercises.length); // dari catatan olahraga
  return !!log.done[habit.id];
}

function achievementStats() {
  const st = computeStreak();
  const hasTarget = !!state.profileSet;
  const t = hasTarget ? calcTargets(state.profile) : null; // tanpa profil tidak ada target
  let proteinHit = 0, onTarget = 0, hydrated = 0, allDone = 0;
  let photoLogged = 0, remindersCleared = 0;
  // Hari lama dinilai dengan target profil sekarang
  for (const k of Object.keys(state.logs)) {
    if (isFutureKey(k)) continue;
    const log = state.logs[k];
    const kcal = sum(log.foods, 'kcal'), p = sum(log.foods, 'p');
    if (hasTarget && log.foods.length && p >= 0.9 * t.protein) proteinHit = 1;
    if (hasTarget && log.foods.length && Math.abs(kcal - t.kcal) <= 0.1 * t.kcal) onTarget = 1;
    if (log.water >= WATER_TARGET) hydrated = 1;
    if (state.habits.length && state.habits.every(hb => habitDone(log, hb))) allDone = 1;
    if (log.foods.some(f => f.photo || f.origin === 'photo')) photoLogged = 1;
    const due = remindersOn(k);
    const doneFn = typeof reminderSatisfied === 'function' ? reminderSatisfied : (l, r) => reminderDone(l, r.id);
    if (due.length && due.every(r => doneFn(log, r))) remindersCleared = 1;
  }
  return { ...st, proteinHit, onTarget, hydrated, allDone, photoLogged, remindersCleared };
}

// Hapus lencana yang syaratnya tidak terpenuhi
// Lencana dari profil, kebiasaan, atau pengingat tetap disimpan selama
// masih ada catatan di tanggal itu, walau pengaturannya sudah diubah.
const logHasContent = l => l.foods.length > 0 || l.water > 0 || l.exercises.length > 0 || Object.keys(l.done).length > 0 || Object.keys(l.rdone || {}).length > 0;
function pruneAchievements() {
  const s = achievementStats();
  let removed = 0;
  for (const id of Object.keys(state.achievements)) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    const earned = state.achievements[id];
    const backed = a && a.basis === 'pengaturan' && !isFutureKey(earned) && Object.keys(state.logs).some(k => k <= earned && logHasContent(state.logs[k]));
    if (!a || (a.metric(s) < a.max && !backed)) { delete state.achievements[id]; removed++; }
  }
  return removed;
}

function evaluateAchievements(silent) {
  const s = achievementStats();
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && a.metric(s) >= a.max) {
      state.achievements[a.id] = todayKey();
      fresh.push(a);
    }
  }
  if (!silent && fresh.length) {
    const a = fresh[fresh.length - 1];
    showToast('', 'Lencana Baru Terbuka: ', a.title);
    // Tampilkan surat untuk streak 7, 14, dan 30 hari
    if (fresh.some(x => /^streak(7|14|30)$/.test(x.id)) && typeof openLetter === 'function') setTimeout(openLetter, 700);
  }
  return s;
}
