# Piringku siap dibangun, datanya belum terverifikasi

Piringku bisa dibangun sekarang di atas tiga keputusan. Pertama, database makanan berisi **265 baris**: 195 makanan utama dan minuman (id 1–195) ditambah **70 camilan** (id 201–270). Setiap baris berformat `[id,nama,satuan,gram,kkal,protein,karbo,lemak,aliases,gula_tambahan]` dan dicocokkan lewat aturan alias *longest-match*. Kedua, tabel olahraga berisi **50 aktivitas** dengan nilai MET dari 2024 Adult Compendium. Rumusnya `kkal = MET × berat_kg × durasi_menit/60` dan memakai **MET gross**, kecuali bila hasilnya dijumlahkan ke TDEE. Ketiga, arah UI "sporty" memakai satu aksen hijau di atas dasar netral, token CSS light/dark/system yang lolos WCAG AA, dan skrip tema eksternal yang aman di bawah CSP `script-src 'self'`. Peringatan terpenting: **semua angka gizi makanan adalah ESTIMASI yang belum dicek ke panganku.org/TKPI**. Hidangan campuran dan camilan punya ketidakpastian ±20–30%. Kolom gula tambahan sepenuhnya perkiraan resep. Nilai MET sudah bersumber primer, tetapi Compendium sendiri menyatakan nilainya bukan pengeluaran energi individual yang presisi. Laporan ini menyajikan dasar tiap keputusan, rencana implementasi, dan daftar keputusan terbuka. Baris JS lengkap ada di lampiran.

## Database 265 baris berjangkar pada porsi URT Kemenkes

