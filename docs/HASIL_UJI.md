# Hasil Uji Piringku (Kelompok 7)

Pengujian dan pemeriksaan repository dilakukan pada 20 Desember 2026.
Dokumen ini hanya mencatat hasil yang benar-benar dijalankan atau dapat
dilihat dari kode. Pengujian manual yang belum dilakukan dinyatakan sebagai
belum diuji, bukan dianggap lulus.

Lingkungan pengujian otomatis: Node.js v24.22.1. Pengujian logika memuat modul
JavaScript Piringku di konteks `vm` tanpa browser, dengan `localStorage`
simulasi.

## 1. Ringkasan

Kriteria awal diambil dari Tabel 5 proposal, lalu disesuaikan dengan
implementasi akhir. Perubahan terbesar adalah input kalimat/parser diganti
menjadi alur foto terlebih dahulu, kemudian pengguna memilih menu dari saran,
daftar makanan, atau isian manual.

| Fitur | Kriteria | Hasil | Status |
|---|---|---|---|
| Pencarian makanan | Nama/alias relevan ditemukan dan kategori membatasi hasil | Pencarian `nasi` menempatkan makanan nasi di awal; filter kategori buah hanya mengembalikan buah; `rend` menemukan Rendang sapi | Lulus |
| Saran otomatis | Riwayat waktu makan yang sama diprioritaskan | Makanan sarapan yang paling sering dicatat berada di urutan pertama; porsi dan pilihan gula terakhir diingat | Lulus |
| Perhitungan nutrisi | Nilai per porsi dikalikan faktor jumlah | Nasi putih 2 piring = 526 kkal; 75 gram = 132 kkal; tanpa gula mengurangi kalori teh manis | Lulus |
| Target kalori dan makro | Mengikuti Mifflin–St Jeor, aktivitas, dan tujuan | Rumus dan pembatas target tercakup dalam pengujian logika; profil kosong tidak membuat rumus error | Lulus |
| Laporan | Total dan rata-rata sesuai data uji | Data uji menghasilkan total 3.000 kkal, air 2.500 ml, rata-rata 1.500 kkal per hari bercatatan, olahraga 30 menit/300 kkal | Lulus |
| Persistensi | Data tetap terbaca dan data rusak ditangani | JSON rusak dicadangkan; kegagalan cadangan tidak menimpa data rusak secara diam-diam; penyimpanan terblokir dilaporkan | Lulus |
| Migrasi data | Data lama diubah ke skema baru | State v1/v3 dimigrasikan ke v4; pengaturan lama dan API key lama dibuang | Lulus |
| Kompresi foto | Dimensi dibatasi dan metadata benar | Foto 4.000×3.000 pada batas 720 px menjadi 720×540; gambar kecil tidak diperbesar; format dan penghematan dihitung dari ukuran aktual | Lulus pada tingkat logika |
| Struk | Isi mengikuti waktu makan dan item terpilih | Struk makan siang hanya memuat item makan siang; pilihan item mengubah total; maksimal 6 foto unik | Lulus |
| Pengingat | Tidak ganda dan statusnya benar | Enam pengingat bawaan; duplikat dibuang; pengingat makan selesai setelah ada catatan; pengingat minum membutuhkan tanda | Lulus |
| Streak dan pencapaian | Tanggal masa depan tidak dihitung | Streak masa depan menghasilkan 0; pencapaian tanpa catatan pendukung dibersihkan; tersedia 11 pencapaian | Lulus |
| Cadangan terenkripsi | Hanya kata sandi benar yang membuka data | AES-GCM membuka data dengan kata sandi benar; kata sandi salah dan berkas yang diubah ditolak | Lulus |
| Keamanan input | Teks pengguna tidak dijalankan sebagai HTML | Kode memakai `textContent` untuk teks pengguna; `innerHTML` hanya untuk ikon SVG statis internal | Lulus dari pemeriksaan kode |
| Responsivitas | Tidak ada elemen terpotong pada 360, 768, dan 1.366 px di Chrome dan Firefox | Belum dilakukan sebagai pengujian manual terdokumentasi | Belum diuji |
| Kamera dan notifikasi perangkat nyata | Kamera dan pengingat bekerja pada perangkat pengguna | Logika izin dan Service Worker ada di kode, tetapi belum diuji terdokumentasi pada beberapa perangkat fisik | Belum diuji |
| Ketepatan nilai gizi | Nilai database sesuai sumber resmi | Database masih ditandai perkiraan (`est`) dan belum diverifikasi per entri ke TKPI | Belum selesai |

