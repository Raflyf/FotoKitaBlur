# Foto Kita Blur v2

Aplikasi deteksi gestur tangan dan wajah secara real-time untuk perlindungan privasi layar dan efek visual interaktif. Seluruh pemrosesan visi komputer berjalan 100% secara lokal di browser atau aplikasi desktop Tauri tanpa mengirim frame kamera ke server mana pun.

Versi 2.0 dibangun ulang menggunakan TypeScript, Vite, MediaPipe Tasks Vision `1.4.0` (WASM/GPU lokal di Web Worker), dan Tauri v2 (Rust + `rodio` dengan pre-decode segmen di memori).

## Fitur Utama

- **Engine ML Lokal di Web Worker (Zero-Copy)**: Menggunakan `GestureRecognizer` (`gesture_recognizer.task`) dan `FaceDetector` (`blaze_face_full_range.tflite` untuk jangkauan dekat hingga 5 meter, dengan fallback `blaze_face_short_range.tflite`) yang berjalan di Web Worker terpisah lewat transfer `ImageBitmap` + `OffscreenCanvas`, menjaga rendering kanvas tetap halus 60 FPS tanpa memblokir UI thread.
- **Hybrid ML Fusion & Akurasi Tinggi**: Menggabungkan skor neural classifier MediaPipe (`Victory`, `Thumb_Up`, `Open_Palm`, `Closed_Fist`, `Pointing_Up`) dengan soft-score 3D `worldLandmarks`, **One-Euro Filter**, deteksi handedness Kiri/Kanan, keypoint wajah (hidung & mata untuk akurasi Scuba Cat dan kemiringan mahkota 3D), serta **temporal hysteresis** (`GestureStabilizer`) di semua gestur.
- **Mode Blur Fleksibel & Anti-Intip**:
  - **Layar Penuh** (`full`): Blur offscreen multi-pass berbiaya konstan tanpa edge bleeding dan tanpa mengaburkan partikel/kerangka tangan.
  - **Wajah Saja** (`face`): Memblur hanya bounding box wajah yang terlacak (fallback otomatis ke layar penuh jika wajah hilang agar privasi tetap aman).
  - **Sensor Piksel** (`pixelate`): Efek mozaik kotak pada wajah terlacak.
  - **Auto Anti-Intip**: Mengaktifkan blur privasi otomatis ketika terdeteksi lebih dari 1 wajah di kamera.
- **Ambil Foto, Timer Gestur, & Rekam Klip Audio**: Tombol shutter PNG (`Ambil Foto`), timer otomatis 3-2-1 lewat gestur **Telapak Terbuka**, serta perekam video WebM langsung dari kanvas beserta audio musik, Kicau Mania, dan mikrofon opsional (`Rekam Suara Mikrofon`).
- **Filter Warna & Kontrol Kamera Lengkap**: Pilihan sumber kamera, resolusi (`480p` / `720p`), toggle mirror video, filter warna (`Normal`, `Monokrom`, `Warm Vintage`, `Cyberpunk Neon`), kontrol volume audio, Mode Fokus (`Mode Fokus`), dan persistensi pengaturan via `localStorage`.
- **Dual Runtime & Bahasa (ID / EN)**: Berjalan di web maupun desktop Tauri v2, dilengkapi switcher bahasa Indonesia/Inggris, layout 2-kolom responsif, aksesibilitas keyboard (`:focus-visible`), serta pintasan keyboard.

## Daftar Gestur

| Gestur | Cara Melakukan | Efek |
| --- | --- | --- |
| Peace (Dua Jari) | Angkat telunjuk dan jari tengah membentuk V, tekuk jari manis dan kelingking | Mengaktifkan mode blur privasi |
| Love Satu Tangan | Dekatkan atau silangkan ujung ibu jari dan telunjuk (Korean finger heart) | Partikel emoji hati melayang |
| Love Dua Tangan | Satukan kedua ujung telunjuk di atas dan ibu jari di bawah membentuk hati | Partikel hati besar di tengah tangan |
| Jari Tengah | Angkat jari tengah tegak, tekuk telunjuk, manis, dan kelingking | Partikel cheeky (tidak memblokir Peace di tangan lain) |
| Tutup Hidung & Melambai | Dekatkan satu tangan ke area hidung sambil melambaikan tangan lain di samping | Overlay GIF Scuba Cat + audio loop Kicau Mania |
| Telapak Terbuka (5 Jari) | Buka kelima jari stabil menghadap kamera selama ~1.8 detik | Memicu countdown foto 3-2-1 otomatis |
| Gestur OK | Tempelkan ujung jempol & telunjuk melingkar, luruskan 3 jari lain | Mengganti filter warna kanvas secara siklis |
| Jempol Ke Atas | Acungkan ibu jari ke atas dengan empat jari lain tertekuk | Semburan partikel bintang & jempol |

