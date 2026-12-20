# Panduan Build & Download APK — Lensa Pro

Proyek ini sudah disiapkan dengan **Capacitor Android** (`capacitor.config.json`), skrip izin hardware (`scripts/setup-android-manifest.mjs`), dan **GitHub Actions** (`.github/workflows/build-apk.yml`) agar Anda bisa langsung membuat file `.apk` di GitHub tanpa perlu memasang Android Studio.

## Langkah Unduh & Pasang APK Lewat GitHub

1. **Push proyek ke GitHub** menggunakan tombol GitHub yang tersedia di AI Studio.
2. Buka repositori GitHub Anda, lalu masuk ke tab **Actions**.
3. Pilih workflow **Build Lensa Pro APK**.
   - Workflow akan otomatis berjalan setelah push ke branch `main` atau `master`.
   - Anda juga bisa menekannya secara manual lewat tombol **Run workflow**.
4. Tunggu sekitar 3–5 menit sampai status menjadi centang hijau.
5. Gulir ke bagian **Artifacts**, lalu unduh **`LensaPro-APK`**.
6. Ekstrak file `.zip` hasil unduhan untuk mendapatkan **`LensaPro-debug.apk`**, lalu ketuk untuk memasang di HP Android Anda (izinkan *Install from unknown sources* bila diminta).

## Izin Hardware yang Sudah Dipasang Otomatis

- `CAMERA` (kamera belakang & depan)
- `RECORD_AUDIO` & `MODIFY_AUDIO_SETTINGS` (perekaman audio video)
- `FLASHLIGHT` (lampu kilat/torch bila didukung hardware)
- `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` / `WRITE_EXTERNAL_STORAGE` (penyimpanan media)
- `android.hardware.sensor.gyroscope` & `accelerometer` (Horizon Lock & stabilisasi)
- `android:hardwareAccelerated="true"` & `FLAG_KEEP_SCREEN_ON` (rendering WebGL2 halus & layar tetap menyala saat merekam)

## Catatan Tentang Lensa 0.6× Ultra-Wide di APK

Di dalam APK berbasis WebView (`Capacitor`), akses ke sensor fisik **0.6× Ultra-Wide** tetap bergantung pada daftar kamera yang dibuka oleh Android System WebView pada tipe HP Anda. Pastikan **Android System WebView** dan **Google Chrome** di HP sudah diperbarui ke versi terbaru, lalu buka **Pengaturan → Cari Lensa 0.6×** di dalam aplikasi untuk memindai dan memilih lensa belakang yang sudutnya paling lebar.
