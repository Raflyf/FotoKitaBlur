import "./ui/styles.css";
import { AudioBridge } from "./core/audio";
import { FaceTracker } from "./core/faceTracker";
import { createScubaWaveState, evaluateGestures } from "./core/gestures";
import { CHEEKY_CROWN_EMOJIS, CHEEKY_EMOJIS, HEART_EMOJIS, ParticleSystem } from "./core/particles";
import { SceneRenderer } from "./core/renderer";
import type { CrownMode, FingerStates, GestureFrameResult, HandInput } from "./core/types";
import { VisionEngine } from "./core/vision";

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element: #${id}`);
  return node as T;
}

const video = el<HTMLVideoElement>("webcam");
const canvas = el<HTMLCanvasElement>("output-canvas");
const btnToggle = el<HTMLButtonElement>("btn-toggle");
const btnMusic = el<HTMLButtonElement>("btn-music");
const btnGlossary = el<HTMLButtonElement>("btn-glossary");
const btnGlossaryClose = el<HTMLButtonElement>("btn-glossary-close");
const glossaryPanel = el<HTMLDivElement>("glossary-panel");
const statusBadge = el<HTMLDivElement>("status-badge");
const statusText = el<HTMLSpanElement>("status-text");
const loadingPlaceholder = el<HTMLDivElement>("loading-placeholder");
const loadingText = el<HTMLSpanElement>("loading-text");
const hudStatus = el<HTMLDivElement>("hud-status");
const hudFps = el<HTMLDivElement>("hud-fps");
const catVideoEl = el<HTMLImageElement>("cat-video");
const blurInput = el<HTMLInputElement>("input-blur");
const blurLabel = el<HTMLSpanElement>("label-blur");
const confInput = el<HTMLInputElement>("input-conf");
const confLabel = el<HTMLSpanElement>("label-conf");
const checkSkeleton = el<HTMLInputElement>("check-skeleton");
const checkCrown = el<HTMLInputElement>("check-crown");
const checkCheeky = el<HTMLInputElement>("check-cheeky");

const fingerEls: Record<keyof FingerStates, HTMLElement | null> = {
  thumb: document.querySelector("#finger-thumb .finger-status"),
  index: document.querySelector("#finger-index .finger-status"),
  middle: document.querySelector("#finger-middle .finger-status"),
  ring: document.querySelector("#finger-ring .finger-status"),
  pinky: document.querySelector("#finger-pinky .finger-status"),
};

const ICON_MUSIC_PLAY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg> Musik (0:23 - 0:52)';
const ICON_MUSIC_STOP = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg> Stop Musik';

const vision = new VisionEngine();
const faceTracker = new FaceTracker();
const particles = new ParticleSystem();
const renderer = new SceneRenderer(canvas);
const audio = new AudioBridge();

const HOLD_FRAMES = 16;
const SCUBA_HOLD_FRAMES = 30;
const VISION_MIN_GAP_MS = 45;
const CROWN_ANGULAR_SPEED = 2.4;

let mediaStream: MediaStream | null = null;
let isModelReady = false;
let isCameraActive = false;
let animFrameId: number | null = null;
let isDetecting = false;
let nextDetectTime = 0;
let lastFrameMs = 0;
let lastFpsTime = 0;
let fpsCounter = 0;
let crownAngle = 0;
let peaceHoldTimer = 0;
let scubacatHoldTimer = 0;
let lastHeartParticleTime = 0;
let lastCheekyParticleTime = 0;
let scubaWaveState = createScubaWaveState();
let latestHands: HandInput[] = [];
let latestGestures: GestureFrameResult = {
  peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
  heartSpawns: [], cheekySpawns: [],
  fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
};

function updateFingerUI(finger: keyof FingerStates, isUp: boolean): void {
  const target = fingerEls[finger];
  if (!target) return;
  target.className = isUp ? "finger-status up" : "finger-status folded";
  target.textContent = isUp ? "UP" : "FOLDED";
}

