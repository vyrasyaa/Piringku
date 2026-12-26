/* Pengingat makan dan minum.
   Pengingat hanya jalan selama halaman terbuka karena tidak ada server push.
   Pengingat yang terlewat ditampilkan di banner saat halaman dibuka lagi. */
'use strict';

/* === Pengingat === */
const REMINDER_TICK_MS = 20000;   // dicek tiap 20 detik
const REMINDER_GRACE_MIN = 90;    // batas pengingat dianggap terlewat
let reminderTimer = null;
const firedToday = new Set();     // pengingat yang sudah berbunyi hari ini
let reminderEngineStarted = false;

const hhmmToMin = t => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  return m ? clamp(Number(m[1]), 0, 23) * 60 + clamp(Number(m[2]), 0, 59) : 0;
};
const minToHhmm = m => pad(Math.floor(clamp(m, 0, 1439) / 60)) + ':' + pad(Math.round(clamp(m, 0, 1439)) % 60);
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/* Pengingat makan selesai kalau waktu makan itu sudah ada catatannya */
function reminderSatisfied(log, r) {
  if (reminderDone(log, r.id)) return true;
  if (r.type === 'meal') return (log.foods || []).some(f => f.meal === r.meal);
  return false; // minum selesai kalau sudah ditandai
}

// Pengingat hari ini, urut dari jam paling awal
function remindersToday(date) {
  const d = date || todayKey();
  const log = getLog(d);
  // remindersOn sudah membuang pengingat ganda
  return remindersOn(d)
    .map(r => ({ r, min: hhmmToMin(r.time), done: reminderSatisfied(log, r) }))
    .sort((a, b) => a.min - b.min);
}

// Pengingat berikutnya yang belum selesai
function nextReminder() {
  const n = nowMin();
  return remindersToday().find(x => !x.done && x.min > n) || null;
}
// Pengingat yang terlewat (termasuk menit tepat jatuh tempo) dan belum selesai
function overdueReminders() {
  const n = nowMin();
  return remindersToday().filter(x => !x.done && !isSnoozed(x.r) && x.min <= n && n - dueMin(x) <= REMINDER_GRACE_MIN);
}

/* Bunyi alarm dari Web Audio, jadi tidak perlu berkas audio */
let audioCtx = null;
let alarmNodes = [];
const ALARM_SECONDS = 5;
// Alarm dua nada selama 5 detik, bisa dihentikan lewat stopAlarm()
function beep(seconds) {
  if (!state.settings.notify.sound) return;
  const dur = num(seconds, ALARM_SECONDS);
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    stopAlarm();
    const t0 = audioCtx.currentTime + 0.02;
    for (let k = 0; k * 0.5 < dur; k++) {
      [880, 1180].forEach((f, i) => {
        const st = t0 + k * 0.5 + i * 0.18;
        if (st + 0.16 > t0 + dur) return;
        const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(0.16, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.16);
        osc.connect(g).connect(audioCtx.destination);
        osc.start(st);
        osc.stop(st + 0.18);
        alarmNodes.push(osc);
      });
    }
  } catch (_) { /* tetap lanjut walau tanpa bunyi */ }
}
function stopAlarm() {
  alarmNodes.forEach(o => { try { o.stop(); } catch (_) { /* sudah berhenti */ } });
  alarmNodes = [];
}

/* Notifikasi sistem */
const notifySupported = () => typeof Notification !== 'undefined';
const notifyPermission = () => (notifySupported() ? Notification.permission : 'unsupported');
const notifyOn = () => state.settings.notify.enabled !== false;
const notifyUsable = () => notifySupported() && Notification.permission === 'granted' && notifyOn();

// Harus dipanggil dari klik pengguna
async function requestNotifyPermission() {
  if (!notifySupported()) return 'unsupported';
  if (!isSecureCtx()) return 'insecure';
  let perm = Notification.permission;
  if (perm === 'default') {
    try {
      // Safari lama memakai callback
      perm = await new Promise(res => {
        const p = Notification.requestPermission(res);
        if (p && typeof p.then === 'function') p.then(res, () => res(Notification.permission));
      });
    } catch (_) { perm = Notification.permission; }
  }
  return perm || Notification.permission;
}

