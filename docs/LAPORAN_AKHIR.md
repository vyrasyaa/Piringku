# Laporan Akhir Piringku

**Piringku: Aplikasi Web Pelacak Kalori dan Makronutrien Harian**

Tugas Besar Sistem Multimedia (CBK2CAB3), 2026.

Kelompok 7:

- Vyra Syabina (103062500113)
- Dhya Maulinda (103062500217)
- Amanda Nabila Kirania (103062530008)
- Dhea Muthiananda Azzahra (103062500099)

Demo: https://piring-ku.vercel.app/

Repository: https://github.com/vyrasyaa/Piringku

Seluruh keterangan implementasi dalam laporan ini diambil dari kode repository,
proposal Kelompok 7, dan hasil pengujian di [HASIL_UJI.md](HASIL_UJI.md).
Bagian yang belum diuji atau belum diverifikasi dinyatakan secara eksplisit.

---

## BAB 1 PENDAHULUAN

### 1.1 Latar Belakang

Mencatat makanan yang dikonsumsi setiap hari dapat membantu seseorang memahami
pola makan dan membandingkan asupan dengan target harian. Pujia dkk. (2025)
meninjau 11 uji acak terkontrol dengan 1.717 peserta dan menemukan penurunan
berat badan yang signifikan pada intervensi berbasis aplikasi selama
pengamatan 4–6 bulan, tetapi tidak pada 3 bulan maupun 9–12 bulan. Hasil
tersebut menunjukkan bahwa aplikasi pencatatan dapat membantu, tetapi bukan
satu-satunya penentu keberhasilan dan buktinya masih terbatas.

Kendala utama pencatatan adalah waktu dan usaha. Van der Haar dkk. (2023)
menemukan bahwa alasan yang paling sering disebut mantan pengguna aplikasi
nutrisi untuk berhenti adalah waktu yang dibutuhkan terlalu besar. Dugas dkk.
(2026) juga menyimpulkan bahwa pencatatan manual dapat memakan waktu dan
kepatuhan pengguna menurun seiring waktu.

Masalah tersebut terasa pada makanan sehari-hari Indonesia. Hidangan seperti
nasi goreng, gado-gado, soto, dan mi ayam adalah hidangan campuran, sedangkan
porsinya sering dinyatakan dalam satuan rumah tangga seperti piring, mangkuk,
butir, dan potong. Database aplikasi umum juga belum tentu memuat makanan khas
daerah atau masakan rumahan.

Proposal Kelompok 7 membandingkan kebutuhan tersebut dengan pengalaman memakai
Lose It! versi gratis. Kendala yang dicatat adalah iklan, pencatatan item satu
per satu, dan sebagian informasi makro yang hanya tersedia untuk pengguna
Premium. Pengalaman itu berasal dari satu anggota kelompok sehingga tidak
dapat digeneralisasi, tetapi sejalan dengan literatur mengenai beban
pencatatan manual.

Piringku dibuat sebagai aplikasi web tanpa akun dan tanpa langganan untuk
mencatat makanan, memantau kalori dan makronutrien, melihat kebiasaan serta
aktivitas, dan membaca laporan berkala. Data disimpan di browser pengguna.

### 1.2 Rumusan Masalah

1. Bagaimana membuat pencatatan makanan sehari-hari Indonesia lebih cepat
   daripada mencari dan mengatur setiap item dari awal?
2. Bagaimana menghitung estimasi kalori, protein, karbohidrat, dan lemak dari
   porsi rumah tangga maupun gram?
3. Bagaimana menentukan target harian berdasarkan profil, aktivitas, dan
   tujuan pengguna?
4. Bagaimana menyajikan ringkasan harian dan berkala agar status asupan mudah
   dipahami?
5. Bagaimana mengolah foto makanan dan struk sebagai media visual tanpa
   mengirim data pengguna ke server?
6. Bagaimana menjaga privasi data pencatatan yang tersimpan di browser?

### 1.3 Tujuan