function updateAllFingersUI(fingers: FingerStates): void {
  updateFingerUI("thumb", fingers.thumb);
  updateFingerUI("index", fingers.index);
  updateFingerUI("middle", fingers.middle);
  updateFingerUI("ring", fingers.ring);
  updateFingerUI("pinky", fingers.pinky);
}

function resetFingerUI(): void {
  updateAllFingersUI({ thumb: false, index: false, middle: false, ring: false, pinky: false });
}

function updateHudStatus(isBlurActive: boolean, gestures: GestureFrameResult, isScubaActive: boolean): void {
  if (isScubaActive) {
    hudStatus.className = "hud-pill active-cheeky";
    hudStatus.textContent = "\u{1F431} KICAU SCUBA CAT ACTIVE";
  } else if (isBlurActive) {
    hudStatus.className = "hud-pill active-peace";
    hudStatus.textContent = "\u270C\uFE0F PEACE (BLUR ACTIVE)";
  } else if (gestures.twoHandHeart) {
    hudStatus.className = "hud-pill active-heart";
    hudStatus.textContent = "\u{1FAF6} TWO-HAND HEART";
  } else if (gestures.fingerHeart) {
    hudStatus.className = "hud-pill active-heart";
    hudStatus.textContent = "\u{1FAF0} FINGER HEART";
  } else if (gestures.middleFinger) {
    hudStatus.className = "hud-pill active-cheeky";
    hudStatus.textContent = "\u{1F595} JARI TENGAH";
  } else {
    hudStatus.className = "hud-pill";
    hudStatus.textContent = "Memindai Gestur...";
  }
}

async function initVisionModels(): Promise<void> {
  try {
    const confVal = (Number.parseInt(confInput.value, 10) || 50) / 100;
    await vision.init(confVal, (msg) => { loadingText.textContent = msg; });
    isModelReady = true;
    loadingPlaceholder.style.display = "none";
    statusBadge.className = "status-badge ready";
    statusText.textContent = "Model Siap";
    btnToggle.disabled = false;
    btnToggle.textContent = "Nyalakan Kamera";
    btnToggle.className = "btn btn-flex btn-primary";
  } catch (err) {
    console.error("Gagal memuat model vision:", err);
    loadingText.textContent = "Gagal memuat model AI lokal.";
    statusText.textContent = "Error AI";
  }
}

async function startCamera(): Promise<void> {
  if (!isModelReady) return;
  audio.unlockWebAudio();
  btnToggle.disabled = true;
  btnToggle.textContent = "Menghubungkan Kamera...";
  try {
    let stream: MediaStream | null = null;
    let lastErr: unknown = null;
    const tiers: MediaStreamConstraints[] = [
      { video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false },
    ];
    for (const c of tiers) {
      try { stream = await navigator.mediaDevices.getUserMedia(c); if (stream) break; }
      catch (e) { lastErr = e; }
    }
    if (!stream) throw lastErr instanceof Error ? lastErr : new Error("Tidak dapat mengakses aliran kamera.");
    mediaStream = stream;
    video.srcObject = stream;
    await new Promise<void>((resolve) => {
      if (video.videoWidth > 0 && video.videoHeight > 0) { resolve(); return; }
      const onLoaded = (): void => { video.removeEventListener("loadedmetadata", onLoaded); resolve(); };
      video.addEventListener("loadedmetadata", onLoaded);
      window.setTimeout(resolve, 1000);
    });
    await video.play().catch((e) => console.warn("video.play warning:", e));
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.min(1.0, 640 / vw);
    renderer.resize(Math.round(vw * scale), Math.round(vh * scale));
    isCameraActive = true;
    btnToggle.disabled = false;
    btnToggle.textContent = "Matikan Kamera";
    btnToggle.className = "btn btn-flex btn-primary btn-active-danger";
    statusBadge.className = "status-badge active";
    statusText.textContent = "Kamera Aktif";
    hudStatus.className = "hud-pill";
    hudStatus.textContent = "Memindai Gestur...";
    const now = performance.now();
    lastFrameMs = now; lastFpsTime = now; nextDetectTime = 0; fpsCounter = 0;
    animFrameId = requestAnimationFrame(processNextFrame);
  } catch (err) {
    console.error("Gagal membuka kamera:", err);
    const name = err instanceof Error ? err.name : "";
    const message = err instanceof Error ? err.message : String(err);
    let userMsg = `Tidak dapat mengakses kamera: ${message || name}`;
    if (name === "NotReadableError" || name === "TrackStartError") userMsg = "Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.";
    else if (name === "NotAllowedError" || name === "PermissionDeniedError") userMsg = "Izin kamera ditolak. Pastikan izin kamera telah diberikan.";
    else if (name === "NotFoundError" || name === "DevicesNotFoundError") userMsg = "Perangkat kamera tidak ditemukan. Pastikan webcam terhubung.";
    window.alert(userMsg);
    btnToggle.disabled = false;
    btnToggle.textContent = "Nyalakan Kamera";
    btnToggle.className = "btn btn-flex btn-primary";
  }
}

