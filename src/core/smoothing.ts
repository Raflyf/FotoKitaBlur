import type { GestureFrameResult, HandInput, Handedness, Landmark2D, Landmark3D } from "./types";

class LowPassFilter {
  private initialized = false;
  private prev = 0;

  public filter(value: number, alpha: number): number {
    if (!this.initialized) {
      this.initialized = true;
      this.prev = value;
      return value;
    }
    const out = alpha * value + (1 - alpha) * this.prev;
    this.prev = out;
    return out;
  }

  public last(): number { return this.prev; }
  public hasValue(): boolean { return this.initialized; }
}

export class OneEuroFilter {
  private xFilter = new LowPassFilter();
  private dxFilter = new LowPassFilter();
  private lastTimeMs: number | null = null;

  constructor(
    private minCutoff = 1.6,
    private beta = 0.08,
    private dCutoff = 1.0
  ) {}

  private alpha(cutoff: number, dtSec: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / Math.max(1e-4, dtSec));
  }

  public filter(value: number, timestampMs: number): number {
    if (this.lastTimeMs === null) {
      this.lastTimeMs = timestampMs;
      return this.xFilter.filter(value, 1);
    }
    const dtSec = Math.max(1 / 120, Math.min(0.25, (timestampMs - this.lastTimeMs) / 1000));
    this.lastTimeMs = timestampMs;

    const prevX = this.xFilter.hasValue() ? this.xFilter.last() : value;
    const dx = (value - prevX) / dtSec;
    const edx = this.dxFilter.filter(dx, this.alpha(this.dCutoff, dtSec));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    return this.xFilter.filter(value, this.alpha(cutoff, dtSec));
  }
}

interface LandmarkTripletFilter {
  x: OneEuroFilter;
  y: OneEuroFilter;
  z: OneEuroFilter;
}

interface HandFilterSlot {
  key: string;
  handedness: Handedness;
  lastWrist: Landmark2D;
  lastSeenMs: number;
  lm2D: LandmarkTripletFilter[];
  lm3D: LandmarkTripletFilter[];
}

function makeTriplet(): LandmarkTripletFilter {
  return {
    x: new OneEuroFilter(1.8, 0.12, 1.0),
    y: new OneEuroFilter(1.8, 0.12, 1.0),
    z: new OneEuroFilter(1.4, 0.08, 1.0),
  };
}

export class HandLandmarkSmoother {
  private slots: HandFilterSlot[] = [];
  private readonly staleTimeoutMs = 450;

  private allocateSlot(key: string, handedness: Handedness, wrist: Landmark2D, tsMs: number): HandFilterSlot {
    const slot: HandFilterSlot = {
      key,
      handedness,
      lastWrist: wrist,
      lastSeenMs: tsMs,
      lm2D: Array.from({ length: 21 }, makeTriplet),
      lm3D: Array.from({ length: 21 }, makeTriplet),
    };
    this.slots.push(slot);
    return slot;
  }

  private findSlot(hand: HandInput, usedKeys: Set<string>, tsMs: number): HandFilterSlot {
    const wrist = hand.landmarks[0] ?? { x: 0.5, y: 0.5 };
    const handedness: Handedness = hand.handedness ?? "Unknown";

    if (handedness !== "Unknown") {
      const bySide = this.slots.find((s) => s.handedness === handedness && !usedKeys.has(s.key));
      if (bySide) return bySide;
    }

    let bestSlot: HandFilterSlot | null = null;
    let bestDist = 0.25;
    for (const s of this.slots) {
      if (usedKeys.has(s.key)) continue;
      const d = Math.hypot(s.lastWrist.x - wrist.x, s.lastWrist.y - wrist.y);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = s;
      }
    }
    if (bestSlot) return bestSlot;

