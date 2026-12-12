import "./ui/styles.css";
import { AudioBridge, type RecordingAudioHandle } from "./core/audio";
import { FaceTracker } from "./core/faceTracker";
import { createScubaWaveState, evaluateGestures } from "./core/gestures";
import { formatHandedness, getColorFilterLabel, getStrings } from "./core/i18n";
import { CHEEKY_CROWN_EMOJIS, CHEEKY_EMOJIS, HEART_EMOJIS, ParticleSystem, THUMBS_UP_EMOJIS } from "./core/particles";
import { SceneRenderer, toScreenX } from "./core/renderer";
import { loadSettings, saveSettings } from "./core/settings";
import { GestureStabilizer, HandLandmarkSmoother, type StabilizedGestures } from "./core/smoothing";
import type { BlurMode, ColorFilterMode, FingerStates, GestureFrameResult, HandInput } from "./core/types";
import { VisionClient } from "./core/visionClient";

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element: #${id}`);
  return node as T;
}

const appShell = el<HTMLDivElement>("app-shell");
const video = el<HTMLVideoElement>("webcam");
const canvas = el<HTMLCanvasElement>("output-canvas");
const subtitleText = el<HTMLSpanElement>("subtitle-text");
const btnLang = el<HTMLButtonElement>("btn-lang");
const btnLangText = el<HTMLSpanElement>("btn-lang-text");
const btnClean = el<HTMLButtonElement>("btn-clean");
const btnCleanText = el<HTMLSpanElement>("btn-clean-text");
const btnExitClean = el<HTMLButtonElement>("btn-exit-clean");
const statusBadge = el<HTMLDivElement>("status-badge");
const statusText = el<HTMLSpanElement>("status-text");
const loadingPlaceholder = el<HTMLDivElement>("loading-placeholder");
const loadingText = el<HTMLSpanElement>("loading-text");
const emptyOverlay = el<HTMLDivElement>("empty-overlay");
const emptyTitle = el<HTMLDivElement>("empty-title");
const emptySubtitle = el<HTMLParagraphElement>("empty-subtitle");
const btnEmptyStart = el<HTMLButtonElement>("btn-empty-start");
const hudStatus = el<HTMLDivElement>("hud-status");
const hudRuntime = el<HTMLDivElement>("hud-runtime");
const hudFps = el<HTMLDivElement>("hud-fps");
const countdownOverlay = el<HTMLDivElement>("countdown-overlay");
const countdownLabel = el<HTMLDivElement>("countdown-label");
const countdownNumber = el<HTMLDivElement>("countdown-number");
const errorBanner = el<HTMLDivElement>("error-banner");
const errorText = el<HTMLSpanElement>("error-text");
const btnErrorClose = el<HTMLButtonElement>("btn-error-close");
const toastBanner = el<HTMLDivElement>("toast-banner");
const toastText = el<HTMLSpanElement>("toast-text");
const catVideoEl = el<HTMLImageElement>("cat-video");

const btnToggle = el<HTMLButtonElement>("btn-toggle");
const btnPanicBlur = el<HTMLButtonElement>("btn-panic-blur");
const btnPanicText = el<HTMLSpanElement>("btn-panic-text");
const btnSnapshot = el<HTMLButtonElement>("btn-snapshot");
const btnSnapshotText = el<HTMLSpanElement>("btn-snapshot-text");
const btnRecord = el<HTMLButtonElement>("btn-record");
const btnRecordText = el<HTMLSpanElement>("btn-record-text");
const btnMusic = el<HTMLButtonElement>("btn-music");
const btnMusicText = el<HTMLSpanElement>("btn-music-text");
const shortcutsHint = el<HTMLDivElement>("shortcuts-hint");
const footerText = el<HTMLElement>("footer-text");

const tabSettings = el<HTMLButtonElement>("tab-settings");
const tabSettingsText = el<HTMLSpanElement>("tab-settings-text");
const tabGlossary = el<HTMLButtonElement>("tab-glossary");
const tabGlossaryText = el<HTMLSpanElement>("tab-glossary-text");
const panelSettings = el<HTMLDivElement>("panel-settings");
const panelGlossary = el<HTMLDivElement>("panel-glossary");
const glossaryTitle = el<HTMLDivElement>("glossary-title");
const glossarySub = el<HTMLDivElement>("glossary-sub");

const selectCamera = el<HTMLSelectElement>("select-camera");
const selectQuality = el<HTMLSelectElement>("select-quality");
const selectBlurMode = el<HTMLSelectElement>("select-blur-mode");
const selectColorFilter = el<HTMLSelectElement>("select-color-filter");
const labelCameraSelect = el<HTMLSpanElement>("label-camera-select");
const labelQuality = el<HTMLSpanElement>("label-quality");
const labelBlurMode = el<HTMLSpanElement>("label-blur-mode");
const labelColorFilter = el<HTMLSpanElement>("label-color-filter");

const blurInput = el<HTMLInputElement>("input-blur");
const blurLabel = el<HTMLSpanElement>("label-blur");
const blurTitle = el<HTMLLabelElement>("label-blur-title");
const confInput = el<HTMLInputElement>("input-conf");
const confLabel = el<HTMLSpanElement>("label-conf");
const confTitle = el<HTMLLabelElement>("label-conf-title");
const volumeInput = el<HTMLInputElement>("input-volume");
const volumeLabel = el<HTMLSpanElement>("label-volume");
const volumeTitle = el<HTMLLabelElement>("label-volume-title");

