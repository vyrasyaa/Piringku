# Spesifikasi Teknis Piringku

Dokumen ini menjelaskan implementasi Piringku yang ada di repository ini, bukan
rencana awalnya saja. Acuan awalnya adalah
[Proposal_Kelompok7_Piringku.pdf](Proposal_Kelompok7_Piringku.pdf). Bila isi
proposal dan kode berbeda, yang dicatat di sini adalah perilaku kode saat ini;
perbedaannya dirangkum di [LAPORAN_AKHIR.md](LAPORAN_AKHIR.md).

- **Proyek:** Piringku — Aplikasi Web Pelacak Kalori dan Makronutrien Harian
- **Kelompok:** Kelompok 7
- **Anggota:** Vyra Syabina, Dhya Maulinda, Amanda Nabila Kirania, dan Dhea
  Muthiananda Azzahra
- **Demo:** https://piring-ku.vercel.app/
- **Repository:** https://github.com/vyrasyaa/Piringku
- **Teknologi:** HTML, CSS, dan JavaScript murni; tanpa framework, pustaka
  eksternal, CDN, server aplikasi, atau API luar

## Alur pengguna

1. Pengguna membuka Piringku. Pada kunjungan pertama profil masih kosong dan
   belum ada data contoh, sehingga target belum ditampilkan sebelum profil
   disimpan.
2. Pengguna mengisi jenis kelamin, usia, berat badan, tinggi badan, tingkat
   aktivitas, dan tujuan. Piringku menghitung BMR, TDEE, target kalori, serta
   target protein, karbohidrat, dan lemak.
3. Pengguna memilih tanggal dan waktu makan: Sarapan, Makan Siang, Makan
   Malam, atau Camilan.
4. Pencatatan makanan memakai alur **foto terlebih dahulu**. Pengguna mengambil
   foto dengan kamera atau mengunggah foto dari galeri/file. Selama foto belum
   tersedia, mode Saran, Daftar, dan Manual serta tombol simpan terkunci.
5. Foto dikompresi di browser. Pengguna kemudian memilih makanan sendiri dari
   saran otomatis, daftar makanan, atau isian manual. Piringku tidak memakai
   pengenalan gambar berbasis AI/ML; foto tidak menentukan nama makanan secara
   otomatis.
6. Pengguna mengonfirmasi jumlah dan satuan porsi. Untuk makanan tertentu,
   pilihan gula dapat diubah menjadi gula normal, sedikit gula, atau tanpa
   gula.
7. Catatan dan foto terkompresi disimpan di `localStorage`. Ringkasan harian,
   batang makro, grafik, kebiasaan, aktivitas, streak, dan pencapaian
   diperbarui dari data lokal tersebut.
8. Pengguna dapat membuat struk per waktu makan, melihat laporan 7, 14, atau
   30 hari, mengekspor laporan ke CSV atau PDF melalui dialog cetak, serta
   membuat cadangan data biasa atau terenkripsi.

## Modul 1: Akuisisi dan Pengolahan

### Akuisisi

Masukan Piringku terdiri dari:

- profil dan tujuan pengguna;
- foto makanan dari kamera (`getUserMedia`) atau file gambar;
- pilihan makanan dari database lokal;
- isian manual untuk makanan yang tidak ada di database;
- jumlah dan satuan porsi;
- catatan air, kebiasaan, dan olahraga;
- pengaturan pengingat, tema, foto, dan notifikasi.

Kamera langsung hanya tersedia pada konteks aman, yaitu HTTPS atau
`http://localhost`. Bila halaman dibuka dari `file://`, pengguna tetap dapat
mengunggah foto dari file, tetapi kamera langsung dan sebagian fitur yang
membutuhkan konteks aman tidak tersedia.

### Database makanan

Database lokal di `js/data.js` berisi **265 entri makanan dan minuman** dalam
8 kategori:

| Kategori | Jumlah entri |
|---|---:|
| Nasi & karbohidrat | 25 |
| Lauk hewani | 40 |
| Lauk nabati | 15 |
| Sayur & kuah | 22 |
| Hidangan campuran | 48 |
| Buah | 20 |
| Minuman | 25 |
| Camilan | 70 |

Setiap entri menyimpan nama, satuan rumah tangga, berat satu porsi dalam gram,
kalori, protein, karbohidrat, lemak, kata kunci/alias, gula tambahan, dan
kategori. Nilai gizi tersebut adalah **perkiraan** (`src: 'est'` di kode) dan
belum diverifikasi satu per satu ke Tabel Komposisi Pangan Indonesia (TKPI).
Hidangan campuran dapat meleset sekitar 20–30%, seperti dicatat di `js/data.js`.

