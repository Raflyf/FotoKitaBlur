import type { AppSettings, BlurMode, ColorFilterMode, CrownMode, Language } from "./types";

const STORAGE_KEY = "fkb.settings.v2";

export const DEFAULT_SETTINGS: AppSettings = {
  language: "id",
  blurPx: 25,
  blurMode: "full",
  confidencePct: 50,
  showSkeleton: false,
  crownMode: "none",
  mirrorVideo: true,
  antiPeep: false,
  autoPalmPhoto: true,
  recordMic: true,
  colorFilter: "normal",
  volumePct: 80,
  cameraDeviceId: "",
  captureQuality: "sd",
};

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === "string" && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;
}

export function loadSettings(): AppSettings {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_SETTINGS };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      language: pickEnum<Language>(parsed.language, ["id", "en"], DEFAULT_SETTINGS.language),
      blurPx: clampInt(parsed.blurPx, 5, 80, DEFAULT_SETTINGS.blurPx),
      blurMode: pickEnum<BlurMode>(parsed.blurMode, ["full", "face", "pixelate"], DEFAULT_SETTINGS.blurMode),
      confidencePct: clampInt(parsed.confidencePct, 10, 90, DEFAULT_SETTINGS.confidencePct),
      showSkeleton: typeof parsed.showSkeleton === "boolean" ? parsed.showSkeleton : DEFAULT_SETTINGS.showSkeleton,
      crownMode: pickEnum<CrownMode>(parsed.crownMode, ["none", "love", "cheeky"], DEFAULT_SETTINGS.crownMode),
      mirrorVideo: typeof parsed.mirrorVideo === "boolean" ? parsed.mirrorVideo : DEFAULT_SETTINGS.mirrorVideo,
      antiPeep: typeof parsed.antiPeep === "boolean" ? parsed.antiPeep : DEFAULT_SETTINGS.antiPeep,
      autoPalmPhoto: typeof parsed.autoPalmPhoto === "boolean" ? parsed.autoPalmPhoto : DEFAULT_SETTINGS.autoPalmPhoto,
      recordMic: typeof parsed.recordMic === "boolean" ? parsed.recordMic : DEFAULT_SETTINGS.recordMic,
      colorFilter: pickEnum<ColorFilterMode>(parsed.colorFilter, ["normal", "mono", "warm", "cyber"], DEFAULT_SETTINGS.colorFilter),
      volumePct: clampInt(parsed.volumePct, 0, 100, DEFAULT_SETTINGS.volumePct),
      cameraDeviceId: typeof parsed.cameraDeviceId === "string" ? parsed.cameraDeviceId : DEFAULT_SETTINGS.cameraDeviceId,
      captureQuality: pickEnum<"sd" | "hd">(parsed.captureQuality, ["sd", "hd"], DEFAULT_SETTINGS.captureQuality),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore storage quota / private mode */
  }
}