## 2. Cara mengulang

Dari folder utama repository:

```bash
node tests/test_logic.js
```

Hasil pada pemeriksaan ini:

```text
131 passed, 0 failed
```

Pengujian tersebut memuat modul berikut:

- inti: `data.js`, `utils.js`, `nutrition.js`, dan `storage.js`;
- tambahan: `media.js`, `receipt.js`, `reminders.js`, `report.js`,
  `security.js`, dan `streak.js`.

Modul tampilan `render.js`, `modals.js`, dan `main.js` tidak dijalankan penuh
dalam pengujian Node.js tersebut. Karena itu hasil 131 pengujian membuktikan
logika yang tercakup, tetapi tidak membuktikan seluruh interaksi visual di
browser.

## 3. Pencarian, saran, dan nutrisi

Pengujian memeriksa:

- parser kalimat lama sudah tidak ada;
- pencarian `nasi`, kategori buah, awalan `rend`, dan salah ketik `rendng`;
- perhitungan dua piring nasi putih dan 75 gram nasi putih;
- pengurangan kalori pada pilihan tanpa gula;
- semua makanan awal per waktu makan benar-benar ada di database;
- saran tanpa riwayat memakai daftar awal;
- saran dengan riwayat memprioritaskan makanan yang sering dicatat pada waktu
  makan yang sama;
- porsi terakhir dan pilihan gula terakhir diingat;
- catatan lama tanpa ID makanan tetap dapat dikenali dari nama;
- catatan setelah tanggal acuan tidak dipakai untuk saran;
- ID makanan tidak dikenal dibuang saat sanitasi dan jumlah ekstrem dijepit.

Database yang diperiksa berisi 265 entri: 25 karbohidrat, 40 lauk hewani,
15 lauk nabati, 22 sayur & kuah, 48 hidangan campuran, 20 buah, 25 minuman,
dan 70 camilan.

## 4. Profil, target, dan olahraga

Pengujian memeriksa:

- profil awal benar-benar kosong;
- target belum ditampilkan sebelum profil lengkap disimpan;
- rumus target tidak error ketika profil kosong;
- olahraga menghasilkan 0 kkal bila berat badan belum tersedia;
- target muncul setelah profil lengkap disimpan;
- kalori olahraga lari santai dihitung dari MET, berat, dan durasi;
- durasi olahraga dibatasi maksimal 300 menit dalam perhitungan.

Database olahraga berisi 50 aktivitas bernama dan satu entri “Olahraga lain”
untuk data lama atau aktivitas di luar daftar.

## 5. Persistensi, migrasi, dan data rusak

Pengujian memeriksa:

- migrasi data v1 dan v3 ke skema v4;
- penghapusan `customFoods` lama dari state;
- tema tidak valid dikembalikan ke tema sistem;
- olahraga lama diubah ke bentuk catatan olahraga baru;
- catatan berbentuk array atau sampah tidak membuat aplikasi error;
- target air dapat dinaikkan ke 2.000 ml dan dikembalikan ke nilai sebelumnya;
- streak mengabaikan tanggal masa depan;
- JSON rusak disimpan ke kunci cadangan;
- data rusak tidak ditimpa bila penyimpanan cadangan gagal;
- `localStorage` yang terblokir menghasilkan status khusus;
- peringatan kegagalan simpan muncul lagi setelah penyimpanan sempat berhasil;
- data contoh dari kunci lama dibuang dan aplikasi mulai kosong;
- API key dari pengaturan versi lama tidak tersisa setelah migrasi.

