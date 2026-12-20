# Progres Piringku — Kelompok 7

Per 20 Desember 2026. Aplikasi Piringku sudah berjalan sebagai situs statis,
kode sumbernya sudah masuk ke GitHub, dan demo dapat dibuka di
https://piring-ku.vercel.app/. Seluruh proses pencatatan dan penyimpanan
terjadi di browser pengguna; tidak ada server aplikasi, akun, framework,
pustaka eksternal, CDN, atau API luar.

Dokumen ini membedakan fitur yang sudah ada di kode dari pekerjaan yang masih
membutuhkan pengujian atau verifikasi tambahan. Persentase penyelesaian tidak
diklaim sebagai angka tunggal karena nilai gizi database dan pengujian manual
lintas perangkat belum selesai diverifikasi.

## Yang sudah berjalan

### 1. Profil dan target harian

- Aplikasi pertama kali dibuka dalam keadaan kosong, tanpa profil contoh.
- Pengguna mengisi jenis kelamin, usia, berat, tinggi, aktivitas, dan tujuan.
- BMR dihitung dengan persamaan Mifflin–St Jeor.
- TDEE dan target kalori dihitung dari faktor aktivitas serta penyesuaian
  tujuan.
- Target protein, karbohidrat, dan lemak ditampilkan bersama sisa kalori.

### 2. Pencatatan makanan berbasis foto

- Empat waktu makan tersedia: Sarapan, Makan Siang, Makan Malam, dan Camilan.
- Pengguna wajib mengambil atau mengunggah foto sebelum memilih menu.
- Foto dapat diambil dengan kamera pada HTTPS/`localhost` atau diunggah dari
  galeri/file.
- Setelah foto tersedia, pengguna memilih menu dari Saran, Daftar Makanan,
  atau isian Manual.
- Jumlah dapat diatur dalam satuan rumah tangga atau gram.
- Makanan bergula dapat dicatat dengan gula normal, sedikit gula, atau tanpa
  gula.
- Nama makanan tidak dikenali otomatis dari foto; pengguna tetap menentukan
  menu dan porsinya sendiri.

### 3. Database dan saran otomatis

- Database lokal berisi 265 makanan/minuman dalam 8 kategori.
- Pencarian memakai nama dan alias, dengan filter kategori.
- Saran disusun dari riwayat pengguna, terutama makanan yang sering dicatat
  pada waktu makan yang sama.
- Porsi dan pilihan gula terakhir diingat untuk mempercepat pencatatan ulang.
- Nilai gizi masih berstatus perkiraan dan belum diverifikasi per entri ke
  TKPI.

### 4. Kompresi foto dan struk

- Foto dikompresi di browser dengan preset Hemat ruang, Seimbang, dan
  Utamakan kejelasan.
- Format foto yang dapat dipilih adalah WebP, JPEG, dan PNG.
- Ukuran sebelum dan sesudah kompresi serta persentase penghematan
  ditampilkan.
- Foto terkompresi disimpan terpisah dengan anggaran sekitar 3 MB dan masa
  simpan yang dapat diatur.
- Struk dibuat per waktu makan dengan desain berbeda untuk empat waktu makan.
- Item struk dapat dipilih; maksimal 6 foto unik ditampilkan.
- Struk dapat diekspor sebagai PNG lossless, WebP mutu 90%, WebP mutu 75%,
  atau JPEG mutu 50%, lalu diunduh, dibagikan, atau dicetak.

### 5. Kebiasaan, aktivitas, dan pengingat

- Target air bawaan adalah 2.000 ml.
- Lima kebiasaan bawaan tersedia dan dapat ditandai selesai.
- Database olahraga berisi 50 aktivitas bernama dengan nilai MET dan satu
  entri cadangan.
- Kalori terbakar dihitung dari MET, berat badan, dan durasi.
- Enam pengingat bawaan tersedia untuk makan dan minum.
- Pengingat dapat ditambah, diubah, dinonaktifkan, dan dijadwalkan per hari.
- Streak, milestone, dan 11 pencapaian membantu pengguna melihat konsistensi.

### 6. Laporan dan distribusi data

- Laporan tersedia untuk periode 7, 14, dan 30 hari.
- Laporan merangkum kalori, protein, karbohidrat, lemak, air, menit olahraga,
  dan kalori terbakar.