const checkSkeleton = el<HTMLInputElement>("check-skeleton");
const checkMirror = el<HTMLInputElement>("check-mirror");
const checkAntiPeep = el<HTMLInputElement>("check-anti-peep");
const checkAutoPalm = el<HTMLInputElement>("check-auto-palm");
const checkRecordMic = el<HTMLInputElement>("check-record-mic");
const checkCrown = el<HTMLInputElement>("check-crown");
const checkCheeky = el<HTMLInputElement>("check-cheeky");
const labelSkeleton = el<HTMLLabelElement>("label-skeleton");
const labelMirror = el<HTMLLabelElement>("label-mirror");
const labelAntiPeep = el<HTMLLabelElement>("label-anti-peep");
const labelAutoPalm = el<HTMLLabelElement>("label-auto-palm");
const labelRecordMic = el<HTMLLabelElement>("label-record-mic");
const labelCrown = el<HTMLLabelElement>("label-crown");
const labelCheeky = el<HTMLLabelElement>("label-cheeky");

const fingerTitle = el<HTMLSpanElement>("finger-title");
const fingerHandBadge = el<HTMLSpanElement>("finger-hand-badge");
const fingerSecondary = el<HTMLDivElement>("finger-secondary");

const fingerNameEls: Record<keyof FingerStates, HTMLElement | null> = {
  thumb: document.querySelector("#finger-thumb .finger-name"),
  index: document.querySelector("#finger-index .finger-name"),
  middle: document.querySelector("#finger-middle .finger-name"),
  ring: document.querySelector("#finger-ring .finger-name"),
  pinky: document.querySelector("#finger-pinky .finger-name"),
};

const fingerStatusEls: Record<keyof FingerStates, HTMLElement | null> = {
  thumb: document.querySelector("#finger-thumb .finger-status"),
  index: document.querySelector("#finger-index .finger-status"),
  middle: document.querySelector("#finger-middle .finger-status"),
  ring: document.querySelector("#finger-ring .finger-status"),
  pinky: document.querySelector("#finger-pinky .finger-status"),
};

const glossaryCards = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>(".glossary-card[data-gesture]").forEach((card) => {
  const key = card.dataset.gesture;
  if (key) glossaryCards.set(key, card);
});

const settings = loadSettings();
const vision = new VisionClient();
const faceTracker = new FaceTracker();
const landmarkSmoother = new HandLandmarkSmoother();
const gestureStabilizer = new GestureStabilizer();
const particles = new ParticleSystem();
const renderer = new SceneRenderer(canvas);
const audio = new AudioBridge((errMsg) => {
  const s = getStrings(settings.language);
  showError(`${s.errAudioMissing} (${errMsg})`);
  btnMusic.className = "btn btn-secondary";
  btnMusic.setAttribute("aria-pressed", "false");
  btnMusicText.textContent = s.btnMusicPlay;
});

const VISION_MIN_GAP_MS = 32;
const CROWN_ANGULAR_SPEED = 2.4;
const FILTER_CYCLE: readonly ColorFilterMode[] = ["normal", "mono", "warm", "cyber"];

let mediaStream: MediaStream | null = null;
let mediaRecorder: MediaRecorder | null = null;
let recordedChunks: Blob[] = [];
let isStartingRecording = false;
let activeRecordingAudio: RecordingAudioHandle | null = null;
let isModelReady = false;
let isCameraActive = false;
let isCleanMode = false;
let manualBlur = false;
let animFrameId: number | null = null;
let nextDetectTime = 0;
let lastFrameMs = 0;
let lastFpsTime = 0;
let fpsCounter = 0;
let crownAngle = 0;
let flashAlpha = 0;
let countdownTimerId: number | null = null;
let countdownRemaining = 0;
let toastTimerId: number | null = null;
let lastHeartParticleTime = 0;
let lastCheekyParticleTime = 0;
let lastThumbsParticleTime = 0;

let lastHudSig = "";
let lastRuntimeSig = "";
let lastFingerSig = "";
let lastGlossarySig = "";

let scubaWaveState = createScubaWaveState();
let latestHands: HandInput[] = [];
let latestGestures: GestureFrameResult = {
  peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
  openPalm: false, okSign: false, thumbsUp: false,
  heartSpawns: [], cheekySpawns: [], thumbsUpSpawns: [],
  fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
  secondaryFingers: null,
  primaryHandedness: "Unknown",
  secondaryHandedness: null,
};
let latestStable: StabilizedGestures = {
  peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
  openPalm: false, okSign: false, thumbsUp: false,
  okCycleTriggered: false, openPalmHoldProgress: 0, openPalmTriggered: false,
};

function showError(msg: string): void {
  errorText.textContent = msg;
  errorBanner.hidden = false;
}

function hideError(): void {
  errorBanner.hidden = true;
}

function showToast(msg: string): void {
  toastText.textContent = msg;
  toastBanner.hidden = false;
  if (toastTimerId !== null) window.clearTimeout(toastTimerId);
  toastTimerId = window.setTimeout(() => {
    toastBanner.hidden = true;
    toastTimerId = null;
  }, 2400);
}