### Pencarian dan saran

Pencarian di `js/nutrition.js` menormalisasi huruf dan tanda baca, lalu memberi
skor berdasarkan kecocokan nama dan alias. Hasil diurutkan dari skor tertinggi.
Contohnya, pencarian `rend` menemukan Rendang sapi, sedangkan salah ketik
`rendng` tidak menghasilkan item; perilaku ini tercakup dalam pengujian logika.

Saran otomatis di `js/storage.js` disusun dari riwayat pengguna. Makanan yang
sering dicatat pada waktu makan yang sama diberi prioritas, porsi serta pilihan
gula terakhir diingat, dan catatan dari tanggal setelah tanggal acuan tidak
dipakai. Bila riwayat belum ada, Piringku memakai daftar awal per waktu makan.

### Perhitungan porsi dan nutrisi

Untuk pilihan dari database:

```text
faktor porsi = jumlah satuan
atau
faktor porsi = jumlah gram / berat satu porsi
```

Faktor dibatasi pada rentang 0,1–50. Kalori dan makro dihitung dengan
mengalikan nilai per porsi dengan faktor tersebut. Bila pengguna memilih
sedikit gula atau tanpa gula, gula tambahan dikurangi sebagian atau seluruhnya;
kalori berkurang 4 kkal untuk setiap gram gula yang dihilangkan dan
karbohidrat berkurang sebesar gram gula tersebut.

### Target harian

Target dihitung di `calcTargets()` pada `js/nutrition.js` dengan persamaan
Mifflin–St Jeor:

```text
BMR laki-laki   = 10 × berat + 6,25 × tinggi − 5 × usia + 5
BMR perempuan   = 10 × berat + 6,25 × tinggi − 5 × usia − 161
TDEE            = BMR × faktor aktivitas
target kalori   = TDEE + penyesuaian tujuan
```

Faktor aktivitas yang tersedia adalah 1,2; 1,375; 1,55; dan 1,725.
Penyesuaian tujuan adalah −500, −250, 0, +250, atau +500 kkal. Target kalori
tidak diturunkan di bawah 1.200 kkal untuk perempuan dan 1.500 kkal untuk
laki-laki. Lemak ditetapkan 25% target kalori. Protein ditetapkan
1,8–2,2 gram per kilogram berat badan sesuai tujuan, dengan pembatas agar
protein dan lemak tidak membuat karbohidrat negatif. Sisa kalori menjadi
target karbohidrat.

Angka tersebut adalah estimasi untuk pencatatan pola makan, bukan saran medis
atau pengganti pendampingan tenaga kesehatan.

### Aktivitas dan kebiasaan

Database olahraga berisi 50 aktivitas bernama dan satu entri cadangan
“Olahraga lain”. Estimasi kalori olahraga memakai nilai MET:

```text
kalori terbakar = MET × berat badan (kg) × durasi (jam)
```

Durasi dibatasi maksimal 300 menit dalam perhitungan. Piringku juga mencatat
air minum dengan target bawaan 2.000 ml, lima kebiasaan bawaan, streak, dan
11 pencapaian.

## Modul 2: Kompresi

Kompresi adalah bagian multimedia yang paling eksplisit di Piringku.

### Kompresi foto makanan

Foto diproses di `js/media.js` dengan Canvas:

1. Berkas gambar dibaca dan dimensinya diperiksa.
2. Sisi terpanjang dibatasi sesuai preset.
3. Gambar digambar ulang ke Canvas dengan rasio aspek yang dipertahankan.
4. Hasil dicoba sebagai WebP, JPEG, atau PNG sesuai pilihan pengguna.
5. Bila hasil kompresi tidak lebih kecil dari berkas asal, berkas asal dapat
   dipertahankan agar kualitas tidak turun tanpa penghematan ruang.
6. Metadata ukuran asli, ukuran hasil, format aktual, dan persentase
   penghematan ditampilkan kepada pengguna.

Preset foto yang tersedia:

| Preset | Sisi terpanjang | Mutu awal |
|---|---:|---:|
| Hemat ruang | 480 px | 0,60 |
| Seimbang | 720 px | 0,72 |
| Utamakan kejelasan | 1.024 px | 0,82 |

Berkas masukan di atas 25 MB ditolak. Seluruh foto terkompresi memakai anggaran
penyimpanan sekitar 3.000.000 byte di `localStorage`. Foto lama dapat dihapus
berdasarkan masa simpan yang dipilih pengguna; nilai bawaannya 30 hari.

