# Piringku

**Piringku** adalah aplikasi web untuk mencatat makanan, memantau kalori dan makronutrien harian, serta membantu pengguna membangun kebiasaan makan yang lebih teratur. Aplikasi ini berjalan langsung di browser tanpa server dan tanpa API luar, sehingga data pengguna tetap tersimpan di perangkatnya sendiri.

- **Demo:** https://piring-ku.vercel.app/
- **Kelompok:** Kelompok 7
- **Anggota:**
  - Vyra Syabina
  - Dhya Maulinda
  - Amanda Nabila Kirania
  - Dhea Muthiananda Azzahra

### Kontribusi Kelompok 7

Pembagian kontribusi disusun seimbang, masing-masing anggota memegang satu
bidang utama dengan porsi yang sama.

| Anggota | Kontribusi utama | Porsi |
|---|---|---:|
| Vyra Syabina | Pembuatan web Piringku: pengembangan aplikasi HTML, CSS, dan JavaScript, implementasi fitur utama, integrasi antarmuka dengan logika aplikasi, serta pengelolaan repository dan demo web | 25% |
| Dhya Maulinda | Penyusunan data dan konten makanan: kurasi daftar menu, kategori, alias, satuan porsi, dan nilai gizi makanan yang digunakan aplikasi | 25% |
| Amanda Nabila Kirania | Perhitungan dan analisis: rumus target kalori dan makronutrien, perhitungan aktivitas/olahraga, penyusunan laporan dan statistik, serta penafsiran hasil | 25% |
| Dhea Muthiananda Azzahra | Dokumentasi dan pengujian: penyusunan proposal, laporan, dan buku panduan, pengujian fitur, pencatatan hasil uji, serta koordinasi revisi dan presentasi | 25% |

## Tampilan utama

<p align="center">
  <img src="docs/assets/piringku-landing.png" alt="Landing page Piringku dengan ringkasan target harian, grafik, dan empat kartu waktu makan" width="420">
</p>

Halaman **Beranda** menampilkan ringkasan target harian, kalori yang sudah dimakan dan kalori yang terbakar, grafik ringkasan harian/mingguan, serta komposisi protein, karbohidrat, dan lemak. Di bawahnya terdapat empat kartu waktu makan:

1. Sarapan
2. Makan Siang
3. Makan Malam
4. Camilan

Setiap kartu dapat digunakan untuk mencatat makanan, menambahkan foto, dan membuat struk makanan. Menu lain yang tersedia adalah **Kebiasaan & Aktivitas** serta **Laporan & Statistik**.

## Fitur utama

- Mengatur profil, tujuan, dan target kalori harian berdasarkan perhitungan BMR/TDEE.
- Mencatat makanan berdasarkan waktu makan: sarapan, makan siang, makan malam, dan camilan.
- Mencari makanan dari daftar makanan dan mendapatkan saran otomatis dari riwayat pencatatan.
- Menambahkan foto makanan melalui kamera atau galeri.
- Mengompresi foto secara otomatis agar hemat ruang penyimpanan.
- Melihat total kalori, protein, karbohidrat, dan lemak yang sudah dikonsumsi.
- Mencatat kebiasaan harian dan aktivitas olahraga beserta estimasi kalori yang terbakar.
- Melihat laporan dan statistik harian maupun mingguan.
- Membuat struk makanan yang dapat diunduh, dibagikan, atau dicetak.
- Mengatur pengingat makan dan minum.
- Melihat streak serta pencapaian untuk membantu menjaga konsistensi.
- Mengekspor laporan ke PDF/CSV dan membuat cadangan data terenkripsi.
- Menggunakan tema terang, gelap, atau mengikuti pengaturan sistem.
- Tetap dapat dibuka secara offline setelah aset aplikasi tersimpan oleh Service Worker.

## Cara kerja Piringku

1. **Atur profil dan tujuan.** Pengguna mengisi data profil dan memilih tujuan, kemudian Piringku menghitung kebutuhan energi dan target kalori harian.
2. **Pilih waktu makan.** Pengguna memilih Sarapan, Makan Siang, Makan Malam, atau Camilan pada tanggal yang diinginkan.
3. **Catat makanan.** Makanan dapat dipilih dari daftar makanan, dicari berdasarkan nama/alias, atau dilengkapi dengan foto dari kamera/galeri.
4. **Atur porsi.** Piringku menghitung estimasi kalori dan makronutrien berdasarkan makanan serta porsi yang dipilih.
5. **Pantau ringkasan.** Total kalori dan makro langsung diperbarui pada kartu target dan grafik ringkasan di Beranda.
6. **Catat aktivitas.** Kebiasaan dan olahraga yang dicatat pada menu Kebiasaan & Aktivitas digunakan untuk memperkirakan kalori yang terbakar.
7. **Lihat laporan.** Pengguna dapat memeriksa perkembangan melalui Laporan & Statistik, lalu mengekspornya apabila diperlukan.
8. **Buat struk atau cadangan.** Catatan makanan dapat dibuat menjadi struk untuk diunduh/dibagikan/dicetak. Data juga dapat dicadangkan dalam berkas terenkripsi.

