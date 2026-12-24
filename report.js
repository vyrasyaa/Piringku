/* Piringku — Laporan kesehatan (konsep Multimedia: Pengolahan + Distribusi)
   Dimuat sebagai <script> biasa (bukan module) agar bisa dibuka langsung dari file://.
   Semua file berbagi scope global; urutan muat di index.html penting.

   Semua angka di laporan ini dihitung ulang dari state.logs (catatan asli
   pengguna) memakai fungsi yang sama dengan dashboard, sehingga tidak ada
   data contoh, tidak ada angka acak, dan tidak ada selisih antara dashboard
   dan laporan.
   ------------------------------------------------------------------ */
'use strict';

/* ------------------------------------------------------------------
   24. PENGOLAHAN DATA LAPORAN
   ------------------------------------------------------------------ */
// Rentang berakhir di endDate (inklusif), panjang `days` hari.
function reportData(endDate, days) {
  const n = Math.max(1, Math.round(num(days, 7)));
  const end = isDateKey(endDate) ? endDate : todayKey();
  const t = calcTargets(state.profile);
  // Profil belum diisi → target belum ada: ketepatan kalori tidak dinilai & tidak ditampilkan
  const hasTarget = !!state.profileSet;

  const rows = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(end, -i);
    const log = state.logs[date];
    const foods = log ? log.foods : [];
    const kcal = Math.round(sum(foods, 'kcal'));
    const p = r1(sum(foods, 'p')), c = r1(sum(foods, 'c')), f = r1(sum(foods, 'f'));
    const water = log ? (log.water || 0) : 0;
    const exMin = logExerciseMin(log);
    const exKcal = logExerciseKcal(log);
    const habitsDone = log && state.habits.length ? state.habits.filter(hb => habitDone(log, hb)).length : 0;
    const habitPct = state.habits.length ? habitsDone / state.habits.length * 100 : 0;

    // Skor harian 0–100 = rata-rata ketepatan kalori, persentase air, dan
    // persentase checklist. Hari tanpa makanan dinilai dari air & checklist saja.
    const parts = [];
    if (hasTarget && foods.length) parts.push(Math.max(0, 100 - Math.abs(kcal - t.kcal) / (t.kcal || 1) * 100));
    parts.push(clamp(water / WATER_TARGET * 100, 0, 100));
    parts.push(habitPct);
    const score = Math.round(parts.reduce((x, y) => x + y, 0) / parts.length);
    const has = foods.length > 0 || water > 0 || exMin > 0 || habitsDone > 0;

    rows.push({
      date, label: parseKey(date).toLocaleDateString('id-ID', { weekday: 'short' }),
      short: parseKey(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
      has, hasFood: foods.length > 0,
      kcal, p, c, f, water, exMin, exKcal, habitsDone, score: has ? score : 0, foods,
      onTarget: hasTarget && foods.length > 0 && Math.abs(kcal - t.kcal) <= 0.1 * t.kcal,
      waterHit: water >= WATER_TARGET,
      allHabits: state.habits.length > 0 && habitsDone === state.habits.length,
    });
  }

  const withFood = rows.filter(r => r.hasFood);
  const div = Math.max(1, withFood.length);
  const totals = {
    kcal: sum(rows, 'kcal'), p: r1(sum(rows, 'p')), c: r1(sum(rows, 'c')), f: r1(sum(rows, 'f')),
    water: sum(rows, 'water'), exMin: sum(rows, 'exMin'), exKcal: sum(rows, 'exKcal'),
    items: rows.reduce((a, r) => a + r.foods.length, 0),
  };
  // Rata-rata gizi dibagi hari yang ADA makanannya, supaya hari kosong tidak menyeret ke bawah
  const avg = { kcal: totals.kcal / div, p: totals.p / div, c: totals.c / div, f: totals.f / div, water: totals.water / n };
  const achieved = {
    onTarget: rows.filter(r => r.onTarget).length,
    waterHit: rows.filter(r => r.waterHit).length,
    allHabits: rows.filter(r => r.allHabits).length,
    logged: withFood.length,
  };
  const scored = rows.filter(r => r.has);
  const best = scored.length ? scored.reduce((a2, b) => (b.score > a2.score ? b : a2)) : null;
  const worst = scored.length > 1 ? scored.reduce((a2, b) => (b.score < a2.score ? b : a2)) : null;

  return { rows, totals, avg, achieved, best, worst, target: t, hasTarget, days: n, end, start: rows[0] ? rows[0].date : end, daysWithData: scored.length };
}

