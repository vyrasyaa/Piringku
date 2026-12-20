# Roadmap Piringku

Roadmap ini disusun mengikuti checkpoint proposal Kelompok 7: proposal,
Sprint 1, Sprint 2, penyelesaian 90%, dan presentasi final. Tanda `[x]` berarti
fitur sudah ada di kode repository saat ini. Tanda `[ ]` berarti pekerjaan
belum selesai atau belum dapat dibuktikan dari repository dan pengujian yang
tersedia.

## Tahap 1 — Proposal dan prototipe awal

- [x] Menentukan masalah: pencatatan makanan manual memakan waktu, database
  aplikasi umum belum tentu sesuai dengan makanan sehari-hari Indonesia, dan
  sebagian analisis makro berada di fitur berbayar aplikasi pembanding.
- [x] Membandingkan Piringku dengan Lose It! berdasarkan sumber yang dicatat di
  proposal.
- [x] Menentukan pengguna sasaran: mahasiswa dan dewasa muda yang mengatur pola
  makan, kebugaran, atau komposisi tubuh tanpa kebutuhan diet klinis.
- [x] Membuat prototipe HTML, CSS, dan JavaScript murni.
- [x] Membuat database makanan lokal awal dan perhitungan target BMR/TDEE.
- [x] Membuat visualisasi sisa kalori, batang makro, diagram makro, dan grafik
  mingguan.
- [x] Menyimpan data di `localStorage`.
- [x] Menyusun proposal dan rencana pengujian.

Catatan: prototipe proposal memakai input kalimat dan parser teks. Arah itu
kemudian diganti pada implementasi akhir; lihat Tahap 3 dan perbedaan dengan
proposal di [LAPORAN_AKHIR.md](LAPORAN_AKHIR.md).

## Tahap 2 — Fondasi aplikasi akhir

- [x] Memecah JavaScript menjadi modul data, nutrisi, penyimpanan, media,
  struk, pengingat, laporan, keamanan, streak, render, modal, dan inisialisasi.
- [x] Memulai aplikasi dari keadaan kosong tanpa profil dan data contoh.
- [x] Menambahkan profil, lima pilihan tujuan, dan target kalori/makro.
- [x] Menambahkan empat waktu makan dan navigasi tanggal.
- [x] Memperluas database menjadi 265 makanan/minuman dalam 8 kategori.
- [x] Menambahkan pencarian nama/alias dan filter kategori.
- [x] Menambahkan saran otomatis dari riwayat dan porsi terakhir.
- [x] Menambahkan isian manual untuk makanan di luar database.
- [x] Menambahkan pilihan sedikit gula dan tanpa gula.
- [x] Menambahkan sanitasi, migrasi data lama, dan penanganan data rusak.
- [ ] Memverifikasi seluruh nilai gizi 265 entri ke TKPI atau sumber resmi
  lain dan mencatat sumbernya per entri.

## Tahap 3 — Foto, kompresi, dan struk

- [x] Mengganti input kalimat dengan alur foto terlebih dahulu.
- [x] Mengambil foto melalui kamera pada konteks aman.
- [x] Mengunggah foto dari galeri/file.
- [x] Mengompresi foto dengan preset Hemat ruang, Seimbang, dan Utamakan
  kejelasan.
- [x] Menyediakan pilihan format WebP, JPEG, dan PNG.
- [x] Menampilkan ukuran asli, ukuran hasil, format aktual, dan penghematan.
- [x] Menyimpan foto terkompresi terpisah dari data catatan dengan anggaran
  penyimpanan dan masa simpan.
- [x] Membuat struk berbeda untuk empat waktu makan.
- [x] Memungkinkan pemilihan item yang masuk struk.
- [x] Menampilkan maksimal 6 foto unik pada struk.
- [x] Mengekspor struk sebagai PNG lossless, WebP, atau JPEG.
- [x] Mengunduh, membagikan, dan mencetak struk/PDF dari browser.