function formatStamp(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applySettingsToControls(): void {
  blurInput.value = String(settings.blurPx);
  blurLabel.textContent = `${settings.blurPx}px`;
  confInput.value = String(settings.confidencePct);
  confLabel.textContent = `${settings.confidencePct}%`;
  volumeInput.value = String(settings.volumePct);
  volumeLabel.textContent = `${settings.volumePct}%`;
  audio.setVolume(settings.volumePct / 100);

  selectQuality.value = settings.captureQuality;
  selectBlurMode.value = settings.blurMode;
  selectColorFilter.value = settings.colorFilter;

  checkSkeleton.checked = settings.showSkeleton;
  checkMirror.checked = settings.mirrorVideo;
  checkAntiPeep.checked = settings.antiPeep;
  checkAutoPalm.checked = settings.autoPalmPhoto;
  checkRecordMic.checked = settings.recordMic;
  checkCrown.checked = settings.crownMode === "love";
  checkCheeky.checked = settings.crownMode === "cheeky";
}

function applyTranslations(): void {
  const s = getStrings(settings.language);
  document.documentElement.lang = settings.language;
  document.title = s.pageTitle;
  subtitleText.textContent = s.subtitle;
  btnLangText.textContent = s.btnLangLabel;
  btnCleanText.textContent = s.btnCleanMode;
  btnExitClean.textContent = s.btnExitCleanMode;

  emptyTitle.textContent = s.emptyTitle;
  emptySubtitle.textContent = s.emptySubtitle;
  btnEmptyStart.textContent = s.btnStartCamera;

  if (!isModelReady) {
    statusText.textContent = s.statusLoading;
    loadingText.textContent = s.loadingModels;
    btnToggle.textContent = s.btnWait;
  } else if (isCameraActive) {
    statusText.textContent = s.statusActive;
    btnToggle.textContent = s.btnStopCamera;
  } else {
    statusText.textContent = s.statusReady;
    btnToggle.textContent = s.btnStartCamera;
  }

  btnPanicText.textContent = manualBlur ? s.btnPanicBlurOn : s.btnPanicBlurOff;
  btnSnapshotText.textContent = s.btnSnapshot;
  btnRecordText.textContent = mediaRecorder && mediaRecorder.state === "recording" ? s.btnRecordStop : s.btnRecordStart;
  btnMusicText.textContent = audio.isMusicPlaying ? s.btnMusicStop : s.btnMusicPlay;
  shortcutsHint.textContent = s.shortcutsHint;
  footerText.textContent = s.footer;

  tabSettingsText.textContent = s.sectionCamera;
  tabGlossaryText.textContent = s.btnGlossary;
  labelCameraSelect.textContent = s.labelCameraSelect;
  labelQuality.textContent = s.labelQuality;
  labelBlurMode.textContent = s.labelBlurMode;
  labelColorFilter.textContent = s.labelColorFilter;

  if (selectCamera.options[0] && selectCamera.options[0].value === "") {
    selectCamera.options[0].textContent = s.cameraDefault;
  }
  selectQuality.options[0]!.textContent = s.qualitySd;
  selectQuality.options[1]!.textContent = s.qualityHd;
  selectBlurMode.options[0]!.textContent = s.blurModeFull;
  selectBlurMode.options[1]!.textContent = s.blurModeFace;
  selectBlurMode.options[2]!.textContent = s.blurModePixelate;
  selectColorFilter.options[0]!.textContent = s.filterNormal;
  selectColorFilter.options[1]!.textContent = s.filterMono;
  selectColorFilter.options[2]!.textContent = s.filterWarm;
  selectColorFilter.options[3]!.textContent = s.filterCyber;

  blurTitle.textContent = s.labelBlurIntensity;
  confTitle.textContent = s.labelSensitivity;
  volumeTitle.textContent = s.labelVolume;
  labelSkeleton.textContent = s.switchSkeleton;
  labelMirror.textContent = s.switchMirror;
  labelAntiPeep.textContent = s.switchAntiPeep;
  labelAutoPalm.textContent = s.switchAutoPalmPhoto;
  labelRecordMic.textContent = s.switchRecordMic;
  labelCrown.textContent = s.switchCrownLove;
  labelCheeky.textContent = s.switchCrownCheeky;

  fingerTitle.textContent = s.fingerTitle;
  for (const key of Object.keys(fingerNameEls) as (keyof FingerStates)[]) {
    const node = fingerNameEls[key];
    if (node) node.textContent = s.fingerNames[key];
  }

  glossaryTitle.textContent = s.glossaryTitle;
  glossarySub.textContent = s.glossarySub;
  for (const [key, card] of glossaryCards.entries()) {
    const entry = s.glossaryItems[key as keyof typeof s.glossaryItems];
    if (!entry) continue;
    const nameEl = card.querySelector(".glossary-name");
    const descEl = card.querySelector(".glossary-desc");
    const effEl = card.querySelector(".glossary-effect");
    if (nameEl) nameEl.textContent = entry.name;
    if (descEl) descEl.textContent = entry.desc;
    if (effEl) effEl.textContent = entry.effect;
  }

  countdownLabel.textContent = s.countdownCapture;
  lastHudSig = "";
  lastFingerSig = "";
  lastRuntimeSig = "";
  if (!isCameraActive) hudStatus.textContent = s.hudInactive;
  updateFingerDiagnosticsUI();
}

function updateFingerDiagnosticsUI(): void {
  const s = getStrings(settings.language);
  const f = latestGestures.fingers;
  const sig = `${settings.language}|${latestHands.length}|${latestGestures.primaryHandedness}|${f.thumb}${f.index}${f.middle}${f.ring}${f.pinky}|${latestGestures.secondaryHandedness}|${JSON.stringify(latestGestures.secondaryFingers)}`;
  if (sig === lastFingerSig) return;
  lastFingerSig = sig;

  for (const key of ["thumb", "index", "middle", "ring", "pinky"] as const) {
    const elStatus = fingerStatusEls[key];
    if (!elStatus) continue;
    const up = f[key];
    elStatus.className = up ? "finger-status up" : "finger-status folded";
    elStatus.textContent = up ? s.fingerUp : s.fingerFolded;
  }

  if (latestHands.length === 0) {
    fingerHandBadge.textContent = s.fingerEmpty;
    fingerSecondary.hidden = true;
    return;
  }

  fingerHandBadge.textContent = formatHandedness(latestGestures.primaryHandedness, s, settings.mirrorVideo);
  if (latestGestures.secondaryFingers && latestGestures.secondaryHandedness) {
    const sf = latestGestures.secondaryFingers;
    const upList: string[] = [];
    if (sf.thumb) upList.push(s.fingerNames.thumb);
    if (sf.index) upList.push(s.fingerNames.index);
    if (sf.middle) upList.push(s.fingerNames.middle);
    if (sf.ring) upList.push(s.fingerNames.ring);
    if (sf.pinky) upList.push(s.fingerNames.pinky);
    const label = formatHandedness(latestGestures.secondaryHandedness, s, settings.mirrorVideo);
    fingerSecondary.textContent = `${label}: ${upList.length > 0 ? upList.join(", ") : s.fingerFolded}`;
    fingerSecondary.hidden = false;
  } else {
    fingerSecondary.hidden = true;
  }
}

function updateHudAndGlossary(isBlurActive: boolean, antiPeepActive: boolean, st: StabilizedGestures): void {
  const s = getStrings(settings.language);
  let cls = "hud-pill";
  let text = s.hudScanning;

  if (st.scubacat) {
    cls = "hud-pill active-cheeky";
    text = s.hudScubaCat;
  } else if (antiPeepActive) {
    cls = "hud-pill active-peace";
    text = s.hudAntiPeep;
  } else if (manualBlur) {
    cls = "hud-pill active-peace";
    text = s.hudManualBlur;
  } else if (isBlurActive) {
    cls = "hud-pill active-peace";
    text = s.hudPeace;
  } else if (st.openPalmHoldProgress > 0.05) {
    cls = "hud-pill active-info";
    text = `${s.hudOpenPalm} ${Math.round(st.openPalmHoldProgress * 100)}%`;
  } else if (st.twoHandHeart) {
    cls = "hud-pill active-heart";
    text = s.hudTwoHandHeart;
  } else if (st.fingerHeart) {
    cls = "hud-pill active-heart";
    text = s.hudFingerHeart;
  } else if (st.middleFinger) {
    cls = "hud-pill active-cheeky";
    text = s.hudMiddleFinger;
  } else if (st.okSign) {
    cls = "hud-pill active-info";
    text = s.hudOkSign;
  } else if (st.thumbsUp) {
    cls = "hud-pill active-info";
    text = s.hudThumbsUp;
  }

  const hudSig = `${cls}|${text}`;
  if (hudSig !== lastHudSig) {
    lastHudSig = hudSig;
    hudStatus.className = cls;
    hudStatus.textContent = text;
  }

  const faceCount = faceTracker.getTracks().length;
  const handCount = latestHands.length;
  const modeTag = vision.mode === "worker" ? "Worker" : "Main";
  const msTag = vision.lastInferMs > 0 ? ` · ${vision.lastInferMs}ms` : "";
  const runtimeText = `${vision.delegate} · ${modeTag}${msTag} · ${faceCount} ${s.runtimeFaces} · ${handCount} ${s.runtimeHands}`;
  if (runtimeText !== lastRuntimeSig) {
    lastRuntimeSig = runtimeText;
    hudRuntime.textContent = runtimeText;
    hudRuntime.hidden = false;
  }

  const glossarySig = `${st.peace}|${st.fingerHeart}|${st.twoHandHeart}|${st.middleFinger}|${st.scubacat}|${st.openPalm}|${st.okSign}|${st.thumbsUp}`;
  if (glossarySig !== lastGlossarySig) {
    lastGlossarySig = glossarySig;
    for (const [key, card] of glossaryCards.entries()) {
      const active = Boolean(st[key as keyof StabilizedGestures]);
      card.classList.toggle("is-active", active);
    }
  }
}

async function refreshCameraList(): Promise<void> {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter((d) => d.kind === "videoinput");
    const s = getStrings(settings.language);
    const current = settings.cameraDeviceId;
    selectCamera.innerHTML = "";
    const defOpt = document.createElement("option");
    defOpt.value = "";
    defOpt.textContent = s.cameraDefault;
    selectCamera.appendChild(defOpt);
    cams.forEach((cam, idx) => {
      const opt = document.createElement("option");
      opt.value = cam.deviceId;
      opt.textContent = cam.label || `Kamera ${idx + 1}`;
      selectCamera.appendChild(opt);
    });
    const exists = cams.some((c) => c.deviceId === current);
    selectCamera.value = exists ? current : "";
    if (!exists && current !== "") {
      settings.cameraDeviceId = "";
      saveSettings(settings);
    }
  } catch {
    /* enumerateDevices unavailable */
  }
}

