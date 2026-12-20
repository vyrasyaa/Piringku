/* Piringku — Target kalori, database gizi & perhitungan porsi.
   Pencatatan makanan hanya lewat pilihan dari database ini, jadi setiap entri
   pasti punya nilai gizi (tidak ada teks bebas yang gagal dibaca). */
'use strict';

function calcTargets(p) {
  // Profil kosong/tidak lengkap tidak boleh membuat rumus error; nilai dijepit
  // ke rentang wajar (cadangan internal). UI tetap memakai state.profileSet
  // untuk memutuskan apakah target boleh ditampilkan.
  p = sanitizeProfile(p);
  const bmr = Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + (p.gender === 'male' ? 5 : -161));
  const tdee = Math.round(bmr * ACTIVITY[p.activity].factor);
  const goal = GOALS[p.goal];
  const minKcal = p.gender === 'male' ? 1500 : 1200;
  const kcal = Math.max(minKcal, Math.round(tdee + goal.delta));
  const fat = Math.round(0.25 * kcal / 9);
  let protein = Math.round(goal.proteinPerKg * p.weight);
  // Jika protein + lemak sudah melebihi target kalori, protein dibatasi agar karbo minimal 0
  const proteinMax = Math.floor((kcal - 9 * fat) / 4);
  const proteinCapped = protein > proteinMax;
  if (proteinCapped) protein = proteinMax;
  const carbs = Math.max(0, Math.round((kcal - 4 * protein - 9 * fat) / 4));
  return { bmr, tdee, kcal, protein, fat, carbs, minKcal, proteinCapped };
}

// Kunci pencarian: huruf kecil, tanda baca (( ) / + . , dsb.) jadi spasi.
function normKey(s) {
  return String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

// Database siap pakai (dari FOOD_DB_RAW di data.js). Semua nilai = perkiraan (src 'est').
const FOOD_DB = FOOD_DB_RAW.map(r => {
  const aliases = r[8].map(normKey).filter(Boolean);
  return {
    id: r[0], name: r[1], unit: r[2], grams: r[3], kcal: r[4], p: r[5], c: r[6], f: r[7],
    aliases, keys: Array.from(new Set(aliases.concat(normKey(r[1])).filter(Boolean))),
    sugar: r[9] || 0, cat: r[10] || 'campuran', src: 'est',
  };
});
const FOOD_BY_ID = new Map(FOOD_DB.map(f => [f.id, f]));

function containsWord(text, key) { return (' ' + text + ' ').indexOf(' ' + key + ' ') !== -1; }
function findFood(id) { return FOOD_BY_ID.get(id); }

// Katalog: cari makanan berdasarkan nama/alias, opsional filter kategori.
// Query kosong → semua item (kategori) dalam urutan database.
function containsWordPrefix(text, q) { return (' ' + text).indexOf(' ' + q) !== -1; }
function searchFoods(query, cat, limit) {
  const q = normKey(query || '');
  const pool = cat ? FOOD_DB.filter(f => f.cat === cat) : FOOD_DB;
  if (!q) return limit ? pool.slice(0, limit) : pool.slice();
  const words = q.split(' ');
  const scored = [];
  for (const f of pool) {
    const name = normKey(f.name);
    let score = 0;
    if (name === q) score = 100;
    else if (f.keys.includes(q)) score = 95;
    else if (name.startsWith(q)) score = 90;
    else if (containsWordPrefix(name, q)) score = 80;
    else if (f.keys.some(k => k.startsWith(q))) score = 70;
    else if (f.keys.some(k => containsWordPrefix(k, q))) score = 60;
    else if (name.includes(q)) score = 50;
    else if (f.keys.some(k => k.includes(q))) score = 40;
    else {
      const hay = ' ' + name + ' ' + f.keys.join(' ');
      if (words.every(w => hay.includes(' ' + w))) score = 30;
    }
    if (score) scored.push({ f, score });
  }
  scored.sort((a, b) => b.score - a.score || a.f.name.length - b.f.name.length || a.f.name.localeCompare(b.f.name, 'id'));
  const out = scored.map(x => x.f);
  return limit ? out.slice(0, limit) : out;
}

// Olahraga dari teks bebas ("jogging 30 menit") → item EXERCISE_DB atau null. Kunci terpanjang menang.
const EXERCISE_KEYS = (() => {
  const list = [];
  for (const e of EXERCISE_DB) {
    const keys = new Set([normKey(e.name), normKey(e.id.replace(/_/g, ' '))].concat((e.aliases || []).map(normKey)));
    keys.forEach(k => { if (k) list.push({ key: k, ex: e }); });
  }
  return list.sort((a, b) => b.key.length - a.key.length);
})();
function findExercise(text) {
  const t = normKey(text || '');
  if (!t) return null;
  for (const e of EXERCISE_KEYS) if (containsWord(t, e.key)) return e.ex;
  return null;
}
function exerciseById(id) { return EXERCISE_DB.find(e => e.id === id) || null; }

// Nilai per porsi × faktor jumlah
function factorOf(food, mode, amount) {
  const f = mode === 'gram' ? amount / food.grams : amount;
  return clamp(Number.isFinite(f) ? f : 1, FACTOR_MIN, FACTOR_MAX);
}
function computeNutrition(food, mode, amount, sugarMod) {
  const factor = factorOf(food, mode, amount);
  let kcal = food.kcal * factor, c = food.c * factor;
  if (sugarMod && food.sugar) {
    const removed = food.sugar * factor * (sugarMod === 'none' ? 1 : 0.5);
    kcal -= removed * 4; c -= removed;
  }
  return {
    factor,
    kcal: Math.max(0, Math.round(kcal)),
    p: r1(food.p * factor), c: Math.max(0, r1(c)), f: r1(food.f * factor),
  };
}
function servingText(food, mode, amount) {
  if (mode === 'gram') return fmt1(amount) + ' g';
  return fmt1(amount) + ' ' + food.unit;
}
function displayName(food, sugarMod) {
  if (sugarMod === 'none') return food.name.replace(/ gula aren$/, '') + ' (tanpa gula)';
  if (sugarMod === 'less') return food.name + ' (sedikit gula)';
  return food.name;
}
