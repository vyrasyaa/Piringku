/* Piringku — Streak, Pencapaian & Surat Perayaan
   - Pop-up Streak (🔥 di header)     : status streak, progres target berikutnya,
                                        milestone sudah & belum tercapai.
   - Pop-up Pencapaian (🏆 di header) : HANYA lencana & hadiah yang sudah diraih;
                                        empty state bila belum ada.
   - Rayakan Streak : amplop yang bisa dibuka; isinya pesan yang berganti
                      tiap hari (Senin–Minggu). Streak 7, 14, dan 30 hari
                      mendapat surat khusus beserta hadiahnya.
   ------------------------------------------------------------------ */
'use strict';

// Pesan harian, indeks = Date.getDay() (0 = Minggu)
const DAY_LETTERS = [
  { day: 'Minggu', title: 'Minggu yang Tenang', text: 'Hari santai bukan berarti lupa diri. Isi piringmu dengan yang segar, lalu nikmati harinya pelan-pelan. Besok kita mulai lagi dengan semangat penuh.' },
  { day: 'Senin', title: 'Senin Penuh Tenaga', text: 'Minggu baru, semangat baru! Sarapan dulu sebelum berangkat, otakmu butuh bahan bakar untuk kuliah dan kerja seharian.' },
  { day: 'Selasa', title: 'Selasa Tetap Jalan', text: 'Selasa itu hari membuktikan bahwa semangat Senin bukan cuma sesaat. Satu catatan kecil hari ini, satu langkah dekat ke tujuanmu.' },
  { day: 'Rabu', title: 'Rabu, Setengah Jalan', text: 'Sudah separuh minggu! Kamu hebat bisa sampai sini. Jangan lupa minum air yang cukup, ya — tubuhmu berterima kasih.' },
  { day: 'Kamis', title: 'Kamis Manis', text: 'Tugas boleh menumpuk, tapi kebiasaan baik jangan ditinggal. Makan teratur adalah bentuk sayang paling sederhana untuk dirimu sendiri.' },
  { day: 'Jumat', title: 'Jumat Berkah', text: 'Rayakan minggu ini dengan makanan bergizi, bukan cuma yang digoreng. Kamu sudah berusaha keras, sekarang waktunya bernapas lega.' },
  { day: 'Sabtu', title: 'Sabtu Ceria', text: 'Akhir pekan boleh santai, tapi piring tetap seimbang ya. Sayur juga ingin diajak jalan-jalan bersamamu hari ini.' },
];
// Surat khusus untuk streak berturut-turut, dari yang tertinggi
const MILESTONE_LETTERS = [
  { days: 30, id: 'streak30', icon: '👑', title: 'Legenda 30 Hari!', text: 'Sebulan penuh kamu mencatat tanpa putus. Ini sudah bukan kebiasaan lagi — ini sudah jadi bagian dari dirimu. Mulai hari ini kamu resmi Legenda Piring!', colors: ['#E2B33C', '#FFD966', '#FFF1B8', '#F5A524', '#FFFFFF'] },
  { days: 14, id: 'streak14', icon: '🛡️', title: 'Dua Minggu Konsisten!', text: 'Empat belas hari berturut-turut! Kamu membuktikan bahwa disiplin bisa terasa menyenangkan. Piri resmi mengangkatmu jadi Sahabat Piring.', colors: ['#3D7BF2', '#7FB0FF', '#2BC48A', '#BDE8FF', '#FFFFFF'] },
  { days: 7, id: 'streak7', icon: '🌟', title: 'Seminggu Penuh!', text: 'Tujuh hari tanpa putus. Benih kebiasaan baik itu sudah mulai tumbuh — Piri bangga sekali sama kamu. Ini bintang pertamamu!', colors: ['#F5A524', '#FFD166', '#EF4B4B', '#2BC48A', '#FFFFFF'] },
];

/* ---------- Pop-up, bukan kartu dashboard ----------
   Dashboard dibuat ringkas: Streak & Pencapaian tidak lagi menumpuk di
   kolom kanan, tapi dibuka lewat tombol 🔥 dan 🏆 di header. */
function openAchievementsModal() { openStreakModal(); }   // nama lama tetap dipakai
function openTrophies() { openTrophiesModal(); }          // nama lama tetap dipakai