1. Membuat aplikasi web pencatat makanan dengan empat waktu makan.
2. Menyediakan database makanan lokal dengan satuan rumah tangga, berat porsi,
   kalori, dan makronutrien.
3. Menghitung target harian dengan persamaan Mifflin–St Jeor, faktor
   aktivitas, dan penyesuaian tujuan.
4. Menyediakan saran otomatis dari riwayat agar makanan yang sering dicatat
   dapat dipilih kembali dengan cepat.
5. Mengompresi foto makanan dan menyediakan beberapa mode kompresi struk.
6. Menyediakan laporan 7, 14, dan 30 hari serta ekspor CSV/PDF.
7. Menyediakan penyimpanan lokal, cadangan terenkripsi, dan penghapusan data
   yang dikendalikan pengguna.

### 1.4 Ruang Lingkup

Piringku ditujukan untuk mahasiswa dan dewasa muda yang ingin mengatur pola
makan, kebugaran, atau komposisi tubuh, misalnya cutting, maintenance, atau
bulking. Piringku tidak dibuat untuk diet klinis yang memerlukan pendampingan
tenaga kesehatan.

Ruang lingkup implementasi akhir meliputi:

- profil dan target harian;
- pencatatan Sarapan, Makan Siang, Makan Malam, dan Camilan;
- alur foto terlebih dahulu, lalu pilihan menu oleh pengguna;
- database 265 makanan/minuman;
- saran otomatis, pencarian, dan isian manual;
- kompresi foto dan struk;
- air, kebiasaan, olahraga, pengingat, streak, dan pencapaian;
- laporan 7, 14, dan 30 hari;
- ekspor CSV, cetak PDF, ekspor/impor JSON, dan cadangan terenkripsi;
- tema terang, gelap, dan sistem;
- cache offline melalui Service Worker.

Di luar ruang lingkup saat ini adalah akun dan sinkronisasi antarperangkat,
server push, pemindai barcode, pengenalan makanan otomatis dari foto, dan
validasi klinis.

### 1.5 Pembagian Kontribusi

Pembagian kontribusi Kelompok 7 disusun seimbang. Setiap anggota memegang
satu bidang utama dengan porsi kontribusi yang sama, yaitu 25%.

| Anggota | Kontribusi utama | Porsi |
|---|---|---:|
| Vyra Syabina | Pembuatan web Piringku: pengembangan aplikasi HTML, CSS, dan JavaScript, implementasi fitur utama, integrasi antarmuka dengan logika aplikasi, serta pengelolaan repository dan demo web | 25% |
| Dhya Maulinda | Penyusunan data dan konten makanan: kurasi daftar menu, kategori, alias, satuan porsi, dan nilai gizi makanan yang digunakan aplikasi | 25% |
| Amanda Nabila Kirania | Perhitungan dan analisis: rumus target kalori dan makronutrien, perhitungan aktivitas/olahraga, penyusunan laporan dan statistik, serta penafsiran hasil | 25% |
| Dhea Muthiananda Azzahra | Dokumentasi dan pengujian: penyusunan proposal, laporan, dan buku panduan, pengujian fitur, pencatatan hasil uji, serta koordinasi revisi dan presentasi | 25% |

Pembuatan web Piringku dikerjakan oleh Vyra Syabina. Bidang data makanan,
perhitungan dan analisis, serta dokumentasi dan pengujian dibagi kepada tiga
anggota lainnya agar beban kontribusi kelompok tetap seimbang.

## BAB 2 PERANCANGAN SISTEM

### 2.1 Arsitektur

Piringku berjalan sepenuhnya di sisi klien. Hosting statis hanya mengirim
HTML, CSS, JavaScript, ikon, dan Service Worker melalui HTTPS. Seluruh
perhitungan dan penyimpanan terjadi di browser.

