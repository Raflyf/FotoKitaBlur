import type { BlurMode, ColorFilterMode, Handedness, Language } from "./types";

export interface I18nStrings {
  pageTitle: string;
  subtitle: string;
  btnCleanMode: string;
  btnExitCleanMode: string;
  btnLangLabel: string;
  statusLoading: string;
  statusReady: string;
  statusActive: string;
  statusStopped: string;
  statusError: string;
  loadingModels: string;
  loadingWasm: string;
  loadingLandmarker: string;
  emptyTitle: string;
  emptySubtitle: string;
  btnStartCamera: string;
  btnStopCamera: string;
  btnConnecting: string;
  btnWait: string;
  btnSnapshot: string;
  btnRecordStart: string;
  btnRecordStop: string;
  btnPanicBlurOn: string;
  btnPanicBlurOff: string;
  btnMusicPlay: string;
  btnMusicStop: string;
  btnGlossary: string;
  hudInactive: string;
  hudScanning: string;
  hudPeace: string;
  hudManualBlur: string;
  hudAntiPeep: string;
  hudTwoHandHeart: string;
  hudFingerHeart: string;
  hudMiddleFinger: string;
  hudScubaCat: string;
  hudOpenPalm: string;
  hudOkSign: string;
  hudThumbsUp: string;
  runtimeFaces: string;
  runtimeHands: string;
  sectionCamera: string;
  labelCameraSelect: string;
  cameraDefault: string;
  labelQuality: string;
  qualitySd: string;
  qualityHd: string;
  labelBlurMode: string;
  blurModeFull: string;
  blurModeFace: string;
  blurModePixelate: string;
  labelColorFilter: string;
  filterNormal: string;
  filterMono: string;
  filterWarm: string;
  filterCyber: string;
  labelBlurIntensity: string;
  labelSensitivity: string;
  labelVolume: string;
  switchSkeleton: string;
  switchMirror: string;
  switchAntiPeep: string;
  switchAutoPalmPhoto: string;
  switchRecordMic: string;
  switchCrownLove: string;
  switchCrownCheeky: string;
  fingerTitle: string;
  fingerEmpty: string;
  fingerUp: string;
  fingerFolded: string;
  fingerNames: { thumb: string; index: string; middle: string; ring: string; pinky: string };
  handRight: string;
  handLeft: string;
  handUnknown: string;
  handPrimary: string;
  handSecondary: string;
  glossaryTitle: string;
  glossarySub: string;
  glossaryCloseAria: string;
  glossaryItems: {
    peace: { name: string; desc: string; effect: string };
    fingerHeart: { name: string; desc: string; effect: string };
    twoHandHeart: { name: string; desc: string; effect: string };
    middleFinger: { name: string; desc: string; effect: string };
    scubacat: { name: string; desc: string; effect: string };
    openPalm: { name: string; desc: string; effect: string };
    okSign: { name: string; desc: string; effect: string };
    thumbsUp: { name: string; desc: string; effect: string };
  };
  shortcutsHint: string;
  footer: string;
  errInUse: string;
  errPermission: string;
  errNotFound: string;
  errGenericCam: string;
  errAudioMissing: string;
  errRecorderUnsupported: string;
  toastSnapshotSaved: string;
  toastRecordingSaved: string;
  toastFilterChanged: string;
  countdownCapture: string;
}

