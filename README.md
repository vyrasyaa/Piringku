# Piringku — Sistem Multimedia Terintegrasi untuk Pemantauan Nutrisi

Web app pencatat makan tanpa server dan tanpa API luar: pilihan makanan
otomatis, foto terkompresi, struk berwarna per waktu makan (Sarapan, Makan
Siang, Makan Malam, Camilan) yang bisa dicetak dengan mode kompresi pilihan,
pengingat dengan alarm 5 detik, Streak + Pencapaian dengan surat perayaan
harian dan hadiah 7/14/30 hari, laporan, dan cadangan terenkripsi.

## Menjalankan
```bash
python3 -m http.server 8000   # buka http://localhost:8000 (kamera, notifikasi & enkripsi butuh ini)
node tests/test_logic.js      # 131 uji logika
```

## Empat konsep multimedia
| Konsep | Penerapan | Berkas |
|---|---|---|
| Akuisisi & Pengolahan | Kamera (getUserMedia) & galeri; pilihan makanan + saran otomatis dari riwayat; profil; roda jam. BMR/TDEE → target; gizi per porsi; citra struk hitam-putih per piksel; agregasi laporan | `media.js`, `modals.js`, `storage.js`, `receipt.js`, `report.js` |
| Kompresi | Foto → Canvas resize + WebP/JPEG (3 preset, statistik nyata). Struk → pilih PNG lossless / WebP 90% / WebP 75% / WebP 50% (otomatis JPEG bila peramban tidak bisa membuat WebP, mis. Safari) + 2 resolusi, ukuran berkas nyata tiap mode | `media.js`, `receipt.js` |
| Distribusi | Struk: unduh, bagikan (Web Share), cetak/PDF. Laporan PDF & CSV. Notifikasi + Service Worker (offline). Cadangan JSON | `receipt.js`, `report.js`, `reminders.js`, `sw.js` |
| Keamanan | CSP `connect-src 'self'` (tanpa lalu lintas keluar), validasi semua masukan, anti-XSS, EXIF/GPS terbuang saat foto digambar ulang, cadangan terenkripsi AES-GCM 256 + PBKDF2, izin eksplisit, hapus data | `security.js`, `storage.js`, `index.html` |

## Batas yang diakui
Nilai gizi adalah estimasi; notifikasi hanya berbunyi selama halaman terbuka;
localStorage tidak terenkripsi (enkripsi berlaku pada berkas cadangan).
