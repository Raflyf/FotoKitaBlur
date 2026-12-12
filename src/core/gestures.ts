import type {
  FaceTrack,
  FingerStates,
  GestureFrameResult,
  HandInput,
  Handedness,
  Landmark2D,
  Landmark3D,
  Point2D,
  ScubaWaveState,
} from "./types";

const MIN_PALM_2D = 0.015;
const MIN_PALM_3D = 0.02;

export function getDistance2D(p1: Landmark2D, p2: Landmark2D, aspectRatio = 1): number {
  return Math.hypot((p1.x - p2.x) * aspectRatio, p1.y - p2.y);
}

export function getDistance3D(p1: Landmark3D, p2: Landmark3D): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);
}

function getJointCosine2D(a: Landmark2D, b: Landmark2D, c: Landmark2D, aspectRatio = 1): number {
  const v1x = (b.x - a.x) * aspectRatio;
  const v1y = b.y - a.y;
  const v2x = (c.x - b.x) * aspectRatio;
  const v2y = c.y - b.y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  return mag < 1e-6 ? 0 : (v1x * v2x + v1y * v2y) / mag;
}

function getJointCosine3D(a: Landmark3D, b: Landmark3D, c: Landmark3D): number {
  const v1x = b.x - a.x, v1y = b.y - a.y, v1z = b.z - a.z;
  const v2x = c.x - b.x, v2y = c.y - b.y, v2z = c.z - b.z;
  const mag = Math.hypot(v1x, v1y, v1z) * Math.hypot(v2x, v2y, v2z);
  return mag < 1e-6 ? 0 : (v1x * v2x + v1y * v2y + v1z * v2z) / mag;
}

export function ccw(a: Landmark2D, b: Landmark2D, c: Landmark2D): boolean {
  return (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
}

function has3D(hand: HandInput): hand is HandInput & { worldLandmarks: readonly Landmark3D[] } {
  return Array.isArray(hand.worldLandmarks) && hand.worldLandmarks.length >= 21;
}

function getDist(hand: HandInput, i: number, j: number, ar: number): number {
  return has3D(hand)
    ? getDistance3D(hand.worldLandmarks[i]!, hand.worldLandmarks[j]!)
    : getDistance2D(hand.landmarks[i]!, hand.landmarks[j]!, ar);
}

function getCos(hand: HandInput, a: number, b: number, c: number, ar: number): number {
  return has3D(hand)
    ? getJointCosine3D(hand.worldLandmarks[a]!, hand.worldLandmarks[b]!, hand.worldLandmarks[c]!)
    : getJointCosine2D(hand.landmarks[a]!, hand.landmarks[b]!, hand.landmarks[c]!, ar);
}

function minPalmFor(hand: HandInput): number {
  return has3D(hand) ? MIN_PALM_3D : MIN_PALM_2D;
}

export function getMlScore(hand: HandInput, categoryName: string): number {
  if (!hand.mlGestures || hand.mlGestures.length === 0) return 0;
  for (const g of hand.mlGestures) {
    if (g.name === categoryName) return g.score;
  }
  return 0;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstepDown(val: number, low: number, high: number): number {
  return clamp01(1 - (val - low) / Math.max(1e-5, high - low));
}

export function isFingerExtended(hand: HandInput, mcp: number, pip: number, tip: number, ar = 1): boolean {
  const dTipW = getDist(hand, tip, 0, ar);
  const dPipW = getDist(hand, pip, 0, ar);
  const dTipM = getDist(hand, tip, mcp, ar);
  const dPipM = getDist(hand, pip, mcp, ar);
  const cos = getCos(hand, mcp, pip, tip, ar);
  const byDist = dTipM > dPipM * 1.15 && dTipW > dPipW * 1.08;
  return byDist && cos > (has3D(hand) ? 0.42 : 0.18);
}

export function isFingerFolded(hand: HandInput, mcp: number, pip: number, tip: number, ar = 1): boolean {
  const dTipW = getDist(hand, tip, 0, ar);
  const dPipW = getDist(hand, pip, 0, ar);
  const dTipM = getDist(hand, tip, mcp, ar);
  const dPipM = getDist(hand, pip, mcp, ar);
  if (dTipW <= dPipW * 1.08 || dTipM <= dPipM * 1.25) return true;
  return getCos(hand, mcp, pip, tip, ar) < (has3D(hand) ? 0.25 : 0.12);
}

export function isThumbExtended(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return false;
  return getDist(hand, 4, 5, ar) > palm * 0.56 && getDist(hand, 4, 17, ar) > getDist(hand, 3, 17, ar) * 1.04;
}

export function getFingerStates(hand: HandInput, ar = 1): FingerStates {
  return {
    thumb: isThumbExtended(hand, ar),
    index: isFingerExtended(hand, 5, 6, 8, ar),
    middle: isFingerExtended(hand, 9, 10, 12, ar),
    ring: isFingerExtended(hand, 13, 14, 16, ar),
    pinky: isFingerExtended(hand, 17, 18, 20, ar),
  };
}

export function isMiddleFinger(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return false;
  const middleUp = isFingerExtended(hand, 9, 10, 12, ar);
  const indexFold = isFingerFolded(hand, 5, 6, 8, ar);
  const ringFold = isFingerFolded(hand, 13, 14, 16, ar);
  const pinkyFold = isFingerFolded(hand, 17, 18, 20, ar);
  return middleUp && indexFold && ringFold && pinkyFold && getDist(hand, 12, 0, ar) > getDist(hand, 8, 0, ar) * 1.15;
}

export function isPeace(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand) || isMiddleFinger(hand, ar)) return false;

  // Hybrid ML Fusion: accept MediaPipe neural Victory score when index is not folded as a middle-finger pose
  const mlVictory = getMlScore(hand, "Victory");
  if (
    mlVictory >= 0.52 &&
    !isFingerFolded(hand, 5, 6, 8, ar) &&
    !(isFingerExtended(hand, 13, 14, 16, ar) && isFingerExtended(hand, 17, 18, 20, ar))
  ) {
    return true;
  }

  if (!isFingerExtended(hand, 5, 6, 8, ar) || !isFingerExtended(hand, 9, 10, 12, ar)) return false;
  if (!isFingerFolded(hand, 13, 14, 16, ar) || !isFingerFolded(hand, 17, 18, 20, ar)) return false;
  const iReach = getDist(hand, 8, 0, ar);
  const mReach = getDist(hand, 12, 0, ar);
  if (iReach < palm * 0.78 || mReach < palm * 0.78) return false;
  const ratio = mReach / Math.max(1e-4, iReach);
  if (ratio > 1.30 || ratio < 0.72) return false;
  if (getDist(hand, 8, 5, ar) < palm * 0.48 || getDist(hand, 8, 12, ar) < palm * 0.10) return false;
  const thumbDist = getDist(hand, 4, 0, ar);
  if (thumbDist > palm * 1.75 && isThumbExtended(hand, ar) && getDist(hand, 4, 5, ar) > palm * 0.88) return false;
  return true;
}