### Kompresi struk

Struk digambar di Canvas dan dapat diekspor dalam empat mode:

| Mode | Format | Mutu |
|---|---|---:|
| Tanpa kompresi | PNG | lossless |
| Jelas | WebP | 0,90 |
| Seimbang | WebP | 0,75 |
| Hemat | JPEG | 0,50 |

Ukuran yang ditampilkan berasal dari berkas yang benar-benar dibuat di browser,
bukan hanya perkiraan. Struk dapat memuat maksimal 6 foto unik dalam grid 1:1,
serta daftar menu yang dipilih pengguna. Struk dapat diunduh, dibagikan bila
browser mendukung Web Share API untuk file, atau dicetak/disimpan sebagai PDF
melalui dialog cetak.

### Ukuran aset aplikasi

Pada pemeriksaan 20 Desember 2026, 18 aset utama aplikasi berukuran
443.757 byte sebelum kompresi transfer. Jumlah ukuran gzip masing-masing aset
adalah 130.982 byte. Angka ini adalah pengukuran file lokal; ukuran transfer
sebenarnya dapat berbeda menurut pengaturan hosting.

## Modul 3: Distribusi

Piringku didistribusikan sebagai situs statis melalui HTTPS pada
https://piring-ku.vercel.app/. Kode sumber dan dokumentasi berada di GitHub.
Tidak ada server aplikasi yang menerima catatan makanan pengguna.

Service Worker di `sw.js`:

- menyimpan aset aplikasi ke cache;
- memakai jaringan terlebih dahulu, lalu cache sebagai cadangan;
- membantu aplikasi tetap terbuka saat offline setelah aset tersimpan;
- menampilkan notifikasi pengingat dan membuka kembali tab Piringku saat
  notifikasi diketuk.

Service Worker tidak dapat membangunkan pengingat ketika seluruh tab Piringku
sudah ditutup, karena tidak ada server push. Pengingat karena itu bergantung
pada halaman yang masih berjalan dan izin notifikasi browser.

Distribusi data oleh pengguna dilakukan secara eksplisit melalui:

- unduhan gambar struk;
- ekspor laporan CSV;
- cetak laporan atau struk ke PDF;
- ekspor cadangan JSON;
- ekspor cadangan terenkripsi;
- impor kembali cadangan.

## Modul 4: Keamanan dan Privasi

Keamanan diterapkan pada beberapa lapisan:

1. **Validasi dan sanitasi.** Profil, catatan, pengingat, pengaturan, dan data
   hasil impor dijepit ke rentang serta bentuk yang valid di `js/storage.js`.
2. **Anti-XSS.** Teks pengguna dibangun sebagai simpul teks melalui helper
   `h()` dan `textContent`. Satu-satunya pemakaian `innerHTML` di kode adalah
   untuk ikon SVG statis dari daftar ikon internal, bukan teks pengguna.
3. **Content Security Policy.** `index.html` memakai CSP, termasuk pembatasan
   koneksi ke asal yang sama, sehingga halaman tidak dirancang untuk mengirim
   data ke API luar.
4. **Tanpa akun dan tanpa API luar.** Catatan disimpan di browser pengguna.
   Piringku tidak meminta nama, email, nomor telepon, atau lokasi.
5. **Izin eksplisit.** Kamera dan notifikasi diminta melalui mekanisme izin
   browser.
6. **Minimalisasi foto.** Foto dikompresi, diberi anggaran penyimpanan, dan
   dapat kedaluwarsa otomatis.
7. **Cadangan terenkripsi.** Cadangan dapat dienkripsi dengan AES-GCM 256-bit.
   Kunci diturunkan dari kata sandi memakai PBKDF2-SHA256 sebanyak
   210.000 iterasi, salt acak 16 byte, dan IV acak 12 byte. Kata sandi salah
   atau berkas yang diubah akan gagal dibuka karena pemeriksaan integritas
   AES-GCM.
8. **Kendali penghapusan.** Pengguna dapat menghapus catatan dan foto, atau
   menghapus seluruh data Piringku dari browser.

Batasan privasi yang tetap ada: `localStorage` biasa tidak terenkripsi, data
tidak tersinkron antarperangkat, dan data dapat hilang bila penyimpanan browser
dihapus. Siapa pun yang memakai perangkat dan profil browser yang sama dapat
membuka data lokal tersebut.

## Struktur proyek