```mermaid
flowchart LR
    U[Pengguna] --> UI[Antarmuka Piringku]
    UI --> F[Foto kamera/galeri]
    F --> K[Kompresi foto]
    UI --> D[Database makanan lokal]
    UI --> T[Perhitungan target dan nutrisi]
    K --> S[(localStorage)]
    D --> S
    T --> S
    S --> V[Visualisasi dan laporan]
    S --> R[Struk]
    S --> B[Cadangan JSON/terenkripsi]
    SW[Service Worker] --> UI
```

Versi ASCII:

```text
PENGGUNA
   |
   v
+----------------------------- BROWSER ------------------------------+
| Antarmuka: Beranda | Kebiasaan & Aktivitas | Laporan & Statistik   |
|                                                                    |
| Foto -> Kompresi -> Pilihan menu -> Konfirmasi porsi               |
| Profil -> BMR/TDEE -> Target kalori dan makro                      |
| Database makanan/olahraga -> Perhitungan nutrisi dan aktivitas     |
|                                                                    |
| localStorage: data utama + foto terkompresi                        |
| Output: grafik, laporan, struk, CSV, PDF, cadangan                  |
+--------------------------------------------------------------------+
   ^
   | aset statis HTTPS dan cache offline
Hosting statis + Service Worker
```

Tidak ada server aplikasi yang menerima catatan makanan. Karena itu tidak ada
akun, database daring, API nutrisi luar, atau layanan AI.

### 2.2 Struktur Folder Final

```text
Piringku/
├── index.html
├── style.css
├── favicon.svg
├── sw.js
├── js/
│   ├── theme-init.js
│   ├── data.js
│   ├── utils.js
│   ├── nutrition.js
│   ├── storage.js
│   ├── media.js
│   ├── receipt.js
│   ├── reminders.js
│   ├── report.js
│   ├── security.js
│   ├── streak.js
│   ├── render.js
│   ├── modals.js
│   └── main.js
├── tests/
│   └── test_logic.js
├── docs/
│   ├── SPEC.md
│   ├── ROADMAP.md
│   ├── PROGRES.md
│   ├── HASIL_UJI.md
│   ├── LAPORAN_AKHIR.md
│   ├── Proposal_Kelompok7_Piringku.pdf
│   └── Buku_Panduan_Pengguna_Piringku_Kelompok7.pdf
├── RESEARCH.md
└── README.md
```

Pada pemeriksaan 20 Desember 2026, HTML, CSS, dan JavaScript utama berjumlah
7.357 baris. Delapan belas aset utama berukuran 443.757 byte sebelum kompresi
transfer dan 130.982 byte bila ukuran gzip masing-masing file dijumlahkan.

### 2.3 Aktor dan Use Case

Aktor utama Piringku adalah pengguna yang mencatat pola makannya sendiri.
Tidak ada aktor admin atau pengguna lain karena data tidak dibagikan melalui
server.

Use case utama:

1. Mengatur profil dan target.
2. Mencatat makanan dengan foto dan pilihan menu.
3. Melihat ringkasan harian.
4. Mencatat air, kebiasaan, dan olahraga.
5. Mengatur pengingat.
6. Membuat struk.
7. Melihat dan mengekspor laporan.
8. Membuat, mengimpor, dan menghapus cadangan/data.

### 2.4 Use Case 1: Mengatur Profil dan Target

| Bagian | Isi |
|---|---|
| Aktor | Pengguna |
| Prasyarat | Aplikasi terbuka |
| Hasil | Target kalori dan makro tersimpan di browser |

Alur utama:

1. Pengguna mengisi jenis kelamin, usia, berat, tinggi, aktivitas, dan tujuan.
2. Sistem memvalidasi dan menjepit nilai ke rentang yang wajar.
3. Sistem menghitung BMR, TDEE, target kalori, protein, lemak, dan
   karbohidrat.
4. Target ditampilkan pada Beranda dan dipakai dalam ringkasan serta laporan.

### 2.5 Use Case 2: Mencatat Makanan

| Bagian | Isi |
|---|---|
| Aktor | Pengguna |
| Prasyarat | Tanggal dan waktu makan dipilih |
| Hasil | Makanan, porsi, nutrisi, dan foto tersimpan |