function captureSnapshot(): void {
  if (!isCameraActive || canvas.width === 0 || canvas.height === 0) return;
  flashAlpha = 0.78;
  const filename = `foto-kita-blur-${formatStamp()}.png`;
  const s = getStrings(settings.language);
  if (typeof canvas.toBlob === "function") {
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, filename);
        showToast(s.toastSnapshotSaved);
      }
    }, "image/png");
  } else {
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = filename;
    a.click();
    showToast(s.toastSnapshotSaved);
  }
}

function startPhotoCountdown(): void {
  if (!isCameraActive || countdownTimerId !== null) return;
  countdownRemaining = 3;
  countdownNumber.textContent = String(countdownRemaining);
  countdownOverlay.hidden = false;

  countdownTimerId = window.setInterval(() => {
    countdownRemaining--;
    if (countdownRemaining <= 0) {
      if (countdownTimerId !== null) window.clearInterval(countdownTimerId);
      countdownTimerId = null;
      countdownOverlay.hidden = true;
      captureSnapshot();
    } else {
      countdownNumber.textContent = String(countdownRemaining);
    }
  }, 850);
}

function stopPhotoCountdown(): void {
  if (countdownTimerId !== null) {
    window.clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
  countdownOverlay.hidden = true;
}

function stopRecording(): void {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
  } else {
    activeRecordingAudio?.cleanup();
    activeRecordingAudio = null;
  }
  btnRecord.classList.remove("is-active");
  btnRecord.setAttribute("aria-pressed", "false");
  btnRecordText.textContent = getStrings(settings.language).btnRecordStart;
}