/* ---------- Grafik batang (HTML + CSS, pola yang sama dengan grafik mingguan) ----------
   Sengaja bukan SVG: teks di dalam SVG ikut melar saat elemennya diregangkan
   mengikuti lebar layar, sedangkan batang HTML + label HTML tetap proporsional
   di layar sempit maupun saat dicetak. */
// series: [{ label, value, hit, date }], opts: { target, unit, color, title, onPick }
function barChart(series, opts) {
  opts = opts || {};
  const n = Math.max(1, series.length);
  const target = num(opts.target, 0);
  const maxVal = Math.max(target * 1.12, ...series.map(s => num(s.value, 0)), 1);
  const dense = n > 14; // periode panjang: nilai per batang disembunyikan

  const plot = h('div', { class: 'rep-plot' });
  if (target > 0) {
    plot.append(h('div', { class: 'rep-target', style: { bottom: (target / maxVal * 100) + '%' } },
      h('span', { text: 'target ' + fmt(target) })));
  }
  series.forEach(s => {
    const v = Math.max(0, num(s.value, 0));
    const bar = h('div', { class: 'rep-bar-wrap' },
      v > 0 ? h('div', {
        class: 'rep-bar ' + (opts.color || 'bar-amber') + (s.hit ? ' hit' : ''),
        style: { height: Math.max(2, v / maxVal * 100) + '%' },
      }) : null);
    const title = s.label + ': ' + fmt(v) + ' ' + (opts.unit || '');
    plot.append(s.date
      ? h('button', { type: 'button', class: 'rep-col', title, 'aria-label': 'Buka ' + shortDate(s.date) + ', ' + title, onclick: () => { ui.date = s.date; render(); } }, bar)
      : h('div', { class: 'rep-col', title }, bar));
  });

  return h('div', { class: 'rep-chart' + (dense ? ' dense' : ''), role: 'group', 'aria-label': (opts.title || 'Grafik') + ' per hari' },
    plot,
    // Periode panjang: label hari hanya tiap 5 kolom supaya tidak bertumpuk
    h('div', { class: 'rep-xlabels' }, series.map((s, i) => h('div', { class: 'rep-xlabel' },
      h('span', { class: 'rep-xday', text: !dense || i % 5 === 0 ? s.label : '' }),
      !dense && h('span', { class: 'rep-xval mono' + (s.hit ? ' hit' : ''), text: s.value ? fmt(s.value) : '–' })))),
  );
}

/* ------------------------------------------------------------------
   25. TAMPILAN LAPORAN
   ------------------------------------------------------------------ */
