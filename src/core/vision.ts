import { FaceDetector, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { HandInput, Handedness, RawFaceBox } from "./types";

export interface VisionOutput {
  hands: HandInput[];
  faces: RawFaceBox[] | null;
}

function parseHandedness(label: string | undefined): Handedness {
  if (label === "Left" || label === "Right") return label;
  return "Unknown";
}

export class VisionEngine {
  private handLandmarker: HandLandmarker | null = null;
  private faceDetector: FaceDetector | null = null;
  private faceCounter = 0;
  private lastTsMs = 0;
  private ready = false;
  private readonly faceStride = 3;
  private inferCanvas: HTMLCanvasElement | null = null;
  private inferCtx: CanvasRenderingContext2D | null = null;
  public delegate: "GPU" | "CPU" = "GPU";

  public get isReady(): boolean { return this.ready; }

  public async init(conf: number, onStatus?: (msg: string) => void): Promise<void> {
    onStatus?.("Memuat MediaPipe WASM lokal...");
    const vision = await FilesetResolver.forVisionTasks("/wasm");
    onStatus?.("Memuat Hand Landmarker & Face Detector...");
    this.handLandmarker = await this.makeHands(vision, conf);
    this.faceDetector = await this.makeFace(vision, conf);
    if (typeof document !== "undefined") {
      this.inferCanvas = document.createElement("canvas");
      this.inferCtx = this.inferCanvas.getContext("2d", { alpha: false });
    }
    this.ready = true;
  }

  private async makeHands(
    v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    conf: number
  ): Promise<HandLandmarker> {
    for (const del of ["GPU", "CPU"] as const) {
      try {
        this.delegate = del;
        return await HandLandmarker.createFromOptions(v, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: del },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: conf,
          minTrackingConfidence: conf,
        });
      } catch { /* fallback */ }
    }
    throw new Error("Failed to initialize HandLandmarker");
  }

  private async makeFace(
    v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    conf: number
  ): Promise<FaceDetector> {
    const faceConf = Math.max(0.25, Math.min(0.9, conf * 0.9));
    for (const del of [this.delegate, "CPU"] as const) {
      try {
        return await FaceDetector.createFromOptions(v, {
          baseOptions: { modelAssetPath: "/models/blaze_face_short_range.tflite", delegate: del },
          runningMode: "VIDEO",
          minDetectionConfidence: faceConf,
        });
      } catch { /* fallback */ }
    }
    throw new Error("Failed to initialize FaceDetector");
  }

  public async setConfidence(conf: number): Promise<void> {
    const clamped = Math.max(0.1, Math.min(0.95, conf));
    if (this.handLandmarker) {
      await this.handLandmarker.setOptions({
        minHandDetectionConfidence: clamped,
        minTrackingConfidence: clamped,
      });
    }
    if (this.faceDetector) {
      await this.faceDetector.setOptions({
        minDetectionConfidence: Math.max(0.25, Math.min(0.9, clamped * 0.9)),
      });
    }
  }

  private prepareSource(video: HTMLVideoElement): { source: HTMLVideoElement | HTMLCanvasElement; width: number; height: number } {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw <= 640 || !this.inferCanvas || !this.inferCtx) {
      return { source: video, width: vw, height: vh };
    }
    const iw = 640;
    const ih = Math.max(1, Math.round((vh * 640) / vw));
    if (this.inferCanvas.width !== iw || this.inferCanvas.height !== ih) {
      this.inferCanvas.width = iw;
      this.inferCanvas.height = ih;
    }
    this.inferCtx.drawImage(video, 0, 0, iw, ih);
    return { source: this.inferCanvas, width: iw, height: ih };
  }

  public detect(video: HTMLVideoElement, tsMs: number, forceFace: boolean): VisionOutput {
    if (!this.handLandmarker || !video.videoWidth || !video.videoHeight) return { hands: [], faces: null };
    const safeTs = Math.max(this.lastTsMs + 1, Math.round(tsMs));
    this.lastTsMs = safeTs;

    const { source, width: sw, height: sh } = this.prepareSource(video);
    const hr = this.handLandmarker.detectForVideo(source, safeTs);
    const lmList = hr.landmarks ?? [];
    const wList = hr.worldLandmarks ?? [];
    const handednessList = hr.handedness ?? [];

    const hands: HandInput[] = lmList.map((lm, i) => {
      const cat = handednessList[i]?.[0];
      return {
        landmarks: lm,
        worldLandmarks: wList[i],
        handedness: parseHandedness(cat?.categoryName ?? cat?.displayName),
        score: cat?.score,
      };
    });

    let faces: RawFaceBox[] | null = null;
    this.faceCounter++;
    if (this.faceDetector && (forceFace || this.faceCounter % this.faceStride === 0)) {
      const fr = this.faceDetector.detectForVideo(source, safeTs);
      faces = [];
      for (const d of fr.detections ?? []) {
        const b = d.boundingBox;
        if (!b) continue;
        faces.push({
          x: (b.originX + b.width / 2) / sw,
          y: (b.originY + b.height / 2) / sh,
          w: b.width / sw,
          h: b.height / sh,
        });
      }
    }
    return { hands, faces };
  }

  public dispose(): void {
    this.handLandmarker?.close();
    this.faceDetector?.close();
    this.handLandmarker = null;
    this.faceDetector = null;
    this.inferCanvas = null;
    this.inferCtx = null;
    this.ready = false;
  }
}
