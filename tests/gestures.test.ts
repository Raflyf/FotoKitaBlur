import { describe, expect, it } from "vitest";
import { createScubaWaveState, evaluateGestures, isFingerHeart, isMiddleFinger, isPeace, isTwoHandHeart, updateScubaWaving } from "../src/core/gestures";
import type { HandInput, Landmark2D } from "../src/core/types";

function makeBaseHand(): Landmark2D[] {
  const pts: Landmark2D[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  pts[0] = { x: 0.5, y: 0.8 };
  pts[1] = { x: 0.46, y: 0.75 }; pts[2] = { x: 0.43, y: 0.70 }; pts[3] = { x: 0.42, y: 0.66 }; pts[4] = { x: 0.44, y: 0.63 };
  pts[5] = { x: 0.45, y: 0.62 }; pts[6] = { x: 0.45, y: 0.60 }; pts[7] = { x: 0.45, y: 0.64 }; pts[8] = { x: 0.45, y: 0.67 };
  pts[9] = { x: 0.50, y: 0.60 }; pts[10] = { x: 0.50, y: 0.58 }; pts[11] = { x: 0.50, y: 0.63 }; pts[12] = { x: 0.50, y: 0.66 };
  pts[13] = { x: 0.55, y: 0.62 }; pts[14] = { x: 0.55, y: 0.60 }; pts[15] = { x: 0.55, y: 0.65 }; pts[16] = { x: 0.55, y: 0.68 };
  pts[17] = { x: 0.60, y: 0.65 }; pts[18] = { x: 0.60, y: 0.64 }; pts[19] = { x: 0.60, y: 0.68 }; pts[20] = { x: 0.60, y: 0.70 };
  return pts;
}

describe("gestures", () => {
  it("detects peace sign cleanly", () => {
    const lm = makeBaseHand();
    lm[6] = { x: 0.43, y: 0.52 }; lm[7] = { x: 0.41, y: 0.44 }; lm[8] = { x: 0.39, y: 0.36 };
    lm[10] = { x: 0.52, y: 0.50 }; lm[11] = { x: 0.54, y: 0.42 }; lm[12] = { x: 0.56, y: 0.34 };
    const hand: HandInput = { landmarks: lm };
    expect(isPeace(hand, 1)).toBe(true);
    expect(isMiddleFinger(hand, 1)).toBe(false);
  });

  it("detects middle finger and blocks peace", () => {
    const lm = makeBaseHand();
    lm[10] = { x: 0.50, y: 0.50 }; lm[11] = { x: 0.50, y: 0.42 }; lm[12] = { x: 0.50, y: 0.34 };
    const hand: HandInput = { landmarks: lm };
    expect(isMiddleFinger(hand, 1)).toBe(true);
    expect(isPeace(hand, 1)).toBe(false);
  });

  it("detects Korean finger heart", () => {
    const lm = makeBaseHand();
    lm[6] = { x: 0.45, y: 0.54 }; lm[7] = { x: 0.47, y: 0.49 }; lm[8] = { x: 0.51, y: 0.45 };
    lm[3] = { x: 0.50, y: 0.55 }; lm[4] = { x: 0.45, y: 0.46 };
    expect(isFingerHeart({ landmarks: lm }, 1)).toBe(true);
  });

  it("detects pinched Korean finger heart without strict segment crossing", () => {
    const lm = makeBaseHand();
    lm[6] = { x: 0.45, y: 0.54 }; lm[7] = { x: 0.46, y: 0.49 }; lm[8] = { x: 0.47, y: 0.46 };
    lm[3] = { x: 0.43, y: 0.54 }; lm[4] = { x: 0.45, y: 0.47 };
    expect(isFingerHeart({ landmarks: lm }, 1)).toBe(true);
  });

  it("rejects closed fist and pointing index as finger heart", () => {
    const fist = makeBaseHand();
    expect(isFingerHeart({ landmarks: fist }, 1)).toBe(false);
    const point = makeBaseHand();
    point[6] = { x: 0.45, y: 0.50 }; point[7] = { x: 0.45, y: 0.40 }; point[8] = { x: 0.45, y: 0.30 };
    expect(isFingerHeart({ landmarks: point }, 1)).toBe(false);
  });

  it("detects two-hand heart", () => {
    const h1 = makeBaseHand();
    const h2 = makeBaseHand();
    h1[0] = { x: 0.30, y: 0.70 }; h1[9] = { x: 0.35, y: 0.55 }; h1[8] = { x: 0.49, y: 0.45 }; h1[4] = { x: 0.49, y: 0.58 };
    h2[0] = { x: 0.70, y: 0.70 }; h2[9] = { x: 0.65, y: 0.55 }; h2[8] = { x: 0.51, y: 0.45 }; h2[4] = { x: 0.51, y: 0.58 };
    const pt = isTwoHandHeart({ landmarks: h1 }, { landmarks: h2 }, 1);
    expect(pt).not.toBeNull();
    expect(pt!.x).toBeCloseTo(0.5, 1);
  });

  it("accumulates scuba waving energy on directional reversals", () => {
    let st = createScubaWaveState();
    const face = { x: 0.5, y: 0.4, w: 0.2, h: 0.25 };
    const noseWrist = { x: 0.5, y: 0.45 };
    const xs = [0.75, 0.79, 0.84, 0.78, 0.72, 0.79, 0.85];
    let waving = false;
    for (const x of xs) {
      const res = updateScubaWaving(st, { x, y: 0.55 }, face, noseWrist, 1);
      st = res.state;
      waving = res.isWaving;
    }
    expect(waving).toBe(true);
  });

  it("decays scuba state when no hands are visible", () => {
    const st = { ...createScubaWaveState(), energy: 10 };
    const { gestures, nextScubaState } = evaluateGestures([], [], st, 1);
    expect(gestures.scubacat).toBe(false);
    expect(nextScubaState.energy).toBeLessThan(10);
  });
});