function renderReport() {
  const el = $('reportCard');
  if (!el || !state) return;
  const period = REPORT_PERIODS.find(p => p.id === ui.reportPeriod) || REPORT_PERIODS[0];
  const d = reportData(ui.date, period.days);

  // --- Pemilih periode ---
  const seg = h('div', { class: 'seg' }, REPORT_PERIODS.map(p => h('button', {
    type: 'button', class: 'seg-btn' + (p.id === period.id ? ' active' : ''),
    'aria-pressed': p.id === period.id ? 'true' : 'false',
    onclick: () => { ui.reportPeriod = p.id; renderReport(); }, text: p.label,
  })));

  const emptyAll = d.daysWithData === 0;

  // --- Ringkasan angka ---
  const tile = (label, value, sub, cls) => h('div', { class: 'rep-tile' },
    h('span', { class: 'stat-label', text: label }),
    h('span', { class: 'rep-num mono ' + (cls || ''), text: value }),
    sub && h('span', { class: 'fs-10 t-400', text: sub }));

  const summary = h('div', { class: 'rep-tiles' },
    tile('Total kalori', fmt(d.totals.kcal) + ' kkal', d.achieved.logged + ' hari tercatat'),
    tile('Rata-rata harian', fmt(d.avg.kcal) + ' kkal', d.hasTarget ? 'target ' + fmt(d.target.kcal) + ' kkal' : 'target belum diatur', d.hasTarget && d.avg.kcal > d.target.kcal ? 'c-red' : 'c-amber'),
    tile('Total air', fmt(d.totals.water) + ' ml', 'rata-rata ' + fmt(d.avg.water) + ' ml/hari', 'c-sky'),
    tile('Durasi olahraga', fmt(d.totals.exMin) + ' mnt', 'rata-rata ' + fmt(d.totals.exMin / d.days) + ' mnt/hari', 'c-orange'),
    tile('Makanan dicatat', fmt(d.totals.items) + ' item', 'di ' + d.achieved.logged + ' hari', 'c-purple'),
    tile('Kalori olahraga', fmt(d.totals.exKcal) + ' kkal', 'terbakar dari latihan', 'c-emerald'),
  );

  // --- Makronutrien ---
  const macroTable = h('div', { class: 'macro-table' },
    h('div', { class: 'macro-head' }, h('span', { text: 'Makro' }),
      h('div', { class: 'macro-row-vals' },
        h('span', { class: 'w-eaten', text: 'Total' }),
        h('span', { class: 'w-target', text: 'Rata-rata' }),
        h('span', { class: 'w-pct', text: 'Target/hari' }))),
    [['bg-purple', 'Protein', d.totals.p, d.avg.p, d.hasTarget ? d.target.protein : null],
      ['bg-sky', 'Karbohidrat', d.totals.c, d.avg.c, d.hasTarget ? d.target.carbs : null],
      ['bg-amber', 'Lemak', d.totals.f, d.avg.f, d.hasTarget ? d.target.fat : null]].map(([dot, label, tot, av, tg]) =>
      h('div', { class: 'macro-row' },
        h('div', { class: 'macro-row-name' }, h('i', { class: 'dot-lg ' + dot }), h('span', { text: label })),
        h('div', { class: 'macro-row-vals mono' },
          h('span', { class: 'w-eaten', text: fmt1(tot) + ' g' }),
          h('span', { class: 'w-target t-500', text: fmt1(av) + ' g' }),
          h('span', { class: 'w-pct t-400', text: tg == null ? '–' : fmt(tg) + ' g' })))),
  );

  // --- Tiga grafik ---
  const chartBlock = (title, iconName, iconCls, svg, note) => h('div', { class: 'rep-chart-box' },
    h('div', { class: 'row-between mb-1' },
      h('h4', { class: 'card-title' }, icon(iconName, 'ic-4 ' + iconCls), h('span', { text: title })),
      note && h('span', { class: 'fs-10 t-400', text: note })),
    h('div', { class: 'rep-chart-wrap' }, svg));

  const charts = h('div', { class: 'stack-5' },
    chartBlock('Perkembangan Kalori', 'flame', 'c-orange',
      barChart(d.rows.map(r => ({ label: r.label, value: r.kcal, hit: r.onTarget, date: r.date })), { target: d.hasTarget ? d.target.kcal : 0, unit: 'kkal', color: 'bar-amber', title: 'Kalori harian' }),
      'hijau = dalam ±10% target'),
    chartBlock('Konsumsi Air', 'droplets', 'c-sky',
      barChart(d.rows.map(r => ({ label: r.label, value: r.water, hit: r.waterHit, date: r.date })), { target: WATER_TARGET, unit: 'ml', color: 'bar-sky', title: 'Air harian' }),
      'target ' + fmt(WATER_TARGET) + ' ml'),
    chartBlock('Olahraga', 'dumbbell', 'c-orange',
      barChart(d.rows.map(r => ({ label: r.label, value: r.exMin, hit: r.exMin >= 30, date: r.date })), { target: 30, unit: 'menit', color: 'bar-orange', title: 'Menit olahraga harian' }),
      'target 30 menit'),
  );

  // --- Pencapaian target ---
  const achRow = (label, hit, total, cls) => h('div', { class: 'rep-ach' },
    h('div', { class: 'row-between' },
      h('span', { class: 'fs-11 medium', text: label }),
      h('span', { class: 'mono fs-11 ' + cls, text: hit + ' / ' + total + ' hari' })),
    h('div', { class: 'track-xs mt-1' }, h('div', { class: 'fill ' + cls.replace('c-', 'bg-'), style: { width: (hit / Math.max(1, total) * 100) + '%' } })));

  const achievement = h('div', { class: 'stack-3' },
    achRow('Kalori dalam ±10% target', d.achieved.onTarget, d.days, 'c-amber'),
    achRow('Air mencapai ' + fmt(WATER_TARGET) + ' ml', d.achieved.waterHit, d.days, 'c-sky'),
    achRow('Olahraga minimal 30 menit', d.rows.filter(r => r.exMin >= 30).length, d.days, 'c-orange'),
    achRow('Semua checklist kebiasaan tercentang', d.achieved.allHabits, d.days, 'c-purple'),
  );

  // --- Perbandingan harian + hari terbaik ---
  const dayTable = h('div', { class: 'rep-table-wrap' },
    h('table', { class: 'rep-table' },
      h('thead', null, h('tr', null,
        h('th', { text: 'Tanggal' }), h('th', { text: 'Kkal' }), h('th', { text: 'P/K/L (g)' }),
        h('th', { text: 'Air' }), h('th', { text: 'Olahraga' }), h('th', { text: 'Skor' }))),
      h('tbody', null, d.rows.map(r => h('tr', { class: (d.best && r.date === d.best.date ? 'is-best ' : '') + (r.has ? '' : 'is-empty') },
        h('td', null, h('span', { class: 'b', text: r.label }), h('span', { class: 't-400', text: ' ' + r.short })),
        h('td', { class: 'mono' + (r.onTarget ? ' c-emerald b' : '') , text: r.hasFood ? fmt(r.kcal) : '–' }),
        h('td', { class: 'mono fs-10', text: r.hasFood ? fmt1(r.p) + '/' + fmt1(r.c) + '/' + fmt1(r.f) : '–' }),
        h('td', { class: 'mono' + (r.waterHit ? ' c-sky b' : ''), text: r.water ? fmt(r.water) : '–' }),
        h('td', { class: 'mono' + (r.exMin >= 30 ? ' c-orange b' : ''), text: r.exMin ? fmt(r.exMin) + 'm' : '–' }),
        h('td', { class: 'mono b', text: r.has ? String(r.score) : '–' })))),
    ));

  const highlight = d.best
    ? h('div', { class: 'rep-best' },
      h('span', { class: 'emoji-3xl', text: '🏆' }),
      h('div', { class: 'min-w-0' },
        h('h4', { class: 'h4', text: 'Hari dengan pencapaian tertinggi: ' + shortDate(d.best.date) }),
        h('p', { class: 'fs-11 t-400', text: 'Skor ' + d.best.score + '/100 · ' + fmt(d.best.kcal) + ' kkal · ' + fmt(d.best.water) + ' ml air · ' + d.best.habitsDone + ' kebiasaan' }),
        d.worst && d.worst.date !== d.best.date && h('p', { class: 'fs-10 t-500 mt-1', text: 'Paling rendah: ' + shortDate(d.worst.date) + ' (skor ' + d.worst.score + ').' }),
        h('p', { class: 'fs-10 t-500 mt-1', text: 'Skor = rata-rata dari ketepatan kalori terhadap target, persentase air, dan persentase checklist kebiasaan. Hari tanpa catatan makanan dinilai dari air & checklist saja.' })))
    : h('p', { class: 'empty', text: 'Belum ada data pada periode ini.' });

  // --- Riwayat makanan ---
  const foodDays = d.rows.filter(r => r.hasFood);
  const history = h('div', null,
    h('div', { class: 'row-between mb-2' },
      h('h4', { class: 'caps', text: 'Riwayat Makanan' }),
      h('span', { class: 'fs-10 t-400', text: fmt(foodDays.reduce((s, r) => s + r.foods.length, 0)) + ' item di ' + foodDays.length + ' hari' })),
    foodDays.length
      ? h('div', { class: 'stack-3' }, foodDays.map(r => h('div', { class: 'rep-day' },
        h('div', { class: 'row-between' },
          h('h5', { class: 'rep-day-h', text: shortDate(r.date) }),
          h('span', { class: 'mono fs-11 t-400', text: fmt(r.kcal) + ' kkal' })),
        h('ul', { class: 'rep-food-list' }, MEALS.map(m => {
          const fs = r.foods.filter(f => f.meal === m.id);
          if (!fs.length) return null;
          return h('li', null,
            h('span', { class: 'rep-meal', text: m.label }),
            h('span', { class: 'rep-items', text: fs.map(f => f.name + ' (' + f.serving + ')').join(', ') }),
            h('span', { class: 'mono fs-10 t-400', text: fmt(Math.round(sum(fs, 'kcal'))) + ' kkal' }));
        }).filter(Boolean)))))
      : h('p', { class: 'empty', text: 'Belum ada makanan tercatat pada periode ini.' }));

  // --- Kepala cetak (hanya tampil di hasil cetak/PDF) ---
  const printHead = h('div', { class: 'rep-print-head' },
    h('h1', null, 'Piringku — Laporan Kesehatan'),
    h('p', { text: 'Periode ' + shortDate(d.start) + ' – ' + shortDate(d.end) + ' (' + d.days + ' hari)' }),
    h('p', { text: state.profileSet
      ? 'Profil: ' + (state.profile.gender === 'male' ? 'Laki-laki' : 'Perempuan') + ', ' + state.profile.age + ' th, '
        + fmt1(state.profile.weight) + ' kg, ' + fmt1(state.profile.height) + ' cm · Tujuan ' + GOALS[state.profile.goal].label
        + ' · Target ' + fmt(d.target.kcal) + ' kkal/hari'
      : 'Profil: belum diisi · Target belum diatur' }),
    h('p', { text: 'Dicetak ' + new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) }),
  );

  mount('reportCard', h('div', { class: 'card card-hero rep-root' },
    printHead,
    h('div', { class: 'row-between mb-4 rep-controls' },
      h('h3', { class: 'card-title-lg' }, icon('barChart', 'ic-4 c-emerald'), h('span', { text: 'Laporan Kesehatan' })),
      h('div', { class: 'row gap-2' },
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => exportReportCsv(d), 'aria-label': 'Unduh data laporan sebagai CSV' }, icon('download', 'ic-4'), h('span', { class: 'lbl-wide', text: 'CSV' })),
        h('button', { type: 'button', class: 'btn-grad', onclick: printReport, 'aria-label': 'Unduh laporan sebagai PDF lewat dialog cetak' }, icon('printer', 'ic-4'), h('span', { text: 'Unduh PDF' })))),
    h('p', { class: 'fs-11 t-400 mb-3 rep-controls', text: 'Rentang berakhir pada ' + shortDate(d.end) + '. Ganti tanggal di header untuk menggeser periode.' }),
    h('div', { class: 'seg-wrap rep-controls' }, seg),
    emptyAll
      ? h('p', { class: 'empty', text: 'Belum ada data sama sekali pada ' + d.days + ' hari terakhir. Catat makanan, air, atau aktivitas dulu, lalu laporan ini terisi otomatis.' })
      : h('div', { class: 'stack-6' },
        summary,
        h('div', null, h('h4', { class: 'caps mb-2', text: 'Makronutrien' }), macroTable),
        charts,
        h('div', null, h('h4', { class: 'caps mb-2', text: 'Pencapaian Target Harian' }), achievement),
        highlight,
        h('div', null, h('h4', { class: 'caps mb-2', text: 'Perbandingan Harian' }), dayTable),
        history),
    h('p', { class: 'disclaimer', text: 'Seluruh angka dihitung dari catatanmu sendiri di perangkat ini dan merupakan estimasi, bukan hasil pengukuran medis.' }),
  ));
}