const ID: I18nStrings = {
  pageTitle: "Foto Kita Blur - Pelindung Privasi AI",
  subtitle: "PELINDUNG PRIVASI AI LOKAL",
  btnCleanMode: "Mode Fokus",
  btnExitCleanMode: "Keluar Mode Fokus (Esc)",
  btnLangLabel: "ID",
  statusLoading: "Memuat Model AI...",
  statusReady: "Model Siap",
  statusActive: "Kamera Aktif",
  statusStopped: "Kamera Dimatikan",
  statusError: "Error AI",
  loadingModels: "Memuat Model Tangan & Wajah...",
  loadingWasm: "Memuat MediaPipe WASM lokal...",
  loadingLandmarker: "Memuat Hand Landmarker & Face Detector...",
  emptyTitle: "Kamera Belum Aktif",
  emptySubtitle: "Deteksi berjalan 100% lokal di perangkat. Gunakan Peace untuk blur, Finger Heart untuk partikel, atau 5 Jari untuk timer foto.",
  btnStartCamera: "Nyalakan Kamera",
  btnStopCamera: "Matikan Kamera",
  btnConnecting: "Menghubungkan...",
  btnWait: "Mohon Tunggu...",
  btnSnapshot: "Ambil Foto",
  btnRecordStart: "Rekam Klip",
  btnRecordStop: "Stop Rekam",
  btnPanicBlurOn: "Blur Manual: ON",
  btnPanicBlurOff: "Blur Manual",
  btnMusicPlay: "Musik (0:23 - 0:52)",
  btnMusicStop: "Stop Musik",
  btnGlossary: "Kamus Gestur",
  hudInactive: "Kamera Nonaktif",
  hudScanning: "Memindai Gestur...",
  hudPeace: "PEACE (BLUR AKTIF)",
  hudManualBlur: "BLUR MANUAL AKTIF",
  hudAntiPeep: "ANTI-INTIP (>1 WAJAH)",
  hudTwoHandHeart: "LOVE DUA TANGAN",
  hudFingerHeart: "LOVE SATU TANGAN",
  hudMiddleFinger: "JARI TENGAH",
  hudScubaCat: "KICAU SCUBA CAT",
  hudOpenPalm: "TAHAN UNTUK FOTO...",
  hudOkSign: "OK (GANTI FILTER)",
  hudThumbsUp: "JEMPOL MANTAP",
  runtimeFaces: "Wajah",
  runtimeHands: "Tangan",
  sectionCamera: "Kamera & Efek",
  labelCameraSelect: "Sumber Kamera",
  cameraDefault: "Kamera Default",
  labelQuality: "Resolusi Kamera",
  qualitySd: "480p (Hemat CPU)",
  qualityHd: "720p (Tajam)",
  labelBlurMode: "Mode Blur",
  blurModeFull: "Layar Penuh",
  blurModeFace: "Wajah Saja",
  blurModePixelate: "Sensor Piksel",
  labelColorFilter: "Filter Warna",
  filterNormal: "Normal",
  filterMono: "Monokrom",
  filterWarm: "Warm Vintage",
  filterCyber: "Cyberpunk Neon",
  labelBlurIntensity: "Intensitas Blur",
  labelSensitivity: "Sensitivitas Deteksi",
  labelVolume: "Volume Audio",
  switchSkeleton: "Kerangka Tangan",
  switchMirror: "Mirror Kamera",
  switchAntiPeep: "Auto Anti-Intip (>1 Wajah)",
  switchAutoPalmPhoto: "Foto Otomatis (5 Jari 2s)",
  switchRecordMic: "Rekam Suara Mikrofon",
  switchCrownLove: "Mahkota Love Halo",
  switchCrownCheeky: "Mahkota Cheeky Halo",
  fingerTitle: "Diagnostik Jari Real-Time",
  fingerEmpty: "Belum ada tangan terdeteksi",
  fingerUp: "TERANGKAT",
  fingerFolded: "TERTEKUK",
  fingerNames: { thumb: "Jempol", index: "Telunjuk", middle: "Tengah", ring: "Manis", pinky: "Kelingking" },
  handRight: "Tangan Kanan",
  handLeft: "Tangan Kiri",
  handUnknown: "Tangan",
  handPrimary: "Utama",
  handSecondary: "Kedua",
  glossaryTitle: "Kamus Gestur Interaktif",
  glossarySub: "Kartu menyala otomatis saat gestur terdeteksi",
  glossaryCloseAria: "Tutup kamus gestur",
  glossaryItems: {
    peace: {
      name: "Peace (Dua Jari)",
      desc: "Angkat telunjuk dan jari tengah membentuk V, tekuk jari manis dan kelingking.",
      effect: "Efek: Blur privasi aktif",
    },
    fingerHeart: {
      name: "Love Satu Tangan",
      desc: "Dekatkan atau silangkan ujung ibu jari dan telunjuk membentuk hati kecil.",
      effect: "Efek: Partikel hati melayang",
    },
    twoHandHeart: {
      name: "Love Dua Tangan",
      desc: "Satukan ujung telunjuk di atas dan ibu jari di bawah membentuk hati besar.",
      effect: "Efek: Partikel hati besar",
    },
    middleFinger: {
      name: "Jari Tengah",
      desc: "Angkat jari tengah tegak, tekuk telunjuk, manis, dan kelingking.",
      effect: "Efek: Partikel & mode cheeky",
    },
    scubacat: {
      name: "Tutup Hidung & Melambai",
      desc: "Dekatkan satu tangan ke hidung, lalu lambaikan tangan lain di samping.",
      effect: "Efek: Kucing Scuba + Kicau Mania",
    },
    openPalm: {
      name: "Telapak Terbuka (5 Jari)",
      desc: "Buka kelima jari stabil menghadap kamera selama ~1.8 detik.",
      effect: "Efek: Timer Foto 3-2-1 Otomatis",
    },
    okSign: {
      name: "Gestur OK",
      desc: "Tempelkan ujung jempol & telunjuk melingkar, luruskan 3 jari lainnya.",
      effect: "Efek: Ganti filter warna kanvas",
    },
    thumbsUp: {
      name: "Jempol Ke Atas",
      desc: "Acungkan ibu jari ke atas dengan empat jari lainnya tertekuk.",
      effect: "Efek: Semburan partikel bintang",
    },
  },
  shortcutsHint: "Pintasan: Space (Kamera) · B (Blur Manual) · S (Foto) · R (Rekam) · M (Musik) · F (Mode Fokus)",
  footer: "Diproses 100% secara lokal di perangkat Anda untuk menjaga privasi penuh.",
  errInUse: "Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.",
  errPermission: "Izin kamera ditolak. Berikan izin kamera pada browser/aplikasi lalu coba lagi.",
  errNotFound: "Perangkat kamera tidak ditemukan. Pastikan webcam terhubung.",
  errGenericCam: "Tidak dapat mengakses kamera",
  errAudioMissing: "Audio gagal diputar. Pastikan file MP3 tersedia di public/media/.",
  errRecorderUnsupported: "Browser atau WebView tidak mendukung perekaman video WebM.",
  toastSnapshotSaved: "Foto berhasil disimpan.",
  toastRecordingSaved: "Rekaman video berhasil disimpan.",
  toastFilterChanged: "Filter aktif:",
  countdownCapture: "Jepret dalam",
};