function stopCamera(): void {
  if (animFrameId !== null) { cancelAnimationFrame(animFrameId); animFrameId = null; }
  if (mediaStream) { mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null; }
  video.srcObject = null;
  isCameraActive = false; isDetecting = false;
  latestHands = [];
  latestGestures = {
    peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
    heartSpawns: [], cheekySpawns: [],
    fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
  };
  faceTracker.reset(); particles.clear();
  scubaWaveState = createScubaWaveState();
  peaceHoldTimer = 0; scubacatHoldTimer = 0;
  catVideoEl.style.display = "none";
  audio.stopKicau(); renderer.clear();
  btnToggle.textContent = "Nyalakan Kamera";
  btnToggle.className = "btn btn-flex btn-primary";
  statusBadge.className = "status-badge ready";
  statusText.textContent = "Kamera Dimatikan";
  hudStatus.className = "hud-pill";
  hudStatus.textContent = "Kamera Nonaktif";
  hudFps.textContent = "FPS: 0";
  resetFingerUI();
}

function runVisionInference(now: number): void {
  if (!vision.isReady || isDetecting || !video.videoWidth) return;
  isDetecting = true;
  try {
    const forceFace = faceTracker.getTracks().length === 0;
    const out = vision.detect(video, now, forceFace);
    latestHands = out.hands;
    if (out.faces !== null) faceTracker.update(out.faces);
    const ar = (video.videoWidth || 640) / Math.max(1, video.videoHeight || 480);
    const res = evaluateGestures(latestHands, faceTracker.getTracks(), scubaWaveState, ar);
    scubaWaveState = res.nextScubaState;
    latestGestures = res.gestures;
    updateAllFingersUI(latestGestures.fingers);
  } catch (err) { console.warn("Detection frame skipped:", err); }
  finally { isDetecting = false; nextDetectTime = performance.now() + VISION_MIN_GAP_MS; }
}