/* ------------------------------------------------------------------
   26. DISTRIBUSI: CETAK PDF & EKSPOR CSV
   ------------------------------------------------------------------ */
// Unduh PDF memakai dialog cetak peramban ("Simpan sebagai PDF"). Cara ini
// dipilih karena tidak butuh pustaka eksternal (CSP melarang skrip dari luar)
// dan grafik SVG tetap tajam karena dicetak sebagai vektor.
function printReport() {
  const prevTab = ui.tab;
  ui.tab = 'report';
  document.body.dataset.tab = 'report';
  document.body.classList.add('printing-report');
  renderReport();

  const cleanup = () => {
    document.body.classList.remove('printing-report');
    ui.tab = prevTab;
    render();
  };
  // afterprint tidak dijamin ada di semua peramban → ada cadangan timer
  let done = false;
  const once = () => { if (done) return; done = true; window.removeEventListener('afterprint', once); cleanup(); };
  window.addEventListener('afterprint', once);
  setTimeout(() => {
    try { window.print(); } catch (_) { showToast('', 'Dialog cetak tidak bisa dibuka di peramban ini.'); }
    setTimeout(once, 1500);
  }, 120);
  showToast('', 'Pilih "Simpan sebagai PDF" / "Save as PDF" pada tujuan cetak.');
}