async function toggleRecording(): Promise<void> {
  if (!isCameraActive || isStartingRecording) return;
  const s = getStrings(settings.language);
  if (mediaRecorder && mediaRecorder.state === "recording") {
    stopRecording();
    return;
  }
  if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
    showError(s.errRecorderUnsupported);
    return;
  }
  isStartingRecording = true;
  btnRecord.disabled = true;
  let videoStream: MediaStream | null = null;
  let audioHandle: RecordingAudioHandle | null = null;
  try {
    audio.unlockWebAudio();
    videoStream = canvas.captureStream(30);
    audioHandle = await audio.acquireRecordingAudio(settings.recordMic);
    const combined = new MediaStream([...videoStream.getVideoTracks(), ...audioHandle.tracks]);

    const hasAudio = audioHandle.tracks.length > 0;
    const mimes = hasAudio
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mimeType = mimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";

    recordedChunks = [];
    activeRecordingAudio = audioHandle;
    mediaRecorder = mimeType ? new MediaRecorder(combined, { mimeType }) : new MediaRecorder(combined);
    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
    };
    mediaRecorder.onstop = () => {
      if (recordedChunks.length > 0) {
        const blob = new Blob(recordedChunks, { type: mimeType || "video/webm" });
        downloadBlob(blob, `foto-kita-blur-${formatStamp()}.webm`);
        showToast(getStrings(settings.language).toastRecordingSaved);
      }
      recordedChunks = [];
      videoStream?.getTracks().forEach((t) => t.stop());
      activeRecordingAudio?.cleanup();
      activeRecordingAudio = null;
    };
    mediaRecorder.start(250);
    btnRecord.classList.add("is-active");
    btnRecord.setAttribute("aria-pressed", "true");
    btnRecordText.textContent = s.btnRecordStop;
  } catch (err) {
    videoStream?.getTracks().forEach((t) => t.stop());
    audioHandle?.cleanup();
    activeRecordingAudio = null;
    showError(`${s.errRecorderUnsupported} (${err instanceof Error ? err.message : String(err)})`);
  } finally {
    isStartingRecording = false;
    btnRecord.disabled = !isCameraActive;
  }
}

async function initVisionModels(): Promise<void> {
  const s = getStrings(settings.language);
  try {
    await vision.init(settings.confidencePct / 100, (msg) => { loadingText.textContent = msg; });
    isModelReady = true;
    loadingPlaceholder.hidden = true;
    emptyOverlay.hidden = false;
    statusBadge.className = "status-badge ready";
    statusText.textContent = s.statusReady;
    btnToggle.disabled = false;
    btnToggle.textContent = s.btnStartCamera;
    btnToggle.className = "btn btn-primary btn-grow";
    void refreshCameraList();
  } catch (err) {
    console.error("Gagal memuat model vision:", err);
    loadingText.textContent = s.statusError;
    statusText.textContent = s.statusError;
  }
}

