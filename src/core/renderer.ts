import type { BlurMode, ColorFilterMode, CrownMode, FaceTrack, HandInput } from "./types";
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
  blurMode: BlurMode;
  colorFilter: ColorFilterMode;
  mirror: boolean;
  showSkeleton: boolean;
  crownMode: CrownMode;
  crownAngle: number;
  dtScale: number;
  flashAlpha?: number;
}

interface OffscreenSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function makeSurface(): OffscreenSurface {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Offscreen Canvas 2D unavailable");
  return { canvas, ctx };
}

function ensureMinSize(surface: OffscreenSurface, width: number, height: number): void {
  if (surface.canvas.width < width || surface.canvas.height < height) {
    surface.canvas.width = Math.max(surface.canvas.width, width);
    surface.canvas.height = Math.max(surface.canvas.height, height);
  }
}

function cssFilterFor(mode: ColorFilterMode): string {
  switch (mode) {
    case "mono": return "grayscale(1) contrast(1.12)";
    case "warm": return "sepia(0.32) saturate(1.25) contrast(1.06) brightness(1.03)";
    case "cyber": return "contrast(1.22) saturate(1.45) hue-rotate(-18deg)";
    default: return "none";
  }
}

export function toScreenX(normX: number, width: number, mirror: boolean): number {
  return (mirror ? 1 - normX : normX) * width;
}