Seluruh proses pencatatan dan perhitungan dilakukan di browser. Data utama dan foto disimpan menggunakan `localStorage`, bukan dikirim ke server Piringku.

## Teknologi yang digunakan

- HTML5
- CSS3
- JavaScript (vanilla JavaScript, tanpa framework)
- Canvas API untuk pengolahan dan kompresi gambar
- `getUserMedia` untuk akses kamera
- Web Share API untuk membagikan struk
- Notification API dan Service Worker untuk pengingat serta dukungan offline
- Web Crypto API untuk cadangan terenkripsi AES-GCM 256 dengan PBKDF2
- `localStorage` untuk penyimpanan data di browser
- Vercel untuk deployment versi demo

## Struktur proyek

```text
piringku/
├── index.html          # Struktur halaman utama
├── style.css           # Tampilan dan responsivitas aplikasi
├── favicon.svg         # Ikon Piringku
├── sw.js               # Service Worker untuk dukungan offline
├── js/
│   ├── data.js         # Data makanan, aktivitas, dan konfigurasi
│   ├── main.js         # Inisialisasi aplikasi
│   ├── media.js        # Kamera, galeri, dan kompresi foto
│   ├── modals.js       # Dialog dan formulir interaktif
│   ├── nutrition.js    # Perhitungan nutrisi dan target
│   ├── receipt.js      # Pembuatan struk makanan
│   ├── reminders.js    # Pengingat makan dan minum
│   ├── render.js       # Rendering tampilan
│   ├── report.js       # Laporan dan statistik
│   ├── security.js     # Keamanan, privasi, dan cadangan terenkripsi
│   ├── storage.js      # Penyimpanan dan migrasi data lokal
│   ├── streak.js       # Streak dan pencapaian
│   ├── theme-init.js   # Inisialisasi tema
│   └── utils.js        # Fungsi bantu dan ikon
├── tests/
│   └── test_logic.js   # Pengujian logika aplikasi
└── docs/               # SPEC, ROADMAP, PROGRES, HASIL_UJI, LAPORAN_AKHIR, proposal
```

## Menjalankan secara lokal

Karena Piringku menggunakan kamera, notifikasi, Service Worker, dan enkripsi, aplikasi sebaiknya dijalankan melalui server lokal, bukan dengan membuka berkas HTML secara langsung.

```bash
python3 -m http.server 8000
```

Kemudian buka:

```text
http://localhost:8000
```

## Menjalankan pengujian

```bash
node tests/test_logic.js
```

## Aturan branch dan commit

Pengembangan Piringku mengikuti alur Git berikut:

- `main` adalah branch utama yang berisi versi stabil dan siap digunakan.
- Pekerjaan baru dibuat pada branch terpisah dari `main`, bukan langsung dikerjakan di `main`.
- Nama branch menggunakan format:
  - `feature/nama-fitur` untuk fitur baru;
  - `fix/nama-perbaikan` untuk perbaikan bug;
  - `docs/nama-dokumentasi` untuk dokumentasi;
  - `chore/nama-pekerjaan` untuk pemeliharaan proyek.
- Perubahan pada branch digabungkan ke `main` melalui Pull Request.
- Pesan commit menggunakan format Conventional Commits, contohnya:

```text
feat: add meal recording dashboard
fix: correct calorie calculation
docs: add Piringku README
test: add nutrition logic tests
chore: update project configuration
```

## Privasi dan keamanan

- Data pengguna disimpan di browser pengguna sendiri.
- Aplikasi tidak menggunakan API luar untuk memproses catatan makanan.
- Foto digambar ulang saat diproses sehingga metadata EXIF/GPS tidak ikut tersimpan.
- Cadangan data dapat dilindungi dengan enkripsi AES-GCM 256 dan PBKDF2.
- Izin kamera dan notifikasi hanya digunakan setelah diberikan oleh pengguna melalui browser.

## Dokumentasi

Dokumentasi lengkap Piringku berada di folder [`docs/`](docs/README.md):

- [`docs/SPEC.md`](docs/SPEC.md) — spesifikasi teknis dan modul multimedia;
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — tahapan pengerjaan dan pengembangan lanjutan;
- [`docs/PROGRES.md`](docs/PROGRES.md) — progres dan status modul;
- [`docs/HASIL_UJI.md`](docs/HASIL_UJI.md) — hasil pengujian dan batasan;
- [`docs/LAPORAN_AKHIR.md`](docs/LAPORAN_AKHIR.md) — laporan akhir Kelompok 7;
- [`docs/Proposal_Kelompok7_Piringku.pdf`](docs/Proposal_Kelompok7_Piringku.pdf) — proposal awal;
- [`docs/Buku_Panduan_Pengguna_Piringku_Kelompok7.pdf`](docs/Buku_Panduan_Pengguna_Piringku_Kelompok7.pdf) — buku panduan pengguna.

## Catatan

Nilai kalori dan kandungan gizi di Piringku merupakan estimasi untuk membantu pencatatan harian, bukan pengganti saran medis atau konsultasi dengan ahli gizi. Notifikasi pengingat juga bergantung pada izin dan dukungan browser yang digunakan.