Alur utama:

1. Pengguna memilih Sarapan, Makan Siang, Makan Malam, atau Camilan.
2. Pengguna mengambil foto dengan kamera atau mengunggah foto.
3. Sistem mengompresi foto dan menampilkan metadata penghematan.
4. Pengguna memilih menu dari Saran, Daftar Makanan, atau Manual.
5. Pengguna mengatur jumlah, satuan, dan pilihan gula bila tersedia.
6. Sistem menghitung kalori dan makro.
7. Pengguna menyimpan catatan; foto terkompresi dikaitkan dengan sesi makan.

Foto adalah syarat alur saat ini. Nama makanan tidak dikenali otomatis dari
foto, sehingga pengguna tetap bertanggung jawab memilih menu yang benar.

### 2.6 Use Case 3: Melihat Laporan dan Membuat Struk

Pengguna memilih periode 7, 14, atau 30 hari untuk melihat total dan rata-rata
kalori, makro, air, serta olahraga. Laporan dapat diekspor ke CSV atau dicetak
sebagai PDF.

Untuk struk, pengguna membuka waktu makan yang sudah memiliki menu dan foto,
memilih item yang akan ditampilkan, memilih mode kompresi, lalu mengunduh,
membagikan, atau mencetak struk.

### 2.7 Data yang Disimpan

Data utama disimpan pada kunci `piringku:v3` dengan skema versi 4. Foto
disimpan terpisah pada `piringku:photos:v3`.

Data utama meliputi profil, catatan makanan, air, olahraga, kebiasaan,
pengingat, pengaturan, pencapaian, tema, dan statistik kompresi. Piringku
tidak meminta nama, email, nomor telepon, atau lokasi.

## BAB 3 JUSTIFIKASI TEKNIS

### 3.1 Kenapa Memakai HTML, CSS, dan JavaScript Murni

Stack murni dipilih agar aplikasi ringan, mudah didistribusikan sebagai situs
statis, dan dapat dibuka tanpa proses build. Tidak ada framework, pustaka
eksternal, CDN, atau API luar. Keputusan ini juga mengurangi ketergantungan
pada layanan pihak ketiga dan membuat seluruh perhitungan dapat ditelusuri di
kode sumber.

Konsekuensinya, pengelolaan state, sanitasi, migrasi, dan tampilan harus
ditulis sendiri. File JavaScript dipecah menurut tanggung jawab agar tetap
dapat dirawat.

### 3.2 Kenapa Data Disimpan di Browser

Catatan makanan adalah data pribadi. Penyimpanan lokal membuat Piringku dapat
dipakai tanpa akun dan tanpa mengirim catatan ke server. Cara ini sesuai
dengan tujuan awal untuk menghindari iklan, langganan, dan pengiriman data.

Keterbatasannya adalah data tidak tersinkron antarperangkat, dapat hilang bila
penyimpanan browser dihapus, dan `localStorage` biasa tidak terenkripsi.
Cadangan terenkripsi disediakan agar pengguna dapat menyimpan salinan di luar
browser dengan perlindungan kata sandi.

### 3.3 Kenapa Alur Foto dan Pilihan Menu

Proposal awal merencanakan input kalimat dan parser teks. Implementasi akhir
menggantinya dengan foto terlebih dahulu, lalu pilihan menu dari saran, daftar,
atau isian manual.

Alasan teknis yang dapat dilihat dari implementasi adalah:

- setiap menu dari database pasti memiliki nilai gizi;
- tidak ada kalimat ambigu yang ditebak parser;
- porsi dan pilihan gula dikonfirmasi langsung oleh pengguna;
- foto menjadi bukti visual sesi makan dan bahan struk;
- saran dari riwayat tetap mempercepat pencatatan makanan yang berulang.

Konsekuensinya, pengguna yang tidak memiliki foto tidak dapat menyimpan
catatan melalui alur saat ini. Piringku juga tidak mengklaim dapat mengenali
makanan dari foto.