export class SceneRenderer {
  private ctx: CanvasRenderingContext2D;
  private blurA: OffscreenSurface | null = null;
  private blurB: OffscreenSurface | null = null;
  private faceScratch: OffscreenSurface | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
    this.canvas.style.filter = "none";
    if (typeof document !== "undefined") {
      this.blurA = makeSurface();
      this.blurB = makeSurface();
      this.faceScratch = makeSurface();
    }
  }

  public resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  public clear(): void {
    this.canvas.style.filter = "none";
    this.ctx.filter = "none";
    this.ctx.fillStyle = "#050507";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private drawVideoFrame(
    targetCtx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    w: number,
    h: number,
    mirror: boolean,
    colorFilter: ColorFilterMode
  ): void {
    targetCtx.save();
    targetCtx.filter = cssFilterFor(colorFilter);
    if (mirror) {
      targetCtx.translate(w, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(video, 0, 0, w, h);
    targetCtx.restore();

    if (colorFilter === "cyber") {
      targetCtx.save();
      const grad = targetCtx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "rgba(0, 240, 255, 0.12)");
      grad.addColorStop(1, "rgba(255, 0, 140, 0.12)");
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.restore();
    }
  }

  private drawFullScreenBlur(video: HTMLVideoElement, w: number, h: number, opts: RenderOptions): void {
    if (!this.blurA || !this.blurB) {
      this.drawVideoFrame(this.ctx, video, w, h, opts.mirror, opts.colorFilter);
      return;
    }

    // Keep offscreen width ~160px and fixed pad=24 so dragging blurPx never reallocates GPU textures
    const bw = Math.max(160, Math.round(w / 4));
    const bh = Math.max(120, Math.round((bw * h) / Math.max(1, w)));
    const scaledBlur = Math.max(1, Math.min(14, Math.round(opts.blurPx * 0.18)));
    const pad = 24;

    ensureMinSize(this.blurA, bw + pad * 2, bh + pad * 2);
    ensureMinSize(this.blurB, bw, bh);

    const aCtx = this.blurA.ctx;
    aCtx.save();
    aCtx.filter = cssFilterFor(opts.colorFilter);
    aCtx.imageSmoothingEnabled = true;
    aCtx.imageSmoothingQuality = "medium";
    if (opts.mirror) {
      aCtx.translate(pad + bw, pad);
      aCtx.scale(-1, 1);
      aCtx.drawImage(video, 0, 0, bw, bh);
    } else {
      aCtx.drawImage(video, pad, pad, bw, bh);
    }
    aCtx.restore();

    if (opts.colorFilter === "cyber") {
      aCtx.save();
      const grad = aCtx.createLinearGradient(pad, pad, pad + bw, pad + bh);
      grad.addColorStop(0, "rgba(0, 240, 255, 0.12)");
      grad.addColorStop(1, "rgba(255, 0, 140, 0.12)");
      aCtx.globalCompositeOperation = "screen";
      aCtx.fillStyle = grad;
      aCtx.fillRect(pad, pad, bw, bh);
      aCtx.restore();
    }

    // Clamp-extend 1px border strips into fixed padding margin so blur never pulls black borders
    aCtx.drawImage(this.blurA.canvas, pad, pad, bw, 1, pad, 0, bw, pad);
    aCtx.drawImage(this.blurA.canvas, pad, pad + bh - 1, bw, 1, pad, pad + bh, bw, pad);
    aCtx.drawImage(this.blurA.canvas, pad, 0, 1, bh + pad * 2, 0, 0, pad, bh + pad * 2);
    aCtx.drawImage(this.blurA.canvas, pad + bw - 1, 0, 1, bh + pad * 2, pad + bw, 0, pad, bh + pad * 2);

    const bCtx = this.blurB.ctx;
    bCtx.save();
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = "medium";
    bCtx.filter = `blur(${scaledBlur}px)`;
    bCtx.drawImage(this.blurA.canvas, 0, 0, bw + pad * 2, bh + pad * 2, -pad, -pad, bw + pad * 2, bh + pad * 2);
    bCtx.restore();

    this.ctx.save();
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = "high";
    this.ctx.drawImage(this.blurB.canvas, 0, 0, bw, bh, 0, 0, w, h);
    this.ctx.restore();
  }

  private applyFaceRegionEffects(faces: readonly FaceTrack[], w: number, h: number, opts: RenderOptions): void {
    if (!this.faceScratch || !this.blurB) return;
    const ctx = this.ctx;

    for (const face of faces) {
      const cx = toScreenX(face.x, w, opts.mirror);
      const cy = face.y * h;
      const bw = Math.max(24, face.w * w * 1.45);
      const bh = Math.max(24, face.h * h * 1.65);
      const sx = Math.max(0, Math.floor(cx - bw / 2));
      const sy = Math.max(0, Math.floor(cy - bh / 2));
      const sw = Math.min(w - sx, Math.ceil(bw));
      const sh = Math.min(h - sy, Math.ceil(bh));
      if (sw <= 2 || sh <= 2) continue;

      if (opts.blurMode === "pixelate") {
        const block = Math.max(6, Math.round(opts.blurPx * 0.42));
        const tw = Math.max(3, Math.round(sw / block));
        const th = Math.max(3, Math.round(sh / block));
        ensureMinSize(this.faceScratch, tw, th);
        this.faceScratch.ctx.imageSmoothingEnabled = true;
        this.faceScratch.ctx.drawImage(this.canvas, sx, sy, sw, sh, 0, 0, tw, th);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sh, Math.min(18, sw * 0.16));
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.faceScratch.canvas, 0, 0, tw, th, sx, sy, sw, sh);
        ctx.restore();
      } else {
        const fbW = Math.max(48, Math.round(sw / 3));
        const fbH = Math.max(48, Math.round(sh / 3));
        const scaledBlur = Math.max(1, Math.min(14, Math.round(opts.blurPx * 0.20)));
        const pad = 20;
        ensureMinSize(this.faceScratch, fbW + pad * 2, fbH + pad * 2);
        ensureMinSize(this.blurB, fbW, fbH);

        const sCtx = this.faceScratch.ctx;
        const rx = Math.max(0, sx - pad);
        const ry = Math.max(0, sy - pad);
        const rw = Math.min(w - rx, sw + pad * 2);
        const rh = Math.min(h - ry, sh + pad * 2);
        sCtx.drawImage(this.canvas, rx, ry, rw, rh, 0, 0, fbW + pad * 2, fbH + pad * 2);

        const bCtx = this.blurB.ctx;
        bCtx.save();
        bCtx.imageSmoothingEnabled = true;
        bCtx.imageSmoothingQuality = "medium";
        bCtx.filter = `blur(${scaledBlur}px)`;
        bCtx.drawImage(this.faceScratch.canvas, 0, 0, fbW + pad * 2, fbH + pad * 2, -pad, -pad, fbW + pad * 2, fbH + pad * 2);
        bCtx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sx + sw / 2, sy + sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(this.blurB.canvas, 0, 0, fbW, fbH, sx, sy, sw, sh);
        ctx.restore();
      }
    }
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

    if (opts.blurActive && (opts.blurMode === "full" || faces.length === 0)) {
      this.drawFullScreenBlur(video, w, h, opts);
    } else {
      this.drawVideoFrame(ctx, video, w, h, opts.mirror, opts.colorFilter);
      if (opts.blurActive && faces.length > 0) {
        this.applyFaceRegionEffects(faces, w, h, opts);
      }
    }

    if (opts.showSkeleton && hands.length > 0) {
      ctx.save();
      if (opts.mirror) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const hand of hands) {
        const lms = hand.landmarks;
        ctx.strokeStyle = hand.handedness === "Left" ? "rgba(16, 185, 129, 0.88)" : "rgba(59, 130, 246, 0.88)";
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
      ctx.restore();
    }

    if (opts.crownMode !== "none" && faces.length > 0) {
      const pool = opts.crownMode === "cheeky" ? CHEEKY_CROWN_EMOJIS : HEART_EMOJIS;
      for (const face of faces) {
        const fx = toScreenX(face.x, w, opts.mirror);
        const fy = face.y * h;
        let tiltRad = 0;
        if (face.leftEye && face.rightEye) {
          const lx = toScreenX(face.leftEye.x, w, opts.mirror);
          const rx = toScreenX(face.rightEye.x, w, opts.mirror);
          const ly = face.leftEye.y * h;
          const ry = face.rightEye.y * h;
          const leftPt = rx <= lx ? { x: rx, y: ry } : { x: lx, y: ly };
          const rightPt = rx <= lx ? { x: lx, y: ly } : { x: rx, y: ry };
          const dx = rightPt.x - leftPt.x;
          if (dx > 4) {
            tiltRad = Math.max(-0.42, Math.min(0.42, Math.atan2(rightPt.y - leftPt.y, dx)));
          }
        }
        ctx.save();
        if (Math.abs(tiltRad) > 0.02) {
          ctx.translate(fx, fy);
          ctx.rotate(tiltRad);
          ctx.translate(-fx, -fy);
        }
        particles.draw3DCrown(ctx, fx, fy, face.w * w, face.h * h, opts.crownAngle, pool);
        ctx.restore();
      }
    }

    particles.updateAndDraw(ctx, opts.dtScale);

    if (opts.flashAlpha && opts.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, opts.flashAlpha)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}
