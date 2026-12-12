import { VisionEngine, type VisionOutput } from "./vision";

export class VisionClient {
  private worker: Worker | null = null;
  private mainEngine: VisionEngine | null = null;
  private captureCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private captureCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
  private busy = false;
  private ready = false;
  private onResultCb: ((output: VisionOutput, inferMs: number) => void) | null = null;

  public delegate: "GPU" | "CPU" = "GPU";
  public mode: "worker" | "main" = "worker";
  public lastInferMs = 0;

  public get isReady(): boolean { return this.ready; }
  public get isBusy(): boolean { return this.busy; }

  public setOnResult(cb: (output: VisionOutput, inferMs: number) => void): void {
    this.onResultCb = cb;
  }

  public async init(conf: number, onStatus?: (msg: string) => void): Promise<void> {
    const canTryWorker =
      typeof Worker !== "undefined" &&
      typeof OffscreenCanvas !== "undefined" &&
      typeof createImageBitmap === "function";

    if (canTryWorker) {
      const workerOk = await this.tryInitWorker(conf, onStatus);
      if (workerOk) {
        this.mode = "worker";
        this.ready = true;
        this.initCaptureSurface();
        return;
      }
    }

    // Automatic fallback to main-thread VisionEngine if worker WASM/WebGL fails
    const engine = new VisionEngine();
    await engine.init(conf, onStatus, { baseUrl: "", useModule: false });
    this.mainEngine = engine;
    this.delegate = engine.delegate;
    this.mode = "main";
    this.ready = true;
  }

  private tryInitWorker(conf: number, onStatus?: (msg: string) => void): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let worker: Worker;
      try {
        worker = new Worker(new URL("../workers/vision.worker.ts", import.meta.url), { type: "module" });
      } catch {
        resolve(false);
        return;
      }

      const timeoutId = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        worker.terminate();
        resolve(false);
      }, 20000);

      worker.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          worker.terminate();
          resolve(false);
        }
      };

      worker.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as
          | { type: "status"; message: string }
          | { type: "ready"; delegate: "GPU" | "CPU" }
          | { type: "initError"; error: string }
          | { type: "result"; output: VisionOutput; inferMs: number }
          | { type: "detectError"; error: string };

        if (msg.type === "status") {
          onStatus?.(msg.message);
        } else if (msg.type === "ready") {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            this.worker = worker;
            this.delegate = msg.delegate;
            resolve(true);
          }
        } else if (msg.type === "initError") {
          console.warn("Worker init fallback to main thread:", msg.error);
          if (!settled) {
            settled = true;
            window.clearTimeout(timeoutId);
            worker.terminate();
            resolve(false);
          }
        } else if (msg.type === "result") {
          this.busy = false;
          this.lastInferMs = msg.inferMs;
          this.onResultCb?.(msg.output, msg.inferMs);
        } else if (msg.type === "detectError") {
          this.busy = false;
          console.warn("Worker detect frame skipped:", msg.error);
        }
      };

      worker.postMessage({ type: "init", conf, baseUrl: window.location.origin });
    });
  }

  private initCaptureSurface(): void {
    if (typeof OffscreenCanvas !== "undefined") {
      const c = new OffscreenCanvas(640, 480);
      this.captureCanvas = c;
      this.captureCtx = c.getContext("2d", { alpha: false });
    } else if (typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 480;
      this.captureCanvas = c;
      this.captureCtx = c.getContext("2d", { alpha: false });
    }
  }

  public async setConfidence(conf: number): Promise<void> {
    if (this.worker) {
      this.worker.postMessage({ type: "setConfidence", conf });
    } else if (this.mainEngine) {
      await this.mainEngine.setConfidence(conf);
    }
  }

  public submitFrame(video: HTMLVideoElement, tsMs: number, forceFace: boolean): boolean {
    if (!this.ready || this.busy || !video.videoWidth || !video.videoHeight) return false;

    if (this.mainEngine) {
      this.busy = true;
      const t0 = performance.now();
      try {
        const out = this.mainEngine.detect(video, tsMs, forceFace);
        this.lastInferMs = Math.round(performance.now() - t0);
        this.onResultCb?.(out, this.lastInferMs);
      } finally {
        this.busy = false;
      }
      return true;
    }

    if (!this.worker) return false;
    this.busy = true;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const targetW = Math.min(448, vw);
    const targetH = Math.max(1, Math.round((vh * targetW) / vw));

    if (this.captureCanvas && this.captureCtx) {
      if (this.captureCanvas.width !== targetW || this.captureCanvas.height !== targetH) {
        this.captureCanvas.width = targetW;
        this.captureCanvas.height = targetH;
      }
      this.captureCtx.drawImage(video, 0, 0, targetW, targetH);

      if (this.captureCanvas instanceof OffscreenCanvas) {
        const bitmap = this.captureCanvas.transferToImageBitmap();
        this.worker.postMessage(
          { type: "detect", bitmap, width: targetW, height: targetH, tsMs, forceFace },
          [bitmap]
        );
        return true;
      }
    }

    void createImageBitmap(video, { resizeWidth: targetW, resizeHeight: targetH })
      .then((bitmap) => {
        if (!this.worker || !this.ready) {
          bitmap.close();
          this.busy = false;
          return;
        }
        this.worker.postMessage(
          { type: "detect", bitmap, width: targetW, height: targetH, tsMs, forceFace },
          [bitmap]
        );
      })
      .catch(() => {
        this.busy = false;
      });
    return true;
  }

  public resetInFlight(): void {
    this.busy = false;
  }

  public dispose(): void {
    this.ready = false;
    this.busy = false;
    if (this.worker) {
      this.worker.postMessage({ type: "dispose" });
      this.worker.terminate();
      this.worker = null;
    }
    this.mainEngine?.dispose();
    this.mainEngine = null;
    this.captureCanvas = null;
    this.captureCtx = null;
  }
}
