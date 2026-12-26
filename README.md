# Piringku

Aplikasi web untuk mencatat makanan harian dan menghitung kalori serta makro.
Dibuat untuk tugas Sistem Multimedia (CBK2CAB3) oleh Kelompok 7 dengan HTML,
CSS, dan JavaScript, tanpa server dan tanpa API luar.

## Fitur
- Catat makanan dengan foto, saran menu diambil dari riwayat
- Struk untuk tiap waktu makan, bisa diunduh, dibagikan, atau dicetak
- Pengingat makan dan minum dengan alarm 5 detik
- Streak dan pencapaian, dengan surat dan hadiah di hari ke-7, 14, dan 30
- Laporan kesehatan dalam PDF dan CSV
- Cadangan data, bisa dienkripsi dengan kata sandi

## Menjalankan
```bash
python3 -m http.server 8000   # buka http://localhost:8000
node tests/test_logic.js      # 131 uji logika
```
Kamera, notifikasi, dan enkripsi hanya jalan lewat localhost atau https.

## Konsep multimedia
| Konsep | Penerapan | Berkas |
|---|---|---|
| Akuisisi & Pengolahan | Foto dari kamera atau galeri, pilihan makanan, dan data profil. Data diolah menjadi target kalori (BMR/TDEE), gizi per porsi, gambar struk, dan laporan | `media.js`, `modals.js`, `storage.js`, `receipt.js`, `report.js` |
| Kompresi | Foto diperkecil dengan Canvas ke WebP atau JPEG (3 pilihan mutu). Struk bisa disimpan sebagai PNG, WebP 90%, WebP 75%, atau WebP 50% dalam 2 resolusi. Browser yang tidak bisa membuat WebP, misalnya Safari, memakai JPEG | `media.js`, `receipt.js` |
| Distribusi | Struk diunduh, dibagikan (Web Share), atau dicetak. Laporan PDF dan CSV, notifikasi, mode offline, dan cadangan JSON | `receipt.js`, `report.js`, `reminders.js`, `sw.js` |
| Keamanan | CSP `connect-src 'self'`, validasi input, pencegahan XSS, penghapusan EXIF/GPS dari foto, cadangan terenkripsi AES-GCM 256 + PBKDF2, izin kamera dan notifikasi, serta hapus data | `security.js`, `storage.js`, `index.html` |

## Keterbatasan
- Nilai gizi masih perkiraan.
- Pengingat hanya berbunyi selama halaman terbuka.
- Data di localStorage tidak dienkripsi, hanya berkas cadangannya yang bisa dienkripsi.