// CSV memudahkan laporan dibuka di Excel / Google Sheets
function exportReportCsv(d) {
  const esc = v => {
    // Pecahan memakai koma, sesuai pemisah ";" yang dipakai Excel berbahasa Indonesia
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v == null ? '' : v);
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = ['tanggal', 'kalori', 'protein_g', 'karbo_g', 'lemak_g', 'air_ml', 'menit_olahraga', 'kalori_olahraga', 'skor'];
  const lines = [head.join(';')];
  for (const r of d.rows) {
    lines.push([r.date, r.kcal, r1(r.p), r1(r.c), r1(r.f), r.water, r.exMin, r.exKcal, r.score].map(esc).join(';'));
  }
  lines.push('');
  lines.push(['TOTAL', d.totals.kcal, r1(d.totals.p), r1(d.totals.c), r1(d.totals.f), d.totals.water, d.totals.exMin, d.totals.exKcal, ''].map(esc).join(';'));
  lines.push(['RATA2', Math.round(d.avg.kcal), r1(d.avg.p), r1(d.avg.c), r1(d.avg.f), Math.round(d.avg.water), '', '', ''].map(esc).join(';'));

  // BOM supaya Excel membaca UTF-8 dengan benar
  downloadText('piringku-laporan-' + d.start + '_' + d.end + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  showToast('', 'Laporan CSV diunduh.');
}

// Unduh teks sebagai berkas tanpa pustaka tambahan
function downloadText(filename, text, mime) {
  try {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (_) {
    showToast('', 'Unduhan gagal di peramban ini.');
    return false;
  }
}