// Saklar notifikasi. Kalau browser tidak mendukung atau tidak diizinkan,
// pengingat tetap muncul sebagai banner dan bunyi.
async function setNotifyEnabled(on) {
  state.settings.notify.enabled = !!on;
  userChanged = true;
  save();
  if (!on) { stopAlarm(); showToast('', 'Notifikasi pengingat dimatikan.'); return; }
  const perm = await requestNotifyPermission();
  if (perm === 'granted') showToast('', 'Notifikasi pengingat diaktifkan.');
  else showToast('', 'Notifikasi pengingat diaktifkan. Muncul sebagai banner & bunyi selama Piringku terbuka.');
}

// Service worker dibutuhkan untuk notifikasi di Android
function registerReminderSW() {
  if (!('serviceWorker' in navigator) || !isSecureCtx()) return;
  navigator.serviceWorker.register('sw.js').catch(() => { /* aplikasi tetap jalan tanpa service worker */ });
}

function showReminderNotification(r) {
  const body = reminderMessage(r);
  if (notifyUsable()) {
    const showFallback = () => {
      try { new Notification('Piringku · ' + r.label, { body, tag: 'piringku-' + r.id, icon: 'icons/icon-192.png' }); } catch (_) { /* abaikan */ }
    };
    try {
      if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistration === 'function') {
        navigator.serviceWorker.getRegistration().then(reg => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification('Piringku · ' + r.label, {
              body, tag: 'piringku-' + r.id,
              icon: 'icons/icon-192.png',
              badge: 'icons/badge-96.png',
            });
          }
          showFallback();
        }).catch(showFallback);
      } else {
        showFallback();
      }
    } catch (_) { /* pakai banner saja */ }
  }
  beep();
}

function reminderMessage(r) {
  if (r.type === 'water') return 'Waktunya minum air ±' + fmt(r.ml || WATER_GLASS) + ' ml. Ketuk "Sudah" supaya langsung tercatat.';
  return 'Waktunya ' + r.label.toLowerCase() + '. Jangan lupa dicatat di Piringku.';
}

/* Tombol "Sudah" */
// Pengingat minum menambah air, pengingat makan membuka form catat
function completeReminder(r) {
  stopAlarm();
  const date = todayKey();
  if (ui.date !== date) { ui.date = date; }
  if (r.type === 'water') {
    const ml = r.ml || WATER_GLASS;
    mutateLog(date, l => {
      const before = l.water || 0;
      l.water = clamp(before + ml, 0, 6000);
      delete l.waterPrev;
      if (!isPlainObj(l.rdone)) l.rdone = {};
      l.rdone[r.id] = true;
      if (!isPlainObj(l.rml)) l.rml = {};
      l.rml[r.id] = l.water - before; // dipakai saat tanda dibatalkan
    });
    showToast('', 'Tercatat ' + fmt(ml) + ' ml air. Total hari ini ' + fmt(getLog(date).water) + ' ml.');
    return;
  }
  // Pengingat makan
  setReminderDone(date, r.id, true);
  openFoodModal(r.meal || 'sarapan');
}

// Waktu akhir tunda (ms) per id pengingat
const snoozedUntil = {};
const isSnoozed = r => !!snoozedUntil[r.id] && Date.now() < snoozedUntil[r.id];
// Kalau ditunda, batas 90 menit dihitung dari akhir tundaan
function dueMin(x) {
  const t = snoozedUntil[x.r.id];
  if (!t) return x.min;
  const d = new Date(t), start = new Date();
  start.setHours(0, 0, 0, 0);
  return t < start.getTime() ? x.min : Math.max(x.min, d.getHours() * 60 + d.getMinutes());
}

function snoozeReminder(r, minutes) {
  stopAlarm();
  firedKeys(r).forEach(k => firedToday.delete(k));
  const until = Date.now() + Math.max(1, Math.round(num(minutes, 10))) * 60000;
  snoozedUntil[r.id] = until;
  showToast('', r.label + ' ditunda ' + minutes + ' menit.');
  renderReminderStrip();
}

