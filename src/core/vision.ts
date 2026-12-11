import { FaceDetector, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { HandInput, RawFaceBox } from "./types";

export interface VisionOutput { hands: HandInput[]; faces: RawFaceBox[] | null; }

export class VisionEngine {
  private handLandmarker: HandLandmarker | null = null;
  private faceDetector: FaceDetector | null = null;
  private faceCounter = 0;
  private ready = false;
  private readonly faceStride = 3;
  public delegate: "GPU" | "CPU" = "GPU";

  public get isReady(): boolean { return this.ready; }

  public async init(conf: number, onStatus?: (msg: string) => void): Promise<void> {
    onStatus?.("Memuat MediaPipe WASM lokal...");
    const vision = await FilesetResolver.forVisionTasks("/wasm");
    onStatus?.("Memuat Hand Landmarker & Face Detector...");
    this.handLandmarker = await this.makeHands(vision, conf);
    this.faceDetector = await this.makeFace(vision);
    this.ready = true;
  }

  private async makeHands(v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>, conf: number): Promise<HandLandmarker> {
    for (const del of ["GPU", "CPU"] as const) {
      try {
        this.delegate = del;
        return await HandLandmarker.createFromOptions(v, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: del },
          runningMode: "VIDEO", numHands: 2, minHandDetectionConfidence: conf, minTrackingConfidence: conf,
        });
      } catch { /* fallback */ }
    }
    throw new Error("Failed to initialize HandLandmarker");
  }

  private async makeFace(v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>): Promise<FaceDetector> {
    for (const del of [this.delegate, "CPU"] as const) {
      try {
        return await FaceDetector.createFromOptions(v, {
          baseOptions: { modelAssetPath: "/models/blaze_face_short_range.tflite", delegate: del },
          runningMode: "VIDEO", minDetectionConfidence: 0.45,
        });
      } catch { /* fallback */ }
    }
    throw new Error("Failed to initialize FaceDetector");
  }

  public async setConfidence(conf: number): Promise<void> {
    if (!this.handLandmarker) return;
    await this.handLandmarker.setOptions({ minHandDetectionConfidence: conf, minTrackingConfidence: conf });
  }

  public detect(video: HTMLVideoElement, tsMs: number, forceFace: boolean): VisionOutput {
    if (!this.handLandmarker || !video.videoWidth || !video.videoHeight) return { hands: [], faces: null };
    const hr = this.handLandmarker.detectForVideo(video, tsMs);
    const lmList = hr.landmarks ?? [];
    const wList = hr.worldLandmarks ?? [];
    const hands: HandInput[] = lmList.map((lm, i) => ({ landmarks: lm, worldLandmarks: wList[i] }));
    let faces: RawFaceBox[] | null = null;
    this.faceCounter++;
    if (this.faceDetector && (forceFace || this.faceCounter % this.faceStride === 0)) {
      const fr = this.faceDetector.detectForVideo(video, tsMs);
      const vw = video.videoWidth, vh = video.videoHeight;
      faces = [];
      for (const d of fr.detections ?? []) {
        const b = d.boundingBox;
        if (!b) continue;
        faces.push({ x: (b.originX + b.width / 2) / vw, y: (b.originY + b.height / 2) / vh, w: b.width / vw, h: b.height / vh });
      }
    }
    return { hands, faces };
  }

  public dispose(): void {
    this.handLandmarker?.close(); this.faceDetector?.close();
    this.handLandmarker = null; this.faceDetector = null; this.ready = false;
  }
}