Porsi diambil dari Daftar Bahan Makanan Penukar (DBMP) dan ukuran rumah tangga (URT). DBMP memuat nama bahan, berat URT, berat gram, energi, protein, karbohidrat, dan lemak ([Unej Modul Diit DM](https://repository.unej.ac.id/jspui/bitstream/123456789/115941/1/Modul%20Penuntun%20Praktis%20Diit%20DM.pdf)). **Satu penukar karbohidrat = 175 kkal, 4 g protein, 40 g karbo**, kira-kira 100 g nasi (¾ gelas) ([Unej Modul](https://repository.unej.ac.id/jspui/bitstream/123456789/115941/1/Modul%20Penuntun%20Praktis%20Diit%20DM.pdf)). **Satu butir telur ayam besar = 60 g** ([Booklet Diet DM Poltekkes Malang](https://repository.poltekkes-malang.ac.id/500/23/BOOKLET%20DIET%20DM.pdf)). Porsi default lain adalah keputusan desain: piring nasi 150 g, centong 100 g, potong tempe/tahu 50 g, mangkok sayur 100–150 g, mangkok kuah 300–350 g, gelas 200–250 ml.

Nilai energi per 100 g adalah titik lemah utama. Untuk nasi putih saja, sumber berbeda jauh: nilai TKPI yang dikenal luas sekitar 180 kkal/100 g, sedangkan FatSecret (gaya USDA) mencatat **130 kkal/100 g** ([FatSecret](https://www.fatsecret.com/calories-nutrition/generic/rice-nasi-putih)). Protein nasi dilaporkan 2,4–2,9 g/100 g ([Halodoc](https://www.halodoc.com/artikel/100-gram-nasi-berapa-protein-cek-fakta-dan-rinciannya); [theAsianparent](https://id.theasianparent.com/gizi-nasi-putih)). Selisih ini kemungkinan karena kadar air. Dataset memakai **175 kkal/100 g** agar sejalan dengan penukar Kemenkes, sehingga satu piring 150 g = 263 kkal. Panganku.org tidak berhasil dibuka dalam sesi riset. Karena itu tiap baris harus dianggap draf.

Distribusi kategori: nasi/karbo 25 baris (1–25), lauk hewani 40 (26–65), lauk nabati 15 (66–80), sayur/kuah 22 (81–102), hidangan campuran 48 (103–150), buah 20 (151–170), minuman 25 (171–195), dan camilan 70 (201–270). Id 196–200 sengaja kosong untuk minuman tambahan. Jumlah ini melampaui target 150–200 makanan + ≥50 camilan. Bila ingin tetap di bawah 200 makanan utama, gabungkan varian yang tumpang tindih. Contohnya #99 (bayam merah) dengan #81, dan #7 (ketupat) dengan #6 (lontong).

### Gula tambahan terkonsentrasi di minuman manis

Kolom `gula_tambahan_g` dihitung dari resep warung tipikal: 1 sdm gula ≈ 12–13 g dan 1 sdt ≈ 4 g. Minuman manis menyumbang paling besar. Teh manis sekitar 20 g, soda 330 ml sekitar 35 g, boba dan es campur sekitar 40 g per sajian. Kue tradisional umumnya 8–15 g, dan bumbu kacang (gado-gado, pecel, siomay) 8–10 g. Untuk minuman kemasan (#179, #186, #192), total karbo dipakai sebagai gula tambahan. Buah utuh dan susu tawar diberi nol. Tidak satu pun angka ini bersumber terverifikasi. Batas harian 50 g gula (Permenkes 30/2013) sering dipakai sebagai pembanding, tetapi belum dikutip langsung di riset ini. Jangan tampilkan batas itu sebagai klaim resmi sampai dokumennya dicek.

### Aturan tabrakan alias: frasa terpanjang menang

Pencocokan wajib memakai *longest-match*: alias multi-kata terpanjang dicek lebih dulu. Alias satu kata yang generik hanya menunjuk ke item default paling umum. Aturan konkret yang sudah tertanam di data:

| Input | Hasil | Catatan |
|---|---|---|
| `telur` | daftar pilihan #26–31 | Sengaja tidak dijadikan alias |
| `martabak` | pilihan #138 / #209 | Ambigu asin vs manis, tidak dijadikan alias |
| `nasi` | #1 | Semua `nasi X` menang lebih dulu |
| `tahu` / `tempe` | #70 / #66 | Varian bacem, isi, mendoan, crispy menang via frasa lebih panjang |
| `bakso`, `baso` | #108 (mangkok) | `butir bakso`/`pentol` ke #61, `baso goreng` ke #238 |
| `mie goreng` vs `indomie goreng` | #105 vs #15 | Warung vs instan; `mie rebus` #140 vs `mie rebus instan` #16 |
| `pecel lele` | #48 | `paket pecel lele` ke #142, `pecel` ke #115 |
| `gudeg` | #90 | Alias `gudeg` **sudah dihapus** dari #89 di lampiran |
| `kopi`, `susu`, `roti`, `coklat`, `es teh` | #174, #177, #13, #248, #172 | Frasa lebih spesifik (kopi susu, susu kedelai, roti bakar, coklat panas, teh botol) menang |

Mesin pencarian harus mengindeks `nama` dan `aliases` sekaligus, karena #90 hanya punya alias `gudeg jogja`. Typo umum sudah ada (`mi`/`mie`, `sambel`, `toge`, `apokat`, `brownis`, `kripik`). Nama merek (`indomie`, `chitato`, `oreo`, `kfc`) hanya pendekatan dan bisa berbeda dari label kemasan. Satu tabrakan baru muncul di tabel olahraga: alias `bola` (sepak bola) adalah awalan dari `bola basket` dan `bola voli`. Longest-match tetap aman, tetapi input `bola` saja sebaiknya menampilkan pilihan.

## Rumus MET memakai nilai gross, dikurangi 1 hanya untuk TDEE

Semua nilai MET berasal dari 2024 Adult Compendium (Herrmann dkk.), dibaca dari halaman kategori pacompendium.com ([Running](https://pacompendium.com/running), [Walking](https://pacompendium.com/walking), [Bicycling](https://pacompendium.com/bicycling), [Conditioning](https://pacompendium.com/conditioning-exercise), [Sports](https://pacompendium.com/sports), [Water](https://pacompendium.com/water-activities), [Dancing](https://pacompendium.com/dancing)). Contohnya: lari ~8 km/j (12030) = **8,5 MET**, jalan cepat (17200) = **4,8**, bersepeda 16–19 km/j (01020) = **6,8**, badminton santai (15030) = **5,5**, futsal (15195) = **7,8**, dan lompat tali (02068) = **11,0** ([Compendium](https://pacompendium.com/conditioning-exercise)).

Dasar rumusnya jelas. MET dinyatakan relatif terhadap RMR standar 3,5 mL/kg/menit, **"atau sekitar 1,0 kkal/kg/jam"** ([Herrmann dkk. 2024, JSHS](https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/)). Jadi `kkal = MET × berat_kg × menit/60` menghasilkan kalori gross, termasuk pembakaran saat istirahat. Keputusan yang direkomendasikan: tampilkan angka **gross** sebagai "kalori terbakar". Pakai **(MET − 1)** hanya bila angka itu ditambahkan ke TDEE (BMR × faktor aktivitas), supaya pembakaran istirahat tidak terhitung dua kali. Makalah Compendium sendiri tidak membahas gross vs net dan tidak memberi rumus kkal individual. Konvensi net MET = MET − 1 berasal dari literatur fisiologi olahraga, tetapi belum diverifikasi dari sumber primer di riset ini.

Compendium menyatakan nilainya **"tidak mencerminkan pengeluaran energi individual yang presisi"**. Nilai itu ditujukan untuk orang dewasa tanpa kondisi yang memengaruhi metabolisme ([Herrmann dkk. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/)). RMR standar cenderung melebihkan pembakaran pada orang dengan lemak tubuh tinggi, lansia, dan perempuan. Ada opsi "corrected MET" (Kozey dkk.) yang memakai RMR Harris-Benedict ([Herrmann dkk. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/)). Untuk versi pertama, cukup beri label "± perkiraan". Zumba dan Senam SKJ tidak punya kode Compendium. Zumba dipetakan ke aerobik umum (02000, 7,3), dan SKJ ke aerobik low impact (02005, 4,8). Keduanya harus diberi label proksi di UI. Baris `tenis` (15675, 6,8) tidak muncul di temuan yang dikutip catatan riset, jadi cek ulang kode itu di halaman Sports.

Validasi input berikut adalah penilaian produk, bukan standar terbit: berat 30–250 kg, durasi 1–300 menit dengan peringatan di atas 180 menit, tolak MET < 1, batasi satu entri sekitar 2.500 kkal, dan bulatkan ke kkal utuh.

## UI sporty: satu aksen hijau, angka besar, token lolos AA

Arah visualnya: satu aksen hijau segar di atas off-white hangat (light) atau hitam kebiruan (dark). Angka kalori tersisa menjadi pusat visual. Makro tampil sebagai bar atau ring dengan warna tetap. Pola ini diambil dari pengamatan umum terhadap Strava, Nike Run Club, Apple Fitness, MyFitnessPal, dan Yazio. Pengamatan itu **tidak diverifikasi** terhadap studi kasus mana pun, jadi anggap sebagai arah desain, bukan fakta bersumber. Aturan anti-AI-slop: tanpa gradien ungu-biru, tanpa `backdrop-filter` di setiap kartu, tanpa emoji sebagai ikon (pakai SVG inline), radius kecil 8–12px, dan hierarki tiga tingkat (kartu hero, grid tile padat, lalu daftar baris datar) alih-alih kartu seragam.

Tipografi memakai font sistem saja. Gunakan `system-ui` untuk teks. Angka memakai bobot 800–900, `letter-spacing:-0.02em`, dan `font-variant-numeric: tabular-nums` agar digit sama lebar. Fitur ini Baseline "widely available" sejak Januari 2020 ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric)). `ui-rounded` bisa ditaruh di depan stack untuk SF Rounded di perangkat Apple, dan platform lain jatuh ke font berikutnya.

Ambang AA adalah **4,5:1 untuk teks normal dan 3:1 untuk teks besar** (≥24px, atau ≥18,5px tebal). Rasio tidak boleh dibulatkan, jadi 4,499 gagal ([W3C Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)). Rasio di bawah dihitung tim riset dengan rumus luminans relatif WCAG 2.x:

| Pasangan | Rasio | Status |
|---|---|---|
| L teks #14181F / bg #F6F7F4 | 16,55 | AAA |
| L muted #5A6270 / surface #FFF | 6,15 | AA |
| L putih di atas aksen #0A7A3E | 5,43 | AA |
| L danger #C0262D / warn #8A5A00 di #FFF | 5,90 / 5,93 | AA |
| L protein #D9480F / #FFF | 4,30 | **Gagal teks kecil**, hanya grafik/teks besar |
| L carb #1C6FD1 / #FFF | 4,95 | AA |
| L fat #B08400 / #FFF | 3,42 | **Hanya grafik/teks besar** |
| L border #D5D9D2 / #FFF | 1,43 | Dekoratif, tidak sah sebagai batas input |
| D teks #EEF1EC / bg #0E1114 | 16,62 | AAA |
| D muted #9AA3AE / surface #171B20 | 6,77 | AA |
| D aksen #3DDC84 / surface #171B20 | 9,69 | AAA |
| D protein/carb/fat / surface | 7,41 / 7,05 / 10,90 | AA+ |

Konsekuensinya: di mode light, label makro ditulis dengan `--text`, dan warna makro hanya untuk swatch atau bar. Batas input memakai `--muted` agar memenuhi 3:1. Makro tidak boleh dibedakan dengan warna saja, jadi selalu sertakan label P/K/L dan angkanya. Rasio `--accent-bright` dan warna grafik terhadap `--surface-2` belum dihitung.

```css
:root, :root[data-theme="light"] {
  color-scheme: light;
  --bg:#F6F7F4; --surface:#FFFFFF; --surface-2:#EEF0EB;
  --text:#14181F; --muted:#5A6270; --border:#D5D9D2;
  --accent:#0A7A3E; --accent-ink:#FFFFFF; --accent-bright:#22C55E; /* fill/ring saja */
  --protein:#D9480F; --carb:#1C6FD1; --fat:#B08400;
  --success:#0A7A3E; --warn:#8A5A00; --danger:#C0262D;
  --ring-track: color-mix(in srgb, var(--text) 10%, transparent);
  --radius-s:8px; --radius-m:12px;
  --font-ui: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-num: ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI Variable Display", "Segoe UI", Roboto, sans-serif;
  --dur-fast:120ms; --dur:200ms; --ease: cubic-bezier(.2,.8,.2,1);
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg:#0E1114; --surface:#171B20; --surface-2:#1F242B;
  --text:#EEF1EC; --muted:#9AA3AE; --border:#2A3038;
  --accent:#3DDC84; --accent-ink:#0E1114;
  --protein:#FF8A4C; --carb:#5AA9FF; --fat:#F2C94C;
  --success:#3DDC84; --warn:#FFC247; --danger:#FF6B6B;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* salin nilai [data-theme="dark"] */ }
}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
```

### Tema tanpa skrip inline

`color-scheme` di root memberi tahu browser tema yang didukung, sehingga kontrol form dan scrollbar ikut menyesuaikan. `<meta name="theme-color" media="(prefers-color-scheme: dark)">` mengambil entri pertama yang cocok ([web.dev](https://web.dev/articles/prefers-color-scheme)). web.dev menyarankan skrip inline kecil untuk mencegah kedipan, tetapi CSP ketat melarangnya. Penggantinya: mode "system" tidak memasang `data-theme` sama sekali, dan CSS `prefers-color-scheme` yang bekerja. Pilihan eksplisit diterapkan oleh `js/theme-init.js`. File ini dimuat di `<head>` tanpa `defer`/`async`, sebelum stylesheet, dan isinya satu baris:

```js
try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}
```

Skrip sinkron same-origin lolos `script-src 'self'` dan berjalan sebelum paint pertama. Toggle punya tiga opsi. Light/Dark memasang `dataset.theme` dan menyimpan ke localStorage. System menghapus atribut dan entri tersimpan. Pencocokan `'self'` untuk `file://` berbeda antar-browser, dan localStorage di `file://` bisa dibagi atau tidak tersedia. Uji di Chrome dan Firefox.

Gerak hanya pada `transform` dan `opacity`, 150–250 ms. Ring diisi via `stroke-dashoffset` dengan stroke 10–14% diameter dan `stroke-linecap: round`. Bila lewat 100%, ring berubah ke warna warn/danger. Animasi hitung naik dicek dulu dengan `matchMedia('(prefers-reduced-motion: reduce)')`, karena `prefers-reduced-motion` adalah preferensi pengguna yang mapan ([web.dev](https://web.dev/articles/prefers-color-scheme)). Layout mobile-first: satu kolom dengan gutter 16px dan nav bawah sticky, 2 kolom di ≥600px, sidebar dengan grid 12 kolom (maks 1200px) di ≥1024px. Target sentuh 44px (konvensi, belum diverifikasi), dan fokus memakai `outline:2px solid var(--accent)`.

## Rencana implementasi dalam enam tahap

Struktur berkas yang disarankan: `index.html` (meta CSP, `color-scheme`, `theme-color`), `js/theme-init.js`, `css/tokens.css` + `css/app.css`, `js/data/foods.js` (array `FOODS`), `js/data/exercises.js` (array `EXERCISES`), `js/search.js`, `js/calc.js`, `js/store.js` (localStorage dalam try/catch), dan `js/ui.js`.

| Tahap | Isi | Kriteria selesai |
|---|---|---|
| 1. Kerangka & CSP | HTML, CSP `default-src 'self'`, theme-init, token | Tidak ada pelanggaran CSP di console; tema system/light/dark tanpa kedipan |
| 2. Data | Tempel lampiran A & B, konversi baris ke objek saat load | Uji id unik; setiap alias hanya menunjuk satu id |
| 3. Pencarian | Normalisasi lowercase/tanpa tanda baca, longest-match, daftar input ambigu (`telur`, `martabak`, `bola`) | Semua kasus di tabel tabrakan lolos uji |
| 4. Kalkulasi | Skala porsi (gram/porsi), total makro & gula, rumus MET gross/net, validasi input | Uji unit: 70 kg × lari 8,5 MET × 30 menit = 298 kkal gross |
| 5. UI | Kartu hero + ring, tile, log baris, toggle tema, reduced motion | Audit kontras otomatis; navigasi keyboard |
| 6. Verifikasi data | Cek setiap baris ke panganku.org/TKPI, isi field status | Semua bahan tunggal terverifikasi sebelum rilis |

Tahap 6 sebaiknya berjalan paralel sejak awal. Tambahkan field status (mis. `src:'est'|'tkpi'`) agar UI bisa menandai angka yang masih estimasi.

## Keputusan terbuka untuk pengguna

Ada tujuh hal yang perlu diputuskan. Pertama, apakah aplikasi menghitung TDEE harian. Bila ya, latihan dijumlahkan dengan (MET − 1). Bila tidak, gross saja. Kedua, standar energi nasi: 175 kkal/100 g (sejalan penukar Kemenkes) atau nilai TKPI hasil verifikasi. Ketiga, apakah jumlah makanan utama dipangkas ke ≤200 dengan menggabung varian yang mirip. Keempat, apakah merek dagang dipertahankan sebagai alias, mengingat nilai label berbeda. Kelima, apakah batas gula 50 g/hari ditampilkan, yang memerlukan verifikasi dokumen Permenkes. Keenam, apakah corrected MET (RMR personal) dipakai atau cukup label "perkiraan". Ketujuh, apakah aplikasi dijalankan dari `file://` atau server lokal, karena pilihan ini menentukan perilaku CSP `'self'` dan localStorage.

## Kesimpulan

Risiko terbesar Piringku ada di data, bukan kode. Rumus MET dan token UI sudah bisa dipertanggungjawabkan ke sumber primer (Compendium 2024, WCAG). Sebaliknya, 265 baris gizi masih berupa perkiraan yang rapi. Kasus nasi saja menunjukkan selisih sekitar 35% antara nilai TKPI dan USDA, padahal nasi ada di hampir setiap hidangan campuran. Karena itu angka di aplikasi sebaiknya selalu tampil sebagai perkiraan, dan status verifikasi per baris harus masuk skema data sejak hari pertama, bukan ditambal setelah rilis.

Dengan *longest-match* dan daftar input ambigu yang eksplisit, kualitas pencarian bergantung pada data, bukan heuristik. Setiap koreksi TKPI atau alias daerah baru cukup berupa edit satu baris, tanpa mengubah logika.

## Lampiran A — Database makanan (ESTIMASI, wajib dicek ke panganku.org/TKPI)

Format: `[id, nama, satuan, gram_per_porsi, kkal, protein_g, karbo_g, lemak_g, [aliases], gula_tambahan_g]`. Alias `gudeg` sudah dihapus dari #89. Kategori bertanda `*` adalah hidangan campuran dengan ketidakpastian ±20–30%.

```js
// ===== NASI / KARBO =====
[1,'Nasi putih','piring',150,263,4.5,59.6,0.5,['nasi','nasi putih','nasi pth','sego','nasi beras'],0],
[2,'Nasi putih','centong',100,175,3.0,39.7,0.3,['centong nasi','sendok nasi'],0],
[3,'Nasi merah','piring',150,224,4.4,48.0,1.2,['nasi merah','beras merah'],0],
[4,'Nasi uduk','piring',150,300,4.8,52.0,8.0,['nasi uduk','nasi gurih'],0],
[5,'Nasi kuning','piring',150,290,4.8,50.0,7.5,['nasi kuning','naskun'],0],
[6,'Lontong','potong',100,144,2.6,31.6,0.2,['lontong','lontong sayur polos'],0],
[7,'Ketupat','buah',100,144,2.6,31.6,0.2,['ketupat','kupat'],0],
[8,'Bubur nasi','mangkok',200,144,2.6,31.0,0.4,['bubur nasi polos','bubur putih'],0],
[9,'Kentang rebus','buah sedang',150,125,3.0,29.0,0.2,['kentang','kentang rebus'],0],
[10,'Singkong rebus','potong',100,146,1.2,34.9,0.3,['singkong rebus','ubi kayu','kasepe'],0],
[11,'Ubi jalar rebus','buah sedang',135,119,1.4,27.7,0.4,['ubi jalar','ubi rebus','ketela rambat','telo'],0],
[12,'Jagung rebus','tongkol',100,108,3.3,22.8,1.4,['jagung rebus','jagung manis'],0],
[13,'Roti tawar','lembar',25,62,2.0,12.5,0.5,['roti tawar','roti putih','roti'],1],
[14,'Roti gandum','lembar',30,75,3.0,13.5,1.0,['roti gandum','whole wheat'],1],
[15,'Mi instan goreng','bungkus',85,380,7.0,52.0,16.0,['indomie goreng','mie instan goreng','mi goreng instan'],3],
[16,'Mi instan kuah','bungkus',75,330,7.0,45.0,13.0,['indomie kuah','mie instan kuah','mie rebus instan'],2],
[17,'Bihun','gelas',50,180,2.4,41.0,0.1,['bihun','mihun'],0],
[18,'Mi basah rebus','gelas',100,87,0.6,14.0,3.3,['mie basah','mi kuning'],0],
[19,'Oatmeal','mangkok',40,150,5.4,26.0,2.8,['oatmeal','havermut','oat'],0],
[20,'Sagu / papeda','mangkok',200,140,0.2,34.0,0.2,['papeda','sagu'],0],
[21,'Sereal jagung','mangkok',30,114,2.1,25.0,0.3,['cornflakes','sereal'],3],
[22,'Kentang goreng','porsi',100,312,3.4,41.0,15.0,['kentang goreng','french fries','fries'],0],
[23,'Nasi tim','mangkok',200,180,3.6,39.0,0.6,['nasi tim polos'],0],
[24,'Talas rebus','potong',100,98,1.9,23.7,0.2,['talas','keladi'],0],
[25,'Roti burger / bun','buah',60,160,5.0,29.0,2.5,['roti burger','bun'],3],

// ===== LAUK HEWANI =====
[26,'Telur ayam rebus','butir',60,93,7.5,0.4,6.4,['telur rebus','endog rebus','telur ayam'],0],
[27,'Telur ceplok','butir',60,120,7.5,0.4,9.5,['telur ceplok','telur mata sapi','telur goreng'],0],
[28,'Telur dadar','butir',65,150,8.0,1.5,12.5,['telur dadar','dadar telur','omelet'],0],
[29,'Telur balado','butir',70,150,7.6,4.0,11.5,['telur balado'],1],
[30,'Telur puyuh','butir',10,18,1.3,0.1,1.3,['telur puyuh','puyuh'],0],
[31,'Telur asin','butir',70,136,9.6,1.0,10.0,['telur asin','telur bebek asin'],0],
[32,'Ayam goreng paha','potong',80,230,18.0,3.0,16.0,['ayam goreng','paha goreng','ayam goreng paha'],0],
[33,'Ayam goreng dada','potong',100,260,25.0,3.5,16.0,['dada goreng','ayam goreng dada'],0],
[34,'Ayam goreng tepung','potong',110,300,20.0,12.0,19.0,['ayam krispi','ayam crispy','fried chicken','kfc'],0],
[35,'Ayam bakar','potong',90,200,22.0,4.0,10.5,['ayam bakar','ayam panggang'],4],
[36,'Ayam geprek','potong',120,350,22.0,14.0,23.0,['ayam geprek','geprek'],0],
[37,'Ayam penyet','potong',100,280,22.0,4.0,19.5,['ayam penyet'],0],
[38,'Dada ayam rebus','potong',100,165,31.0,0.0,3.6,['dada ayam rebus','chicken breast','ayam rebus'],0],
[39,'Opor ayam','potong + kuah',150,250,18.0,4.0,18.0,['opor ayam','opor'],0],
[40,'Ayam kecap','potong',100,220,19.0,9.0,12.0,['ayam kecap'],6],
[41,'Rendang sapi','potong',50,195,11.0,4.0,15.0,['rendang','randang','rendang daging'],0],
[42,'Empal daging','potong',50,150,12.0,5.0,9.0,['empal','empal gepuk','gepuk'],4],
[43,'Semur daging','potong + kuah',100,190,14.0,8.0,11.0,['semur daging','semur'],6],
[44,'Daging sapi rebus','potong',50,100,9.5,0.0,7.0,['daging sapi','daging rebus'],0],
[45,'Sate ayam','10 tusuk + bumbu',150,380,30.0,15.0,22.0,['sate ayam','sate madura','satay'],8],
[46,'Sate kambing','10 tusuk',150,420,32.0,10.0,28.0,['sate kambing'],6],
[47,'Ikan goreng (kembung)','ekor',80,170,16.0,1.0,11.0,['ikan goreng','ikan kembung goreng','kembung'],0],
[48,'Ikan lele goreng','ekor',100,240,18.0,3.0,17.0,['lele goreng','pecel lele','lele'],0],
[49,'Ikan bandeng presto','ekor sedang',100,296,20.0,0.0,24.0,['bandeng presto','bandeng'],0],
[50,'Ikan nila bakar','ekor',150,230,30.0,4.0,10.0,['nila bakar','ikan nila','ikan bakar'],3],
[51,'Ikan tongkol balado','potong',70,150,16.0,4.0,7.5,['tongkol balado','tongkol','ikan tongkol'],1],
[52,'Ikan asin goreng','potong',15,60,6.0,0.0,4.0,['ikan asin','gereh','jambal'],0],
[53,'Ikan teri goreng','sdm',10,45,4.5,0.5,2.8,['teri goreng','teri','ikan teri'],0],
[54,'Udang goreng','5 ekor',50,120,10.0,4.0,7.0,['udang goreng','udang'],0],
[55,'Cumi goreng tepung','porsi',80,220,12.0,15.0,12.0,['cumi goreng','calamari','cumi tepung'],0],
[56,'Pindang ikan','ekor',70,130,17.0,1.0,6.0,['pindang','ikan pindang'],0],
[57,'Sosis ayam','buah',25,60,2.8,2.5,4.3,['sosis','sosis ayam'],0],
[58,'Nugget ayam','potong',20,55,2.6,3.5,3.4,['nugget','naget'],0],
[59,'Kornet sapi','sdm',20,45,3.2,0.6,3.4,['kornet','corned beef'],0],
[60,'Hati ayam goreng','buah',40,95,10.0,1.0,5.5,['hati ayam','ati ampela','ampela'],0],
[61,'Bakso daging (butir)','butir',20,40,2.5,4.0,1.5,['butir bakso','pentol'],0],
[62,'Abon sapi','sdm',10,49,1.8,5.0,2.6,['abon','abon sapi'],3],
[63,'Ikan salmon panggang','potong',100,206,22.0,0.0,12.0,['salmon'],0],
[64,'Dendeng balado','potong',30,130,8.0,8.0,7.0,['dendeng','dendeng balado'],4],
[65,'Ayam suwir','sdm',20,45,5.0,1.0,2.4,['ayam suwir'],0],

// ===== LAUK NABATI =====
[66,'Tempe goreng','potong',50,170,10.0,8.0,11.0,['tempe goreng','tempe','tempeh'],0],
[67,'Tempe bacem','potong',50,160,9.0,14.0,8.0,['tempe bacem','bacem tempe'],8],
[68,'Tempe mendoan','potong',60,200,8.0,15.0,12.0,['mendoan','tempe mendoan'],0],
[69,'Orek tempe','sdm',25,70,3.5,5.5,4.0,['orek tempe','kering tempe'],4],
[70,'Tahu goreng','potong',50,115,5.5,2.5,9.0,['tahu goreng','tahu'],0],
[71,'Tahu bacem','potong',50,100,5.0,8.0,5.5,['tahu bacem'],6],
[72,'Tahu kukus/rebus','potong',50,40,5.4,0.8,2.3,['tahu kukus','tahu rebus','tahu putih'],0],
[73,'Tahu isi','buah',60,150,5.0,12.0,9.0,['tahu isi','tahu berontak','tahu sumedang isi'],0],
[74,'Perkedel kentang','buah',50,110,2.5,10.0,6.5,['perkedel','bergedel','perkedel kentang'],0],
[75,'Perkedel jagung','buah',40,120,2.5,13.0,6.5,['perkedel jagung','bakwan jagung','dadar jagung'],0],
[76,'Oncom goreng','potong',50,130,6.0,12.0,6.5,['oncom'],0],
[77,'Kacang merah rebus','sdm',25,30,2.1,5.5,0.1,['kacang merah'],0],
[78,'Kacang hijau rebus','sdm',25,30,2.0,5.5,0.1,['kacang hijau rebus'],0],
[79,'Edamame rebus','mangkok',100,121,11.0,9.0,5.0,['edamame','kedelai muda'],0],
[80,'Sambal goreng tempe kering','sdm',25,110,4.0,10.0,6.0,['sambal goreng tempe','kering kentang tempe'],6],

// ===== SAYUR / KUAH =====
[81,'Sayur bayam bening','mangkok',150,40,2.5,6.0,0.5,['sayur bening','bayam bening','sayur bayam'],0],
[82,'Sayur sop','mangkok',200,80,3.0,12.0,2.0,['sayur sop','sop sayur','sup sayur'],0],
[83,'Sayur asem','mangkok',200,80,2.5,14.0,1.5,['sayur asem','sayur asam'],3],
[84,'Sayur lodeh','mangkok',200,150,4.0,10.0,11.0,['sayur lodeh','lodeh'],0],
[85,'Tumis kangkung','piring kecil',100,95,3.0,5.0,7.0,['kangkung','tumis kangkung','cah kangkung','plecing kangkung'],0],
[86,'Capcay','piring kecil',150,120,6.0,10.0,6.5,['capcay','cap cay'],1],
[87,'Tumis buncis','piring kecil',100,80,2.0,7.0,5.0,['tumis buncis','buncis'],0],
[88,'Tumis tauge','piring kecil',100,70,3.0,5.0,4.5,['tauge','toge','tumis toge'],0],
[89,'Sayur nangka (gulai)','mangkok',150,140,3.0,12.0,9.5,['gulai nangka','sayur nangka'],8],
[90,'Gudeg','porsi',150,200,3.5,30.0,7.5,['gudeg jogja'],15],
[91,'Urap sayur','piring kecil',100,110,3.5,10.0,6.5,['urap','urapan','kluban'],1],
[92,'Lalapan (timun, kol, kemangi)','porsi',50,10,0.6,2.0,0.1,['lalapan','lalap'],0],
[93,'Sambal terasi','sdm',15,25,0.4,2.5,1.5,['sambal','sambel','sambal terasi'],1],
[94,'Brokoli rebus','mangkok',100,35,2.4,7.0,0.4,['brokoli'],0],
[95,'Wortel rebus','mangkok',100,36,0.8,8.0,0.2,['wortel'],0],
[96,'Sayur labu siam','mangkok',150,60,1.5,7.0,3.0,['labu siam','sayur labu'],0],
[97,'Sayur daun singkong','mangkok',150,130,5.0,9.0,9.0,['daun singkong','gulai daun singkong'],0],
[98,'Sup jagung','mangkok',200,140,4.0,20.0,4.5,['sup jagung','sop jagung'],2],
[99,'Sayur kangkung bening / sayur bayam merah','mangkok',150,40,2.5,6.0,0.5,['bayam merah'],0],
[100,'Pare tumis','piring kecil',100,70,1.5,5.0,5.0,['pare','paria'],0],
[101,'Terong balado','piring kecil',100,110,1.5,8.0,8.0,['terong balado','terong','terung'],2],
[102,'Kuah bakso (tanpa isi)','mangkok',250,40,1.5,3.0,2.5,['kuah bakso'],0],

// ===== HIDANGAN CAMPURAN* =====
[103,'Nasi goreng','piring',250,450,12.0,60.0,17.0,['nasi goreng','nasgor','nasi goreng biasa'],3],
[104,'Nasi goreng telur','piring',300,550,18.0,62.0,25.0,['nasgor telur','nasi goreng telur'],3],
[105,'Mie goreng (warung)','piring',250,450,11.0,55.0,20.0,['mie goreng','mi goreng','bakmi goreng'],4],
[106,'Mie ayam','mangkok',300,450,18.0,60.0,15.0,['mie ayam','mi ayam','bakmi ayam'],5],
[107,'Mie ayam bakso','mangkok',380,530,25.0,65.0,18.0,['mie ayam bakso','mi ayam bakso'],5],
[108,'Bakso kuah','mangkok',350,350,20.0,35.0,14.0,['bakso','baso','bakso kuah','bakso sapi'],1],
[109,'Soto ayam','mangkok',350,250,18.0,15.0,13.0,['soto ayam','soto','soto lamongan'],0],
[110,'Soto ayam + nasi','porsi',500,510,22.0,75.0,13.5,['soto nasi','nasi soto'],0],
[111,'Soto betawi','mangkok',350,400,20.0,12.0,30.0,['soto betawi'],0],
[112,'Rawon','mangkok',350,300,22.0,10.0,19.0,['rawon'],0],
[113,'Gado-gado','piring',300,400,14.0,35.0,24.0,['gado gado','gado-gado'],10],
[114,'Ketoprak','piring',300,420,14.0,50.0,18.0,['ketoprak'],10],
[115,'Pecel sayur','piring',250,300,10.0,30.0,16.0,['pecel','nasi pecel sayur','sayur pecel'],10],
[116,'Karedok','piring',200,250,8.0,20.0,15.0,['karedok'],8],
[117,'Lotek','piring',250,320,11.0,30.0,18.0,['lotek'],10],
[118,'Nasi padang (rendang)','bungkus',400,750,25.0,85.0,34.0,['nasi padang','nasi bungkus padang'],0],
[119,'Nasi campur','piring',350,600,22.0,75.0,23.0,['nasi campur','nasi rames','nasi warteg'],3],
[120,'Nasi kucing','bungkus',100,170,4.0,32.0,3.0,['nasi kucing','sego kucing'],1],
[121,'Nasi uduk komplit','piring',300,600,20.0,65.0,29.0,['nasi uduk komplit'],2],
[122,'Nasi kuning komplit','piring',300,580,19.0,65.0,27.0,['nasi kuning komplit','tumpeng'],3],
[123,'Nasi liwet','piring',300,520,16.0,65.0,21.0,['nasi liwet'],0],
[124,'Nasi pecel','piring',350,500,14.0,80.0,14.0,['nasi pecel'],10],
[125,'Lontong sayur','piring',350,420,10.0,55.0,18.0,['lontong sayur'],2],
[126,'Bubur ayam','mangkok',350,370,15.0,50.0,12.0,['bubur ayam'],2],
[127,'Kwetiau goreng','piring',250,480,12.0,60.0,21.0,['kwetiau','kwetiaw goreng'],4],
[128,'Capcay kuah + nasi','porsi',400,450,15.0,70.0,12.0,['nasi capcay'],2],
[129,'Siomay','porsi',250,350,15.0,40.0,14.0,['siomay','somay'],10],
[130,'Batagor','porsi',200,400,13.0,35.0,23.0,['batagor'],10],
[131,'Pempek kapal selam','buah + cuko',200,380,15.0,55.0,11.0,['pempek','empek empek','kapal selam'],18],
[132,'Ketupat sayur','piring',350,420,10.0,55.0,18.0,['ketupat sayur'],2],
[133,'Gulai kambing','mangkok',200,330,18.0,6.0,26.0,['gulai kambing','gule kambing'],0],
[134,'Tongseng','mangkok',200,300,18.0,12.0,20.0,['tongseng'],8],
[135,'Sop buntut','mangkok',350,400,25.0,15.0,27.0,['sop buntut','sup buntut'],0],
[136,'Coto Makassar','mangkok',300,350,25.0,8.0,24.0,['coto makassar','coto'],0],
[137,'Konro','mangkok',350,420,28.0,8.0,30.0,['konro','sop konro'],2],
[138,'Martabak telur','potong',75,200,7.0,15.0,12.5,['martabak telur','martabak asin'],0],
[139,'Nasi goreng seafood','piring',300,520,20.0,62.0,21.0,['nasgor seafood'],3],
[140,'Mie rebus (warung)','mangkok',350,400,12.0,50.0,16.0,['mie rebus','mi rebus','mie kuah'],3],
[141,'Nasi + ayam geprek','porsi',300,610,26.0,74.0,24.0,['paket geprek','nasi geprek'],0],
[142,'Nasi + pecel lele','porsi',300,550,22.0,65.0,22.0,['paket pecel lele'],1],
[143,'Seblak','mangkok',300,400,10.0,50.0,18.0,['seblak'],2],
[144,'Cilok kuah/bumbu','porsi',150,280,4.0,50.0,7.0,['cilok'],8],
[145,'Mie Aceh','piring',300,520,18.0,60.0,23.0,['mie aceh'],2],
[146,'Nasi ayam hainan','piring',350,580,28.0,70.0,20.0,['nasi hainan','nasi ayam'],1],
[147,'Burger (fast food)','buah',150,390,18.0,40.0,17.0,['burger','hamburger'],6],
[148,'Pizza','potong',100,270,11.0,33.0,10.0,['pizza'],3],
[149,'Sushi roll','8 potong',200,300,9.0,55.0,5.0,['sushi'],8],
[150,'Ayam taliwang','potong + nasi',350,600,30.0,70.0,22.0,['ayam taliwang'],3],

// ===== BUAH =====
[151,'Pisang ambon','buah',100,92,1.0,24.0,0.2,['pisang','pisang ambon','gedang'],0],
[152,'Pisang raja','buah',75,90,0.9,23.0,0.2,['pisang raja'],0],
[153,'Apel','buah sedang',150,87,0.4,22.0,0.3,['apel','apple'],0],
[154,'Jeruk manis','buah',110,50,1.0,12.0,0.2,['jeruk','jeruk manis','jeruk medan'],0],
[155,'Pepaya','potong',100,46,0.5,12.2,0.0,['pepaya','kates'],0],
[156,'Semangka','potong',180,50,0.9,12.0,0.2,['semangka','watermelon'],0],
[157,'Mangga harum manis','buah',200,104,0.8,26.0,0.4,['mangga','mangga harum manis'],0],
[158,'Melon','potong',190,70,1.1,16.0,0.2,['melon'],0],
[159,'Nanas','potong',95,38,0.4,9.9,0.2,['nanas','nenas','pineapple'],0],
[160,'Salak','buah',50,39,0.2,10.0,0.0,['salak'],0],
[161,'Rambutan','8 buah',75,52,0.7,13.0,0.1,['rambutan'],0],
[162,'Jambu biji','buah',100,49,0.9,12.2,0.3,['jambu biji','jambu klutuk','guava'],0],
[163,'Anggur','10 buah',50,35,0.3,9.0,0.1,['anggur'],0],
[164,'Alpukat','buah sedang',150,128,1.4,11.0,10.5,['alpukat','avokad','apokat'],0],
[165,'Durian','4 biji',100,134,2.5,28.0,3.0,['durian','duren'],0],
[166,'Belimbing','buah',125,45,0.5,11.0,0.5,['belimbing'],0],
[167,'Sawo','buah',55,51,0.3,13.0,0.6,['sawo'],0],
[168,'Nangka','5 biji',50,53,0.6,14.0,0.2,['buah nangka'],0],
[169,'Duku/langsat','10 buah',80,50,0.8,13.0,0.2,['duku','langsat'],0],
[170,'Kurma','3 buah',24,67,0.6,18.0,0.1,['kurma','dates'],0],

// ===== MINUMAN =====
[171,'Air putih','gelas',250,0,0,0,0,['air','air putih','air mineral','aqua'],0],
[172,'Teh manis','gelas',250,80,0,20.0,0,['teh manis','es teh manis','es teh','esteh'],20],
[173,'Teh tawar','gelas',250,2,0,0.3,0,['teh tawar','teh tanpa gula'],0],
[174,'Kopi hitam manis','gelas',200,60,0.3,15.0,0,['kopi','kopi hitam','kopi tubruk'],15],
[175,'Kopi susu (gula aren)','gelas',250,180,4.0,28.0,5.5,['kopi susu','es kopi susu','kopi kekinian'],20],
[176,'Kopi sachet 3in1','gelas',200,110,1.0,18.0,4.0,['kopi sachet','kopi instan','good day','kapal api mix'],14],
[177,'Susu sapi full cream','gelas',200,122,6.4,9.4,6.6,['susu','susu sapi','susu uht'],0],
[178,'Susu kental manis','sdm',20,64,1.6,11.0,1.7,['skm','susu kental manis','kental manis'],9],
[179,'Teh botol kemasan','botol',350,140,0,35.0,0,['teh botol','teh kotak','teh pucuk'],34],
[180,'Es jeruk','gelas',250,110,0.5,27.0,0.1,['es jeruk','jus jeruk manis'],18],
[181,'Jus alpukat','gelas',250,250,2.0,30.0,14.0,['jus alpukat','jus apokat'],20],
[182,'Jus jambu','gelas',250,130,0.8,32.0,0.3,['jus jambu'],18],
[183,'Es cendol/dawet','gelas',250,250,1.5,45.0,7.0,['cendol','dawet','es dawet'],30],
[184,'Es campur','mangkok',300,300,2.0,60.0,6.0,['es campur','es teler'],40],
[185,'Wedang jahe','gelas',200,70,0,18.0,0,['wedang jahe','jahe anget'],17],
[186,'Minuman bersoda','kaleng',330,140,0,35.0,0,['soda','coca cola','sprite','fanta'],35],
[187,'Bubble tea/boba','cup',500,350,2.0,60.0,10.0,['boba','bubble tea','thai tea','milk tea'],40],
[188,'Susu kedelai manis','gelas',250,120,7.0,14.0,4.0,['susu kedelai','sari kedelai','soya'],10],
[189,'Es kelapa muda','gelas',300,110,0.6,26.0,0.6,['es kelapa','air kelapa','degan'],15],
[190,'Jamu kunyit asam','botol',250,90,0,22.0,0,['jamu','kunyit asam'],20],
[191,'Cokelat panas','gelas',250,190,6.0,28.0,6.0,['coklat panas','milo','hot chocolate'],18],
[192,'Minuman isotonik','botol',500,130,0,32.0,0,['pocari','isotonik','mizone'],32],
[193,'Yakult','botol',65,50,0.8,11.0,0,['yakult'],10],
[194,'Bajigur/bandrek','gelas',200,150,1.5,22.0,6.5,['bajigur','bandrek'],18],
[195,'Wedang ronde','mangkok',250,200,2.5,40.0,3.5,['ronde','wedang ronde'],25],

// ===== CAMILAN (>=50) =====
[201,'Gorengan bakwan','buah',40,130,2.0,12.0,8.0,['bakwan','bala bala','ote ote','heci'],0],
[202,'Pisang goreng','buah',60,160,1.2,24.0,6.5,['pisang goreng','gedang goreng','pisgor'],2],
[203,'Tahu goreng tepung (gorengan)','buah',40,110,3.5,8.0,7.0,['tahu crispy','tahu krispi'],0],
[204,'Tempe goreng tepung','potong',40,140,6.0,9.0,9.0,['tempe tepung','tempe goreng tepung'],0],
[205,'Cireng','buah',30,100,0.2,15.0,4.0,['cireng'],0],
[206,'Risoles','buah',50,150,4.0,15.0,8.0,['risol','risoles'],0],
[207,'Lumpia/lunpia goreng','buah',60,170,4.5,18.0,9.0,['lumpia','lunpia','spring roll'],2],
[208,'Pastel','buah',50,170,3.5,18.0,9.5,['pastel','pastel goreng'],1],
[209,'Martabak manis','potong',75,280,5.0,38.0,12.0,['martabak manis','terang bulan','kue bandung'],15],
[210,'Kue lapis','potong',50,120,1.0,22.0,3.5,['kue lapis','lapis'],12],
[211,'Lapis legit','potong',30,130,2.0,12.0,8.5,['lapis legit','spekkoek'],8],
[212,'Klepon','5 buah',50,110,1.0,22.0,2.0,['klepon'],8],
[213,'Onde-onde','buah',50,180,3.5,25.0,7.5,['onde onde','onde-onde'],8],
[214,'Kue cucur','buah',50,180,1.5,30.0,6.0,['kue cucur','cucur'],15],
[215,'Serabi','buah',60,140,2.0,25.0,3.5,['serabi','surabi'],8],
[216,'Dadar gulung','buah',50,130,1.5,22.0,4.0,['dadar gulung','kue dadar'],9],
[217,'Kue putu','5 buah',60,120,1.2,24.0,2.0,['putu','kue putu'],8],
[218,'Lemper ayam','buah',60,140,4.5,22.0,4.0,['lemper'],1],
[219,'Arem-arem','buah',100,180,4.5,30.0,4.5,['arem arem','arem-arem'],0],
[220,'Kue lumpur','buah',50,140,2.5,18.0,6.5,['kue lumpur'],10],
[221,'Bolu kukus','buah',40,120,2.0,22.0,2.5,['bolu kukus','bolu mekar'],12],
[222,'Bolu/cake','potong',50,190,3.0,27.0,8.0,['bolu','cake','kue bolu'],15],
[223,'Brownies kukus','potong',50,200,2.5,27.0,9.5,['brownies','brownis'],17],
[224,'Donat gula','buah',50,200,3.0,24.0,10.0,['donat','donut'],8],
[225,'Roti manis isi cokelat','buah',70,250,6.0,38.0,8.0,['roti coklat','roti manis','roti isi'],12],
[226,'Kue nastar','biji',10,50,0.5,6.0,2.8,['nastar'],3],
[227,'Kastengel','biji',8,40,1.0,3.5,2.5,['kastengel','kaasstengels'],0],
[228,'Putri salju','biji',8,40,0.5,5.0,2.0,['putri salju'],3],
[229,'Keripik singkong','genggam',30,150,0.5,20.0,7.5,['keripik singkong','kripik singkong','balado singkong'],1],
[230,'Keripik kentang','bungkus kecil',35,190,2.3,18.0,12.0,['chitato','keripik kentang','potato chips'],0],
[231,'Keripik tempe','genggam',30,160,5.0,10.0,11.0,['keripik tempe','kripik tempe'],0],
[232,'Kerupuk udang','buah besar',10,50,0.6,6.5,2.5,['kerupuk','krupuk','kerupuk udang'],0],
[233,'Kerupuk kulit','genggam',15,80,9.0,0.0,5.0,['kerupuk kulit','rambak','krecek'],0],
[234,'Emping melinjo','genggam',20,100,2.0,13.0,4.5,['emping'],0],
[235,'Rempeyek kacang','buah',20,100,2.5,9.0,6.0,['rempeyek','peyek'],0],
[236,'Kacang tanah goreng','genggam',25,145,6.0,4.0,12.0,['kacang goreng','kacang tanah','kacang atom'],0],
[237,'Makaroni pedas','bungkus kecil',30,150,1.5,18.0,8.0,['makaroni pedas','makaroni goreng'],0],
[238,'Basreng','genggam',30,140,3.0,14.0,8.0,['basreng','baso goreng'],0],
[239,'Kue cubit','5 buah',50,160,3.0,24.0,6.0,['kue cubit'],10],
[240,'Kue pukis','buah',35,100,2.0,15.0,3.5,['pukis','kue pukis'],5],
[241,'Kue apem','buah',50,120,2.0,24.0,1.5,['apem','kue apem'],8],
[242,'Getuk','potong',50,120,0.5,28.0,1.0,['getuk','gethuk'],8],
[243,'Tiwul','porsi',100,170,1.0,40.0,0.5,['tiwul'],5],
[244,'Kolak pisang','mangkok',200,250,2.0,45.0,8.0,['kolak','kolak pisang'],25],
[245,'Bubur kacang hijau','mangkok',200,230,7.0,40.0,5.0,['burjo','bubur kacang hijau','kacang ijo'],20],
[246,'Bubur sumsum','mangkok',150,180,1.5,32.0,5.5,['bubur sumsum'],18],
[247,'Es krim','scoop/cup',70,140,2.5,17.0,7.0,['es krim','ice cream'],14],
[248,'Cokelat batang','batang kecil',30,160,2.0,17.0,9.5,['coklat','cokelat','silverqueen','chocolate'],15],
[249,'Biskuit kelapa/marie','4 keping',30,135,2.0,21.0,4.5,['biskuit','roma kelapa','marie','regal'],7],
[250,'Wafer','2 keping',20,105,1.0,13.0,5.5,['wafer','tango','nabati'],7],
[251,'Biskuit krim (sandwich)','3 keping',30,150,1.5,20.0,7.0,['oreo','biskuit krim','sandwich cookies'],10],
[252,'Roti bakar cokelat keju','porsi',150,450,12.0,55.0,20.0,['roti bakar','roti bakar coklat'],15],
[253,'Pisang molen','buah',40,140,2.0,19.0,6.5,['molen','pisang molen'],3],
[254,'Tahu walik/tahu bakso','buah',40,90,4.0,6.0,5.5,['tahu bakso','tahu walik'],0],
[255,'Otak-otak','5 buah',75,130,6.0,16.0,4.5,['otak otak'],3],
[256,'Bakpia','buah',35,130,3.0,22.0,3.5,['bakpia','pia'],8],
[257,'Kue kering cokelat chip','3 keping',30,150,1.5,19.0,7.5,['cookies','good time','kue kering'],9],
[258,'Gemblong/getas','buah',40,140,1.0,25.0,4.0,['gemblong','getas'],10],
[259,'Kue talam','potong',50,110,1.0,20.0,3.0,['talam','kue talam'],9],
[260,'Kue mangkok','buah',40,110,1.5,24.0,0.5,['kue mangkok','bolu mangkok'],10],
[261,'Popcorn manis','mangkok',30,140,1.5,24.0,4.5,['popcorn','berondong'],10],
[262,'Singkong goreng','potong',70,180,1.0,30.0,6.5,['singkong goreng','sukun goreng'],0],
[263,'Ubi goreng','potong',70,160,1.0,26.0,6.0,['ubi goreng','ketela goreng','telo goreng'],0],
[264,'Combro','buah',50,150,1.5,18.0,8.0,['combro','gemet'],0],
[265,'Misro','buah',40,140,0.5,20.0,6.5,['misro'],6],
[266,'Kacang rebus','mangkok',100,145,6.5,13.0,7.5,['kacang rebus','kacang tanah rebus'],0],
[267,'Telur gulung','tusuk',30,70,3.5,3.0,5.0,['telur gulung'],0],
[268,'Sempol ayam','tusuk',40,90,3.0,10.0,4.0,['sempol'],0],
[269,'Rujak buah + bumbu','porsi',200,200,2.0,40.0,4.0,['rujak','rujak buah'],15],
[270,'Asinan Bogor','porsi',200,150,3.0,28.0,3.0,['asinan','asinan bogor'],15],
```

## Lampiran B — Tabel olahraga (MET, 2024 Adult Compendium)

Format: `[id, nama_indonesia, MET, compendium_code, aliases]`. Zumba dan SKJ adalah proksi. Kode `15675` (tenis) perlu dicek ulang.

```js
// [id, nama_indonesia, MET, compendium_code, aliases]  -- 2024 Adult Compendium
const EXERCISES = [
  ['lari_santai',      'Lari santai (~8 km/j)',        8.5, '12030', ['jogging','joging','lari pelan']],
  ['lari_sedang',      'Lari sedang (~10 km/j)',       9.3, '12050', ['lari','running']],
  ['lari_cepat',       'Lari cepat (~12 km/j)',       11.8, '12080', ['sprint','lari kencang']],
  ['jogging_umum',     'Jogging (tempo bebas)',        7.5, '12020', ['jogging umum']],
  ['jalan_santai',     'Jalan santai (~4 km/j)',       3.0, '17170', ['jalan kaki','jalan pagi']],
  ['jalan_sedang',     'Jalan sedang (~5 km/j)',       3.8, '17190', ['jalan biasa']],
  ['jalan_cepat',      'Jalan cepat (~6 km/j)',        4.8, '17200', ['brisk walk','power walk']],
  ['jalan_sangat_cepat','Jalan sangat cepat (6,5-7 km/j)',5.5,'17220',['speed walk']],
  ['sepeda_santai',    'Bersepeda santai (~9 km/j)',   3.5, '01018', ['gowes santai','sepeda']],
  ['sepeda_sedang',    'Bersepeda sedang (16-19 km/j)',6.8, '01020', ['gowes','cycling']],
  ['sepeda_cepat',     'Bersepeda cepat (22-25 km/j)', 10.0,'01040', ['road bike','balap sepeda']],
  ['sepeda_statis',    'Sepeda statis (sedang)',       6.0, '01220', ['stationary bike','spinning']],
  ['renang_santai',    'Renang santai',                6.0, '18310', ['berenang','swimming']],
  ['renang_sedang',    'Renang gaya bebas pelan',      5.8, '18240', ['renang gaya bebas']],
  ['renang_dada',      'Renang gaya dada (rekreasi)',  5.3, '18265', ['gaya katak']],
  ['renang_cepat',     'Renang gaya bebas cepat',      9.8, '18230', ['renang laps']],
  ['gym_ringan',       'Angkat beban / gym (sedang)',  3.5, '02054', ['fitness','weight training','nge-gym']],
  ['gym_berat',        'Angkat beban berat',           6.0, '02050', ['bodybuilding','powerlifting']],
  ['sirkuit',          'Circuit training',             5.0, '02035', ['sirkuit']],
  ['hiit_sedang',      'HIIT (sedang)',                7.0, '02210', ['interval']],
  ['hiit_berat',       'HIIT (berat / Tabata)',       11.0, '02214', ['tabata','burpees']],
  ['kalistenik',       'Push-up / sit-up (kalistenik)',3.8, '02022', ['calisthenics','senam lantai']],
  ['badminton_santai', 'Badminton santai',             5.5, '15030', ['bulu tangkis','bultang']],
  ['badminton_kompetitif','Badminton kompetitif',      7.0, '15020', ['bulu tangkis tanding']],
  ['futsal',           'Futsal',                       7.8, '15195', []],
  ['sepak_bola',       'Sepak bola (santai)',          7.0, '15610', ['bola','soccer']],
  ['sepak_bola_kompetitif','Sepak bola (pertandingan)',9.5, '15605', []],
  ['basket',           'Basket',                       7.5, '15055', ['bola basket','basketball']],
  ['voli',             'Voli (santai)',                3.0, '15720', ['bola voli','volleyball']],
  ['voli_kompetitif',  'Voli (kompetitif)',            6.0, '15711', []],
  ['voli_pantai',      'Voli pantai',                  8.0, '15725', []],
  ['yoga',             'Yoga (hatha)',                 2.3, '02150', ['yoga']],
  ['power_yoga',       'Power yoga',                   4.0, '02160', ['vinyasa']],
  ['pilates',          'Pilates',                      2.8, '02105', []],
  ['lompat_tali',      'Lompat tali',                 11.0, '02068', ['skipping','jump rope']],
  ['senam_aerobik',    'Senam aerobik (high impact)',  8.0, '02006', ['aerobik']],
  ['senam_low_impact', 'Senam aerobik (low impact)',   4.8, '02005', ['senam']],
  ['zumba',            'Zumba (proksi: aerobik umum)', 7.3, '02000', ['dance fitness']],      // proxy, no Zumba code
  ['senam_skj',        'Senam SKJ / senam pagi (proksi)',4.8,'02005', ['SKJ','senam pagi','senam lansia']], // proxy
  ['hiking',           'Mendaki / hiking',             6.0, '17080', ['naik gunung','trekking']],
  ['hiking_ringan',    'Jalan di bukit (tanpa beban)', 5.3, '17082', []],
  ['naik_tangga',      'Naik tangga',                  6.8, '17131', ['stairs']],
  ['tenis_meja',       'Tenis meja',                   4.0, '15660', ['pingpong']],
  ['tenis',            'Tenis lapangan',               6.8, '15675', ['tennis']],
  ['silat_latihan',    'Silat / bela diri (latihan ringan)',5.3,'15425',['pencak silat','karate','taekwondo']],
  ['silat',            'Silat / bela diri (sedang)',  10.3, '15430', ['judo','martial arts']],
  ['panjat_tebing',    'Panjat tebing',                8.0, '15533', ['climbing']],
  ['bouldering',       'Bouldering / panjat ringan',   5.8, '15537', []],
  ['menari',           'Menari (tari tradisional)',    4.5, '03025', ['tari','dansa']],
  ['menari_kontemporer','Menari kontemporer / umum',   3.8, '03070', ['dance']],
];
```

```js
// kkal_gross = MET * berat_kg * menit / 60
// kkal_net (untuk ditambah ke TDEE) = (MET - 1) * berat_kg * menit / 60
```