function pruneFiredToday() {
  const today = todayKey();
  const prefix = today + '|';
  for (const k of firedToday) {
    if (!k.startsWith(prefix)) firedToday.delete(k);
  }
}

function resetReminderState() {
  stopAlarm();
  firedToday.clear();
  for (const k of Object.keys(snoozedUntil)) delete snoozedUntil[k];
}

/* Pengecekan berkala dan banner */
// Dicek dari id dan dari label + jam supaya tidak berbunyi dua kali
const firedKeys = r => [todayKey() + '|' + r.id, todayKey() + '|' + reminderKey(r)];
function fireReminder(x) {
  const keys = firedKeys(x.r);
  if (keys.some(k => firedToday.has(k))) return;
  keys.forEach(k => firedToday.add(k));
  if (!notifyOn()) { renderReminderStrip(); return; }
  showReminderNotification(x.r);
  showToast('', x.r.label + ' — ' + reminderMessage(x.r), null, {
    label: 'Sudah',
    run: () => completeReminder(x.r),
  });
  renderReminderStrip();
}

function remindersTick() {
  if (!state) return;
  if (typeof rollDay === 'function') rollDay();
  pruneFiredToday();
  const n = nowMin();
  for (const x of remindersToday()) {
    if (x.done) continue;
    if (snoozedUntil[x.r.id] && Date.now() < snoozedUntil[x.r.id]) continue;
    if (snoozedUntil[x.r.id] && Date.now() >= snoozedUntil[x.r.id]) delete snoozedUntil[x.r.id];
    if (x.min <= n && n - dueMin(x) <= REMINDER_GRACE_MIN) fireReminder(x);
  }
  renderReminderStrip();
}

function startReminderEngine() {
  if (reminderEngineStarted) return;
  reminderEngineStarted = true;
  registerReminderSW();
  // Yang sudah lewat saat halaman dibuka tidak dibunyikan, cukup di banner
  for (const x of overdueReminders()) firedKeys(x.r).forEach(k => firedToday.add(k));
  remindersTick();
  clearInterval(reminderTimer);
  reminderTimer = setInterval(remindersTick, REMINDER_TICK_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) remindersTick(); });
}

/* === Banner pengingat di beranda === */
function renderReminderStrip() {
  const el = $('reminderStrip');
  if (!el || !state) return;
  // Hanya untuk hari ini
  if (ui.date !== todayKey()) { el.replaceChildren(); el.hidden = true; return; }

  const due = overdueReminders();
  const next = nextReminder();
  const list = remindersToday();
  const doneCount = list.filter(x => x.done).length;
  const snoozed = list.find(x => !x.done && isSnoozed(x.r));

  if (!list.length) {
    el.hidden = false;
    el.replaceChildren(h('div', { class: 'rem-strip' },
      h('div', { class: 'rem-strip-main' },
        icon('bell', 'ic-4 t-400 shrink-0'),
        h('span', { class: 'fs-12 t-400', text: 'Belum ada pengingat aktif hari ini.' })),
      h('button', { type: 'button', class: 'link-amber', onclick: openRemindersModal, text: 'Atur Pengingat' })));
    return;
  }

  el.hidden = false;
  const chip = h('span', { class: 'rem-count mono', text: doneCount + '/' + list.length });

  if (due.length) {
    const x = due[0];
    el.replaceChildren(h('div', { class: 'rem-strip due', role: 'alert' },
      h('div', { class: 'rem-strip-main' },
        h('span', { class: 'rem-dot', 'aria-hidden': 'true' }),
        h('div', { class: 'min-w-0' },
          h('span', { class: 'fs-12 b block truncate' }, h('span', { class: 'mono t-400', text: x.r.time + ' · ' }), x.r.label),
          h('span', { class: 'fs-11 t-400 block truncate', text: due.length > 1 ? (due.length - 1) + ' pengingat lain juga menunggu' : reminderMessage(x.r) }))),
      h('div', { class: 'row gap-1 shrink-0' },
        chip,
        h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => snoozeReminder(x.r, 10), text: 'Tunda' }),
        h('button', { type: 'button', class: 'rem-btn', onclick: () => completeReminder(x.r), text: 'Sudah' }),
        h('button', { type: 'button', class: 'icon-btn-sm', 'aria-label': 'Atur pengingat', onclick: openRemindersModal }, icon('settings', 'ic-4')))));
    return;
  }

  el.replaceChildren(h('div', { class: 'rem-strip' },
    h('div', { class: 'rem-strip-main' },
      icon('bell', 'ic-4 c-sky shrink-0'),
      h('div', { class: 'min-w-0' },
        // Jam di depan supaya tidak terpotong di layar kecil
        next
          ? h('span', { class: 'fs-12 block truncate' }, h('span', { class: 'mono c-sky b', text: next.r.time }), ' · ', h('b', { text: next.r.label }))
          : snoozed
            ? h('span', { class: 'fs-12 block truncate' }, h('b', { text: snoozed.r.label }), ' ditunda sampai ' + new Date(snoozedUntil[snoozed.r.id]).toTimeString().slice(0, 5))
          : h('span', { class: 'fs-12 b c-emerald block', text: 'Semua pengingat hari ini sudah tuntas 🎉' }),
        h('span', { class: 'fs-11 t-400 block truncate', text: notifyUsable() ? 'Notifikasi aktif selama Piringku terbuka.' : notifyOn() ? 'Tampil sebagai banner di dalam halaman.' : 'Notifikasi pengingat dimatikan.' }))),
    h('div', { class: 'row gap-1 shrink-0' },
      chip,
      next && h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => completeReminder(next.r), text: 'Sudah' }),
      h('button', { type: 'button', class: 'icon-btn-sm', 'aria-label': 'Atur pengingat', onclick: openRemindersModal }, icon('settings', 'ic-4')))));
}