async function startCamera(): Promise<void> {
  if (!isModelReady) return;
  const s = getStrings(settings.language);
  hideError();
  audio.unlockWebAudio();
  btnToggle.disabled = true;
  btnToggle.textContent = s.btnConnecting;
  btnEmptyStart.disabled = true;

  try {
    const deviceConstraint: MediaTrackConstraints | boolean = settings.cameraDeviceId
      ? { deviceId: { exact: settings.cameraDeviceId } }
      : {};
    const targetW = settings.captureQuality === "hd" ? 1280 : 640;
    const targetH = settings.captureQuality === "hd" ? 720 : 480;

    const tiers: MediaStreamConstraints[] = [
      { video: { ...deviceConstraint, width: { ideal: targetW }, height: { ideal: targetH } }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false },
    ];

    let stream: MediaStream | null = null;
    let lastErr: unknown = null;
    for (const c of tiers) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(c);
        if (stream) break;
      } catch (e) {
        lastErr = e;
      }
    }
    if (!stream) throw lastErr instanceof Error ? lastErr : new Error(s.errGenericCam);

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
    const maxCanvasW = settings.captureQuality === "hd" ? 960 : 640;
    const scale = Math.min(1.0, maxCanvasW / vw);
    renderer.resize(Math.round(vw * scale), Math.round(vh * scale));

    isCameraActive = true;
    emptyOverlay.hidden = true;
    btnToggle.disabled = false;
    btnEmptyStart.disabled = false;
    btnToggle.textContent = s.btnStopCamera;
    btnToggle.className = "btn btn-primary btn-grow btn-active-danger";
    btnSnapshot.disabled = false;
    btnRecord.disabled = false;
    statusBadge.className = "status-badge active";
    statusText.textContent = s.statusActive;
    hudStatus.className = "hud-pill";
    hudStatus.textContent = s.hudScanning;
    lastHudSig = "";
    lastRuntimeSig = "";

    void refreshCameraList();

    const now = performance.now();
    lastFrameMs = now;
    lastFpsTime = now;
    nextDetectTime = 0;
    fpsCounter = 0;
    if (!document.hidden) {
      animFrameId = requestAnimationFrame(processNextFrame);
    }
  } catch (err) {
    console.error("Gagal membuka kamera:", err);
    const name = err instanceof Error ? err.name : "";
    const message = err instanceof Error ? err.message : String(err);
    let userMsg = `${s.errGenericCam}: ${message || name}`;
    if (name === "NotReadableError" || name === "TrackStartError") userMsg = s.errInUse;
    else if (name === "NotAllowedError" || name === "PermissionDeniedError") userMsg = s.errPermission;
    else if (name === "NotFoundError" || name === "DevicesNotFoundError") userMsg = s.errNotFound;
    showError(userMsg);
    btnToggle.disabled = false;
    btnEmptyStart.disabled = false;
    btnToggle.textContent = s.btnStartCamera;
    btnToggle.className = "btn btn-primary btn-grow";
  }
}

function stopCamera(): void {
  const s = getStrings(settings.language);
  stopRecording();
  stopPhotoCountdown();
  if (animFrameId !== null) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  video.srcObject = null;
  isCameraActive = false;
  vision.resetInFlight();
  latestHands = [];
  latestGestures = {
    peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
    openPalm: false, okSign: false, thumbsUp: false,
    heartSpawns: [], cheekySpawns: [], thumbsUpSpawns: [],
    fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
    secondaryFingers: null,
    primaryHandedness: "Unknown",
    secondaryHandedness: null,
  };
  latestStable = {
    peace: false, fingerHeart: false, twoHandHeart: false, middleFinger: false, scubacat: false,
    openPalm: false, okSign: false, thumbsUp: false,
    okCycleTriggered: false, openPalmHoldProgress: 0, openPalmTriggered: false,
  };

  faceTracker.reset();
  landmarkSmoother.reset();
  gestureStabilizer.reset();
  particles.clear();
  scubaWaveState = createScubaWaveState();
  catVideoEl.style.display = "none";
  audio.stopKicau();
  renderer.clear();

  emptyOverlay.hidden = !isModelReady;
  btnToggle.textContent = s.btnStartCamera;
  btnToggle.className = "btn btn-primary btn-grow";
  btnSnapshot.disabled = true;
  btnRecord.disabled = true;
  statusBadge.className = "status-badge ready";
  statusText.textContent = s.statusStopped;
  hudStatus.className = "hud-pill";
  hudStatus.textContent = s.hudInactive;
  hudRuntime.hidden = true;
  hudFps.textContent = "FPS: 0";
  lastHudSig = "";
  lastRuntimeSig = "";
  lastGlossarySig = "";
  for (const card of glossaryCards.values()) card.classList.remove("is-active");
  updateFingerDiagnosticsUI();
}

vision.setOnResult((out, inferMs) => {
  if (!isCameraActive) return;
  const now = performance.now();
  latestHands = landmarkSmoother.smooth(out.hands, now);
  if (out.faces !== null) faceTracker.update(out.faces);
  const ar = (video.videoWidth || 640) / Math.max(1, video.videoHeight || 480);
  const res = evaluateGestures(latestHands, faceTracker.getTracks(), scubaWaveState, ar);
  scubaWaveState = res.nextScubaState;
  latestGestures = res.gestures;
  const palmCenter = latestHands[0]?.landmarks[9] ?? null;
  latestStable = gestureStabilizer.update(res.gestures, now, palmCenter, settings.autoPalmPhoto);

  if (latestStable.okCycleTriggered) {
    const idx = FILTER_CYCLE.indexOf(settings.colorFilter);
    const next = FILTER_CYCLE[(idx + 1) % FILTER_CYCLE.length]!;
    settings.colorFilter = next;
    selectColorFilter.value = next;
    saveSettings(settings);
    const s = getStrings(settings.language);
    showToast(`${s.toastFilterChanged} ${getColorFilterLabel(next, s)}`);
  }

  if (latestStable.openPalmTriggered) {
    startPhotoCountdown();
  }

  updateFingerDiagnosticsUI();
  // Leave brief GPU compositor headroom so main-thread rendering stays responsive
  const adaptiveGap = vision.mode === "worker" ? Math.max(16, Math.min(36, Math.round(inferMs * 0.35))) : VISION_MIN_GAP_MS;
  nextDetectTime = now + adaptiveGap;
});