### 3.4 Keterkaitan dengan Sistem Multimedia

Media utama Piringku adalah teks, angka, foto, grafik, dan struk digital.

| Aspek | Input | Proses | Output |
|---|---|---|---|
| Akuisisi | Profil, foto, pilihan menu, porsi, aktivitas | Validasi, kompresi, pencarian, saran | Catatan terstruktur |
| Pengolahan | Database makanan dan profil | Perhitungan nutrisi, BMR/TDEE, MET, agregasi | Kalori, makro, target, laporan |
| Visualisasi | Total harian dan riwayat | Pemetaan angka ke batang, lingkaran, grafik, dan kartu | Ringkasan yang terbaca sekilas |
| Kompresi | Foto dan kanvas struk | Resize, WebP/JPEG/PNG, pengukuran ukuran | Foto hemat ruang dan struk yang dapat dibagikan |
| Distribusi | Aset statis dan data lokal | HTTPS, cache Service Worker, ekspor file | Demo daring, offline, CSV, PDF, cadangan |
| Keamanan | Teks, file, dan kata sandi pengguna | Sanitasi, CSP, anti-XSS, AES-GCM | Data lokal dan cadangan terenkripsi |

## BAB 4 IMPLEMENTASI

### 4.1 Modul 1: Akuisisi dan Pengolahan

Database makanan di `js/data.js` berisi 265 entri dalam 8 kategori. Setiap
entri memiliki satuan rumah tangga, berat porsi, kalori, protein, karbohidrat,
lemak, alias, gula tambahan, dan kategori.

Pencarian di `js/nutrition.js` menormalisasi teks dan mengurutkan hasil
berdasarkan skor kecocokan nama/alias. Saran di `js/storage.js` memakai
riwayat pengguna, waktu makan, frekuensi, porsi terakhir, dan pilihan gula
terakhir.

Perhitungan nutrisi memakai faktor porsi dari satuan atau gram. Faktor
dibatasi 0,1–50. Pilihan sedikit gula dan tanpa gula mengurangi gula tambahan
serta kalori dan karbohidrat yang berasal dari gula tersebut.

Target harian memakai Mifflin–St Jeor, faktor aktivitas 1,2–1,725, dan
penyesuaian tujuan −500 sampai +500 kkal. Protein ditetapkan 1,8–2,2 g/kg
berat badan, lemak 25% target kalori, dan karbohidrat berasal dari sisa
kalori.

Database olahraga berisi 50 aktivitas bernama dengan nilai MET. Kalori
terbakar dihitung sebagai MET × berat badan × durasi dalam jam.

### 4.2 Modul 2: Kompresi

Foto makanan dikompresi dengan Canvas. Sisi terpanjang dibatasi menjadi
480, 720, atau 1.024 px sesuai preset, dengan mutu awal 0,60, 0,72, atau
0,82. Format yang tersedia adalah WebP, JPEG, dan PNG. Metadata ukuran asli,
ukuran hasil, format aktual, dan penghematan ditampilkan.

Foto terkompresi disimpan terpisah dengan anggaran sekitar 3 MB dan masa
simpan bawaan 30 hari. Berkas masukan di atas 25 MB ditolak.

Struk dapat diekspor sebagai PNG lossless, WebP mutu 90%, WebP mutu 75%, atau
JPEG mutu 50%. Ukuran setiap mode dihitung dari berkas yang benar-benar
dibuat. Struk memuat maksimal 6 foto unik dan item yang dipilih pengguna.

### 4.3 Modul 3: Distribusi

Piringku didistribusikan sebagai situs statis melalui Vercel. Kode sumber dan
dokumentasi berada di GitHub dan dikembangkan dengan branch, commit, serta
Pull Request.

Service Worker menyimpan aset aplikasi, memakai jaringan terlebih dahulu, dan
memakai cache sebagai cadangan saat offline. Service Worker juga menampilkan
notifikasi pengingat. Tanpa server push, pengingat tidak dapat dibangunkan
ketika seluruh tab sudah ditutup.