function segmentsIntersect(a: Landmark2D, b: Landmark2D, c: Landmark2D, d: Landmark2D): boolean {
  return ccw(a, b, c) !== ccw(a, b, d) && ccw(c, d, a) !== ccw(c, d, b);
}

export function computeFingerHeartScore(hand: HandInput, ar = 1): number {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return 0;

  // Negative ML guards against relaxed/closed fists, open hands, pointing, and victory
  if (
    getMlScore(hand, "Closed_Fist") >= 0.45 ||
    getMlScore(hand, "Pointing_Up") >= 0.65 ||
    getMlScore(hand, "Victory") >= 0.55 ||
    getMlScore(hand, "Open_Palm") >= 0.45
  ) {
    return 0;
  }
  if (!isFingerFolded(hand, 13, 14, 16, ar) || !isFingerFolded(hand, 17, 18, 20, ar)) return 0;

  const iDist = getDist(hand, 8, 0, ar);
  const tDist = getDist(hand, 4, 0, ar);
  const mDist = getDist(hand, 12, 0, ar);
  const iReach = getDist(hand, 8, 5, ar);
  // Real Korean finger heart raises index & thumb well past the curled finger block
  if (iDist < palm * 1.08 || tDist < palm * 0.90 || iReach < palm * 0.54) return 0;
  if (getDist(hand, 8, 9, ar) < palm * 0.45) return 0;
  if (getCos(hand, 5, 6, 8, ar) < 0.20) return 0;

  const tipDist = getDist(hand, 4, 8, ar);
  const dipDist = getDist(hand, 4, 7, ar);
  const tightlyPinched = tipDist < palm * 0.38 || dipDist < palm * 0.34;

  const middleFolded = isFingerFolded(hand, 9, 10, 12, ar);
  if (!middleFolded) {
    const middleClearlyUp = isFingerExtended(hand, 9, 10, 12, ar) && mDist > iDist * 1.04;
    if (!tightlyPinched || middleClearlyUp) return 0;
  }

  const minRatio = tightlyPinched ? 1.10 : 1.16;
  if (mDist > 1e-4 && iDist / mDist < minRatio) return 0;

  let thumbAhead = 0;
  if (has3D(hand)) {
    const w = hand.worldLandmarks;
    const ax = w[9]!.x - w[0]!.x, ay = w[9]!.y - w[0]!.y, az = w[9]!.z - w[0]!.z;
    const tx = w[4]!.x - w[6]!.x, ty = w[4]!.y - w[6]!.y, tz = w[4]!.z - w[6]!.z;
    thumbAhead = (tx * ax + ty * ay + tz * az) / (palm * palm);
  } else {
    const l = hand.landmarks;
    const ax = (l[9]!.x - l[0]!.x) * ar, ay = l[9]!.y - l[0]!.y;
    const tx = (l[4]!.x - l[6]!.x) * ar, ty = l[4]!.y - l[6]!.y;
    thumbAhead = (tx * ax + ty * ay) / (palm * palm);
  }
  if (thumbAhead < -0.35) return 0;

  const l = hand.landmarks;
  const crossed =
    segmentsIntersect(l[3]!, l[4]!, l[6]!, l[8]!) ||
    segmentsIntersect(l[2]!, l[4]!, l[6]!, l[8]!) ||
    segmentsIntersect(l[3]!, l[4]!, l[5]!, l[8]!);

  if (!tightlyPinched && (tipDist > palm * 0.65 || !crossed)) return 0;

  // Soft score requiring genuine pinch/cross + extended index reach
  const pinchScore = Math.max(smoothstepDown(tipDist / palm, 0.16, 0.55), smoothstepDown(dipDist / palm, 0.14, 0.46));
  const reachScore = clamp01((iDist / palm - 1.08) / 0.55);
  const crossBonus = crossed ? 0.25 : 0;
  const middlePenalty = middleFolded ? 0 : 0.12;
  return clamp01(0.32 + pinchScore * 0.40 + reachScore * 0.18 + crossBonus - middlePenalty);
}

