import { VisionEngine } from "../core/vision";

type WorkerInMsg =
  | { type: "init"; conf: number; baseUrl: string }
  | { type: "setConfidence"; conf: number }
  | { type: "detect"; bitmap: ImageBitmap; width: number; height: number; tsMs: number; forceFace: boolean }
  | { type: "dispose" };

interface WorkerScopeLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((ev: MessageEvent<WorkerInMsg>) => void) | null;
}

const scope = self as unknown as WorkerScopeLike;
const engine = new VisionEngine();

scope.onmessage = async (ev: MessageEvent<WorkerInMsg>) => {
  const msg = ev.data;
  if (msg.type === "init") {
    try {
      await engine.init(
        msg.conf,
        (status) => scope.postMessage({ type: "status", message: status }),
        { baseUrl: msg.baseUrl, useModule: true }
      );
      scope.postMessage({ type: "ready", delegate: engine.delegate });
    } catch (err) {
      scope.postMessage({
        type: "initError",
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (msg.type === "setConfidence") {
    try {
      await engine.setConfidence(msg.conf);
    } catch {
      /* ignore option error */
    }
    return;
  }

  if (msg.type === "detect") {
    const t0 = performance.now();
    try {
      const output = engine.detectFrame(msg.bitmap, msg.width, msg.height, msg.tsMs, msg.forceFace);
      const inferMs = Math.round(performance.now() - t0);
      scope.postMessage({ type: "result", output, inferMs });
    } catch (err) {
      scope.postMessage({
        type: "detectError",
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      msg.bitmap.close();
    }
    return;
  }

  if (msg.type === "dispose") {
    engine.dispose();
  }
};