/* === Pemilih jam ===
   Dua kolom yang bisa digeser, diklik, atau pakai tombol panah. */
const WHEEL_ITEM = 36;
function timeWheel(value, onChange) {
  // value kosong berarti jam belum dipilih
  let hh = Math.floor(hhmmToMin(value) / 60), mm = Math.round((hhmmToMin(value) % 60) / 5) * 5;
  if (mm === 60) mm = 55;
  const emit = () => onChange(pad(hh) + ':' + pad(mm));
  const col = (count, step, get, set, label) => {
    const el = h('div', { class: 'tw-col', tabindex: '0', role: 'listbox', 'aria-label': label });
    for (let i = 0; i < count; i++) {
      el.append(h('div', { class: 'tw-item', role: 'option', onclick: () => {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollTo({ top: i * WHEEL_ITEM, behavior: reduced ? 'auto' : 'smooth' });
        set(i * step);
        emit();
      }, text: pad(i * step) }));
    }
    let t = null;
    const mark = () => {
      const idx = clamp(Math.round(el.scrollTop / WHEEL_ITEM), 0, count - 1);
      Array.from(el.children).forEach((c, i) => { c.classList.toggle('on', i === idx); c.setAttribute('aria-selected', i === idx ? 'true' : 'false'); });
      return idx;
    };
    el.addEventListener('scroll', () => {
      mark();
      clearTimeout(t);
      t = setTimeout(() => { const v = mark() * step; if (v !== get()) { set(v); emit(); } }, 140);
    });
    el.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const idx = clamp(Math.round(el.scrollTop / WHEEL_ITEM) + (e.key === 'ArrowDown' ? 1 : -1), 0, count - 1);
      el.scrollTo({ top: idx * WHEEL_ITEM });
    });
    el.sync = () => { el.scrollTop = (get() / step) * WHEEL_ITEM; mark(); };
    return el;
  };
  const hc = col(24, 1, () => hh, v => { hh = v; }, 'Jam');
  const mc = col(12, 5, () => mm, v => { mm = v; }, 'Menit');
  const wrap = h('div', { class: 'tw' }, hc, h('span', { class: 'tw-sep', text: ':' }), mc, h('div', { class: 'tw-band', 'aria-hidden': 'true' }));
  // Posisi diatur setelah elemen tampil
  requestAnimationFrame(() => { hc.sync(); mc.sync(); });
  return wrap;
}
// Tombol untuk membuka pemilih jam
function timeField(value, onChange, label) {
  const empty = !isTime(value);
  const chip = h('button', { type: 'button', class: 'time-chip mono' + (empty ? ' is-empty' : ''), 'aria-expanded': 'false', 'aria-label': (label || 'Jam') + ' ' + (empty ? 'belum dipilih' : value) + '. Ketuk untuk memilih jam', text: empty ? '--:--' : value });
  const holder = h('div', { class: 'tw-holder', hidden: true });
  chip.addEventListener('click', () => {
    const open = holder.hidden;
    holder.hidden = !open;
    chip.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) holder.replaceChildren(timeWheel(isTime(chip.textContent) ? chip.textContent : '', v => {
      const prev = chip.textContent;
      const wasEmpty = chip.classList.contains('is-empty');
      if (onChange(v) === false) { chip.textContent = prev; chip.classList.toggle('is-empty', wasEmpty); return; }
      chip.textContent = v;
      chip.classList.remove('is-empty');
    }));
  });
  return { chip, holder };
}