    const key = `${handedness}_${Math.random().toString(36).slice(2, 8)}`;
    return this.allocateSlot(key, handedness, wrist, tsMs);
  }

  public smooth(hands: readonly HandInput[], timestampMs: number): HandInput[] {
    this.slots = this.slots.filter((s) => timestampMs - s.lastSeenMs <= this.staleTimeoutMs);
    if (hands.length === 0) return [];

    const used = new Set<string>();
    const out: HandInput[] = [];

    for (const hand of hands) {
      if (hand.landmarks.length < 21) {
        out.push(hand);
        continue;
      }
      const slot = this.findSlot(hand, used, timestampMs);
      used.add(slot.key);
      slot.lastSeenMs = timestampMs;
      slot.handedness = hand.handedness ?? slot.handedness;

      const smoothed2D: Landmark2D[] = new Array(hand.landmarks.length);
      for (let i = 0; i < hand.landmarks.length; i++) {
        const pt = hand.landmarks[i]!;
        const f = slot.lm2D[i] ?? makeTriplet();
        smoothed2D[i] = {
          x: f.x.filter(pt.x, timestampMs),
          y: f.y.filter(pt.y, timestampMs),
          z: pt.z !== undefined ? f.z.filter(pt.z, timestampMs) : undefined,
        };
      }
      slot.lastWrist = smoothed2D[0]!;

      let smoothed3D: Landmark3D[] | undefined;
      if (hand.worldLandmarks && hand.worldLandmarks.length >= 21) {
        smoothed3D = new Array(hand.worldLandmarks.length);
        for (let i = 0; i < hand.worldLandmarks.length; i++) {
          const pt = hand.worldLandmarks[i]!;
          const f = slot.lm3D[i] ?? makeTriplet();
          smoothed3D[i] = {
            x: f.x.filter(pt.x, timestampMs),
            y: f.y.filter(pt.y, timestampMs),
            z: f.z.filter(pt.z, timestampMs),
          };
        }
      }

      out.push({
        landmarks: smoothed2D,
        worldLandmarks: smoothed3D,
        handedness: hand.handedness,
        score: hand.score,
      });
    }

    return out;
  }

  public reset(): void {
    this.slots = [];
  }
}

export interface StabilizedGestures {
  peace: boolean;
  fingerHeart: boolean;
  twoHandHeart: boolean;
  middleFinger: boolean;
  scubacat: boolean;
  openPalm: boolean;
  okSign: boolean;
  thumbsUp: boolean;
  okCycleTriggered: boolean;
  openPalmHoldProgress: number;
  openPalmTriggered: boolean;
}

const HOLD_LIMITS = {
  peace: 16,
  scubacat: 30,
  fingerHeart: 7,
  twoHandHeart: 7,
  middleFinger: 7,
  openPalm: 4,
  okSign: 4,
  thumbsUp: 6,
} as const;

export class GestureStabilizer {
  private holds = {
    peace: 0,
    scubacat: 0,
    fingerHeart: 0,
    twoHandHeart: 0,
    middleFinger: 0,
    openPalm: 0,
    okSign: 0,
    thumbsUp: 0,
  };
  private okConfirmCount = 0;
  private lastOkCycleAt = 0;
  private openPalmSinceMs: number | null = null;
  private lastOpenPalmTriggerAt = 0;

  public update(raw: GestureFrameResult, nowMs: number): StabilizedGestures {
    const keys = Object.keys(HOLD_LIMITS) as (keyof typeof HOLD_LIMITS)[];
    for (const k of keys) {
      if (raw[k]) {
        this.holds[k] = HOLD_LIMITS[k];
      } else if (this.holds[k] > 0) {
        this.holds[k]--;
      }
    }

    let okCycleTriggered = false;
    if (raw.okSign) {
      this.okConfirmCount++;
      if (this.okConfirmCount === 5 && nowMs - this.lastOkCycleAt >= 1200) {
        okCycleTriggered = true;
        this.lastOkCycleAt = nowMs;
      }
    } else {
      this.okConfirmCount = 0;
    }

    let openPalmHoldProgress = 0;
    let openPalmTriggered = false;
    if (raw.openPalm && nowMs - this.lastOpenPalmTriggerAt >= 3500) {
      if (this.openPalmSinceMs === null) {
        this.openPalmSinceMs = nowMs;
      }
      const held = nowMs - this.openPalmSinceMs;
      openPalmHoldProgress = Math.min(1, held / 900);
      if (held >= 900) {
        openPalmTriggered = true;
        this.lastOpenPalmTriggerAt = nowMs;
        this.openPalmSinceMs = null;
        openPalmHoldProgress = 0;
      }
    } else {
      this.openPalmSinceMs = null;
    }

    return {
      peace: this.holds.peace > 0,
      scubacat: this.holds.scubacat > 0,
      fingerHeart: this.holds.fingerHeart > 0,
      twoHandHeart: this.holds.twoHandHeart > 0,
      middleFinger: this.holds.middleFinger > 0,
      openPalm: this.holds.openPalm > 0,
      okSign: this.holds.okSign > 0,
      thumbsUp: this.holds.thumbsUp > 0,
      okCycleTriggered,
      openPalmHoldProgress,
      openPalmTriggered,
    };
  }

  public reset(): void {
    for (const k of Object.keys(this.holds) as (keyof typeof this.holds)[]) {
      this.holds[k] = 0;
    }
    this.okConfirmCount = 0;
    this.openPalmSinceMs = null;
  }
}