export function isFingerHeart(hand: HandInput, ar = 1): boolean {
  return computeFingerHeartScore(hand, ar) >= 0.62;
}

export function isTwoHandHeart(h1: HandInput, h2: HandInput, ar = 1): Point2D | null {
  const l1 = h1.landmarks, l2 = h2.landmarks;
  if (l1.length < 21 || l2.length < 21) return null;
  const avgPalm = (getDistance2D(l1[0]!, l1[9]!, ar) + getDistance2D(l2[0]!, l2[9]!, ar)) / 2;
  if (avgPalm < MIN_PALM_2D) return null;
  if (getDistance2D(l1[8]!, l2[8]!, ar) < avgPalm * 0.65 && getDistance2D(l1[4]!, l2[4]!, ar) < avgPalm * 0.65) {
    const indexY = (l1[8]!.y + l2[8]!.y) / 2;
    const thumbY = (l1[4]!.y + l2[4]!.y) / 2;
    const wristGap = getDistance2D(l1[0]!, l2[0]!, ar);
    const knuckleGap = getDistance2D(l1[5]!, l2[5]!, ar);
    const archSpan = Math.abs(indexY - thumbY);
    if (indexY <= thumbY + avgPalm * 0.25 && archSpan > avgPalm * 0.16 && (wristGap > avgPalm * 0.35 || knuckleGap > avgPalm * 0.28)) {
      return {
        x: (l1[8]!.x + l2[8]!.x + l1[4]!.x + l2[4]!.x) / 4,
        y: (l1[8]!.y + l2[8]!.y + l1[4]!.y + l2[4]!.y) / 4,
      };
    }
  }
  return null;
}

export function isOpenPalm(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return false;

  const f = getFingerStates(hand, ar);
  if (!(f.thumb && f.index && f.middle && f.ring && f.pinky)) return false;
  return (
    getDist(hand, 4, 8, ar) > palm * 0.50 &&
    getDist(hand, 8, 12, ar) > palm * 0.18 &&
    getDist(hand, 12, 16, ar) > palm * 0.15 &&
    getDist(hand, 16, 20, ar) > palm * 0.13
  );
}