function processNextFrame(now: number): void {
  if (!isCameraActive || document.hidden) return;
  const dtMs = Math.min(50, Math.max(4, now - lastFrameMs));
  lastFrameMs = now;
  const dtScale = dtMs / 16.6667;

  fpsCounter++;
  if (now - lastFpsTime >= 1000) {
    hudFps.textContent = `FPS: ${Math.round((fpsCounter * 1000) / (now - lastFpsTime))}`;
    fpsCounter = 0;
    lastFpsTime = now;
  }

  if (video.readyState >= 2 && !vision.isBusy && now >= nextDetectTime) {
    vision.submitFrame(video, now, false);
  }

  const faces = faceTracker.getTracks();
  const antiPeepActive = settings.antiPeep && faces.length > 1;
  const isBlurActive = manualBlur || latestStable.peace || antiPeepActive;

  const w = canvas.width, h = canvas.height;
  const spawnBurst = (
    points: readonly { x: number; y: number }[],
    pool: readonly string[],
    lastTime: number,
    gapMs: number
  ): number => {
    if (points.length === 0 || now - lastTime < gapMs) return lastTime;
    for (const pt of points) {
      const sx = toScreenX(pt.x, w, settings.mirrorVideo);
      const sy = pt.y * h;
      for (let k = 0; k < 2; k++) {
        if (particles.count < 36) {
          particles.spawn(sx + (Math.random() - 0.5) * 32, sy + (Math.random() - 0.5) * 18, pool);
        }
      }
    }
    return now;
  };

  lastHeartParticleTime = spawnBurst(latestGestures.heartSpawns, HEART_EMOJIS, lastHeartParticleTime, 95);
  latestGestures.heartSpawns = [];

  lastCheekyParticleTime = spawnBurst(latestGestures.cheekySpawns, CHEEKY_EMOJIS, lastCheekyParticleTime, 95);
  latestGestures.cheekySpawns = [];

  lastThumbsParticleTime = spawnBurst(latestGestures.thumbsUpSpawns, THUMBS_UP_EMOJIS, lastThumbsParticleTime, 100);
  latestGestures.thumbsUpSpawns = [];

  if (settings.crownMode !== "none" && faces.length > 0) {
    crownAngle += CROWN_ANGULAR_SPEED * (dtMs / 1000);
    if (Math.random() < 0.07 && particles.count < 28) {
      particles.spawn(
        Math.random() * w,
        Math.random() * h * 0.72,
        settings.crownMode === "cheeky" ? CHEEKY_CROWN_EMOJIS : HEART_EMOJIS
      );
    }
  }

  if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - 0.07 * dtScale);

  renderer.render(video, latestHands, faces, particles, {
    blurActive: isBlurActive,
    blurPx: settings.blurPx,
    blurMode: settings.blurMode,
    colorFilter: settings.colorFilter,
    mirror: settings.mirrorVideo,
    showSkeleton: settings.showSkeleton,
    crownMode: settings.crownMode,
    crownAngle,
    dtScale,
    flashAlpha,
  });

  if (latestStable.scubacat) {
    if (catVideoEl.style.display !== "block") catVideoEl.style.display = "block";
    audio.playKicau();
  } else {
    if (catVideoEl.style.display !== "none") catVideoEl.style.display = "none";
    audio.stopKicau();
  }

  updateHudAndGlossary(isBlurActive, antiPeepActive, latestStable);
  animFrameId = requestAnimationFrame(processNextFrame);
}

function setSidebarTab(tab: "settings" | "glossary"): void {
  const showSettings = tab === "settings";
  tabSettings.classList.toggle("is-active", showSettings);
  tabSettings.setAttribute("aria-selected", String(showSettings));
  tabGlossary.classList.toggle("is-active", !showSettings);
  tabGlossary.setAttribute("aria-selected", String(!showSettings));
  panelSettings.hidden = !showSettings;
  panelGlossary.hidden = showSettings;
}

function setCleanMode(active: boolean): void {
  isCleanMode = active;
  appShell.classList.toggle("is-clean", active);
  btnClean.setAttribute("aria-pressed", String(active));
  btnExitClean.hidden = !active;
}

function toggleManualBlur(): void {
  manualBlur = !manualBlur;
  btnPanicBlur.classList.toggle("is-blur-on", manualBlur);
  btnPanicBlur.setAttribute("aria-pressed", String(manualBlur));
  const s = getStrings(settings.language);
  btnPanicText.textContent = manualBlur ? s.btnPanicBlurOn : s.btnPanicBlurOff;
}

async function restartActiveCameraIfNeeded(): Promise<void> {
  if (!isCameraActive) return;
  stopCamera();
  await startCamera();
}

// Event Listeners
btnToggle.addEventListener("click", () => { if (isCameraActive) stopCamera(); else void startCamera(); });
btnEmptyStart.addEventListener("click", () => { void startCamera(); });
btnErrorClose.addEventListener("click", hideError);
btnPanicBlur.addEventListener("click", toggleManualBlur);
btnSnapshot.addEventListener("click", captureSnapshot);
btnRecord.addEventListener("click", () => { void toggleRecording(); });

btnClean.addEventListener("click", () => setCleanMode(!isCleanMode));
btnExitClean.addEventListener("click", () => setCleanMode(false));

btnLang.addEventListener("click", () => {
  settings.language = settings.language === "id" ? "en" : "id";
  saveSettings(settings);
  applyTranslations();
});