## 6. Kompresi foto dan struk

Pengujian logika memeriksa:

- `fitDimensions(4000, 3000, 720)` menghasilkan 720×540;
- gambar 300×200 tidak diperbesar;
- penghematan dari 5.000.000 menjadi 500.000 byte adalah 90%;
- format ukuran 2.453.667 byte ditampilkan sebagai 2,34 MB;
- label format mengikuti MIME aktual WebP, JPEG, atau PNG;
- metadata foto tersimpan memuat ukuran asli, ukuran hasil, format, dan
  persentase penghematan;
- struk tidak aktif bila belum ada menu;
- struk tidak aktif bila sesi makan tidak memiliki foto yang tersedia;
- struk aktif setelah foto tersedia;
- grid foto 1–6 foto mengikuti pola 1×1, 2×1, 2×2, 2×2, 2×3, dan 2×3;
- foto yang sama tidak dihitung ganda;
- struk menampilkan maksimal 6 foto unik;
- total struk mengikuti item yang dicentang;
- empat mode ekspor struk adalah PNG, WebP, WebP, dan JPEG dengan mutu lossy
  di antara 0 dan 1.

Pengujian ini belum mengukur kualitas visual hasil kompresi pada foto makanan
nyata dan belum membandingkan PSNR. Piringku memang tidak menampilkan PSNR;
yang ditampilkan kepada pengguna adalah ukuran berkas dan penghematan ruang.

## 7. Pengingat, laporan, streak, dan pencapaian

Pengujian memeriksa:

- enam pengingat bawaan: tiga makan dan tiga minum;
- tidak ada pengingat gerak dari versi lama;
- pengingat ganda berdasarkan ID, label, dan jam dibuang;
- pengingat manual dengan nama sama tetap dapat dibuat pengguna;
- bentrok label dan jam terdeteksi saat menambah atau mengubah pengingat;
- pengingat sarapan selesai otomatis setelah sarapan dicatat;
- pengingat minum belum selesai sebelum ditandai;
- laporan 7 hari menghasilkan total dan rata-rata yang benar;
- laporan tidak lagi memuat langkah kaki;
- hari terbaik dan jumlah hari bercatatan dihitung;
- tersedia 11 pencapaian;
- milestone streak adalah 3, 7, 14, dan 30 hari;
- surat perayaan berbeda untuk tujuh hari dalam seminggu;
- streak 7 hari memilih surat milestone yang sesuai.

## 8. Keamanan dan cadangan

Pengujian memeriksa cadangan terenkripsi secara langsung dengan Web Crypto:

- paket hasil enkripsi ditandai `AES-GCM-256` dan `PBKDF2-SHA256`;
- isi cadangan tidak terbaca sebagai teks biasa;
- kata sandi benar membuka kembali data;
- kata sandi salah ditolak;
- perubahan pada data terenkripsi terdeteksi oleh integritas AES-GCM.

Pemeriksaan kode juga menunjukkan:

- tidak ada skrip atau stylesheet dari alamat HTTP eksternal;
- tidak ada `XMLHttpRequest`;
- satu-satunya `fetch()` berada di Service Worker untuk mengambil aset dari
  asal yang sama;
- `innerHTML` hanya dipakai untuk ikon SVG statis internal;
- teks pengguna dibangun melalui `textContent`.

## 9. Ukuran aset

Pemeriksaan file pada 20 Desember 2026 menghasilkan:

| Pengukuran | Hasil |
|---|---:|
| Jumlah aset utama | 18 file |
| Ukuran mentah | 443.757 byte |
| Jumlah ukuran gzip per file | 130.982 byte |
| Rasio mentah terhadap gzip | 3,39 : 1 |
| Baris HTML/CSS/JavaScript utama | 7.357 baris |

