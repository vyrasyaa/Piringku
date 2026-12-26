/* Struk per waktu makan.
   Struk digambar di Canvas, lalu bisa diunduh, dibagikan, atau dicetak. */
'use strict';

const RC_WIDTH = 26; // jumlah karakter per baris
const RC_MONO = '"SF Mono", "JetBrains Mono", Menlo, Consolas, "Liberation Mono", "Courier New", monospace';
const RC_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const RC_HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';
const RC_EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

// Desain struk tiap waktu makan (kontras teks >= 4.5:1 di atas paper dan band)
const RC_THEMES = {
  sarapan: { tag: '☀ SARAPAN', paper: '#FFF6E2', ink: '#3A2A12', accent: '#A84E06', band: '#F6A93B', bandInk: '#2B1B05', bg: '#FCE3BE', muted: '#6E522B', stickers: ['star', 'sun', 'smile'], holo: ['#FFE08A', '#FFC48A', '#FFF3B0', '#FFD1A8', '#FFE9C2', '#FFB86B'] },
  siang: { tag: '✦ MAKAN SIANG', paper: '#EEFBF3', ink: '#12352A', accent: '#0A7653', band: '#2BC48A', bandInk: '#0A291F', bg: '#CFEFDF', muted: '#376151', stickers: ['star', 'leaf', 'smile'], holo: ['#B8F5D6', '#C9F0FF', '#F2FFB8', '#A6EBC9', '#D9FFE9', '#BDE8FF'] },
  malam: { tag: '☾ MAKAN MALAM', paper: '#1F2547', ink: '#F4EEDD', accent: '#FFD166', band: '#285FCC', bandInk: '#FFFFFF', bg: '#11152E', muted: '#A9B0D6', stickers: ['star', 'moon', 'smile'], holo: ['#FFE7A3', '#C9CCFF', '#B6E3FF', '#FFD1F0', '#E3D4FF', '#FFF2C4'] },
  camilan: { tag: '♥ CAMILAN', paper: '#FFF0F6', ink: '#4A1630', accent: '#B02A62', band: '#F28AB3', bandInk: '#3B0D24', bg: '#F9D3E3', muted: '#7A3E5B', stickers: ['star', 'heart', 'smile'], holo: ['#FFC8E4', '#E0CCFF', '#FFE3F0', '#FFD0D9', '#F3D4FF', '#FFB8D9'] },
};
const rcTheme = meal => RC_THEMES[meal] || RC_THEMES.siang;
// Warna kotak makanan per kategori, dipakai kalau tidak ada foto
const CAT_COLORS = { karbo: '#FFE08A', hewani: '#FFB4A2', nabati: '#E9C49A', sayur: '#A8E6B8', campuran: '#FFC98B', buah: '#FFB3CF', minuman: '#A9D8FF', camilan: '#D6C2FF' };

// Cap hadiah streak 7, 14, dan 30 hari
const STREAK_REWARDS = [
  { id: 'streak30', days: 30, stamp: 'LEGENDA PIRING', name: 'Cap "Legenda Piring" + struk berbingkai emas' },
  { id: 'streak14', days: 14, stamp: 'SAHABAT PIRING', name: 'Cap "Sahabat Piring" di setiap struk' },
  { id: 'streak7', days: 7, stamp: 'BINTANG SEMINGGU', name: 'Cap "Bintang Seminggu" di setiap struk' },
];
const activeReward = () => STREAK_REWARDS.find(r => state.achievements[r.id]) || null;

// Mode kompresi struk
const EXPORT_MODES = [
  { id: 'png', label: 'Tanpa kompresi', type: 'image/png', q: undefined, desc: 'PNG lossless · paling tajam, paling besar' },
  { id: 'jelas', label: 'Jelas', type: 'image/webp', q: 0.9, desc: 'WebP mutu 90% · nyaris tanpa beda' },
  { id: 'seimbang', label: 'Seimbang', type: 'image/webp', q: 0.75, desc: 'WebP mutu 75% · cocok untuk dibagikan' },
  { id: 'hemat', label: 'Hemat', type: 'image/webp', q: 0.5, desc: 'WebP mutu 50% · paling kecil, ada sedikit artefak' },
];
// Pilihan lebar gambar, tingginya mengikuti isi struk
const EXPORT_SIZES = [
  { id: 'story', label: 'Besar · lebar 1080 px', w: 1080 },
  { id: 'kecil', label: 'Kecil · lebar 720 px', w: 720 },
];
const RC_MAX_PHOTOS = 6; // maksimal foto per struk

