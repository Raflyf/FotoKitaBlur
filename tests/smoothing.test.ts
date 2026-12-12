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
  it("OneEuroFilter damps jittery oscillations", () => {
    const f = new OneEuroFilter(1.6, 0.08, 1.0);
    const inputs = [0.5, 0.52, 0.48, 0.52, 0.48, 0.51];
    const outs = inputs.map((v, idx) => f.filter(v, idx * 33));
    const maxDeltaFromCenter = Math.max(...outs.slice(1).map((v) => Math.abs(v - 0.5)));
    expect(maxDeltaFromCenter).toBeLessThan(0.02);
  });

  it("HandLandmarkSmoother preserves handedness slots and resets cleanly", () => {
    const smoother = new HandLandmarkSmoother();
    const s1 = smoother.smooth([makeHand(0.3, "Right")], 100);
    expect(s1).toHaveLength(1);
    expect(s1[0]!.handedness).toBe("Right");
    const s2 = smoother.smooth([makeHand(0.35, "Right")], 133);
    // Smoothed landmark shouldn't jump instantaneously all the way to 0.35
    expect(s2[0]!.landmarks[0]!.x).toBeGreaterThan(0.3);
    expect(s2[0]!.landmarks[0]!.x).toBeLessThan(0.35);
    smoother.reset();
    const s3 = smoother.smooth([makeHand(0.8, "Right")], 200);
    expect(s3[0]!.landmarks[0]!.x).toBeCloseTo(0.8, 4);
  });

  it("GestureStabilizer applies hysteresis to all gestures and fires edge triggers", () => {
    const stab = new GestureStabilizer();
    const first = stab.update(emptyGestures({ fingerHeart: true, middleFinger: true }), 100);
    expect(first.fingerHeart).toBe(true);
    expect(first.middleFinger).toBe(true);

    // One dropped frame must remain stabilized
    const dropped = stab.update(emptyGestures(), 145);
    expect(dropped.fingerHeart).toBe(true);
    expect(dropped.middleFinger).toBe(true);

    // OK cycle triggers on 5th consecutive frame
    let okTriggered = false;
    for (let i = 0; i < 5; i++) {
      const res = stab.update(emptyGestures({ okSign: true }), 1500 + i * 45);
      if (res.okCycleTriggered) okTriggered = true;
    }
    expect(okTriggered).toBe(true);

    // Open palm held >= 900ms triggers countdown
    let palmTriggered = false;
    for (let t = 5000; t <= 6100; t += 150) {
      const res = stab.update(emptyGestures({ openPalm: true }), t);
      if (res.openPalmTriggered) palmTriggered = true;
    }
    expect(palmTriggered).toBe(true);
  });

  it("loadSettings returns safe defaults in node environment", () => {
    const s = loadSettings();
    expect(s.language).toBe("id");
    expect(s.blurPx).toBe(25);
    expect(s.blurMode).toBe("full");
    expect(s.mirrorVideo).toBe(true);
  });
});