Aset yang dihitung adalah `index.html`, `style.css`, `favicon.svg`, `sw.js`,
dan 14 file JavaScript di folder `js/`. Ukuran transfer sebenarnya bergantung
pada kompresi dan cache hosting.

## 10. Demo daring

Demo https://piring-ku.vercel.app/ dapat diakses pada saat pemeriksaan dan
memiliki judul “Piringku – Pelacak Kalori & Makro Harian”. Tangkapan layar
landing page yang diberikan kelompok juga menunjukkan halaman Beranda dengan
ringkasan target, grafik, dan empat kartu waktu makan dalam keadaan belum ada
catatan.

Pemeriksaan demo tersebut adalah pemeriksaan ketersediaan dan tampilan awal,
bukan pengujian fungsional lengkap di browser.

## 11. Batasan yang diketahui

**Data gizi**

- Nilai 265 makanan/minuman masih perkiraan dan belum diverifikasi per entri
  ke TKPI.
- Hidangan campuran dapat berbeda cukup besar menurut resep dan porsi.
- Target BMR/TDEE dan makro adalah estimasi, bukan saran medis.

**Foto**

- Nama makanan tidak dikenali otomatis dari foto.
- Pencatatan mewajibkan foto, sehingga pengguna yang tidak memiliki foto tidak
  dapat menyimpan catatan melalui alur saat ini.
- Foto terkompresi tetap memakai ruang `localStorage`; anggaran foto sekitar
  3 MB dan foto lama dapat terhapus menurut masa simpan.
- Kualitas visual kompresi pada berbagai foto nyata belum diukur dengan PSNR
  atau penilaian pengguna.

**Penyimpanan dan privasi**

- Data biasa di `localStorage` tidak terenkripsi.
- Data tidak tersinkron antarperangkat.
- Data hilang bila penyimpanan browser dihapus dan pengguna tidak memiliki
  cadangan.
- Cadangan JSON biasa tidak terenkripsi; pengguna harus memilih cadangan
  terenkripsi bila ingin melindungi berkasnya.

**Pengingat dan offline**

- Service Worker membantu cache dan notifikasi, tetapi tidak ada server push.
- Pengingat tidak dapat dibangunkan bila seluruh tab Piringku sudah ditutup.
- Kamera langsung dan enkripsi membutuhkan konteks aman.

**Pengujian yang belum dilakukan**

- Pengujian manual terdokumentasi pada lebar 360, 768, dan 1.366 px di Chrome
  dan Firefox.
- Pengujian kamera dan notifikasi pada beberapa perangkat fisik.
- Pengujian pembaca layar.
- Uji pengguna untuk kecepatan, kemudahan, dan kepatuhan pencatatan.
- Perbandingan langsung dengan aplikasi sejenis oleh pengguna yang sama.

## 12. Perbedaan dengan rencana pengujian proposal

| Rencana proposal | Implementasi/pengujian saat ini | Catatan |
|---|---|---|
| Minimal 30 kalimat uji parser | Parser kalimat dihapus | Diganti pengujian pencarian, saran, pilihan menu, dan porsi |
| Input ambigu tidak tersimpan tanpa konfirmasi | Pengguna memilih menu dan mengonfirmasi porsi setelah foto | Tidak ada item yang ditebak dari kalimat bebas |
| Database minimal 50 entri terkurasi TKPI | Database berisi 265 entri perkiraan | Jumlah melampaui rencana, tetapi verifikasi TKPI belum selesai |
| Ringkasan harian/mingguan | Laporan 7, 14, dan 30 hari | Cakupan laporan lebih panjang dari rencana awal |
| Ekspor/impor sebagai pengembangan lanjutan | Ekspor/impor dan cadangan terenkripsi sudah ada | Fitur lanjutan berhasil dimasukkan |
| Mode offline penuh sebagai pengembangan lanjutan | Cache Service Worker sudah ada | Pengingat tetap terbatas tanpa server push |
| Responsivitas Chrome dan Firefox | Belum diuji manual terdokumentasi | Tidak diklaim lulus |
