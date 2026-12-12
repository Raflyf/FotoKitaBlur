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
  nose?: Point2D;
  leftEye?: Point2D;
  rightEye?: Point2D;
}

export interface FaceTrack extends RawFaceBox {
  id: number;
  missedFrames: number;
}

export type Handedness = "Left" | "Right" | "Unknown";
export type BlurMode = "full" | "face" | "pixelate";
export type ColorFilterMode = "normal" | "mono" | "warm" | "cyber";
export type CrownMode = "none" | "love" | "cheeky";
export type Language = "id" | "en";

export interface MlGestureScore {
  name: string;
  score: number;
}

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
  openPalm: boolean;
  okSign: boolean;
  thumbsUp: boolean;
  heartSpawns: Point2D[];
  cheekySpawns: Point2D[];
  thumbsUpSpawns: Point2D[];
  fingers: FingerStates;
  secondaryFingers: FingerStates | null;
  primaryHandedness: Handedness;
  secondaryHandedness: Handedness | null;
}

export interface HandInput {
  landmarks: readonly Landmark2D[];
  worldLandmarks?: readonly Landmark3D[];
  handedness?: Handedness;
  score?: number;
  mlGestures?: readonly MlGestureScore[];
}

export interface AppSettings {
  language: Language;
  blurPx: number;
  blurMode: BlurMode;
  confidencePct: number;
  showSkeleton: boolean;
  crownMode: CrownMode;
  mirrorVideo: boolean;
  antiPeep: boolean;
  autoPalmPhoto: boolean;
  recordMic: boolean;
  colorFilter: ColorFilterMode;
  volumePct: number;
  cameraDeviceId: string;
  captureQuality: "sd" | "hd";
}