export function isOkSign(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return false;
  if (getDist(hand, 4, 8, ar) >= palm * 0.38) return false;
  return (
    isFingerExtended(hand, 9, 10, 12, ar) &&
    isFingerExtended(hand, 13, 14, 16, ar) &&
    isFingerExtended(hand, 17, 18, 20, ar)
  );
}

export function isThumbsUp(hand: HandInput, ar = 1): boolean {
  const palm = getDist(hand, 0, 9, ar);
  if (palm < minPalmFor(hand)) return false;
  const lm = hand.landmarks;
  const thumbUpward = lm[4]!.y < lm[2]!.y - MIN_PALM_2D && lm[4]!.y < lm[5]!.y;
  if (!thumbUpward) return false;

  const mlThumbUp = getMlScore(hand, "Thumb_Up");
  if (mlThumbUp >= 0.58 && isFingerFolded(hand, 5, 6, 8, ar) && isFingerFolded(hand, 13, 14, 16, ar)) {
    return true;
  }

  if (!isThumbExtended(hand, ar)) return false;
  if (
    !isFingerFolded(hand, 5, 6, 8, ar) ||
    !isFingerFolded(hand, 9, 10, 12, ar) ||
    !isFingerFolded(hand, 13, 14, 16, ar) ||
    !isFingerFolded(hand, 17, 18, 20, ar)
  ) {
    return false;
  }
  return getDist(hand, 4, 8, ar) > palm * 0.42;
}

export function isHandAtFace(
  landmarks: readonly Landmark2D[],
  face: Pick<FaceTrack, "x" | "y" | "w" | "h" | "nose">,
  _ar = 1
): boolean {
  if (landmarks.length < 21) return false;
  // Require thumb/index/middle fingertips to actually sit inside the tight nose bounding region
  const noseTarget: Landmark2D = face.nose ?? { x: face.x, y: face.y + face.h * 0.08 };
  const rx = Math.max(0.025, face.w * 0.25);
  const ry = Math.max(0.025, face.h * 0.22);
  for (const idx of [4, 8, 12, 6] as const) {
    const pt = landmarks[idx]!;
    const normDist = Math.hypot((pt.x - noseTarget.x) / rx, (pt.y - noseTarget.y) / ry);
    if (normDist <= 1.0) return true;
  }
  return false;
}

export function createScubaWaveState(): ScubaWaveState {
  return { energy: 0, lastX: null, lastY: null, strokeDir: 0, strokeDist: 0 };
}

export function decayScubaWaveState(state: ScubaWaveState, amount = 2.0): ScubaWaveState {
  return { energy: Math.max(0, state.energy - amount), lastX: null, lastY: null, strokeDir: 0, strokeDist: 0 };
}

export function updateScubaWaving(
  prev: ScubaWaveState | null,
  wavePoint: Landmark2D,
  face: Pick<FaceTrack, "x" | "y" | "w" | "h">,
  nosePoint: Landmark2D,
  ar = 1
): { isWaving: boolean; state: ScubaWaveState } {
  const state: ScubaWaveState = prev ? { ...prev } : createScubaWaveState();
  const c: Landmark2D = { x: face.x, y: face.y };
  const span = Math.max(face.w * ar, face.h);
  if (getDistance2D(wavePoint, c, ar) <= span * 0.42 || getDistance2D(wavePoint, nosePoint, ar) <= span * 0.40) {
    const decayed = decayScubaWaveState(state, 2.0);
    return { isWaving: decayed.energy >= 20, state: decayed };
  }
  if (state.lastX === null || state.lastY === null) {
    state.lastX = wavePoint.x;
    state.lastY = wavePoint.y;
  }
  const dx = (wavePoint.x - state.lastX) * ar;
  const dy = wavePoint.y - state.lastY;
  state.lastX = wavePoint.x;
  state.lastY = wavePoint.y;
  if (Math.hypot(dx, dy) < 0.0055) {
    state.energy = Math.max(0, state.energy - 1.5);
    state.strokeDist *= 0.85;
  } else {
    const primary = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    const dir: -1 | 0 | 1 = primary > 0.0035 ? 1 : primary < -0.0035 ? -1 : 0;
    if (dir !== 0) {
      if (state.strokeDir === 0) {
        state.strokeDir = dir;
        state.strokeDist = Math.abs(primary);
      } else if (dir === state.strokeDir) {
        state.strokeDist += Math.abs(primary);
      } else {
        if (state.strokeDist >= Math.min(span * 0.14, 0.028)) {
          state.energy = Math.min(100, state.energy + 24.0);
        }
        state.strokeDir = dir;
        state.strokeDist = Math.abs(primary);
      }
    }
  }
  return { isWaving: state.energy >= 20, state };
}