Pengguna dapat mendistribusikan hasil secara eksplisit melalui gambar struk,
CSV, PDF, dan cadangan JSON.

### 4.4 Modul 4: Keamanan

Keamanan Piringku meliputi:

- sanitasi profil, catatan, pengingat, pengaturan, dan data impor;
- teks pengguna ditampilkan dengan `textContent`;
- Content Security Policy pada `index.html`;
- tidak ada framework, CDN, font luar, atau API luar;
- izin kamera dan notifikasi melalui browser;
- foto dikompresi dan diberi masa simpan;
- ekspor/impor cadangan;
- cadangan terenkripsi AES-GCM 256-bit dengan PBKDF2-SHA256
  210.000 iterasi;
- penghapusan catatan, foto, dan seluruh data lokal.

### 4.5 Antarmuka

Antarmuka utama terdiri dari:

- **Beranda:** ringkasan target, kalori dimakan dan terbakar, grafik,
  komposisi makro, dan empat kartu waktu makan;
- **Kebiasaan & Aktivitas:** air, kebiasaan, olahraga, dan pengingat;
- **Laporan & Statistik:** laporan 7, 14, dan 30 hari serta ekspor.

Tema terang, gelap, dan mengikuti sistem tersedia. Modal dipakai untuk
mencatat makanan, mengatur profil, membuat struk, melihat streak/pencapaian,
dan mengelola keamanan data.

## BAB 5 PENGUJIAN

### 5.1 Tes Otomatis

Pengujian logika dijalankan dengan:

```bash
node tests/test_logic.js
```

Hasil pada 20 Desember 2026 adalah **131 passed, 0 failed**.

Tes mencakup pencarian, saran, perhitungan nutrisi, profil kosong, migrasi,
persistensi, data rusak, kompresi, struk, pengingat, laporan, streak,
pencapaian, dan cadangan terenkripsi.

### 5.2 Ringkasan terhadap Kriteria Proposal

| Kriteria proposal | Hasil implementasi | Status |
|---|---|---|
| Perhitungan nutrisi dibandingkan hitungan manual | Porsi satuan/gram dan pilihan gula teruji | Lulus pada kasus uji |
| Minimal 30 kalimat parser, minimal 90% terbaca | Parser diganti foto dan pilihan menu | Kriteria tidak lagi berlaku |
| Input ambigu tidak tersimpan tanpa konfirmasi | Pengguna memilih menu dan porsi sendiri | Lulus secara desain |
| Target dibandingkan hitungan manual | Rumus target dan profil kosong teruji | Lulus pada kasus uji |
| Ringkasan harian/mingguan | Laporan 7, 14, dan 30 hari teruji | Lulus pada data uji |
| Persistensi dan data rusak | Data rusak, migrasi, dan penyimpanan terblokir teruji | Lulus |
| Keamanan input HTML/skrip | Teks pengguna memakai `textContent` | Lulus dari pemeriksaan kode |
| Streak dan checklist | Streak, milestone, pencapaian, air, dan kebiasaan teruji | Lulus pada kasus uji |
| Responsivitas 360/768/1.366 px di Chrome/Firefox | Belum ada pengujian manual terdokumentasi | Belum diuji |
| Database terkurasi TKPI | 265 entri, tetapi masih perkiraan | Belum selesai |

### 5.3 Pemeriksaan Demo dan Aset

Demo daring dapat diakses dan berjudul “Piringku – Pelacak Kalori & Makro
Harian”. Tangkapan layar landing page menunjukkan Beranda dengan ringkasan
target, grafik, dan empat kartu waktu makan.

Delapan belas aset utama berukuran 443.757 byte. Jumlah ukuran gzip per file
adalah 130.982 byte. Pemeriksaan kode tidak menemukan skrip atau stylesheet
eksternal dan tidak menemukan `XMLHttpRequest`.

### 5.4 Perbedaan dengan Proposal

