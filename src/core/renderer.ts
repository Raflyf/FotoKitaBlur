import type { CrownMode, FaceTrack, HandInput } from "./types";
import { CHEEKY_CROWN_EMOJIS, HEART_EMOJIS, ParticleSystem } from "./particles";

const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17],
];

export interface RenderOptions {
  blurActive: boolean;
  blurPx: number;
  showSkeleton: boolean;
  crownMode: CrownMode;
  crownAngle: number;
  dtScale: number;
}

export class SceneRenderer {
  private ctx: CanvasRenderingContext2D;
  private lastCssFilter = "none";

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  public clear(): void {
    this.setCssFilter("none");
    this.ctx.fillStyle = "#050507";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  public setBlurFilter(active: boolean, blurPx: number): void {
    this.setCssFilter(active ? `blur(${blurPx}px)` : "none");
  }

  private setCssFilter(value: string): void {
    if (this.lastCssFilter === value) return;
    this.canvas.style.filter = value;
    this.lastCssFilter = value;
  }

  public render(
    video: HTMLVideoElement,
    hands: readonly HandInput[],
    faces: readonly FaceTrack[],
    particles: ParticleSystem,
    opts: RenderOptions
  ): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;

    this.setBlurFilter(opts.blurActive, opts.blurPx);

    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);

    if (opts.showSkeleton && hands.length > 0) {
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const hand of hands) {
        const lms = hand.landmarks;
        ctx.strokeStyle = "rgba(59, 130, 246, 0.85)";
        ctx.beginPath();
        for (const [p1, p2] of HAND_CONNECTIONS) {
          ctx.moveTo(lms[p1]!.x * w, lms[p1]!.y * h);
          ctx.lineTo(lms[p2]!.x * w, lms[p2]!.y * h);
        }
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        for (const lm of lms) {
          ctx.beginPath();
          ctx.arc(lm.x * w, lm.y * h, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();

    if (opts.crownMode !== "none" && faces.length > 0) {
      const pool = opts.crownMode === "cheeky" ? CHEEKY_CROWN_EMOJIS : HEART_EMOJIS;
      for (const face of faces) {
        const fx = (1 - face.x) * w;
        const fy = face.y * h;
        particles.draw3DCrown(ctx, fx, fy, face.w * w, face.h * h, opts.crownAngle, pool);
      }
    }

    particles.updateAndDraw(ctx, opts.dtScale);
  }
}