const EMPTY_FINGERS: FingerStates = { thumb: false, index: false, middle: false, ring: false, pinky: false };

function orderHandsDeterministically(hands: readonly HandInput[]): HandInput[] {
  if (hands.length <= 1) return [...hands];
  const rank = (h: Handedness | undefined): number => (h === "Right" ? 0 : h === "Left" ? 1 : 2);
  return [...hands].sort((a, b) => rank(a.handedness) - rank(b.handedness));
}

export function evaluateGestures(
  hands: readonly HandInput[],
  faces: readonly FaceTrack[],
  scubaState: ScubaWaveState,
  ar = 1
): { gestures: GestureFrameResult; nextScubaState: ScubaWaveState } {
  const gestures: GestureFrameResult = {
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
    fingers: { ...EMPTY_FINGERS },
    secondaryFingers: null,
    primaryHandedness: "Unknown",
    secondaryHandedness: null,
  };
  if (hands.length === 0) return { gestures, nextScubaState: decayScubaWaveState(scubaState, 4.0) };

  const ordered = orderHandsDeterministically(hands);
  const primary = ordered[0]!;
  gestures.fingers = getFingerStates(primary, ar);
  gestures.primaryHandedness = primary.handedness ?? "Unknown";

  if (ordered.length >= 2 && ordered[1]) {
    gestures.secondaryFingers = getFingerStates(ordered[1], ar);
    gestures.secondaryHandedness = ordered[1].handedness ?? "Unknown";
  }

  for (const h of ordered) {
    if (isMiddleFinger(h, ar)) {
      gestures.middleFinger = true;
      gestures.cheekySpawns.push({ x: h.landmarks[12]!.x, y: h.landmarks[12]!.y });
    }
    if (isFingerHeart(h, ar)) {
      gestures.fingerHeart = true;
      gestures.heartSpawns.push({
        x: (h.landmarks[4]!.x + h.landmarks[8]!.x) / 2,
        y: (h.landmarks[4]!.y + h.landmarks[8]!.y) / 2,
      });
    }
    if (isPeace(h, ar)) {
      gestures.peace = true;
    }
    if (isOpenPalm(h, ar)) {
      gestures.openPalm = true;
    }
    if (isOkSign(h, ar)) {
      gestures.okSign = true;
    }
    if (isThumbsUp(h, ar)) {
      gestures.thumbsUp = true;
      gestures.thumbsUpSpawns.push({ x: h.landmarks[4]!.x, y: h.landmarks[4]!.y });
    }
  }

  if (ordered.length >= 2) {
    const center = isTwoHandHeart(ordered[0]!, ordered[1]!, ar);
    if (center) {
      gestures.twoHandHeart = true;
      gestures.heartSpawns.push(center);
    }
  }

  let nextScubaState = scubaState;
  if (faces.length > 0 && ordered.length >= 2) {
    let matchedFace: FaceTrack | null = null;
    let noseIdx = -1;
    for (const f of faces) {
      for (let i = 0; i < ordered.length; i++) {
        if (isHandAtFace(ordered[i]!.landmarks, f, ar)) {
          matchedFace = f;
          noseIdx = i;
          break;
        }
      }
      if (noseIdx !== -1) break;
    }
    if (matchedFace && noseIdx !== -1) {
      const waveIdx = noseIdx === 0 ? 1 : 0;
      const wh = ordered[waveIdx]!.landmarks;
      const nh = ordered[noseIdx]!.landmarks;
      const wavePoint: Landmark2D = {
        x: (wh[9]!.x + wh[12]!.x) * 0.5,
        y: (wh[9]!.y + wh[12]!.y) * 0.5,
      };
      const nosePoint: Landmark2D = nh[9]!;
      const res = updateScubaWaving(scubaState, wavePoint, matchedFace, nosePoint, ar);
      nextScubaState = res.state;
      if (res.isWaving) gestures.scubacat = true;
    } else {
      nextScubaState = decayScubaWaveState(scubaState, 8.0);
    }
  } else {
    nextScubaState = decayScubaWaveState(scubaState, 8.0);
  }

  return { gestures, nextScubaState };
}