const EN: I18nStrings = {
  pageTitle: "Foto Kita Blur - AI Privacy Shield",
  subtitle: "LOCAL AI PRIVACY SHIELD",
  btnCleanMode: "Focus Mode",
  btnExitCleanMode: "Exit Focus Mode (Esc)",
  btnLangLabel: "EN",
  statusLoading: "Loading AI Models...",
  statusReady: "Models Ready",
  statusActive: "Camera Active",
  statusStopped: "Camera Off",
  statusError: "AI Error",
  loadingModels: "Loading Hand & Face Vision Models...",
  loadingWasm: "Loading local MediaPipe WASM...",
  loadingLandmarker: "Loading Hand Landmarker & Face Detector...",
  emptyTitle: "Camera Is Off",
  emptySubtitle: "100% local processing. Show Peace to blur, Finger Heart for particles, or hold Open Palm to trigger a photo timer.",
  btnStartCamera: "Start Camera",
  btnStopCamera: "Stop Camera",
  btnConnecting: "Connecting...",
  btnWait: "Please Wait...",
  btnSnapshot: "Take Photo",
  btnRecordStart: "Record Clip",
  btnRecordStop: "Stop Rec",
  btnPanicBlurOn: "Manual Blur: ON",
  btnPanicBlurOff: "Manual Blur",
  btnMusicPlay: "Music (0:23 - 0:52)",
  btnMusicStop: "Stop Music",
  btnGlossary: "Gesture Guide",
  hudInactive: "Camera Inactive",
  hudScanning: "Scanning Gestures...",
  hudPeace: "PEACE (BLUR ACTIVE)",
  hudManualBlur: "MANUAL BLUR ACTIVE",
  hudAntiPeep: "ANTI-PEEP (>1 FACE)",
  hudTwoHandHeart: "TWO-HAND HEART",
  hudFingerHeart: "FINGER HEART",
  hudMiddleFinger: "MIDDLE FINGER",
  hudScubaCat: "KICAU SCUBA CAT",
  hudOpenPalm: "HOLD FOR PHOTO...",
  hudOkSign: "OK (CYCLE FILTER)",
  hudThumbsUp: "THUMBS UP",
  runtimeFaces: "Faces",
  runtimeHands: "Hands",
  sectionCamera: "Camera & Effects",
  labelCameraSelect: "Camera Source",
  cameraDefault: "Default Camera",
  labelQuality: "Camera Resolution",
  qualitySd: "480p (Fast)",
  qualityHd: "720p (Sharp)",
  labelBlurMode: "Blur Mode",
  blurModeFull: "Full Screen",
  blurModeFace: "Faces Only",
  blurModePixelate: "Pixelate Faces",
  labelColorFilter: "Color Filter",
  filterNormal: "Normal",
  filterMono: "Monochrome",
  filterWarm: "Warm Vintage",
  filterCyber: "Cyberpunk Neon",
  labelBlurIntensity: "Blur Intensity",
  labelSensitivity: "Detection Sensitivity",
  labelVolume: "Audio Volume",
  switchSkeleton: "Hand Skeleton",
  switchMirror: "Mirror Camera",
  switchAntiPeep: "Auto Anti-Peep (>1 Face)",
  switchAutoPalmPhoto: "Auto Photo (5 Fingers 2s)",
  switchRecordMic: "Record Microphone Audio",
  switchCrownLove: "Love Halo Crown",
  switchCrownCheeky: "Cheeky Halo Crown",
  fingerTitle: "Real-Time Finger Diagnostics",
  fingerEmpty: "No hands detected yet",
  fingerUp: "UP",
  fingerFolded: "FOLDED",
  fingerNames: { thumb: "Thumb", index: "Index", middle: "Middle", ring: "Ring", pinky: "Pinky" },
  handRight: "Right Hand",
  handLeft: "Left Hand",
  handUnknown: "Hand",
  handPrimary: "Primary",
  handSecondary: "Secondary",
  glossaryTitle: "Interactive Gesture Guide",
  glossarySub: "Cards light up in real time when detected",
  glossaryCloseAria: "Close gesture guide",
  glossaryItems: {
    peace: {
      name: "Peace Sign",
      desc: "Raise index and middle fingers in a V shape while folding ring and pinky.",
      effect: "Effect: Privacy blur active",
    },
    fingerHeart: {
      name: "Finger Heart",
      desc: "Pinch or cross your thumb and index fingertips to form a mini heart.",
      effect: "Effect: Floating heart particles",
    },
    twoHandHeart: {
      name: "Two-Hand Heart",
      desc: "Join both index fingertips at the top and both thumbs at the bottom.",
      effect: "Effect: Big heart particle burst",
    },
    middleFinger: {
      name: "Middle Finger",
      desc: "Extend middle finger upright while folding index, ring, and pinky.",
      effect: "Effect: Cheeky particles",
    },
    scubacat: {
      name: "Cover Nose & Wave",
      desc: "Hold one hand near your nose while waving your other hand beside you.",
      effect: "Effect: Scuba Cat GIF + Kicau audio",
    },
    openPalm: {
      name: "Open Palm (5 Fingers)",
      desc: "Hold all five fingers steady toward the camera for ~1.8 seconds.",
      effect: "Effect: Automatic 3-2-1 photo timer",
    },
    okSign: {
      name: "OK Sign",
      desc: "Touch thumb and index tips in a circle while keeping middle, ring, pinky up.",
      effect: "Effect: Cycle canvas color filter",
    },
    thumbsUp: {
      name: "Thumbs Up",
      desc: "Point your thumb straight up with the remaining four fingers folded.",
      effect: "Effect: Star & thumbs-up burst",
    },
  },
  shortcutsHint: "Shortcuts: Space (Camera) · B (Manual Blur) · S (Photo) · R (Record) · M (Music) · F (Focus Mode)",
  footer: "Processed 100% locally on your device for complete privacy.",
  errInUse: "Camera is already in use by another app. Close it and try again.",
  errPermission: "Camera permission denied. Grant access and retry.",
  errNotFound: "No camera device found. Make sure a webcam is connected.",
  errGenericCam: "Unable to access camera",
  errAudioMissing: "Audio failed to play. Ensure MP3 files exist in public/media/.",
  errRecorderUnsupported: "Browser or WebView does not support WebM video recording.",
  toastSnapshotSaved: "Photo saved.",
  toastRecordingSaved: "Video clip saved.",
  toastFilterChanged: "Active filter:",
  countdownCapture: "Capturing in",
};

export function getStrings(lang: Language): I18nStrings {
  return lang === "en" ? EN : ID;
}

export function formatHandedness(h: Handedness, s: I18nStrings, mirror: boolean): string {
  if (h === "Unknown") return s.handUnknown;
  // MediaPipe reports image-space handedness; when mirrored preview matches selfie view, Left/Right aligns naturally
  const effective = mirror ? h : h === "Left" ? "Right" : "Left";
  return effective === "Right" ? s.handRight : s.handLeft;
}

export function getBlurModeLabel(mode: BlurMode, s: I18nStrings): string {
  switch (mode) {
    case "face": return s.blurModeFace;
    case "pixelate": return s.blurModePixelate;
    default: return s.blurModeFull;
  }
}

export function getColorFilterLabel(mode: ColorFilterMode, s: I18nStrings): string {
  switch (mode) {
    case "mono": return s.filterMono;
    case "warm": return s.filterWarm;
    case "cyber": return s.filterCyber;
    default: return s.filterNormal;
  }
}