```text
Piringku/
├── index.html              # struktur halaman dan urutan muat skrip
├── style.css               # tampilan responsif, tema terang/gelap/sistem
├── favicon.svg
├── sw.js                   # cache offline dan notifikasi
├── js/
│   ├── theme-init.js       # tema awal sebelum halaman digambar
│   ├── data.js             # konstanta, database makanan dan olahraga
│   ├── utils.js            # helper DOM, angka, tanggal, ikon
│   ├── nutrition.js        # target, pencarian, perhitungan nutrisi
│   ├── storage.js          # state, sanitasi, migrasi, saran, streak dasar
│   ├── media.js            # kamera, unggah, kompresi, penyimpanan foto
│   ├── receipt.js          # pembuatan dan ekspor struk
│   ├── reminders.js        # pengingat makan dan minum
│   ├── report.js           # laporan 7/14/30 hari, CSV, cetak PDF
│   ├── security.js         # privasi, ekspor/impor, enkripsi cadangan
│   ├── streak.js           # streak, pencapaian, surat perayaan
│   ├── render.js           # tampilan Beranda, Kebiasaan, Laporan
│   ├── modals.js           # modal catat makanan dan modal lain
│   └── main.js             # inisialisasi dan penghubung antarmuka
├── tests/
│   └── test_logic.js       # 131 pengujian logika dengan Node.js
├── docs/
│   ├── SPEC.md
│   ├── ROADMAP.md
│   ├── PROGRES.md
│   ├── HASIL_UJI.md
│   ├── LAPORAN_AKHIR.md
│   ├── Proposal_Kelompok7_Piringku.pdf
│   ├── Buku_Panduan_Pengguna_Piringku_Kelompok7.pdf
│   └── Diagram_Alur_dan_Dokumentasi_Teknis_Piringku_Kelompok7.pdf
├── RESEARCH.md
└── README.md
```

Seluruh file JavaScript dimuat sebagai skrip biasa, bukan modul, agar aplikasi
tetap dapat dibuka langsung dari `file://` untuk penggunaan dasar. Urutan muat
di `index.html` penting karena file-file tersebut berbagi scope global.

## Data yang disimpan

Data utama disimpan sebagai JSON pada kunci `piringku:v3` dengan skema state
versi 4. Isinya meliputi profil, status profil, catatan per tanggal, makanan
per waktu makan, air, olahraga, status kebiasaan, pengingat, pengaturan,
pencapaian, tema, dan statistik kompresi.

Foto disimpan terpisah pada kunci `piringku:photos:v3`. Pemisahan ini membuat
data catatan tetap kecil dan memungkinkan foto diberi anggaran serta masa
simpan sendiri.

Data lama dimigrasikan dan disanitasi saat dimuat. Pengaturan lama yang sudah
tidak dipakai, termasuk API key dari versi sebelumnya, dibuang dalam migrasi
v3 ke v4. Perilaku tersebut tercakup dalam pengujian logika.

## Kriteria pengujian

| Area | Kriteria |
|---|---|
| Pencarian makanan | Nama dan alias yang relevan ditemukan; kategori membatasi hasil |
| Saran otomatis | Riwayat waktu makan yang sama diprioritaskan; porsi terakhir diingat |
| Perhitungan nutrisi | Nilai per porsi dikalikan faktor satuan/gram dengan benar |
| Pilihan gula | Sedikit gula dan tanpa gula mengurangi kalori serta karbohidrat |
| Target | BMR, TDEE, target kalori, dan makro mengikuti rumus yang ditetapkan |
| Persistensi | Data tetap terbaca setelah dimuat ulang; data rusak tidak menimpa cadangan secara diam-diam |
| Migrasi | Data lama diubah ke skema baru dan pengaturan yang tidak dipakai dibuang |
| Kompresi foto | Dimensi dibatasi tanpa mengubah rasio aspek; metadata ukuran dan format benar |
| Struk | Isi mengikuti waktu makan dan item terpilih; maksimal 6 foto unik |
| Pengingat | Pengingat ganda dibuang; status makan/minum diperbarui dengan benar |
| Laporan | Total, rata-rata hari bercatatan, olahraga, dan air dihitung dengan benar |
| Streak dan pencapaian | Tanggal masa depan tidak dihitung; pencapaian tanpa data pendukung dibersihkan |
| Cadangan terenkripsi | Kata sandi benar membuka data; kata sandi salah dan berkas yang diubah ditolak |

Hasil pemeriksaan terhadap kriteria tersebut dicatat di
[HASIL_UJI.md](HASIL_UJI.md).
