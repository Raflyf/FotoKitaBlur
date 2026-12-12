const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const MAX_PARTICLES = 45;
const MAX_SPRITE_CACHE = 96;

export const HEART_EMOJIS = [
  "\u{1F496}",
  "\u2764\uFE0F",
  "\u{1F495}",
  "\u{1F497}",
  "\u{1F493}",
  "\u{1F49D}",
] as const;

export const CHEEKY_EMOJIS = [
  "\u{1F595}",
  "\u{1F61C}",
  "\u{1F92A}",
  "\u{1F61D}",
  "\u{1F445}",
] as const;

export const CHEEKY_CROWN_EMOJIS = [
  "\u{1F595}",
  "\u{1F61C}",
  "\u{1F92A}",
  "\u{1F595}",
  "\u{1F61D}",
  "\u{1F445}",
] as const;

export const THUMBS_UP_EMOJIS = [
  "\u{1F44D}",
  "\u2728",
  "\u2B50",
  "\u{1F525}",
  "\u{1F4AF}",
] as const;

interface ParticleItem {
  x: number; y: number; vx: number; vy: number;
  size: number; opacity: number; fadeRate: number;
  rotation: number; angularVel: number; scale: number; emoji: string;
}

export class ParticleSystem {
  private items: ParticleItem[] = [];
  private spriteCache = new Map<string, HTMLCanvasElement>();

  private getSprite(emoji: string, size: number): HTMLCanvasElement {
    const qSize = Math.max(16, Math.round(size / 4) * 4);
    const key = `${emoji}_${qSize}`;
    const cached = this.spriteCache.get(key);
    if (cached) {
      // Refresh insertion order for O(1) LRU eviction
      this.spriteCache.delete(key);
      this.spriteCache.set(key, cached);
      return cached;
    }
    const pad = Math.ceil(qSize * 0.45);
    const dim = qSize + pad * 2;
    const c = document.createElement("canvas");
    c.width = dim;
    c.height = dim;
    const g = c.getContext("2d");
    if (g) {
      g.font = `${qSize}px ${EMOJI_FONT}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(emoji, dim / 2, dim / 2);
    }
    if (this.spriteCache.size >= MAX_SPRITE_CACHE) {
      const oldestKey = this.spriteCache.keys().next().value;
      if (oldestKey !== undefined) this.spriteCache.delete(oldestKey);
    }
    this.spriteCache.set(key, c);
    return c;
  }

  public spawn(x: number, y: number, pool: readonly string[]): void {
    if (this.items.length >= MAX_PARTICLES || pool.length === 0) return;
    const emoji = pool[Math.floor(Math.random() * pool.length)]!;
    this.items.push({
      x, y, emoji,
      size: Math.round(Math.random() * 10 + 28),
      opacity: 1.0,
      fadeRate: Math.random() * 0.012 + 0.015,
      vx: (Math.random() - 0.5) * 4.8,
      vy: -(Math.random() * 3.4 + 2.6),
      rotation: (Math.random() - 0.5) * 0.45,
      angularVel: (Math.random() - 0.5) * 0.05,
      scale: 0.5,
    });
  }

  public updateAndDraw(ctx: CanvasRenderingContext2D, dtScale: number): void {
    let write = 0;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i]!;
      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;
      p.vy += 0.035 * dtScale;
      p.rotation += p.angularVel * dtScale;
      if (p.scale < 1.0) p.scale = Math.min(1.0, p.scale + 0.10 * dtScale);
      p.opacity -= p.fadeRate * dtScale;
      if (p.opacity <= 0) continue;
      this.items[write++] = p;
      const sprite = this.getSprite(p.emoji, p.size);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(p.scale, p.scale);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    }
    this.items.length = write;
  }

  public draw3DCrown(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cyFace: number,
    fw: number,
    fh: number,
    angle: number,
    emojis: readonly string[]
  ): void {
    if (emojis.length === 0) return;
    const count = 6;
    const rx = fw * 0.58;
    const ry = fh * 0.12;
    const cy = cyFace - fh * 0.72;
    const items: { emoji: string; x: number; y: number; size: number; opacity: number; z: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = angle + (i * Math.PI * 2) / count;
      const sinA = Math.sin(a), cosA = Math.cos(a);
      const depth = 0.80 + sinA * 0.28;
      items.push({
        emoji: emojis[i % emojis.length]!,
        x: cx + cosA * rx,
        y: cy + sinA * ry,
        size: Math.max(16, Math.round(fw * 0.18 * depth)),
        opacity: 0.70 + sinA * 0.30,
        z: sinA,
      });
    }
    items.sort((a, b) => a.z - b.z);
    for (const it of items) {
      const sprite = this.getSprite(it.emoji, it.size);
      ctx.save();
      ctx.globalAlpha = Math.max(0.1, Math.min(1, it.opacity));
      ctx.drawImage(sprite, it.x - sprite.width / 2, it.y - sprite.height / 2);
      ctx.restore();
    }
  }

  public clear(): void { this.items.length = 0; }
  public get count(): number { return this.items.length; }
}
