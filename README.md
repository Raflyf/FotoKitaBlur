# Foto Kita Blur v2

Aplikasi deteksi gestur tangan dan wajah secara real-time untuk perlindungan privasi layar dan efek visual interaktif. Seluruh pemrosesan visi komputer berjalan 100% secara lokal di browser atau aplikasi desktop Tauri tanpa mengirim frame kamera ke server mana pun.

Versi 2.0 merupakan rebuild penuh menggunakan TypeScript, Vite, MediaPipe Tasks Vision (WASM/GPU lokal), dan Tauri v2 (Rust + rodio untuk pemutaran audio desktop).

## Fitur Utama

- **Pemrosesan Lokal Penuh**: Menggunakan model MediaPipe `hand_landmarker.task` dan `blaze_face_short_range.tflite` serta runtime WASM yang disajikan secara lokal.
- **Full-Screen Privacy Blur**: Gestur Peace memicu blur seluruh layar dengan hysteresis (`HOLD_FRAMES = 16`) dan intensitas yang dapat diatur (`5px` sampai `80px`).
- **Dual Runtime (Web & Desktop)**: Berjalan di browser modern lewat Vite maupun sebagai aplikasi desktop native melalui Tauri v2, lengkap dengan `AudioBridge` yang otomatis beralih antara HTML5 Audio dan backend Rust `rodio`.
- **Pelacakan Wajah & Mahkota 3D**: `FaceTracker` melacak posisi wajah dengan Exponential Moving Average (EMA) untuk merender mahkota emoji 3D yang berputar di atas kepala.
- **Diagnostik & Kontrol Real-Time**: Panel status jari tangan utama (`Jempol`, `Telunjuk`, `Tengah`, `Manis`, `Kelingking`), toggle skeleton tangan, slider sensitivitas deteksi (`10%` - `90%`), pemutar musik latar, dan Kamus Gestur interaktif.

## Daftar Gestur

| Gestur | Cara Melakukan | Efek |
| --- | --- | --- |
| Peace (Dua Jari) | Angkat telunjuk dan jari tengah membentuk huruf V, tekuk jari manis dan kelingking | Seluruh layar terblur |
| Love Satu Tangan | Dekatkan atau silangkan ujung ibu jari dan telunjuk (Korean finger heart) | Partikel emoji hati melayang |
| Love Dua Tangan | Satukan kedua ujung telunjuk di atas dan kedua ibu jari di bawah membentuk hati | Partikel hati dari tengah gestur |
| Jari Tengah | Angkat jari tengah tegak, tekuk telunjuk, manis, dan kelingking | Partikel cheeky (memblokir false-positive Peace) |
| Tutup Hidung & Melambai | Tutup hidung dengan satu tangan sambil melambaikan tangan lain di dekat wajah | Overlay GIF Scuba Cat + audio loop Kicau Mania |

Toggle tambahan pada pengaturan:
- **Show Hand Skeleton**: Menampilkan garis tulang dan titik landmark 21 sendi tangan.
- **Mahkota Love Halo**: Menampilkan mahkota emoji hati mengorbit di atas wajah.
- **Mahkota Jari Tengah Halo**: Menampilkan mahkota emoji cheeky mengorbit di atas wajah.

## Prasyarat

- **Node.js** (disarankan v20+) dan **npm**
- **Rust & Cargo** serta prasyarat sistem Tauri v2 (khusus untuk mode desktop `tauri:dev` / `tauri:build`)

## Menjalankan Proyek

### 1. Instalasi Dependensi

```bash
npm install
```

Script `postinstall` otomatis menjalankan `scripts/sync-wasm.mjs` untuk menyalin runtime WASM `@mediapipe/tasks-vision` ke `public/wasm/`.

### 2. Mode Web Browser

```bash
npm run dev
```

Buka URL Vite (`http://127.0.0.1:1420`), izinkan akses webcam, lalu klik **Nyalakan Kamera**.

Untuk build produksi web dan preview:

```bash
npm run build
npm run preview
```

### 3. Mode Desktop (Tauri v2)

```bash
npm run tauri:dev
```

Untuk membuat bundle/installer aplikasi desktop:

```bash
npm run tauri:build
```

## Catatan Aset Audio

File MP3 di `public/media/` dikecualikan dari repositori git (`public/media/*.mp3` di `.gitignore`). Jika ingin mengaktifkan fitur musik latar dan efek suara Scuba Cat serta melakukan `tauri:build`, tempatkan file berikut secara lokal:

- `public/media/foto-kita-blur.mp3` (diputar loop pada detik `0:23` - `0:52`)
- `public/media/kicau-mania.mp3` (diputar loop pada detik `2:13` - `2:26` saat gestur Scuba Cat aktif)

## Pengujian dan Verifikasi

```bash
npm test
npm run typecheck
```

Untuk memverifikasi kompilasi crate Rust Tauri:

```bash
cd src-tauri
cargo check
```

## Struktur Proyek

```text
index.html                  Halaman utama UI dan Kamus Gestur
package.json                Skrip npm, dependensi Vite, Vitest, MediaPipe, dan Tauri
scripts/sync-wasm.mjs       Menyalin aset WASM MediaPipe dari node_modules ke public/wasm/
src/
  main.ts                   Entry point, loop kamera, state UI, dan koordinasi render
  core/
    audio.ts                AudioBridge (HTML5 Audio di web, Tauri IPC invoke di desktop)
    faceTracker.ts          Pelacakan multi-wajah dengan EMA smoothing
    gestures.ts             Deteksi gestur 2D/3D (Peace, Finger Heart, Two-Hand Heart, Middle Finger, Scuba Cat)
    particles.ts            Sistem partikel emoji dan mahkota 3D berbasis sprite cache
    renderer.ts             Canvas 2D mirror renderer, full-screen CSS blur, dan skeleton tangan
    types.ts                Definisi tipe TypeScript untuk landmark, gestur, dan frame
    vision.ts               Wrapper MediaPipe HandLandmarker & FaceDetector (GPU/CPU fallback)
  ui/
    styles.css              Stylesheet aplikasi
src-tauri/
  Cargo.toml                Manifest crate Rust (tauri, serde, rodio)
  tauri.conf.json           Konfigurasi window dan bundle Tauri v2
  capabilities/default.json Permission default Tauri v2
  src/lib.rs                Thread audio rodio dan command play/stop BGM & Kicau
public/
  cat-scuba.gif             Overlay animasi Scuba Cat
  models/                   Model MediaPipe lokal (hand_landmarker.task, blaze_face_short_range.tflite)
  media/                    Direktori file audio lokal (MP3 di-gitignore)
  wasm/                     Runtime WASM MediaPipe hasil sync-wasm (di-gitignore)
tests/
  gestures.test.ts          Unit test Vitest untuk logika deteksi gestur
```

## Teknologi

- TypeScript 5.8, Vite 6, Vitest 3
- `@mediapipe/tasks-vision` (HandLandmarker & FaceDetector)
- Tauri v2 (`@tauri-apps/api`, `@tauri-apps/cli`)
- Rust + `rodio` 0.20 (dekode dan loop MP3 native di thread terpisah)
