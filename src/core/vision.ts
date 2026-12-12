import { FaceDetector, FilesetResolver, GestureRecognizer, type ImageSource } from "@mediapipe/tasks-vision";
import type { HandInput, Handedness, MlGestureScore, RawFaceBox } from "./types";

export interface VisionOutput {
  hands: HandInput[];
  faces: RawFaceBox[] | null;
}

export interface VisionInitOptions {
  baseUrl?: string;
  useModule?: boolean;
}

function parseHandedness(label: string | undefined): Handedness {
  if (label === "Left" || label === "Right") return label;
  return "Unknown";
}

function resolveAsset(baseUrl: string, relPath: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return cleanBase ? `${cleanBase}${relPath}` : relPath;
}

export class VisionEngine {
  private gestureRecognizer: GestureRecognizer | null = null;
  private faceDetector: FaceDetector | null = null;
  private faceCounter = 0;
  private lastTsMs = 0;
  private ready = false;
  private readonly faceStride = 3;
  private inferCanvas: HTMLCanvasElement | null = null;
  private inferCtx: CanvasRenderingContext2D | null = null;
  private cachedModuleFactory: unknown = null;
  public delegate: "GPU" | "CPU" = "GPU";

  public get isReady(): boolean { return this.ready; }

  private ensureModuleFactory(): void {
    if (this.cachedModuleFactory) {
      (globalThis as Record<string, unknown>).ModuleFactory = this.cachedModuleFactory;
    }
  }

  public async init(
    conf: number,
    onStatus?: (msg: string) => void,
    opts?: VisionInitOptions
  ): Promise<void> {
    const baseUrl = opts?.baseUrl ?? "";
    const useModule = opts?.useModule ?? false;

    onStatus?.("Memuat MediaPipe WASM lokal...");
    const vision = await FilesetResolver.forVisionTasks(resolveAsset(baseUrl, "/wasm"), useModule);
    if (useModule) {
      // Cache default export once because ES module imports don't re-run after MediaPipe clears globalThis.ModuleFactory
      const mod = (await import(/* @vite-ignore */ vision.wasmLoaderPath)) as { default?: unknown };
      this.cachedModuleFactory = mod.default ?? (globalThis as Record<string, unknown>).ModuleFactory ?? null;
    }
    onStatus?.("Memuat Gesture Recognizer & Face Detector...");
    this.gestureRecognizer = await this.makeGestureRecognizer(vision, conf, baseUrl);
    this.faceDetector = await this.makeFaceDetector(vision, conf, baseUrl);

    if (typeof document !== "undefined") {
      this.inferCanvas = document.createElement("canvas");
      this.inferCtx = this.inferCanvas.getContext("2d", { alpha: false });
    }
    this.ready = true;
  }

  private async makeGestureRecognizer(
    v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    conf: number,
    baseUrl: string
  ): Promise<GestureRecognizer> {
    const modelPath = resolveAsset(baseUrl, "/models/gesture_recognizer.task");
    for (const del of ["GPU", "CPU"] as const) {
      try {
        this.ensureModuleFactory();
        this.delegate = del;
        return await GestureRecognizer.createFromOptions(v, {
          baseOptions: { modelAssetPath: modelPath, delegate: del },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: conf,
          minHandPresenceConfidence: conf,
          minTrackingConfidence: conf,
          cannedGesturesClassifierOptions: { scoreThreshold: 0.25 },
        });
      } catch { /* fallback to CPU */ }
    }
    throw new Error("Failed to initialize GestureRecognizer");
  }

  private async makeFaceDetector(
    v: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    conf: number,
    baseUrl: string
  ): Promise<FaceDetector> {
    const faceConf = Math.max(0.25, Math.min(0.9, conf * 0.9));
    const modelPaths = [
      resolveAsset(baseUrl, "/models/blaze_face_full_range.tflite"),
      resolveAsset(baseUrl, "/models/blaze_face_short_range.tflite"),
    ];
    let lastErr: unknown = null;
    for (const modelAssetPath of modelPaths) {
      for (const del of [this.delegate, "CPU"] as const) {
        try {
          this.ensureModuleFactory();
          return await FaceDetector.createFromOptions(v, {
            baseOptions: { modelAssetPath, delegate: del },
            runningMode: "VIDEO",
            minDetectionConfidence: faceConf,
          });
        } catch (err) {
          lastErr = err;
          console.warn(`FaceDetector attempt failed (${modelAssetPath}, ${del}):`, err);
        }
      }
    }
    throw new Error(`Failed to initialize FaceDetector: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
  }

  public async setConfidence(conf: number): Promise<void> {
    const clamped = Math.max(0.1, Math.min(0.95, conf));
    if (this.gestureRecognizer) {
      await this.gestureRecognizer.setOptions({
        minHandDetectionConfidence: clamped,
        minHandPresenceConfidence: clamped,
        minTrackingConfidence: clamped,
      });
    }
    if (this.faceDetector) {
      await this.faceDetector.setOptions({
        minDetectionConfidence: Math.max(0.25, Math.min(0.9, clamped * 0.9)),
      });
    }
  }

  private prepareVideoSource(video: HTMLVideoElement): { source: ImageSource; width: number; height: number } {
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

  public detectFrame(
    source: ImageSource,
    width: number,
    height: number,
    tsMs: number,
    forceFace: boolean
  ): VisionOutput {
    if (!this.gestureRecognizer || width <= 0 || height <= 0) return { hands: [], faces: null };
    const safeTs = Math.max(this.lastTsMs + 1, Math.round(tsMs));
    this.lastTsMs = safeTs;

    const gr = this.gestureRecognizer.recognizeForVideo(source, safeTs);
    const lmList = gr.landmarks ?? [];
    const wList = gr.worldLandmarks ?? [];
    const handednessList = gr.handedness ?? [];
    const gesturesList = gr.gestures ?? [];

    const hands: HandInput[] = lmList.map((lm, i) => {
      const cat = handednessList[i]?.[0];
      const mlGestures: MlGestureScore[] = (gesturesList[i] ?? []).map((g) => ({
        name: g.categoryName,
        score: g.score,
      }));
      return {
        landmarks: lm,
        worldLandmarks: wList[i],
        handedness: parseHandedness(cat?.categoryName ?? cat?.displayName),
        score: cat?.score,
        mlGestures,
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
        const kp = d.keypoints ?? [];
        const rightEye = kp[0] ? { x: kp[0].x, y: kp[0].y } : undefined;
        const leftEye = kp[1] ? { x: kp[1].x, y: kp[1].y } : undefined;
        const nose = kp[2] ? { x: kp[2].x, y: kp[2].y } : undefined;
        faces.push({
          x: (b.originX + b.width / 2) / width,
          y: (b.originY + b.height / 2) / height,
          w: b.width / width,
          h: b.height / height,
          nose,
          leftEye,
          rightEye,
        });
      }
    }

    return { hands, faces };
  }

  public detect(video: HTMLVideoElement, tsMs: number, forceFace: boolean): VisionOutput {
    if (!video.videoWidth || !video.videoHeight) return { hands: [], faces: null };
    const { source, width, height } = this.prepareVideoSource(video);
    return this.detectFrame(source, width, height, tsMs, forceFace);
  }

  public dispose(): void {
    this.gestureRecognizer?.close();
    this.faceDetector?.close();
    this.gestureRecognizer = null;
    this.faceDetector = null;
    this.inferCanvas = null;
    this.inferCtx = null;
    this.ready = false;
  }
}