function achievementRow(a, st, done) {
  const date = state.achievements[a.id];
  const prog = Math.min(a.max, a.metric(st));
  const reward = STREAK_REWARDS.find(r => r.id === a.id);
  return h('div', { class: 'ach' + (date ? ' unlocked' : '') },
    h('div', { class: 'row gap-3 items-start' },
      h('span', { class: 'ach-icon', text: a.icon }),
      h('div', { class: 'min-w-0 flex-1' },
        h('div', { class: 'row-between' }, h('h5', { class: 'ach-title', text: a.title }), date && icon('circleCheck', 'ic-35 c-emerald shrink-0')),
        h('p', { class: 'ach-desc', text: a.desc }),
        reward && h('p', { class: 'ach-reward', text: '🎁 ' + reward.name }),
        date
          ? h('span', { class: 'ach-date', text: '✓ Tercapai ' + shortDate(date) })
          : !done && h('div', { class: 'mt-2' },
            h('div', { class: 'row-between fs-10 t-500 mono mb-1' }, h('span', { text: 'Belum tercapai' }), h('span', { text: prog + ' / ' + a.max })),
            h('div', { class: 'track-xs dark', 'aria-hidden': 'true' }, h('div', { class: 'fill bg-amber', style: { width: (prog / a.max * 100) + '%' } }))))));
}

// Lencana streak (berbasis hari) sebagai milestone, urut dari yang terdekat
const streakMilestones = () => ACHIEVEMENTS.filter(a => /^streak\d+$/.test(a.id)).sort((a, b) => a.max - b.max);

// Isi pop-up Streak: status aktif, progres target berikutnya, milestone sudah & belum tercapai
function streakModalContent() {
  const st = achievementStats();
  const miles = streakMilestones();
  const got = miles.filter(a => state.achievements[a.id]);
  const todo = miles.filter(a => !state.achievements[a.id]);
  const next = todo[0] || null;
  const pct = next ? clamp(st.current / (next.max || 1) * 100, 0, 100) : 100;
  return h('div', { class: 'stack-5' },
    h('div', { class: 'streak-hero' },
      h('div', { class: 'emoji-4xl', text: '🔥' }),
      h('h4', { class: 'streak-hero-num mono', text: st.current + ' Hari' }),
      h('p', { class: 'fs-12 b c-amber2 mt-1', text: st.current > 0
        ? (st.loggedToday ? 'Streak aktif — hari ini sudah tercatat!' : 'Streak aktif — catat hari ini supaya tidak putus')
        : 'Belum ada streak aktif. Mulai catat makanan hari ini!' }),
      h('p', { class: 'fs-11 t-400 mt-1' }, 'Rekor terpanjang: ', h('span', { class: 'mono b', text: st.longest + ' hari' })),
      h('button', { type: 'button', class: 'celebrate-btn', onclick: openLetter }, icon('mail', 'ic-35'), h('span', { text: 'Rayakan Streak 💌' }))),
    h('div', { class: 'streak-next' },
      h('div', { class: 'row-between fs-12 b mb-1' },
        h('span', { text: next ? 'Menuju ' + next.icon + ' ' + next.title : 'Semua target streak tercapai 👑' }),
        next && h('span', { class: 'mono', text: Math.min(st.current, next.max) + ' / ' + next.max + ' hari' })),
      h('div', { class: 'track-md', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct)), 'aria-label': 'Progres menuju target streak berikutnya' },
        h('div', { class: 'fill grad-emerald', style: { width: pct + '%' } })),
      next && h('p', { class: 'fs-11 t-400 mt-1', text: Math.max(0, next.max - st.current) + ' hari lagi tanpa putus.' })),
    h('div', null,
      h('h4', { class: 'caps mb-2', text: 'Sudah Tercapai (' + got.length + ')' }),
      got.length
        ? h('div', { class: 'ach-grid' }, got.map(a => achievementRow(a, st, true)))
        : h('p', { class: 'fs-11 t-400', text: 'Belum ada milestone streak yang tercapai.' })),
    h('div', null,
      h('h4', { class: 'caps mb-2', text: 'Belum Tercapai (' + todo.length + ')' }),
      todo.length
        ? h('div', { class: 'ach-grid' }, todo.map(a => achievementRow(a, st)))
        : h('p', { class: 'fs-11 t-400', text: 'Hebat! Semua milestone streak sudah tercapai.' })),
  );
}
function openStreakModal() {
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Streak' });
  box.append(modalHeader('flame', 'bg-amber-soft c-orange', 'Streak', 'Status streak & milestone harianmu'),
    h('div', { class: 'modal-body' }, streakModalContent()));
  openModal(box);
}

