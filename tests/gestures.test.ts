import { describe, expect, it } from "vitest";
import {
  computeFingerHeartScore,
  createScubaWaveState,
  evaluateGestures,
  isFingerHeart,
  isHandAtFace,
  isMiddleFinger,
  isOkSign,
  isOpenPalm,
  isPeace,
  isThumbsUp,
  isTwoHandHeart,
  updateScubaWaving,
} from "../src/core/gestures";
import { FaceTracker } from "../src/core/faceTracker";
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
  it("detects peace sign cleanly including tight V and relaxed thumb", () => {
    const lm = makeBaseHand();
    lm[6] = { x: 0.44, y: 0.52 }; lm[7] = { x: 0.43, y: 0.44 }; lm[8] = { x: 0.42, y: 0.36 };
    lm[10] = { x: 0.48, y: 0.50 }; lm[11] = { x: 0.46, y: 0.42 }; lm[12] = { x: 0.45, y: 0.35 };
    // Tight V (~0.031 < 0.18*0.2 = 0.036, but > 0.10*0.2 = 0.020) and relaxed thumb
    lm[3] = { x: 0.41, y: 0.57 }; lm[4] = { x: 0.40, y: 0.50 };
    const hand: HandInput = { landmarks: lm };
    expect(isPeace(hand, 1)).toBe(true);
    expect(isMiddleFinger(hand, 1)).toBe(false);
  });

  it("detects middle finger and blocks peace only on that hand", () => {
    const mid = makeBaseHand();
    mid[10] = { x: 0.50, y: 0.50 }; mid[11] = { x: 0.50, y: 0.42 }; mid[12] = { x: 0.50, y: 0.34 };
    const peace = makeBaseHand();
    peace[6] = { x: 0.43, y: 0.52 }; peace[7] = { x: 0.41, y: 0.44 }; peace[8] = { x: 0.39, y: 0.36 };
    peace[10] = { x: 0.52, y: 0.50 }; peace[11] = { x: 0.54, y: 0.42 }; peace[12] = { x: 0.56, y: 0.34 };

    expect(isMiddleFinger({ landmarks: mid }, 1)).toBe(true);
    expect(isPeace({ landmarks: mid }, 1)).toBe(false);

    // Two hands: middle finger on Left + peace on Right must keep peace active
    const { gestures } = evaluateGestures(
      [
        { landmarks: mid, handedness: "Left" },
        { landmarks: peace, handedness: "Right" },
      ],
      [],
      createScubaWaveState(),
      1
    );
    expect(gestures.middleFinger).toBe(true);
    expect(gestures.peace).toBe(true);
    expect(gestures.primaryHandedness).toBe("Right");
    expect(gestures.secondaryHandedness).toBe("Left");
  });

  it("detects Korean finger heart and side-angled pinched finger heart", () => {
    const lm = makeBaseHand();
    lm[6] = { x: 0.45, y: 0.54 }; lm[7] = { x: 0.47, y: 0.49 }; lm[8] = { x: 0.51, y: 0.45 };
    lm[3] = { x: 0.50, y: 0.55 }; lm[4] = { x: 0.45, y: 0.46 };
    expect(isFingerHeart({ landmarks: lm }, 1)).toBe(true);

    // Side-angled pinched heart where middle finger is foreshortened/partially occluded
    const side = makeBaseHand();
    side[6] = { x: 0.45, y: 0.54 }; side[7] = { x: 0.46, y: 0.49 }; side[8] = { x: 0.47, y: 0.47 };
    side[3] = { x: 0.43, y: 0.54 }; side[4] = { x: 0.45, y: 0.48 };
    side[10] = { x: 0.50, y: 0.54 }; side[11] = { x: 0.49, y: 0.53 }; side[12] = { x: 0.48, y: 0.51 };
    expect(isFingerHeart({ landmarks: side }, 1)).toBe(true);

    // Reject if middle finger is clearly extended straight above the pinched loop
    const tallMiddle = makeBaseHand();
    tallMiddle[6] = { x: 0.45, y: 0.54 }; tallMiddle[7] = { x: 0.46, y: 0.49 }; tallMiddle[8] = { x: 0.47, y: 0.47 };
    tallMiddle[3] = { x: 0.43, y: 0.54 }; tallMiddle[4] = { x: 0.45, y: 0.48 };
    tallMiddle[10] = { x: 0.50, y: 0.50 }; tallMiddle[11] = { x: 0.50, y: 0.42 }; tallMiddle[12] = { x: 0.50, y: 0.34 };
    expect(isFingerHeart({ landmarks: tallMiddle }, 1)).toBe(false);
  });

  it("rejects closed fist, relaxed half-curled hand, and pointing index as finger heart", () => {
    const fist = makeBaseHand();
    expect(isFingerHeart({ landmarks: fist }, 1)).toBe(false);

    // Relaxed half-curled hand where thumb sits near curled index PIP/tip
    const relaxed = makeBaseHand();
    relaxed[3] = { x: 0.44, y: 0.60 }; relaxed[4] = { x: 0.45, y: 0.58 };
    relaxed[6] = { x: 0.45, y: 0.56 }; relaxed[7] = { x: 0.46, y: 0.59 }; relaxed[8] = { x: 0.46, y: 0.62 };
    relaxed[10] = { x: 0.50, y: 0.56 }; relaxed[11] = { x: 0.50, y: 0.60 }; relaxed[12] = { x: 0.50, y: 0.63 };
    expect(isFingerHeart({ landmarks: relaxed }, 1)).toBe(false);

    const point = makeBaseHand();
    point[6] = { x: 0.45, y: 0.50 }; point[7] = { x: 0.45, y: 0.40 }; point[8] = { x: 0.45, y: 0.30 };
    expect(isFingerHeart({ landmarks: point }, 1)).toBe(false);
  });

  it("detects two-hand heart and rejects flat prayer hands", () => {
    const h1 = makeBaseHand();
    const h2 = makeBaseHand();
    h1[0] = { x: 0.30, y: 0.70 }; h1[9] = { x: 0.35, y: 0.55 }; h1[5] = { x: 0.37, y: 0.52 }; h1[8] = { x: 0.49, y: 0.45 }; h1[4] = { x: 0.49, y: 0.58 };
    h2[0] = { x: 0.70, y: 0.70 }; h2[9] = { x: 0.65, y: 0.55 }; h2[5] = { x: 0.63, y: 0.52 }; h2[8] = { x: 0.51, y: 0.45 }; h2[4] = { x: 0.51, y: 0.58 };
    const pt = isTwoHandHeart({ landmarks: h1 }, { landmarks: h2 }, 1);
    expect(pt).not.toBeNull();
    expect(pt!.x).toBeCloseTo(0.5, 1);

    // Prayer/namaste hands where wrists touch and index/thumb sit flat together
    const p1 = makeBaseHand();
    const p2 = makeBaseHand();
    p1[0] = { x: 0.49, y: 0.70 }; p1[5] = { x: 0.49, y: 0.54 }; p1[8] = { x: 0.49, y: 0.45 }; p1[4] = { x: 0.49, y: 0.46 };
    p2[0] = { x: 0.51, y: 0.70 }; p2[5] = { x: 0.51, y: 0.54 }; p2[8] = { x: 0.51, y: 0.45 }; p2[4] = { x: 0.51, y: 0.46 };
    expect(isTwoHandHeart({ landmarks: p1 }, { landmarks: p2 }, 1)).toBeNull();
  });

  it("detects open palm, OK sign, and thumbs up without overlapping", () => {
    const open = makeBaseHand();
    open[2] = { x: 0.40, y: 0.68 }; open[3] = { x: 0.34, y: 0.62 }; open[4] = { x: 0.28, y: 0.56 };
    open[6] = { x: 0.43, y: 0.50 }; open[7] = { x: 0.41, y: 0.42 }; open[8] = { x: 0.39, y: 0.34 };
    open[10] = { x: 0.50, y: 0.48 }; open[11] = { x: 0.50, y: 0.39 }; open[12] = { x: 0.50, y: 0.30 };
    open[14] = { x: 0.56, y: 0.50 }; open[15] = { x: 0.58, y: 0.42 }; open[16] = { x: 0.60, y: 0.34 };
    open[18] = { x: 0.63, y: 0.54 }; open[19] = { x: 0.66, y: 0.47 }; open[20] = { x: 0.69, y: 0.40 };
    expect(isOpenPalm({ landmarks: open }, 1)).toBe(true);
    expect(isOkSign({ landmarks: open }, 1)).toBe(false);
    expect(isThumbsUp({ landmarks: open }, 1)).toBe(false);

    const ok = makeBaseHand();
    ok[3] = { x: 0.44, y: 0.56 }; ok[4] = { x: 0.46, y: 0.50 };
    ok[6] = { x: 0.46, y: 0.55 }; ok[7] = { x: 0.47, y: 0.52 }; ok[8] = { x: 0.47, y: 0.49 };
    ok[10] = { x: 0.51, y: 0.48 }; ok[11] = { x: 0.52, y: 0.39 }; ok[12] = { x: 0.53, y: 0.30 };
    ok[14] = { x: 0.56, y: 0.50 }; ok[15] = { x: 0.58, y: 0.42 }; ok[16] = { x: 0.60, y: 0.34 };
    ok[18] = { x: 0.62, y: 0.54 }; ok[19] = { x: 0.65, y: 0.47 }; ok[20] = { x: 0.68, y: 0.40 };
    expect(isOkSign({ landmarks: ok }, 1)).toBe(true);
    expect(isFingerHeart({ landmarks: ok }, 1)).toBe(false);

    const thumb = makeBaseHand();
    thumb[2] = { x: 0.44, y: 0.62 }; thumb[3] = { x: 0.43, y: 0.52 }; thumb[4] = { x: 0.42, y: 0.42 };
    expect(isThumbsUp({ landmarks: thumb }, 1)).toBe(true);
    expect(isPeace({ landmarks: thumb }, 1)).toBe(false);
  });

  it("matches nose zone specifically for scuba cat and ignores raised hand beside cheek/far wrist", () => {
    const face = { x: 0.5, y: 0.4, w: 0.2, h: 0.25 };
    const noseHand = makeBaseHand();
    noseHand[8] = { x: 0.5, y: 0.42 };
    expect(isHandAtFace(noseHand, face, 1)).toBe(true);

    // Hand raised beside cheek/ear (not holding nose) must NOT match
    const besideCheek = makeBaseHand();
    besideCheek[4] = { x: 0.60, y: 0.42 };
    besideCheek[6] = { x: 0.61, y: 0.41 };
    besideCheek[8] = { x: 0.62, y: 0.40 };
    besideCheek[12] = { x: 0.64, y: 0.42 };
    expect(isHandAtFace(besideCheek, face, 1)).toBe(false);

    const farChin = makeBaseHand();
    farChin[0] = { x: 0.5, y: 0.58 };
    farChin[4] = { x: 0.68, y: 0.62 };
    farChin[8] = { x: 0.70, y: 0.62 };
    farChin[9] = { x: 0.66, y: 0.62 };
    farChin[12] = { x: 0.70, y: 0.64 };
    expect(isHandAtFace(farChin, face, 1)).toBe(false);
  });

  it("accumulates scuba waving energy on directional reversals", () => {
    let st = createScubaWaveState();
    const face = { x: 0.5, y: 0.4, w: 0.2, h: 0.25 };
    const nosePoint = { x: 0.5, y: 0.45 };
    const xs = [0.75, 0.79, 0.84, 0.78, 0.72, 0.79, 0.85];
    let waving = false;
    for (const x of xs) {
      const res = updateScubaWaving(st, { x, y: 0.55 }, face, nosePoint, 1);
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

  it("fuses MediaPipe neural scores safely with middle-finger guard and soft confidence", () => {
    // Angled hand where neural classifier predicts Victory strongly, but index is not folded
    const angledPeace = makeBaseHand();
    angledPeace[6] = { x: 0.44, y: 0.55 }; angledPeace[7] = { x: 0.43, y: 0.50 }; angledPeace[8] = { x: 0.42, y: 0.46 };
    angledPeace[10] = { x: 0.52, y: 0.50 }; angledPeace[11] = { x: 0.54, y: 0.42 }; angledPeace[12] = { x: 0.56, y: 0.34 };
    expect(isPeace({ landmarks: angledPeace, mlGestures: [{ name: "Victory", score: 0.78 }] }, 1)).toBe(true);

    // Middle finger pose must still be blocked even if ML misclassifies as Victory
    const mid = makeBaseHand();
    mid[10] = { x: 0.50, y: 0.50 }; mid[11] = { x: 0.50, y: 0.42 }; mid[12] = { x: 0.50, y: 0.34 };
    expect(isPeace({ landmarks: mid, mlGestures: [{ name: "Victory", score: 0.90 }] }, 1)).toBe(false);

    // Soft confidence suppresses Closed_Fist false positives
    const heart = makeBaseHand();
    heart[6] = { x: 0.45, y: 0.54 }; heart[7] = { x: 0.47, y: 0.49 }; heart[8] = { x: 0.51, y: 0.45 };
    heart[3] = { x: 0.50, y: 0.55 }; heart[4] = { x: 0.45, y: 0.46 };
    expect(computeFingerHeartScore({ landmarks: heart }, 1)).toBeGreaterThanOrEqual(0.5);
    expect(computeFingerHeartScore({ landmarks: heart, mlGestures: [{ name: "Closed_Fist", score: 0.85 }] }, 1)).toBe(0);
  });

  it("uses actual BlazeFace nose keypoint when FaceTracker provides it", () => {
    const tracker = new FaceTracker();
    const tracks = tracker.update([
      { x: 0.5, y: 0.4, w: 0.2, h: 0.25, nose: { x: 0.54, y: 0.43 }, leftEye: { x: 0.56, y: 0.37 }, rightEye: { x: 0.48, y: 0.37 } },
    ]);
    expect(tracks).toHaveLength(1);
    const hand = makeBaseHand();
    hand[8] = { x: 0.54, y: 0.44 };
    expect(isHandAtFace(hand, tracks[0]!, 1)).toBe(true);
  });
});