/* Isi struk */
function mealFoods(meal, date) {
  const log = state.logs[date];
  return log ? log.foods.filter(f => f.meal === meal) : [];
}
function receiptHandle(meal) { return '@' + mealLabel(meal).toLowerCase().replace(/\s+/g, ''); }
function receiptSub(date) {
  return 'DICATAT ' + parseKey(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}
function dotLine(label, value, width) {
  const w = width || RC_WIDTH;
  const maxLabel = Math.max(4, w - value.length - 5);
  const l = label.length > maxLabel ? label.slice(0, maxLabel).trim() : label;
  return l + ' ' + '.'.repeat(Math.max(3, w - l.length - value.length - 2)) + ' ' + value;
}
function shortFoodName(name) { return String(name).replace(/\s*\(.*?\)/g, '').toUpperCase(); }
const kkal = n => fmt(n) + ' KKAL';
function receiptLines(foods) { return foods.map(f => dotLine(shortFoodName(f.name), kkal(f.kcal))); }
// Coretan di samping total, tergantung persentase dari target harian
function receiptNote(kcal, target) {
  const share = kcal / (target || 1);
  if (share >= 0.45) return 'omg';
  if (share >= 0.3) return 'wow';
  if (share >= 0.15) return 'pas';
  return 'ringan';
}
/* Kumpulkan foto dari menu yang dipilih, foto yang sama dihitung sekali */
function uniquePhotoIds(foods) {
  const ids = [];
  for (const f of foods) if (f.photo && !ids.includes(f.photo) && photoUrl(f.photo)) ids.push(f.photo);
  return ids;
}
function uniquePhotos(foods) {
  return uniquePhotoIds(foods).slice(0, RC_MAX_PHOTOS).map(id => ({ id, url: photoUrl(id) }));
}
// Susunan foto (kolom x baris): 1 = 1x1, 2 = 2x1, 3-4 = 2x2, 5-6 = 2x3
function photoGrid(n) {
  if (n <= 0) return { cols: 0, rows: 0 };
  if (n === 1) return { cols: 1, rows: 1 };
  return { cols: 2, rows: Math.ceil(Math.min(n, RC_MAX_PHOTOS) / 2) };
}
// Pilihan awal: menu sampai 6 foto pertama
function defaultReceiptSelection(foods) {
  const seen = [], sel = [];
  for (const f of foods) {
    const ph = f.photo && photoUrl(f.photo) ? f.photo : null;
    if (ph && !seen.includes(ph)) {
      if (seen.length >= RC_MAX_PHOTOS) continue;
      seen.push(ph);
    }
    sel.push(f.id);
  }
  return sel;
}

// Ambil foto terbaru di waktu makan ini
function receiptPhotoInfo(foods) {
  for (let i = foods.length - 1; i >= 0; i--) {
    const id = foods[i].photo;
    const u = id ? photoUrl(id) : null;
    if (u) return { url: u };
  }
  return null;
}
function receiptPhoto(foods) { const p = receiptPhotoInfo(foods); return p ? p.url : null; }

/* Struk bisa dicetak kalau sudah ada menu dan fotonya.
   Hasil: { ok, reason, hint } */
function receiptReady(meal, date) {
  const foods = mealFoods(meal, date);
  if (!foods.length) {
    return { ok: false, reason: 'empty', hint: 'Unggah foto makanan & pilih menunya dulu untuk mencetak struk.' };
  }
  if (!receiptPhotoInfo(foods)) {
    return { ok: false, reason: 'photo', hint: 'Belum ada foto makanan di sesi ini. Unggah foto dulu untuk mencetak struk.' };
  }
  return { ok: true, reason: '', hint: '' };
}
// Kotak warna dan emoji makanan
function foodTiles(foods) {
  return foods.slice(0, 4).map(f => {
    const id = foodIdOf(f), food = id ? findFood(id) : null;
    return { emoji: typeof foodIcon === 'function' ? foodIcon(f.name) : '🍽️', color: CAT_COLORS[food ? food.cat : 'campuran'] || '#FFC98B' };
  });
}
// selectedIds: menu yang dicentang di modal Cetak Struk
function receiptData(meal, date, selectedIds) {
  const all = mealFoods(meal, date);
  const foods = Array.isArray(selectedIds) ? all.filter(f => selectedIds.includes(f.id)) : all;
  const t = currentTargets();
  const kcal = Math.round(sum(foods, 'kcal'));
  const photos = uniquePhotos(foods);
  return {
    meal, date, foods, kcal, theme: rcTheme(meal),
    p: sum(foods, 'p'), c: sum(foods, 'c'), f: sum(foods, 'f'),
    handle: receiptHandle(meal), sub: receiptSub(date),
    lines: receiptLines(foods),
    note: receiptNote(kcal, t ? t.kcal : 2000),
    photos, photo: photos.length ? photos[0].url : null, tiles: foodTiles(foods),
    reward: activeReward(),
  };
}

/* Bentuk stiker dan coretan (koordinat 0-100) */
function starD(cx, cy, R, r, points) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const rad = (i % 2 ? r : R), a = -Math.PI / 2 + i * Math.PI / points;
    d += (i ? 'L' : 'M') + (cx + rad * Math.cos(a)).toFixed(1) + ' ' + (cy + rad * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}
const SHAPES = {
  star: starD(50, 54, 48, 22, 5),
  heart: 'M50 90C22 70 4 52 4 32 4 16 16 6 30 6c9 0 16 5 20 12 4-7 11-12 20-12 14 0 26 10 26 26 0 20-18 38-46 58Z',
  smile: 'M50 4a46 46 0 1 0 0.01 0Z',
  sun: starD(50, 50, 48, 34, 12),
  leaf: 'M12 88C8 46 40 10 92 8c2 52-30 84-80 80Z',
  moon: 'M60 4A46 46 0 1 0 96 66 36 36 0 1 1 60 4Z',
};
const SMILE_FACE = 'M34 36v10M66 36v10M28 60c8 14 36 14 44 0';
const PEN_CIRCLE = 'M22 36C26 12 128 4 186 18c18 6 14 30-20 36C112 62 34 60 14 44 4 34 30 14 70 10';
const PEN_ARROW = 'M6 58C14 40 22 62 32 46L58 12M44 14l14-2 0 14';
const PEN_STAR = starD(50, 50, 46, 14, 5);

let svgSeq = 0;
function svgNode(tag, attrs, kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  (kids || []).forEach(c => el.append(c));
  return el;
}
function stickerSvg(kind, cls, holo) {
  const gid = 'holo' + (++svgSeq);
  const grad = svgNode('linearGradient', { id: gid, x1: '0', y1: '0', x2: '1', y2: '1' },
    holo.map((c, i) => svgNode('stop', { offset: (i / (holo.length - 1)).toFixed(2), 'stop-color': c })));
  const kids = [svgNode('defs', {}, [grad]),
    svgNode('path', { d: SHAPES[kind], fill: 'url(#' + gid + ')', stroke: '#fff', 'stroke-width': '4', 'stroke-linejoin': 'round' })];
  if (kind === 'smile') kids.push(svgNode('path', { d: SMILE_FACE, fill: 'none', stroke: 'rgba(60,60,90,.45)', 'stroke-width': '5', 'stroke-linecap': 'round' }));
  if (kind === 'sun') kids.push(svgNode('circle', { cx: '50', cy: '50', r: '24', fill: 'rgba(255,255,255,.35)' }));
  return svgNode('svg', { viewBox: '0 0 100 100', class: 'sticker ' + (cls || ''), 'aria-hidden': 'true' }, kids);
}
function penSvg(d, cls, viewBox) {
  return svgNode('svg', { viewBox: viewBox || '0 0 100 100', class: 'pen ' + (cls || ''), 'aria-hidden': 'true', preserveAspectRatio: 'none' },
    [svgNode('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' })]);
}

