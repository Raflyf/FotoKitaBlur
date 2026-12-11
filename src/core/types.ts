export interface Landmark2D {
  x: number;
  y: number;
  z?: number;
}

export interface Landmark3D {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RawFaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FaceTrack extends RawFaceBox {
  id: number;
  missedFrames: number;
}

export type BlurMode = "face" | "full";
export type CrownMode = "none" | "love" | "cheeky";

export interface FingerStates {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface ScubaWaveState {
  energy: number;
  lastX: number | null;
  lastY: number | null;
  strokeDir: -1 | 0 | 1;
  strokeDist: number;
}

export interface GestureFrameResult {
  peace: boolean;
  fingerHeart: boolean;
  twoHandHeart: boolean;
  middleFinger: boolean;
  scubacat: boolean;
  heartSpawns: Point2D[];
  cheekySpawns: Point2D[];
  fingers: FingerStates;
}

export interface HandInput {
  landmarks: readonly Landmark2D[];
  worldLandmarks?: readonly Landmark3D[];
}

export interface VisionFrame {
  hands: HandInput[];
  faces: RawFaceBox[];
  aspectRatio: number;
  timestampMs: number;
}