tabSettings.addEventListener("click", () => setSidebarTab("settings"));
tabGlossary.addEventListener("click", () => setSidebarTab("glossary"));

selectCamera.addEventListener("change", () => {
  settings.cameraDeviceId = selectCamera.value;
  saveSettings(settings);
  void restartActiveCameraIfNeeded();
});

selectQuality.addEventListener("change", () => {
  settings.captureQuality = selectQuality.value === "hd" ? "hd" : "sd";
  saveSettings(settings);
  void restartActiveCameraIfNeeded();
});

selectBlurMode.addEventListener("change", () => {
  const val = selectBlurMode.value as BlurMode;
  settings.blurMode = val === "face" || val === "pixelate" ? val : "full";
  saveSettings(settings);
});

selectColorFilter.addEventListener("change", () => {
  settings.colorFilter = selectColorFilter.value as ColorFilterMode;
  saveSettings(settings);
});

blurInput.addEventListener("input", () => {
  settings.blurPx = Number.parseInt(blurInput.value, 10) || 25;
  blurLabel.textContent = `${settings.blurPx}px`;
});

blurInput.addEventListener("change", () => {
  settings.blurPx = Number.parseInt(blurInput.value, 10) || 25;
  blurLabel.textContent = `${settings.blurPx}px`;
  saveSettings(settings);
});

confInput.addEventListener("input", () => {
  settings.confidencePct = Number.parseInt(confInput.value, 10) || 50;
  confLabel.textContent = `${settings.confidencePct}%`;
  if (vision.isReady) vision.setConfidence(settings.confidencePct / 100);
});

confInput.addEventListener("change", () => {
  settings.confidencePct = Number.parseInt(confInput.value, 10) || 50;
  saveSettings(settings);
  if (vision.isReady) vision.setConfidence(settings.confidencePct / 100);
});

volumeInput.addEventListener("input", () => {
  settings.volumePct = Number.parseInt(volumeInput.value, 10) || 0;
  volumeLabel.textContent = `${settings.volumePct}%`;
  audio.setVolume(settings.volumePct / 100);
});

volumeInput.addEventListener("change", () => {
  settings.volumePct = Number.parseInt(volumeInput.value, 10) || 0;
  saveSettings(settings);
});

checkSkeleton.addEventListener("change", () => {
  settings.showSkeleton = checkSkeleton.checked;
  saveSettings(settings);
});

checkMirror.addEventListener("change", () => {
  settings.mirrorVideo = checkMirror.checked;
  saveSettings(settings);
  lastFingerSig = "";
  updateFingerDiagnosticsUI();
});

checkAntiPeep.addEventListener("change", () => {
  settings.antiPeep = checkAntiPeep.checked;
  saveSettings(settings);
});

checkAutoPalm.addEventListener("change", () => {
  settings.autoPalmPhoto = checkAutoPalm.checked;
  saveSettings(settings);
});

checkRecordMic.addEventListener("change", () => {
  settings.recordMic = checkRecordMic.checked;
  saveSettings(settings);
});

checkCrown.addEventListener("change", () => {
  if (checkCrown.checked) checkCheeky.checked = false;
  settings.crownMode = checkCrown.checked ? "love" : checkCheeky.checked ? "cheeky" : "none";
  saveSettings(settings);
});

checkCheeky.addEventListener("change", () => {
  if (checkCheeky.checked) checkCrown.checked = false;
  settings.crownMode = checkCheeky.checked ? "cheeky" : checkCrown.checked ? "love" : "none";
  saveSettings(settings);
});

async function handleMusicToggle(): Promise<void> {
  audio.unlockWebAudio();
  const playing = await audio.toggleMusic();
  const s = getStrings(settings.language);
  btnMusic.className = playing ? "btn btn-secondary btn-music-playing" : "btn btn-secondary";
  btnMusic.setAttribute("aria-pressed", String(playing));
  btnMusicText.textContent = playing ? s.btnMusicStop : s.btnMusicPlay;
}

btnMusic.addEventListener("click", () => { void handleMusicToggle(); });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  } else if (isCameraActive && animFrameId === null) {
    lastFrameMs = performance.now();
    lastFpsTime = lastFrameMs;
    fpsCounter = 0;
    animFrameId = requestAnimationFrame(processNextFrame);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const target = e.target as HTMLElement | null;
  const tag = target?.tagName;
  if (e.key === "Escape") {
    if (isCleanMode) setCleanMode(false);
    else if (!panelGlossary.hidden) setSidebarTab("settings");
    return;
  }
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  const key = e.key.toLowerCase();
  if (e.code === "Space") {
    if (tag === "BUTTON") return;
    e.preventDefault();
    if (isModelReady) {
      if (isCameraActive) stopCamera();
      else void startCamera();
    }
  } else if (key === "b") {
    toggleManualBlur();
  } else if (key === "s") {
    captureSnapshot();
  } else if (key === "r") {
    void toggleRecording();
  } else if (key === "m") {
    void handleMusicToggle();
  } else if (key === "k") {
    setSidebarTab(panelGlossary.hidden ? "glossary" : "settings");
  } else if (key === "f") {
    setCleanMode(!isCleanMode);
  }
});

navigator.mediaDevices?.addEventListener?.("devicechange", () => {
  void refreshCameraList();
});

window.addEventListener("beforeunload", () => {
  stopCamera();
  vision.dispose();
  audio.dispose();
});

applySettingsToControls();
applyTranslations();
void initVisionModels();