/* Pratinjau struk (HTML) */
function receiptEl(d) {
  const T = d.theme;
  const [s1, s2, s3] = T.stickers;
  const g = photoGrid(d.photos.length);
  const photo = d.photos.length
    ? h('div', { class: 'rc-grid cols-' + g.cols, style: { '--rc-rows': String(g.rows) } },
      d.photos.map(p => h('div', { class: 'rc-cell' }, h('img', { src: p.url, alt: '' }))))
    : h('div', { class: 'rc-photo rc-collage n' + Math.max(1, d.tiles.length) }, d.tiles.map(t => h('span', { style: { background: t.color }, text: t.emoji })));
  return h('article', {
    class: 'receipt rc-' + d.meal + (d.reward && d.reward.days >= 30 ? ' rc-gold' : ''), 'aria-label': 'Struk ' + mealLabel(d.meal),
    style: { '--rc-paper': T.paper, '--rc-ink': T.ink, '--rc-accent': T.accent, '--rc-band': T.band, '--rc-band-ink': T.bandInk || '#FFFFFF', '--rc-muted': T.muted },
  },
    h('div', { class: 'rc-band', text: T.tag }),
    stickerSvg(s1, 'rc-st-1', T.holo),
    penSvg(PEN_STAR, 'rc-doodle d1'), penSvg(PEN_STAR, 'rc-doodle d2'), penSvg(PEN_STAR, 'rc-doodle d3'),
    photo,
    h('h3', { class: 'rc-handle', text: d.handle }),
    h('p', { class: 'rc-sub mono', text: d.sub }),
    h('p', { class: 'rc-rule mono', 'aria-hidden': 'true', text: '-'.repeat(RC_WIDTH) }),
    h('div', { class: 'rc-lines mono' }, d.lines.map(l => h('p', { text: l })), stickerSvg(s2, 'rc-st-2', T.holo)),
    h('p', { class: 'rc-rule mono', 'aria-hidden': 'true', text: '-'.repeat(RC_WIDTH) }),
    h('p', { class: 'rc-total mono' },
      h('span', { class: 'rc-circled' }, 'TOTAL', penSvg(PEN_CIRCLE, 'rc-ring', '0 0 200 64')),
      h('span', { text: ' .. ' }),
      h('span', { class: 'rc-val' }, h('b', { text: kkal(d.kcal) }), h('span', { class: 'rc-note', text: d.note }))),
    h('p', { class: 'rc-macro mono', text: 'PROTEIN ' + fmt(d.p) + 'G · KARBO ' + fmt(d.c) + 'G · LEMAK ' + fmt(d.f) + 'G' }),
    penSvg(PEN_ARROW, 'rc-arrow', '0 0 64 64'),
    d.reward && h('p', { class: 'rc-stamp', text: '★ ' + d.reward.stamp + ' ★' }),
    h('p', { class: 'rc-thanks mono', text: 'TERIMA KASIH' }),
    h('div', { class: 'rc-foot' }, h('img', { class: 'rc-logo', src: 'favicon.svg', alt: 'Piringku' }), stickerSvg(s3, 'rc-st-3', T.holo)));
}