function processNextFrame(now: number): void {
  if (!isCameraActive) return;
  const dtMs = Math.min(50, Math.max(4, now - lastFrameMs));
  lastFrameMs = now;
  const dtScale = dtMs / 16.6667;
  fpsCounter++;
  if (now - lastFpsTime >= 1000) {
    hudFps.textContent = `FPS: ${Math.round((fpsCounter * 1000) / (now - lastFpsTime))}`;
    fpsCounter = 0; lastFpsTime = now;
  }
  if (video.readyState >= 2 && !isDetecting && now >= nextDetectTime) runVisionInference(now);
  if (latestGestures.peace) peaceHoldTimer = HOLD_FRAMES;
  else if (peaceHoldTimer > 0) peaceHoldTimer--;
  const isBlurActive = peaceHoldTimer > 0;
  const blurPx = Number.parseInt(blurInput.value, 10) || 25;
  const w = canvas.width, h = canvas.height;
  if (latestGestures.heartSpawns.length > 0) {
    if (now - lastHeartParticleTime >= 120) {
      lastHeartParticleTime = now;
      for (const pt of latestGestures.heartSpawns) {
        if (particles.count < 20) particles.spawn((1.0 - pt.x) * w, pt.y * h, HEART_EMOJIS);
      }
    }
    latestGestures.heartSpawns = [];
  }
  if (latestGestures.cheekySpawns.length > 0) {
    if (now - lastCheekyParticleTime >= 120) {
      lastCheekyParticleTime = now;
      for (const pt of latestGestures.cheekySpawns) {
        if (particles.count < 20) particles.spawn((1.0 - pt.x) * w, pt.y * h, CHEEKY_EMOJIS);
      }
    }
    latestGestures.cheekySpawns = [];
  }
  const crownMode: CrownMode = checkCheeky.checked ? "cheeky" : checkCrown.checked ? "love" : "none";
  const faces = faceTracker.getTracks();
  if (crownMode !== "none" && faces.length > 0) {
    crownAngle += CROWN_ANGULAR_SPEED * (dtMs / 1000);
    if (Math.random() < 0.04 && particles.count < 15) {
      particles.spawn(Math.random() * w, Math.random() * h * 0.7, crownMode === "cheeky" ? CHEEKY_CROWN_EMOJIS : HEART_EMOJIS);
    }
  }
  renderer.render(video, latestHands, faces, particles, {
    blurActive: isBlurActive, blurPx, showSkeleton: checkSkeleton.checked, crownMode, crownAngle, dtScale,
  });
  if (latestGestures.scubacat) scubacatHoldTimer = SCUBA_HOLD_FRAMES;
  else if (scubacatHoldTimer > 0) scubacatHoldTimer--;
  const isScubaActive = scubacatHoldTimer > 0;
  if (isScubaActive) {
    if (catVideoEl.style.display !== "block") catVideoEl.style.display = "block";
    audio.playKicau();
  } else {
    if (catVideoEl.style.display !== "none") catVideoEl.style.display = "none";
    audio.stopKicau();
  }
  updateHudStatus(isBlurActive, latestGestures, isScubaActive);
  animFrameId = requestAnimationFrame(processNextFrame);
}

btnToggle.addEventListener("click", () => { if (isCameraActive) stopCamera(); else void startCamera(); });
blurInput.addEventListener("input", () => {
  const v = Number.parseInt(blurInput.value, 10) || 25;
  blurLabel.textContent = `${v}px`;
  if (peaceHoldTimer > 0) renderer.setBlurFilter(true, v);
});
confInput.addEventListener("input", () => { confLabel.textContent = `${confInput.value}%`; });
confInput.addEventListener("change", () => { if (vision.isReady) void vision.setConfidence((Number.parseInt(confInput.value, 10) || 50) / 100); });
checkCrown.addEventListener("change", () => { if (checkCrown.checked) checkCheeky.checked = false; });
checkCheeky.addEventListener("change", () => { if (checkCheeky.checked) checkCrown.checked = false; });
btnMusic.addEventListener("click", async () => {
  audio.unlockWebAudio();
  const playing = await audio.toggleMusic();
  btnMusic.className = playing ? "btn btn-flex btn-secondary btn-music-playing" : "btn btn-flex btn-secondary";
  btnMusic.innerHTML = playing ? ICON_MUSIC_STOP : ICON_MUSIC_PLAY;
});
btnGlossary.addEventListener("click", () => {
  const isHidden = glossaryPanel.hasAttribute("hidden");
  if (isHidden) { glossaryPanel.removeAttribute("hidden"); btnGlossary.setAttribute("aria-expanded", "true"); }
  else { glossaryPanel.setAttribute("hidden", ""); btnGlossary.setAttribute("aria-expanded", "false"); }
});
btnGlossaryClose.addEventListener("click", () => { glossaryPanel.setAttribute("hidden", ""); btnGlossary.setAttribute("aria-expanded", "false"); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !glossaryPanel.hasAttribute("hidden")) { glossaryPanel.setAttribute("hidden", ""); btnGlossary.setAttribute("aria-expanded", "false"); } });
window.addEventListener("beforeunload", () => { stopCamera(); vision.dispose(); audio.dispose(); });
void initVisionModels();