// Isi pop-up Pencapaian: HANYA yang sudah diraih (+ hadiah aktif)
function trophiesModalContent() {
  const st = achievementStats();
  const got = ACHIEVEMENTS.filter(a => state.achievements[a.id])
    .sort((a, b) => (state.achievements[b.id] || '').localeCompare(state.achievements[a.id] || ''));
  const rewards = STREAK_REWARDS.filter(r => state.achievements[r.id]);
  return h('div', { class: 'stack-5' },
    h('div', { class: 'row-between' },
      h('span', { class: 'fs-12 t-400', text: 'Lencana yang sudah kamu raih' }),
      h('span', { class: 'badge-emerald', text: got.length + ' diraih' })),
    rewards.length ? h('div', { class: 'reward-box' },
      h('span', { class: 'fs-12 b', text: '🎁 Hadiah aktif' }),
      rewards.map(r => h('p', { class: 'fs-11 mt-1', text: r.name })),
      h('p', { class: 'fs-10 t-500 mt-1', text: 'Cap tertinggi tercetak di setiap struk.' })) : null,
    got.length
      ? h('div', { class: 'ach-grid' }, got.map(a => achievementRow(a, st, true)))
      : h('div', { class: 'empty-trophy' },
        h('span', { class: 'emoji-4xl', text: '🏆' }),
        h('p', { class: 'fs-12 b mt-2', text: 'Belum ada pencapaian yang diraih.' }),
        h('p', { class: 'fs-11 t-400', text: 'Mulai catat makanan pertamamu!' }),
        h('button', { type: 'button', class: 'rem-btn ghost mt-3', onclick: openStreakModal, text: 'Lihat target streak' })),
  );
}
function openTrophiesModal() {
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pencapaian' });
  box.append(modalHeader('trophy', 'bg-amber-soft c-amber', 'Pencapaian', 'Hanya yang sudah tercapai'),
    h('div', { class: 'modal-body' }, trophiesModalContent()));
  openModal(box);
}

// --- Surat perayaan ---
function pickLetter() {
  const st = computeStreak();
  const today = todayKey();
  // Surat khusus muncul di hari streak menyentuh 7/14/30, atau di hari lencananya terbuka
  const m = MILESTONE_LETTERS.find(x => st.current === x.days || state.achievements[x.id] === today);
  if (m) return { milestone: m, st };
  return { day: DAY_LETTERS[new Date().getDay()], st };
}

function openLetter() {
  const { milestone: m, day, st } = pickLetter();
  const reward = m ? STREAK_REWARDS.find(r => r.id === m.id) : null;
  const paper = h('div', { class: 'letter-paper' },
    h('p', { class: 'letter-to', text: 'Untuk kamu,' }),
    h('h3', { class: 'letter-title', text: m ? m.icon + ' ' + m.title : 'Selamat hari ' + day.day + '!' }),
    m ? null : h('p', { class: 'letter-sub', text: day.title }),
    h('p', { class: 'letter-text', text: m ? m.text : day.text }),
    h('p', { class: 'letter-streak mono', text: st.current > 0 ? '🔥 Streak ' + st.current + ' hari · rekor ' + st.longest : '🔥 Mulai streak-mu hari ini!' }),
    reward && h('div', { class: 'letter-gift' },
      h('span', { class: 'fs-11 b', text: '🎁 Hadiah untukmu' }),
      h('span', { class: 'letter-stamp', text: '★ ' + reward.stamp + ' ★' }),
      h('span', { class: 'fs-11', text: reward.name })),
    h('p', { class: 'letter-sign', text: '— Piri 💚' }));
  const env = h('button', { type: 'button', class: 'envelope' + (m ? ' gold' : ''), 'aria-label': 'Buka surat' },
    h('span', { class: 'env-back' }),
    paper,
    h('span', { class: 'env-front' }),
    h('span', { class: 'env-flap' }),
    h('span', { class: 'env-seal', text: m ? m.icon : '💌' }));
  const hint = h('p', { class: 'letter-hint', text: 'Ketuk amplop untuk membuka' });
  let opened = false;
  env.addEventListener('click', () => {
    if (opened) return;
    opened = true;
    env.classList.add('open');
    hint.textContent = m ? 'Selamat! Hadiahmu sudah aktif di struk.' : 'Sampai jumpa di surat besok 👋';
    setTimeout(() => confetti(m ? { colors: m.colors, count: 160 } : undefined), 450);
  });
  const box = h('div', { class: 'modal modal-letter', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Surat perayaan streak' },
    h('button', { type: 'button', class: 'close-btn letter-close', 'aria-label': 'Tutup', onclick: closeModal }, icon('x', 'ic-4')),
    env, hint);
  openModal(box);
  setTimeout(() => env.focus(), 50);
}