| Proposal | Implementasi akhir | Penjelasan |
|---|---|---|
| Judul menekankan input teks | Pencatatan memakai foto dan pilihan menu | Parser kalimat dihapus agar menu dan porsi tidak ditebak |
| Database prototipe 34 entri | Database 265 entri | Cakupan makanan diperluas |
| Nilai gizi akan diverifikasi ke TKPI | Nilai masih ditandai perkiraan | Verifikasi per entri belum selesai |
| Tiga file statis | 14 file JavaScript, CSS, HTML, ikon, dan Service Worker | Kode dipecah menurut modul |
| Rencana GitHub Pages | Demo di Vercel, kode di GitHub | Hosting statis tetap dipakai, penyedianya berbeda |
| Ekspor/impor pengembangan lanjutan | Ekspor/impor dan cadangan terenkripsi tersedia | Fitur lanjutan berhasil dimasukkan |
| Offline penuh pengembangan lanjutan | Cache Service Worker tersedia | Pengingat tetap terbatas tanpa server push |
| Ringkasan mingguan | Laporan 7, 14, dan 30 hari | Periode laporan diperluas |
| Fokus pencatatan makanan | Ditambah foto, struk, olahraga, pengingat, streak, dan pencapaian | Fitur pendukung diperluas |
| Font lokal dan CSP direncanakan | Tidak ada font/CDN luar dan CSP terpasang | Rencana keamanan diterapkan |

## BAB 6 BATASAN DAN PENUTUP

### 6.1 Batasan yang Diketahui

1. Nilai gizi 265 entri masih perkiraan dan belum diverifikasi satu per satu
   ke TKPI.
2. Hidangan campuran dapat berbeda menurut resep, bahan, dan porsi.
3. Target BMR/TDEE dan makro adalah estimasi, bukan saran medis.
4. Nama makanan tidak dikenali otomatis dari foto.
5. Pencatatan mewajibkan foto.
6. Data lokal tidak tersinkron antarperangkat dan dapat hilang bila
   penyimpanan browser dihapus tanpa cadangan.
7. `localStorage` biasa tidak terenkripsi.
8. Pengingat tidak dapat dibangunkan saat seluruh tab ditutup karena tidak ada
   server push.
9. Kamera langsung dan enkripsi membutuhkan HTTPS atau `localhost`.
10. Pengujian manual lintas perangkat, browser, pembaca layar, dan pengguna
    sasaran belum terdokumentasi.

### 6.2 Kesimpulan

Piringku berhasil dibuat sebagai aplikasi web statis untuk mencatat makanan,
memantau kalori dan makronutrien, mengelola kebiasaan serta aktivitas, dan
membaca laporan berkala. Aplikasi memakai database lokal 265 makanan/minuman,
saran dari riwayat, perhitungan target Mifflin–St Jeor, kompresi foto dan
struk, penyimpanan lokal, cache offline, serta cadangan terenkripsi.

Perubahan terpenting dari proposal adalah penggantian input kalimat/parser
dengan alur foto dan pilihan menu. Perubahan ini menghilangkan tebakan parser,
tetapi membuat foto menjadi syarat pencatatan dan tetap mengharuskan pengguna
memilih menu sendiri.

Pengujian logika otomatis menghasilkan 131 tes lulus dan 0 gagal. Hasil
tersebut mendukung kebenaran logika yang tercakup, tetapi belum membuktikan
ketepatan nilai gizi, kemudahan penggunaan, atau keandalan kamera dan
notifikasi pada semua perangkat.

### 6.3 Saran

Pengembangan berikutnya sebaiknya diprioritaskan sebagai berikut:

1. Memverifikasi database nutrisi ke TKPI dan mencatat sumber setiap entri.
2. Menguji aplikasi pada ponsel dan browser yang berbeda secara
   terdokumentasi.
3. Melakukan uji pengguna untuk mengukur waktu pencatatan dan kepatuhan.
4. Menilai apakah syarat foto perlu dilonggarkan untuk makanan yang tidak
   sempat difoto.