## Pintasan Keyboard

- `Space`: Nyalakan / matikan kamera
- `B`: Toggle Blur Manual (panic blur tanpa gestur)
- `S`: Ambil Foto (PNG)
- `R`: Mulai / hentikan rekam klip video (WebM)
- `M`: Putar / hentikan musik latar
- `K`: Buka / tutup tab Kamus Gestur
- `F`: Masuk / keluar Mode Fokus (`Esc` untuk keluar)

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

### 4. Deploy ke Vercel

Repositori ini siap di-deploy langsung ke Vercel lewat [vercel.json](vercel.json):

- Framework Preset: `Vite`
- Install Command: `npm install` (menjalankan `sync-wasm.mjs` otomatis)
- Build Command: `npm run build`
- Output Directory: `dist`

## Aset Audio

Kedua klip audio sudah dipotong khusus ke segmen loop yang digunakan aplikasi agar ringan dan ikut ter-deploy utuh ke web maupun desktop Tauri:

- `public/media/foto-kita-blur.mp3` (~454 KB, klip loop 29 detik dari segmen `0:23` - `0:52`)
- `public/media/kicau-mania.mp3` (~204 KB, klip loop 13 detik dari segmen `2:13` - `2:26`)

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
index.html                  Halaman utama UI 2-kolom, Mode Fokus, dan Kamus Gestur
package.json                Skrip npm, dependensi Vite, Vitest, MediaPipe, dan Tauri
scripts/sync-wasm.mjs       Menyalin aset WASM MediaPipe dari node_modules ke public/wasm/
src/
  main.ts                   Entry point, loop kamera, capture/record, shortcut, dan state UI
  core/
    audio.ts                AudioBridge (HTML5 Audio di web, Tauri IPC invoke + volume di desktop)
    faceTracker.ts          Pelacakan multi-wajah dengan EMA smoothing
    gestures.ts             Deteksi gestur 2D/3D (Peace, Finger Heart, Two-Hand Heart, Middle Finger, Scuba Cat, Open Palm, OK, Thumbs Up)
    i18n.ts                 Kamus terjemahan UI lengkap (Bahasa Indonesia & Inggris)
    particles.ts            Sistem partikel emoji dan mahkota 3D dengan LRU sprite cache
    renderer.ts             Canvas 2D offscreen multi-pass blur, face blur/pixelate, filter warna, dan skeleton
    settings.ts             Persistensi pengaturan pengguna di localStorage dengan validasi batas aman
    smoothing.ts            One-Euro Filter landmark tangan & GestureStabilizer hysteresis
    types.ts                Definisi tipe TypeScript untuk landmark, gestur, filter, dan konfigurasi
    vision.ts               Wrapper MediaPipe 1.4.0 GestureRecognizer + FaceDetector (Full-Range + keypoints)
    visionClient.ts         Orkestrator Web Worker (ImageBitmap zero-copy) dengan fallback otomatis ke main thread
  workers/
    vision.worker.ts        Web Worker khusus untuk inferensi MediaPipe off-thread
  ui/
    styles.css              Stylesheet 2-kolom responsif, WCAG AA contrast, focus-visible, dan reduced-motion
src-tauri/
  Cargo.toml                Manifest crate Rust (tauri, serde, rodio)
  tauri.conf.json           Konfigurasi window dan bundle Tauri v2
  capabilities/default.json Permission default Tauri v2
  src/lib.rs                Thread audio rodio dengan pre-decode cache, pemulihan device, dan kontrol volume
public/
  cat-scuba.gif             Overlay animasi Scuba Cat
  models/                   Model lokal (gesture_recognizer.task, blaze_face_full_range.tflite, blaze_face_short_range.tflite)
  media/                    Klip audio MP3 ringan (foto-kita-blur.mp3 & kicau-mania.mp3)
  wasm/                     Runtime WASM MediaPipe hasil sync-wasm (di-gitignore)
tests/
  gestures.test.ts          Unit test Vitest untuk deteksi semua gestur
  smoothing.test.ts         Unit test One-Euro Filter, smoother, stabilizer, dan settings
```

## Teknologi

- TypeScript 5.8, Vite 6, Vitest 3
- `@mediapipe/tasks-vision` 1.4.0 (`GestureRecognizer` & `FaceDetector` + Web Worker `OffscreenCanvas`)
- Tauri v2 (`@tauri-apps/api`, `@tauri-apps/cli`)
- Rust + `rodio` 0.20 (pre-decoded `SamplesBuffer` loop dan kontrol volume di thread terpisah)