## Tahap 4 — Kebiasaan, aktivitas, dan laporan

- [x] Menambahkan target air 2.000 ml dan pencatatan gelas 250 ml.
- [x] Menambahkan lima kebiasaan bawaan.
- [x] Menambahkan 50 aktivitas olahraga bernama dengan nilai MET.
- [x] Menghitung estimasi kalori terbakar dari MET, berat badan, dan durasi.
- [x] Menambahkan pengingat makan dan minum yang dapat diubah pengguna.
- [x] Mencegah pengingat bawaan tampil ganda.
- [x] Menambahkan streak dengan milestone 3, 7, 14, dan 30 hari.
- [x] Menambahkan 11 pencapaian.
- [x] Menambahkan laporan 7, 14, dan 30 hari.
- [x] Menampilkan total dan rata-rata kalori, makro, air, serta olahraga.
- [x] Mengekspor laporan ke CSV.
- [x] Mencetak laporan atau menyimpannya sebagai PDF melalui dialog cetak.

## Tahap 5 — Keamanan, distribusi, dan offline

- [x] Menambahkan Content Security Policy.
- [x] Menampilkan teks pengguna dengan `textContent`, bukan `innerHTML`.
- [x] Menghapus ketergantungan pada framework, CDN, font luar, dan API luar.
- [x] Menambahkan ekspor dan impor cadangan JSON.
- [x] Menambahkan cadangan terenkripsi AES-GCM 256-bit dengan
  PBKDF2-SHA256 210.000 iterasi.
- [x] Menambahkan penghapusan catatan, foto, dan seluruh data lokal.
- [x] Menambahkan Service Worker untuk cache aset dan penggunaan offline.
- [x] Menambahkan notifikasi pengingat melalui Service Worker.
- [x] Mendistribusikan demo statis melalui HTTPS di Vercel.
- [x] Memasukkan kode sumber ke GitHub dengan branch, commit, dan Pull
  Request.
- [ ] Menguji pengingat dan kamera pada beberapa perangkat fisik dan browser
  secara terdokumentasi.

## Tahap 6 — Pengujian dan dokumentasi

- [x] Menulis 131 pengujian logika di `tests/test_logic.js`.
- [x] Menguji pencarian, saran, nutrisi, target, migrasi, persistensi,
  kompresi, struk, pengingat, laporan, streak, pencapaian, dan enkripsi.
- [x] Mencatat hasil uji dan batasan di [HASIL_UJI.md](HASIL_UJI.md).
- [x] Menulis spesifikasi teknis di [SPEC.md](SPEC.md).
- [x] Menulis progres di [PROGRES.md](PROGRES.md).
- [x] Menulis laporan akhir di [LAPORAN_AKHIR.md](LAPORAN_AKHIR.md).
- [x] Memasukkan proposal ke folder `docs/`.
- [ ] Melakukan pengujian manual terdokumentasi pada lebar 360, 768, dan
  1.366 px di Chrome dan Firefox seperti rencana proposal.
- [ ] Melakukan uji pengguna untuk mengukur apakah alur foto dan pilihan menu
  benar-benar lebih cepat atau lebih mudah daripada pencatatan manual.
- [ ] Menyelesaikan naskah dan video demo final di luar repository.

## Pengembangan lanjutan

Item berikut belum menjadi bagian implementasi saat ini:

- [ ] Verifikasi dan kurasi database nutrisi berbasis TKPI.
- [ ] Sinkronisasi akun antarperangkat.
- [ ] Server push untuk pengingat saat seluruh tab ditutup.
- [ ] Pengenalan makanan otomatis dari foto.
- [ ] Pemindai barcode.
- [ ] Analisis nutrisi yang lebih panjang dan lebih rinci.
- [ ] Validasi target dan nilai gizi oleh tenaga gizi.

Pengembangan lanjutan tersebut tidak boleh dianggap sudah tersedia hanya
karena tercantum di roadmap.