- Rata-rata dihitung dari hari yang memiliki catatan.
- Laporan dapat diekspor ke CSV atau dicetak/disimpan sebagai PDF.
- Data dapat diekspor dan diimpor kembali sebagai JSON.
- Cadangan dapat dienkripsi dengan AES-GCM 256-bit dan kata sandi pengguna.

### 7. Keamanan, privasi, dan offline

- Data catatan dan foto disimpan di `localStorage` perangkat pengguna.
- Tidak ada akun, iklan, pelacak pihak ketiga, atau API luar.
- Content Security Policy membatasi koneksi halaman.
- Teks pengguna ditampilkan dengan `textContent` untuk mencegah XSS.
- Data hasil impor dan data lama disanitasi sebelum dipakai.
- Service Worker menyimpan aset agar aplikasi dapat dibuka offline setelah
  kunjungan pertama pada konteks aman.
- Pengguna dapat menghapus catatan, foto, atau seluruh data lokal.

## Hasil uji

Rincian lengkap dan batasan pengujian ada di [HASIL_UJI.md](HASIL_UJI.md).

| Area | Hasil |
|---|---|
| Pengujian logika otomatis | 131 lulus, 0 gagal |
| Pencarian dan saran | Nama/alias, kategori, riwayat, porsi terakhir, dan pilihan gula teruji |
| Perhitungan nutrisi | Porsi satuan, gram, sedikit gula, dan tanpa gula teruji |
| Persistensi dan migrasi | Data rusak, penyimpanan terblokir, migrasi lama, dan penghapusan API key lama teruji |
| Kompresi | Pembatasan dimensi, metadata ukuran, dan format aktual teruji pada tingkat logika |
| Struk | Isi per waktu makan, pilihan item, maksimal 6 foto, dan empat mode ekspor teruji |
| Pengingat | Enam pengingat bawaan, deduplikasi, dan status selesai teruji |
| Laporan | Total, rata-rata hari bercatatan, air, dan olahraga teruji |
| Keamanan cadangan | Enkripsi AES-GCM, kata sandi salah, dan berkas yang diubah teruji |
| Demo daring | Halaman demo dapat diakses dan berjudul “Piringku – Pelacak Kalori & Makro Harian” |

Pengujian otomatis tersebut tidak menggantikan pengujian manual kamera,
notifikasi, dan tampilan pada perangkat fisik.

## Status per modul

| Modul | Status | Keterangan |
|---|---|---|
| Akuisisi & Pengolahan | Berjalan | Profil, foto, pilihan menu, pencarian, saran, target, nutrisi, kebiasaan, dan olahraga |
| Kompresi | Berjalan | Kompresi foto, metadata penghematan, dan empat mode ekspor struk |
| Distribusi | Berjalan | Situs statis HTTPS, cache offline, unduhan struk, CSV, PDF, ekspor/impor |
| Keamanan | Berjalan | CSP, anti-XSS, sanitasi, privasi lokal, cadangan terenkripsi, penghapusan data |
| Antarmuka | Berjalan | Beranda, Kebiasaan & Aktivitas, Laporan & Statistik, tema terang/gelap/sistem |
| Dokumentasi | Berjalan | README, SPEC, ROADMAP, PROGRES, HASIL_UJI, LAPORAN_AKHIR, dan proposal |
| Verifikasi data gizi | Belum selesai | 265 entri masih perkiraan dan belum dicocokkan satu per satu ke TKPI |
| Uji lintas perangkat | Belum terdokumentasi | Kamera, notifikasi, dan responsivitas perlu diuji pada perangkat/browser nyata |

## Yang tersisa di luar kode

- Memverifikasi nilai gizi dan berat porsi ke TKPI atau sumber resmi lain.
- Menguji kamera, notifikasi, dan tampilan pada ponsel serta browser yang
  berbeda secara terdokumentasi.
- Menguji kemudahan dan kecepatan pencatatan kepada pengguna sasaran.
- Menyelesaikan naskah presentasi dan video demo final.
- Menentukan apakah pengembangan lanjutan seperti sinkronisasi akun, server
  push, barcode, atau pengenalan foto otomatis akan dikerjakan setelah tugas
  besar selesai.