5. Mempertimbangkan sinkronisasi akun dan server push hanya bila kebutuhan
   pengguna membuktikan manfaatnya lebih besar daripada risiko privasi dan
   kompleksitas server.

## DAFTAR PUSTAKA

Dugas, K., Giroux, M.-A., Guerroudj, A., Leger, J., Rouhafzay, A.,
Rouhafzay, G., & Jbilou, J. (2026). Calorie-counting apps for monitoring and
managing calorie intake in adults living with weight-related chronic diseases:
Decade-long scoping review (2013–2024). *JMIR mHealth and uHealth*, *14*(1),
e64139. https://doi.org/10.2196/64139

FitNow, Inc. (2026). *Lose It! – Calorie Counter* (Versi 18.5.801) [Aplikasi
seluler]. App Store. https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629

Kementerian Kesehatan Republik Indonesia. (2017). *Tabel komposisi pangan
Indonesia*. Direktorat Jenderal Kesehatan Masyarakat.
https://repository.kemkes.go.id/book/777

MDN Web Docs. (n.d.-a). *Content Security Policy (CSP)*. Mozilla.
https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP

MDN Web Docs. (n.d.-b). *Web Storage API*. Mozilla.
https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API

Mifflin, M. D., St Jeor, S. T., Hill, L. A., Scott, B. J., Daugherty, S. A., &
Koh, Y. O. (1990). A new predictive equation for resting energy expenditure in
healthy individuals. *The American Journal of Clinical Nutrition*, *51*(2),
241–247. https://doi.org/10.1093/ajcn/51.2.241

Moyer, L., & Koch, M. (2024, 24 Januari). *Our guide to food-tracking apps*.
Center for Science in the Public Interest.
https://www.cspi.org/article/our-guide-food-trackingapps

O'Neill, J. E. R., Corish, C. A., & Horner, K. (2023). Accuracy of resting
metabolic rate prediction equations in athletes: A systematic review with
meta-analysis. *Sports Medicine*, *53*, 2373–2398.
https://doi.org/10.1007/s40279-023-01896-z

OWASP Foundation. (n.d.). *Cross site scripting prevention cheat sheet*.
OWASP Cheat Sheet Series.
https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html

Pujia, C., Ferro, Y., Mazza, E., Maurotti, S., Montalcini, T., & Pujia, A.
(2025). The role of mobile apps in obesity management: Systematic review and
meta-analysis. *Journal of Medical Internet Research*, *27*, e66887.
https://doi.org/10.2196/66887

Van der Haar, S., Raaijmakers, I., Verain, M. C. D., & Meijboom, S. (2023).
Incorporating consumers' needs in nutrition apps to promote and maintain use:
Mixed methods study. *JMIR mHealth and uHealth*, *11*(1), e39515.
https://doi.org/10.2196/39515

## LAMPIRAN

### Lampiran 1. Cara Menjalankan

Demo daring:

```text
https://piring-ku.vercel.app/
```

Menjalankan lokal dengan server statis:

```bash
python3 -m http.server 8000
```

Lalu buka:

```text
http://localhost:8000
```

Pengujian logika:

```bash
node tests/test_logic.js
```

### Lampiran 2. Panduan Demo

1. Buka demo dan tunjukkan keadaan awal Beranda.
2. Isi profil dan tujuan, lalu tunjukkan target kalori dan makro.
3. Pilih waktu makan dan unggah atau ambil foto makanan.
4. Tunjukkan metadata kompresi foto.
5. Pilih menu dari Saran atau Daftar Makanan dan atur porsinya.
6. Simpan catatan dan tunjukkan perubahan ringkasan harian.
7. Buka Kebiasaan & Aktivitas untuk menunjukkan air, kebiasaan, olahraga, dan
   pengingat.
8. Buat struk dan bandingkan mode PNG, WebP, dan JPEG.
9. Buka Laporan & Statistik, pilih periode, lalu ekspor CSV atau PDF.
10. Tunjukkan ekspor cadangan terenkripsi dan penjelasan privasi lokal.