/* Gambar struk (Canvas) */
function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
function zigzag(ctx, x, y, w, hgt, tooth) {
  const n = Math.round(w / tooth), step = w / n, d = tooth * 0.55;
  ctx.beginPath();
  ctx.moveTo(x, y + d);
  for (let i = 0; i < n; i++) { ctx.lineTo(x + step * (i + 0.5), y); ctx.lineTo(x + step * (i + 1), y + d); }
  ctx.lineTo(x + w, y + hgt - d);
  for (let i = n; i > 0; i--) { ctx.lineTo(x + step * (i - 0.5), y + hgt); ctx.lineTo(x + step * (i - 1), y + hgt - d); }
  ctx.closePath();
}
function drawPath(ctx, d, x, y, w, hgt, vbW, vbH, style) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / vbW, hgt / vbH);
  const p = new Path2D(d);
  if (style.fill) { ctx.fillStyle = typeof style.fill === 'function' ? style.fill(ctx) : style.fill; ctx.fill(p); }
  if (style.stroke) {
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.lw / ((w / vbW + hgt / vbH) / 2);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(p);
  }
  ctx.restore();
}
function drawSticker(ctx, kind, cx, cy, size, rot, holo) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot * Math.PI / 180);
  ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  const grad = c => { const g = c.createLinearGradient(0, 0, 100, 100); holo.forEach((col, i) => g.addColorStop(i / (holo.length - 1), col)); return g; };
  drawPath(ctx, SHAPES[kind], -size / 2, -size / 2, size, size, 100, 100, { fill: grad, stroke: '#ffffff', lw: 6 });
  ctx.shadowColor = 'transparent';
  if (kind === 'smile') drawPath(ctx, SMILE_FACE, -size / 2, -size / 2, size, size, 100, 100, { stroke: 'rgba(60,60,90,.45)', lw: 7 });
  if (kind === 'sun') drawPath(ctx, 'M50 26a24 24 0 1 0 .01 0Z', -size / 2, -size / 2, size, size, 100, 100, { fill: 'rgba(255,255,255,.35)' });
  ctx.restore();
}
// Gambar logo langsung di canvas
const LOGO_ARCS = [[6, 30, '#EF4B4B'], [38, 62, '#3D7BF2'], [70, 94, '#F5A524'], [110, 350, '#2BC48A']];
function drawLogo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 64, size / 64);
  ctx.fillStyle = '#16181A';
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.arcTo(64, 0, 64, 64, 14); ctx.arcTo(64, 64, 0, 64, 14); ctx.arcTo(0, 64, 0, 0, 14); ctx.arcTo(0, 0, 64, 0, 14); ctx.fill();
  ctx.lineWidth = 6.5;
  for (const [a0, a1, col] of LOGO_ARCS) {
    ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(32, 32, 21.5, (a0 - 90) * Math.PI / 180, (a1 - 90) * Math.PI / 180); ctx.stroke();
  }
  ctx.fillStyle = '#24282B';
  ctx.beginPath(); ctx.arc(32, 32, 15.5, 0, Math.PI * 2); ctx.fill();
  const fork = new Path2D('M24.8 21v6.5a3.7 3.7 0 0 0 7.4 0V21M28.5 21v6.5M28.5 31.2V43');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(fork);
  ctx.fillStyle = '#2BC48A'; ctx.fill(new Path2D('M35.5 41c-1-7 2.5-13.5 9-16 1.2 7-1.6 13.6-9 16z'));
  ctx.strokeStyle = '#16181A'; ctx.lineWidth = 1.2; ctx.stroke(new Path2D('M36.2 39.8c2-3.4 4.3-6.6 7.2-9.6'));
  ctx.restore();
}

