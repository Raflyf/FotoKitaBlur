import type { FaceTrack, RawFaceBox } from "./types";

const FACE_EMA = 0.35;
const MAX_MATCH_DIST = 0.35;
const MAX_MISSED_FRAMES = 10;

export class FaceTracker {
  private tracks: FaceTrack[] = [];
  private nextId = 1;

  public update(rawFaces: readonly RawFaceBox[]): readonly FaceTrack[] {
    const unmatched = [...rawFaces];
    const updated: FaceTrack[] = [];

    for (const track of this.tracks) {
      let bestDist = MAX_MATCH_DIST;
      let bestIdx = -1;
      for (let i = 0; i < unmatched.length; i++) {
        const raw = unmatched[i]!;
        const dist = Math.hypot(track.x - raw.x, track.y - raw.y);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1) {
        const m = unmatched.splice(bestIdx, 1)[0]!;
        track.x += (m.x - track.x) * FACE_EMA;
        track.y += (m.y - track.y) * FACE_EMA;
        track.w += (m.w - track.w) * FACE_EMA;
        track.h += (m.h - track.h) * FACE_EMA;
        track.missedFrames = 0;
        updated.push(track);
      } else {
        track.missedFrames++;
        if (track.missedFrames <= MAX_MISSED_FRAMES) updated.push(track);
      }
    }

    for (const raw of unmatched) {
      updated.push({ id: this.nextId++, x: raw.x, y: raw.y, w: raw.w, h: raw.h, missedFrames: 0 });
    }

    this.tracks = updated;
    return this.tracks;
  }

  public getTracks(): readonly FaceTrack[] { return this.tracks; }
  public reset(): void { this.tracks = []; }
}
