import { describe, expect, it } from "vitest";
import { GestureStabilizer, HandLandmarkSmoother, OneEuroFilter } from "../src/core/smoothing";
import { loadSettings } from "../src/core/settings";
import type { GestureFrameResult, HandInput, Landmark2D } from "../src/core/types";

function makeHand(offsetX: number, handedness: "Left" | "Right" = "Right"): HandInput {
  const lm: Landmark2D[] = Array.from({ length: 21 }, (_, i) => ({
    x: offsetX + i * 0.002,
    y: 0.5,
  }));
  return { landmarks: lm, handedness };
}

function emptyGestures(overrides: Partial<GestureFrameResult> = {}): GestureFrameResult {
  return {
    peace: false,
    fingerHeart: false,
    twoHandHeart: false,
    middleFinger: false,
    scubacat: false,
    openPalm: false,
    okSign: false,
    thumbsUp: false,
    heartSpawns: [],
    cheekySpawns: [],
    thumbsUpSpawns: [],
    fingers: { thumb: false, index: false, middle: false, ring: false, pinky: false },
    secondaryFingers: null,
    primaryHandedness: "Unknown",
    secondaryHandedness: null,
    ...overrides,
  };
}

describe("smoothing and stabilization", () => {
  it("OneEuroFilter tracks movement with snappy response and damps static jitter", () => {
    const f = new OneEuroFilter(3.5, 0.55, 1.2);
    const inputs = [0.5, 0.51, 0.49, 0.51, 0.49, 0.505];
    const outs = inputs.map((v, idx) => f.filter(v, idx * 33));
    const maxDeltaFromCenter = Math.max(...outs.slice(1).map((v) => Math.abs(v - 0.5)));
    expect(maxDeltaFromCenter).toBeLessThan(0.015);
  });

  it("HandLandmarkSmoother preserves handedness slots and resets cleanly", () => {
    const smoother = new HandLandmarkSmoother();
    const s1 = smoother.smooth([makeHand(0.3, "Right")], 100);
    expect(s1).toHaveLength(1);
    expect(s1[0]!.handedness).toBe("Right");
    const s2 = smoother.smooth([makeHand(0.35, "Right")], 133);
    expect(s2[0]!.landmarks[0]!.x).toBeGreaterThan(0.3);
    expect(s2[0]!.landmarks[0]!.x).toBeLessThanOrEqual(0.35);
    smoother.reset();
    const s3 = smoother.smooth([makeHand(0.8, "Right")], 200);
    expect(s3[0]!.landmarks[0]!.x).toBeCloseTo(0.8, 4);
  });

  it("GestureStabilizer requires 2 confirm frames for heart/cheeky and decays quickly by ms", () => {
    const stab = new GestureStabilizer();
    // Single frame transient noise must not trigger fingerHeart
    const single = stab.update(emptyGestures({ fingerHeart: true }), 100);
    expect(single.fingerHeart).toBe(false);

    // Second consecutive frame confirms and holds for 160ms
    const second = stab.update(emptyGestures({ fingerHeart: true, middleFinger: true }), 140);
    expect(second.fingerHeart).toBe(true);
    expect(second.middleFinger).toBe(false);

    // One brief dropout within 160ms stays held
    const withinHold = stab.update(emptyGestures(), 220);
    expect(withinHold.fingerHeart).toBe(true);

    // Clears promptly once hold duration (>160ms) expires
    const expired = stab.update(emptyGestures(), 350);
    expect(expired.fingerHeart).toBe(false);
  });

  it("GestureStabilizer requires steady 1.8s hold for openPalm photo and resets on rapid motion", () => {
    const stab = new GestureStabilizer();
    // At 950ms (old trigger threshold) it must NOT trigger yet
    let triggeredEarly = false;
    for (let t = 1000; t <= 2000; t += 100) {
      const res = stab.update(emptyGestures({ openPalm: true }), t, { x: 0.5, y: 0.5 }, true);
      if (res.openPalmTriggered) triggeredEarly = true;
    }
    expect(triggeredEarly).toBe(false);

    // Moving rapidly resets the steady hold timer
    const moved = stab.update(emptyGestures({ openPalm: true }), 2500, { x: 0.7, y: 0.5 }, true);
    expect(moved.openPalmTriggered).toBe(false);

    // Holding steady >= 1800ms triggers photo countdown
    let triggeredSteady = false;
    for (let t = 2600; t <= 4600; t += 150) {
      const res = stab.update(emptyGestures({ openPalm: true }), t, { x: 0.7, y: 0.5 }, true);
      if (res.openPalmTriggered) triggeredSteady = true;
    }
    expect(triggeredSteady).toBe(true);

    // Disabled autoPalmPhoto never triggers
    const stabDisabled = new GestureStabilizer();
    let triggeredOff = false;
    for (let t = 1000; t <= 4000; t += 200) {
      const res = stabDisabled.update(emptyGestures({ openPalm: true }), t, { x: 0.5, y: 0.5 }, false);
      if (res.openPalmTriggered) triggeredOff = true;
    }
    expect(triggeredOff).toBe(false);
  });

  it("loadSettings returns safe defaults in node environment", () => {
    const s = loadSettings();
    expect(s.language).toBe("id");
    expect(s.blurPx).toBe(25);
    expect(s.blurMode).toBe("full");
    expect(s.mirrorVideo).toBe(true);
    expect(s.autoPalmPhoto).toBe(true);
    expect(s.recordMic).toBe(true);
  });
});