// Lebar struk 1080 px
async function receiptCanvas(d) {
  const T = d.theme;
  const W = 1080, LH = 56, PW = 720;
  // Satu foto dibuat besar di tengah, lebih dari satu dibuat 2 kolom
  const n = d.photos.length;
  const g = photoGrid(n);
  const GAP = 22;
  const cell = n === 1 ? 360 : n ? 260 : 0;
  const fw = n ? g.cols * cell + (g.cols - 1) * GAP : 340;
  const fh = n ? g.rows * cell + (g.rows - 1) * GAP : 400;
  // Hitung tinggi canvas
  const PH = 150 + fh + 100 + 76 + 60 + d.lines.length * LH + 50 + 84 + 56 + (d.reward ? 90 : 0) + 140 + 40 + 84 + 90;
  const H = PH + 220;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const px = (W - PW) / 2, py = (H - PH) / 2 - 10;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  ctx.fillStyle = T.paper;
  zigzag(ctx, px, py, PW, PH, 18);
  ctx.fill();
  ctx.restore();
  if (d.reward && d.reward.days >= 30) {
    ctx.save(); zigzag(ctx, px, py, PW, PH, 18); ctx.clip();
    ctx.strokeStyle = '#E2B33C'; ctx.lineWidth = 10; ctx.strokeRect(px + 18, py + 24, PW - 36, PH - 48);
    ctx.restore();
  }

  const cx = W / 2;
  // Pita warna waktu makan
  ctx.fillStyle = T.band;
  ctx.fillRect(px, py + 34, PW, 58);
  ctx.fillStyle = T.bandInk || '#FFFFFF';
  ctx.font = '800 30px ' + RC_SANS;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(T.tag.split('').join(' '), cx, py + 64);

  // Potong foto jadi persegi dari tengah. Tanpa foto, pakai kotak warna.
  const fx = cx - fw / 2, fy = py + 150;
  let drawn = false;
  if (n) {
    const imgs = await Promise.all(d.photos.map(p => loadImage(p.url).catch(() => null)));
    imgs.forEach((im, i) => {
      const col = i % g.cols, row = Math.floor(i / g.cols);
      const x0 = fx + col * (cell + GAP), y0 = fy + row * (cell + GAP);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.14)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x0 - 6, y0 - 6, cell + 12, cell + 12);
      ctx.restore();
      if (im) {
        const side = Math.min(im.width, im.height);
        ctx.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, x0, y0, cell, cell);
      } else {
        ctx.fillStyle = '#EEE'; ctx.fillRect(x0, y0, cell, cell);
      }
    });
    drawn = true;
  }
  if (!drawn) {
    const tiles = d.tiles.length ? d.tiles : [{ emoji: '🍽️', color: '#FFC98B' }];
    const n = tiles.length, cols = n === 1 ? 1 : 2, rows = n <= 2 ? (n === 1 ? 1 : 2) : 2;
    const tw = fw / cols, th = fh / rows;
    tiles.forEach((t, i) => {
      const col = n === 2 ? 0 : i % cols, row = n === 2 ? i : Math.floor(i / cols);
      const w = n === 2 ? fw : tw, x0 = fx + col * tw, y0 = fy + row * th;
      const span = n === 3 && i === 2 ? fw : w;
      ctx.fillStyle = t.color; ctx.fillRect(x0, y0, span, th);
      ctx.font = Math.round(Math.min(span, th) * 0.5) + 'px ' + RC_EMOJI;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.emoji, x0 + span / 2, y0 + th / 2 + 6);
    });
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 10; ctx.strokeRect(fx, fy, fw, fh);
  }

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = T.ink;
  let y = fy + fh + 100;
  ctx.font = '800 66px ' + RC_SANS;
  ctx.fillText(d.handle, cx, y);
  y += 76;
  ctx.font = '500 32px ' + RC_MONO;
  ctx.fillText(d.sub, cx, y);

  ctx.font = '500 30px ' + RC_MONO;
  const cw = ctx.measureText('0').width;
  const lx = cx - (cw * RC_WIDTH) / 2;
  ctx.textAlign = 'left';
  y += 60;
  ctx.fillText('-'.repeat(RC_WIDTH), lx, y);
  const linesTop = y;
  for (const l of d.lines) { y += LH; ctx.fillText(l, lx, y); }
  const linesBottom = y;
  y += 50;
  ctx.fillText('-'.repeat(RC_WIDTH), lx, y);

  // Lingkaran di total dan coretan
  y += 84;
  ctx.font = '700 32px ' + RC_MONO;
  const label = 'TOTAL';
  const tw = ctx.measureText(label).width;
  const totalText = label + ' .. ' + kkal(d.kcal);
  ctx.fillText(totalText, lx, y);
  drawPath(ctx, PEN_CIRCLE, lx - 38, y - 50, tw + 76, 74, 200, 64, { stroke: T.accent, lw: 4 });
  const totalW = ctx.measureText(totalText).width;
  ctx.save();
  ctx.translate(lx + totalW + 30, y - 26);
  ctx.rotate(-0.12);
  ctx.fillStyle = T.accent;
  ctx.font = 'italic 38px ' + RC_HAND;
  const nw = ctx.measureText(d.note).width;
  ctx.fillText(d.note, 0, 0);
  ctx.strokeStyle = T.accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(nw / 2, -12, nw / 2 + 16, 30, 0, 0.2, Math.PI * 2 + 0.1); ctx.stroke();
  ctx.restore();
  y += 56;
  ctx.font = '500 22px ' + RC_MONO;
  ctx.fillStyle = T.muted;
  ctx.fillText('PROTEIN ' + fmt(d.p) + 'G · KARBO ' + fmt(d.c) + 'G · LEMAK ' + fmt(d.f) + 'G', lx, y);
  drawPath(ctx, PEN_ARROW, lx + 10, y + 12, 66, 66, 64, 64, { stroke: T.accent, lw: 4 });

  ctx.textAlign = 'center';
  if (d.reward) {
    y += 100;
    ctx.save();
    ctx.translate(cx + 120, y - 10); ctx.rotate(-0.08);
    ctx.font = '800 26px ' + RC_MONO;
    const sw2 = ctx.measureText('★ ' + d.reward.stamp + ' ★').width + 36;
    ctx.strokeStyle = T.accent; ctx.lineWidth = 4; ctx.strokeRect(-sw2 / 2, -32, sw2, 48);
    ctx.fillStyle = T.accent; ctx.fillText('★ ' + d.reward.stamp + ' ★', 0, 2);
    ctx.restore();
    y -= 10;
  }
  ctx.fillStyle = T.ink;
  y += 140;
  ctx.font = '700 36px ' + RC_MONO;
  ctx.fillText('TERIMA KASIH', cx, y);
  y += 40;
  drawLogo(ctx, cx - 42, y, 84);

  // Bintang dan stiker
  const [s1, s2, s3] = T.stickers;
  // Bintang diletakkan di samping foto
  const side = (PW - fw) / 2;
  const sL = clamp(side - 30, 36, 104), sR = clamp(side - 40, 30, 58), sR2 = clamp(side - 50, 24, 44);
  drawPath(ctx, PEN_STAR, px + (side - sL) / 2, fy + 130, sL, sL, 100, 100, { stroke: T.accent, lw: 4 });
  drawPath(ctx, PEN_STAR, fx + fw + (side - sR) / 2, fy + 160, sR, sR, 100, 100, { stroke: T.accent, lw: 4 });
  drawPath(ctx, PEN_STAR, fx + fw + (side - sR2) / 2 + 10, fy + 160 + sR + 20, sR2, sR2, 100, 100, { stroke: T.accent, lw: 4 });
  const stk = clamp(side + 20, 84, 118); // jangan sampai menutupi foto
  drawSticker(ctx, s1, px + Math.max(stk / 2 - 8, side / 2), fy - 30, stk, -12, T.holo);
  drawSticker(ctx, s2, px + PW - 56, (linesTop + linesBottom) / 2 - 6, 96, 8, T.holo);
  drawSticker(ctx, s3, px + PW - 140, y + 34, 108, -6, T.holo);

  ctx.textAlign = 'right';
  ctx.font = '600 24px ' + RC_SANS;
  ctx.fillStyle = T.muted;
  ctx.fillText('piringku', W - 48, H - 48);
  return c;
}