// Tentukan waktu makan dari nama pengingat, kalau tidak ada dari jamnya
function mealForReminder(label, time) {
  const n = String(label || '').toLowerCase();
  if (/sarapan|pagi/.test(n)) return 'sarapan';
  if (/siang/.test(n)) return 'siang';
  if (/malam/.test(n)) return 'malam';
  if (/camil|ngemil|snack/.test(n)) return 'camilan';
  const hr = Math.floor(hhmmToMin(time) / 60);
  return hr < 10 ? 'sarapan' : hr < 15 ? 'siang' : hr < 18 ? 'camilan' : 'malam';
}

/* === Modal pengingat === */
function openRemindersModal() {
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Atur pengingat' });
  const body = h('div', { class: 'modal-body stack-5' });

  const paint = (refocusKey) => {
    const perm = notifyPermission();
    const today = todayKey();
    const log = getLog(today);

    // Status notifikasi
    const notifRow = h('div', { class: 'info-box' },
      h('div', { class: 'row-between gap-2' },
        h('div', { class: 'min-w-0' },
          h('h4', { class: 'h4', text: 'Notifikasi & Bunyi' }),
          h('p', { class: 'fs-11 t-400', text:
            !notifyOn() ? 'Notifikasi pengingat mati. Nyalakan saklar untuk mengaktifkan.'
              : perm === 'granted' ? 'Aktif — notifikasi sistem diizinkan.'
                : perm === 'denied' ? 'Aktif sebagai banner di dalam halaman (izin sistem ditolak; ubah lewat ikon kunci di bilah alamat).'
                  : perm === 'unsupported' ? 'Aktif sebagai banner & bunyi di dalam Piringku (peramban ini tidak punya notifikasi sistem).'
                    : 'Aktif sebagai banner di dalam halaman.' })),
        h('label', { class: 'switch' },
          (() => {
            const cb = h('input', { type: 'checkbox', 'data-fk': 'notify-on', checked: notifyOn(), 'aria-label': 'Nyalakan atau matikan notifikasi pengingat' });
            cb.addEventListener('change', async () => { await setNotifyEnabled(cb.checked); paint('notify-on'); });
            return cb;
          })(),
          h('span', { class: 'switch-ui', 'aria-hidden': 'true' }))),
      (() => {
        const cb = h('input', { type: 'checkbox', checked: state.settings.notify.sound, 'aria-label': 'Bunyikan nada pengingat' });
        cb.addEventListener('change', () => { state.settings.notify.sound = cb.checked; userChanged = true; save(); });
        // Di luar <label> supaya klik tidak mengubah saklar
        return h('div', { class: 'row gap-2 mt-2 fs-11' },
          h('label', { class: 'row gap-2' }, cb, h('span', { text: 'Bunyikan nada pendek saat pengingat muncul' })),
          h('button', { type: 'button', class: 'link-amber', onclick: () => beep(), text: 'Coba bunyi (5 dtk)' }));
      })(),
      h('p', { class: 'fs-10 t-500 mt-2', text: 'Alarm berbunyi 5 detik selama Piringku terbuka.' }),
    );

    // Daftar pengingat
    state.reminders = dedupeReminders(state.reminders || []);
    const rows = state.reminders.map(r => {
      const T = REMINDER_TYPES[r.type] || REMINDER_TYPES.meal;
      const satisfied = reminderSatisfied(log, r);
      // Hanya bisa dibatalkan kalau selesai karena ditandai
      const canUndo = reminderDone(log, r.id) && !(r.type === 'meal' && log.foods.some(f => f.meal === r.meal));

      const tf = timeField(r.time, v => {
        if (!isTime(v)) return false;
        // Tolak kalau label dan jamnya sama dengan pengingat lain
        if (reminderConflict(state.reminders, r.label, v, r.id)) { showToast('', 'Sudah ada pengingat "' + r.label + '" pada jam ' + v + '.'); return false; }
        firedKeys(r).forEach(k => firedToday.delete(k));
        delete snoozedUntil[r.id];
        r.time = v;
        commit(); // modal tidak digambar ulang supaya geseran tidak terputus
        return true;
      }, 'Jam pengingat ' + r.label);
      const timeInput = tf.chip;

      const toggle = h('input', { type: 'checkbox', 'data-fk': 'rem-en-' + r.id, checked: r.enabled, 'aria-label': (r.enabled ? 'Nonaktifkan ' : 'Aktifkan ') + r.label });
      toggle.addEventListener('change', () => { r.enabled = toggle.checked; commit(); paint('rem-en-' + r.id); });

      const dayBtns = h('div', { class: 'day-pick', role: 'group', 'aria-label': 'Hari pengulangan ' + r.label },
        DAY_LABELS.map((lbl, i) => {
          const d = i + 1;
          const on = r.days.includes(d);
          const dk = 'rem-day-' + r.id + '-' + d;
          return h('button', {
            type: 'button', class: 'day-btn' + (on ? ' on' : ''), 'data-fk': dk, 'aria-pressed': on ? 'true' : 'false',
            'aria-label': lbl + (on ? ': aktif' : ': nonaktif'),
            onclick: () => {
              if (on) { if (r.days.length <= 1) { showToast('', 'Minimal satu hari harus dipilih.'); return; } r.days = r.days.filter(x => x !== d); }
              else r.days = [...r.days, d].sort();
              commit();
              paint(dk);
            }, text: lbl,
          });
        }));

      const sub = r.type === 'water' ? 'Menambah ' + fmt(r.ml || WATER_GLASS) + ' ml ke catatan air' : 'Terhubung ke catatan ' + mealLabel(r.meal);

      return h('div', { class: 'rem-card' + (r.enabled ? '' : ' off') },
        h('div', { class: 'row-between gap-2' },
          h('div', { class: 'row gap-2 min-w-0' },
            h('div', { class: 'rem-icon ' + T.cls }, icon(T.icon, 'ic-4')),
            h('div', { class: 'min-w-0' },
              h('h4', { class: 'rem-title truncate' }, r.label,
                satisfied && h('span', { class: 'badge-emerald ml-2', text: '✓ selesai' })),
              h('p', { class: 'fs-10 t-400 truncate', text: sub }))),
          h('div', { class: 'row gap-2 shrink-0' },
            timeInput,
            h('label', { class: 'switch' }, toggle, h('span', { class: 'switch-ui', 'aria-hidden': 'true' })))),
        tf.holder,
        dayBtns,
        h('div', { class: 'row gap-2 mt-2 wrap' },
          r.enabled && !satisfied && h('button', { type: 'button', class: 'rem-btn', onclick: () => { const prevBox = activeModal && activeModal.box; completeReminder(r); if (activeModal && activeModal.box === prevBox) paint(); }, text: 'Tandai sudah dilakukan' }),
          r.enabled && canUndo && h('button', { type: 'button', class: 'rem-btn ghost', onclick: () => { setReminderDone(today, r.id, false); paint(); }, text: 'Batalkan tanda' }),
          !DEFAULT_REMINDERS.some(d => d.id === r.id) && h('button', { type: 'button', class: 'del-btn', title: 'Hapus pengingat', 'aria-label': 'Hapus pengingat ' + r.label, onclick: () => { stopAlarm(); firedKeys(r).forEach(k => firedToday.delete(k)); delete snoozedUntil[r.id]; state.reminders = state.reminders.filter(x => x !== r); commit(); paint(); } }, icon('trash', 'ic-4'))),
      );
    });

    // Form tambah pengingat
    const nLabel = h('input', { type: 'text', class: 'input-sm flex-1', value: '', maxlength: String(MAX_NAME + 20), placeholder: 'Nama pengingat, mis. "Camilan sore"', 'aria-label': 'Nama pengingat baru' });
    const nType = h('select', { class: 'input-xs', 'aria-label': 'Jenis pengingat' },
      h('option', { value: '', text: '-- Pilih jenis pengingat --' }),
      Object.keys(REMINDER_TYPES).map(k => h('option', { value: k, text: REMINDER_TYPES[k].label })));
    nType.value = '';
    let newTime = '';
    const ntf = timeField(newTime, v => { newTime = v; syncAdd(); }, 'Jam pengingat baru');
    const nTime = ntf.chip;
    const addBtn = h('button', { type: 'submit', class: 'btn-emerald', text: 'Tambah' });
    // Tombol aktif kalau nama, jenis, dan jam sudah diisi
    const syncAdd = () => {
      const ready = !!nLabel.value.trim() && hasKey(REMINDER_TYPES, nType.value) && isTime(newTime);
      addBtn.disabled = !ready;
      addBtn.title = ready ? 'Tambah pengingat' : 'Isi nama, pilih jenis, dan pilih jam dulu';
    };
    nLabel.addEventListener('input', syncAdd);
    nType.addEventListener('change', syncAdd);
    const addForm = h('form', { class: 'rem-add', onsubmit: e => {
      e.preventDefault();
      if ((state.reminders || []).length >= MAX_REMINDERS) { showToast('', 'Maksimal ' + MAX_REMINDERS + ' pengingat.'); return; }
      const label = nLabel.value.trim().slice(0, MAX_NAME + 20);
      if (!label) { showToast('', 'Nama pengingat belum diisi.'); nLabel.focus(); return; }
      if (!hasKey(REMINDER_TYPES, nType.value)) { showToast('', 'Pilih jenis pengingat dulu.'); nType.focus(); return; }
      if (!isTime(newTime)) { showToast('', 'Pilih jam pengingat dulu.'); nTime.focus(); return; }
      // Hubungkan pengingat ke waktu makannya
      const r = sanitizeReminder({ id: uid('r'), type: nType.value, label, time: newTime, days: ALL_DAYS.slice(), enabled: true, custom: true, meal: mealForReminder(label, newTime), ml: WATER_GLASS });
      if (!r) return;
      if (state.reminders.some(x => x.id === r.id) || reminderConflict(state.reminders, r.label, r.time)) {
        showToast('', 'Pengingat "' + r.label + '" jam ' + r.time + ' sudah ada.');
        return;
      }
      state.reminders = dedupeReminders(state.reminders.concat(r));
      commit();
      paint();
    } }, nLabel, nType, nTime, addBtn);
    syncAdd();

    body.replaceChildren(
      notifRow,
      h('div', null,
        h('div', { class: 'row-between mb-2' },
          h('h4', { class: 'caps', text: 'Pengingat Harian' }),
          h('span', { class: 'fs-10 t-400', text: 'Ketuk jam lalu geser untuk mengubah' })),
        h('div', { class: 'stack-3' }, rows)),
      h('div', null, h('span', { class: 'field-label b', text: 'Tambah Pengingat Sendiri:' }), addForm, ntf.holder),
    );
    if (refocusKey) {
      const el = Array.from(body.querySelectorAll('[data-fk]')).find(node => node.dataset.fk === refocusKey);
      if (el) el.focus();
    }
  };

  box.append(modalHeader('bell', 'bg-sky-soft c-sky', 'Pengingat Makan & Minum', 'Atur jam, hari, notifikasi, dan tandai yang sudah dilakukan'), body);
  paint();
  openModal(box);
}