/* === Kompresi struk === */
function scaledCanvas(src, w) {
  if (w >= src.width) return src;
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.round(src.height * w / src.width);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
// Safari tidak bisa membuat WebP, jadi pakai JPEG
async function canvasBlob(c, mode) {
  const b = await toBlobAsync(c, mode.type, mode.q);
  return mode.type === 'image/webp' && (!b || b.type !== 'image/webp') ? toBlobAsync(c, 'image/jpeg', mode.q) : b;
}
const extOf = type => (type === 'image/webp' ? 'webp' : type === 'image/jpeg' ? 'jpg' : 'png');
const fmtName = type => (type === 'image/webp' ? 'WebP' : type === 'image/jpeg' ? 'JPEG' : 'PNG');
const canShareFiles = () => {
  try { return !!(navigator.canShare && typeof File === 'function' && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] })); } catch (_) { return false; }
};

/* === Modal cetak struk === */
function openPrintModal(meal, date) {
  const ready = receiptReady(meal, date);
  if (!ready.ok) { showToast('', mealLabel(meal) + ': ' + ready.hint); return; }
  const allFoods = mealFoods(meal, date);
  let selected = defaultReceiptSelection(allFoods);
  let d = receiptData(meal, date, selected);
  const st = { mode: 'seimbang', size: 'story', blobs: {}, base: null, busy: true };
  const box = h('div', { class: 'modal modal-wide', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cetak struk' });
  const optsEl = h('div', { class: 'print-opts' });
  const pickEl = h('div', { class: 'print-pick' });
  const previewEl = h('div', { class: 'print-preview', style: { background: d.theme.bg } });
  let buildSeq = 0;

  // Daftar menu yang bisa dicentang
  function paintPick(refocusId) {
    const nPhotos = uniquePhotoIds(allFoods.filter(f => selected.includes(f.id))).length;
    pickEl.replaceChildren(
      h('div', { class: 'row-between gap-2' },
        h('span', { class: 'field-label b', text: 'Pilih menu yang akan dicetak di struk (maks. ' + RC_MAX_PHOTOS + ' foto unik):' }),
        h('span', { class: 'badge-emerald mono', text: nPhotos + '/' + RC_MAX_PHOTOS + ' foto' })),
      h('ul', { class: 'pick-list' }, allFoods.map(f => {
        const cb = h('input', { type: 'checkbox', 'data-pick-id': f.id, checked: selected.includes(f.id), 'aria-label': 'Cetak ' + f.name });
        cb.addEventListener('change', () => toggleItem(f.id, cb));
        const url = f.photo ? photoUrl(f.photo) : null;
        return h('li', null, h('label', { class: 'pick-item' + (cb.checked ? ' on' : '') },
          cb,
          url ? h('img', { class: 'pick-thumb', src: url, alt: '' }) : h('span', { class: 'pick-thumb empty', 'aria-hidden': 'true', text: foodIcon(f.name) }),
          h('span', { class: 'pick-main' },
            h('span', { class: 'pick-name', text: f.name }),
            h('span', { class: 'pick-meta mono', text: f.serving + ' · ' + fmt(f.kcal) + ' kkal' }))));
      })));
    if (refocusId) {
      const target = Array.from(pickEl.querySelectorAll('[data-pick-id]')).find(el => el.dataset.pickId === refocusId);
      if (target) target.focus();
    }
  }
  function toggleItem(id, cb) {
    const next = cb.checked ? selected.concat(id) : selected.filter(x => x !== id);
    if (uniquePhotoIds(allFoods.filter(f => next.includes(f.id))).length > RC_MAX_PHOTOS) {
      cb.checked = false;
      showToast('', 'Maksimal 6 foto berbeda dalam satu struk.');
      return;
    }
    selected = allFoods.filter(f => next.includes(f.id)).map(f => f.id); // urutan sama dengan menu
    refresh(id);
  }
  // Perbarui struk sesuai menu yang dicentang
  function refresh(refocusId) {
    d = receiptData(meal, date, selected);
    previewEl.replaceChildren(selected.length ? receiptEl(d) : h('p', { class: 'empty', text: 'Centang minimal satu menu untuk mencetak struk.' }));
    paintPick(refocusId);
    st.base = null;
    if (selected.length) build(); else { st.blobs = {}; st.busy = false; paint(); }
  }

  async function build() {
    const seq = ++buildSeq;
    st.busy = true; st.blobs = {}; paint();
    try {
      const base = st.base || await receiptCanvas(d);
      if (seq !== buildSeq) return; // pilihan sudah berubah
      st.base = base;
      const size = EXPORT_SIZES.find(s => s.id === st.size);
      const c = scaledCanvas(st.base, size.w);
      st.dim = c.width + '×' + c.height;
      // Buat semua mode supaya ukuran berkasnya bisa dibandingkan
      const blobs = await Promise.all(EXPORT_MODES.map(m => canvasBlob(c, m)));
      if (seq !== buildSeq) return;
      EXPORT_MODES.forEach((m, i) => { st.blobs[m.id] = blobs[i]; });
    } catch (_) {
      if (seq !== buildSeq) return;
      showToast('', 'Gagal membuat gambar struk.');
    }
    if (seq !== buildSeq) return;
    st.busy = false; paint();
  }

  function fileFor() {
    const blob = st.blobs[st.mode];
    if (!blob) return null;
    const name = 'struk-' + meal + '-' + date + '.' + extOf(blob.type);
    return { blob, name };
  }
  function download() {
    const f = fileFor(); if (!f) return;
    const url = URL.createObjectURL(f.blob);
    const a = h('a', { href: url, download: f.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('', 'Struk diunduh: ' + f.name + ' (' + formatBytes(f.blob.size) + ')');
  }
  async function share() {
    const f = fileFor(); if (!f) return;
    try { await navigator.share({ files: [new File([f.blob], f.name, { type: f.blob.type })], title: 'Struk ' + mealLabel(meal) }); }
    catch (e) { if (e && e.name !== 'AbortError') showToast('', 'Gagal membagikan.'); }
  }
  // Cetak ke printer atau PDF
  function printPaper() {
    const f = fileFor(); if (!f) return;
    // Bersihkan state cetak laporan/struk sebelumnya
    document.body.classList.remove('printing-report');
    document.querySelectorAll('#printArea').forEach(el => el.remove());
    const url = URL.createObjectURL(f.blob);
    const img = h('img', { src: url, alt: 'Struk ' + mealLabel(meal) });
    const area = h('div', { id: 'printArea' }, img);
    document.body.append(area);
    document.body.classList.add('printing-receipt');
    let cleaned = false, fallbackTimer = null;
    const done = () => {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(fallbackTimer);
      document.body.classList.remove('printing-receipt');
      area.remove();
      URL.revokeObjectURL(url);
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    img.onerror = () => { showToast('', 'Gagal memuat gambar struk untuk dicetak.'); done(); };
    img.onload = () => {
      try { window.print(); } catch (_) { done(); return; }
      fallbackTimer = setTimeout(done, 15000);
    };
  }

  function paint() {
    const png = st.blobs.png ? st.blobs.png.size : 0;
    const sizes = EXPORT_MODES.map(m => st.blobs[m.id] ? st.blobs[m.id].size : Infinity);
    const smallest = EXPORT_MODES[sizes.indexOf(Math.min(...sizes))].id;
    const cards = EXPORT_MODES.map(m => {
      const b = st.blobs[m.id];
      const on = st.mode === m.id;
      const realType = b ? b.type : m.type;
      const saved = b && png && m.id !== 'png' ? Math.round((1 - b.size / png) * 100) : null;
      return h('button', { type: 'button', class: 'pick-card' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => { st.mode = m.id; paint(); } },
        h('div', { class: 'row-between' },
          h('span', { class: 'b fs-12' }, m.label, !st.busy && b && m.id === smallest ? h('span', { class: 'sugg-tag', text: 'terkecil' }) : null),
          h('span', { class: 'mono fs-12 ' + (on ? 'c-amber b' : 't-400'), text: st.busy ? '…' : b ? formatBytes(b.size) : '–' })),
        h('p', { class: 'fs-10 t-400 mt-1', text: m.desc + (b && realType !== m.type ? ' (peramban ini memakai ' + fmtName(realType) + ')' : '') }),
        saved !== null && saved > 0 && h('p', { class: 'fs-10 c-emerald mt-1', text: '−' + saved + '% dibanding PNG' }));
    });
    const cur = st.blobs[st.mode];
    const off = st.busy || !selected.length; // nonaktif kalau tidak ada menu yang dicentang
    optsEl.replaceChildren(
      h('span', { class: 'field-label b', text: 'Mode kompresi' }),
      h('div', { class: 'stack-2' }, cards),
      h('span', { class: 'field-label b mt-3', text: 'Resolusi' }),
      h('div', { class: 'chips' }, EXPORT_SIZES.map(s => h('button', { type: 'button', class: 'chip', 'aria-pressed': st.size === s.id ? 'true' : 'false', onclick: () => { if (st.size !== s.id) { st.size = s.id; build(); } }, text: s.label }))),
      h('div', { class: 'comp-panel mt-3' },
        h('dl', { class: 'comp-rows' },
          h('dt', { text: 'Format' }), h('dd', { class: 'mono', text: cur ? fmtName(cur.type) + (EXPORT_MODES.find(m => m.id === st.mode).q ? ' · mutu ' + Math.round(EXPORT_MODES.find(m => m.id === st.mode).q * 100) + '%' : ' · lossless') : '…' }),
          h('dt', { text: 'Dimensi' }), h('dd', { class: 'mono', text: st.dim || '…' }),
          h('dt', { text: 'Ukuran berkas' }), h('dd', { class: 'mono', text: cur ? formatBytes(cur.size) : '…' }),
          h('dt', { text: 'Isi' }), h('dd', { class: 'mono', text: d.foods.length + ' makanan · ' + d.photos.length + ' foto · ' + fmt(d.kcal) + ' kkal' }),
          h('dt', { text: 'Makro' }), h('dd', { class: 'mono', text: 'P ' + fmt1(d.p) + ' · K ' + fmt1(d.c) + ' · L ' + fmt1(d.f) + ' g' }))),
      h('div', { class: 'print-actions' },
        h('button', { type: 'button', class: 'btn-grad', disabled: off, onclick: download }, icon('download', 'ic-4'), h('span', { text: 'Unduh Gambar' })),
        canShareFiles() && h('button', { type: 'button', class: 'btn-orange', disabled: off, onclick: share }, icon('share', 'ic-4'), h('span', { text: 'Bagikan' })),
        h('button', { type: 'button', class: 'rem-btn ghost', disabled: off, onclick: printPaper }, icon('printer', 'ic-4'), h('span', { text: 'Cetak / PDF' }))),
    );
  }

  box.append(
    modalHeader('receipt', 'bg-amber-soft c-amber', 'Cetak Struk · ' + mealLabel(meal), 'Pilih menu, mode kompresi, lalu unduh, bagikan, atau cetak'),
    h('div', { class: 'modal-body print-layout' }, h('div', { class: 'print-side' }, pickEl, optsEl), previewEl));
  previewEl.append(receiptEl(d));
  paintPick();
  paint();
  openModal(box);
  build();
}
