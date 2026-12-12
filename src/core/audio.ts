declare global {
  interface Window { __TAURI_INTERNALS__?: unknown; }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export interface RecordingAudioHandle {
  tracks: MediaStreamTrack[];
  cleanup: () => void;
}

export class AudioBridge {
  private bgmEl: HTMLAudioElement | null = null;
  private kicauEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private appGain: GainNode | null = null;
  private mixDest: MediaStreamAudioDestinationNode | null = null;
  private bgmPlaying = false;
  private kicauPlaying = false;
  private unlocked = false;
  private volume = 0.8;
  public lastError: string | null = null;
  private onErrorCb?: (message: string) => void;

  constructor(onError?: (message: string) => void) {
    this.onErrorCb = onError;
    if (!isTauriRuntime() && typeof document !== "undefined") {
      this.bgmEl = new Audio("/media/foto-kita-blur.mp3");
      this.bgmEl.preload = "auto";
      this.bgmEl.loop = true;
      this.bgmEl.volume = this.volume;

      this.kicauEl = new Audio("/media/kicau-mania.mp3");
      this.kicauEl.preload = "auto";
      this.kicauEl.loop = true;
      this.kicauEl.volume = this.volume;
    }
  }

  private ensureWebAudioMixer(): void {
    if (isTauriRuntime() || this.audioCtx || typeof window === "undefined") return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx || !this.bgmEl || !this.kicauEl) return;

    try {
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = this.volume;
      const dest = ctx.createMediaStreamDestination();

      // Route app audio (music + kicau) to both speakers and recorder stream
      gain.connect(ctx.destination);
      gain.connect(dest);

      // Keep element volume at 1.0 once routed through GainNode so volume slider works once cleanly
      this.bgmEl.volume = 1.0;
      this.kicauEl.volume = 1.0;
      ctx.createMediaElementSource(this.bgmEl).connect(gain);
      ctx.createMediaElementSource(this.kicauEl).connect(gain);

      this.audioCtx = ctx;
      this.appGain = gain;
      this.mixDest = dest;
    } catch (e) {
      console.warn("Web Audio mixer init fallback:", e);
    }
  }

  private resumeAudioCtx(): void {
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      void this.audioCtx.resume().catch(() => {});
    }
  }

  public setOnError(cb: (message: string) => void): void {
    this.onErrorCb = cb;
  }

  private reportError(msg: string): void {
    this.lastError = msg;
    this.onErrorCb?.(msg);
  }

  public setVolume(vol01: number): void {
    const v = Math.max(0, Math.min(1, vol01));
    this.volume = v;
    if (isTauriRuntime()) {
      void invokeTauri("set_volume", { volume: v }).catch((e) => console.warn("Rust set_volume:", e));
      return;
    }
    if (this.appGain) {
      this.appGain.gain.value = v;
    } else {
      if (this.bgmEl) this.bgmEl.volume = v;
      if (this.kicauEl) this.kicauEl.volume = v;
    }
  }

  public unlockWebAudio(): void {
    if (this.unlocked || isTauriRuntime()) return;
    this.unlocked = true;
    this.ensureWebAudioMixer();
    this.resumeAudioCtx();
    for (const el of [this.bgmEl, this.kicauEl]) {
      if (!el) continue;
      const m = el.muted;
      el.muted = true;
      el.play()
        .then(() => { el.pause(); el.currentTime = 0; el.muted = m; })
        .catch(() => { el.muted = m; this.unlocked = false; });
    }
  }

  public async acquireRecordingAudio(includeMic: boolean): Promise<RecordingAudioHandle> {
    this.ensureWebAudioMixer();
    this.resumeAudioCtx();

    let micStream: MediaStream | null = null;
    let micSource: MediaStreamAudioSourceNode | null = null;

    if (includeMic && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        if (this.audioCtx && this.mixDest) {
          // Route microphone ONLY to recorder destination (never speakers, avoiding feedback)
          micSource = this.audioCtx.createMediaStreamSource(micStream);
          micSource.connect(this.mixDest);
        }
      } catch (e) {
        console.warn("Microphone capture skipped:", e);
      }
    }

    const tracks: MediaStreamTrack[] = [];
    if (this.mixDest) {
      for (const t of this.mixDest.stream.getAudioTracks()) {
        tracks.push(t);
      }
    } else if (micStream) {
      for (const t of micStream.getAudioTracks()) {
        tracks.push(t);
      }
    }

    return {
      tracks,
      cleanup: () => {
        if (micSource) {
          try { micSource.disconnect(); } catch { /* ignore */ }
        }
        if (micStream) {
          micStream.getTracks().forEach((t) => t.stop());
        }
      },
    };
  }

  public get isMusicPlaying(): boolean { return this.bgmPlaying; }

  public async toggleMusic(): Promise<boolean> {
    if (this.bgmPlaying) {
      await this.stopMusic();
      return false;
    }
    return this.playMusic();
  }

  public async playMusic(): Promise<boolean> {
    this.lastError = null;
    if (isTauriRuntime()) {
      try {
        await invokeTauri("set_volume", { volume: this.volume });
        await invokeTauri("play_bgm");
        this.bgmPlaying = true;
        return true;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("Rust play_bgm failed:", msg);
        this.reportError(msg);
        return false;
      }
    }
    if (!this.bgmEl) return false;
    this.ensureWebAudioMixer();
    this.resumeAudioCtx();
    try {
      if (!this.appGain) this.bgmEl.volume = this.volume;
      this.bgmEl.currentTime = 0;
      await this.bgmEl.play();
      this.bgmPlaying = true;
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn("Web BGM blocked:", msg);
      this.reportError(msg);
      return false;
    }
  }

  public async stopMusic(): Promise<void> {
    this.bgmPlaying = false;
    if (isTauriRuntime()) {
      await invokeTauri("stop_bgm").catch(() => {});
      return;
    }
    if (this.bgmEl && !this.bgmEl.paused) this.bgmEl.pause();
  }

  public playKicau(): void {
    if (this.kicauPlaying) return;
    this.kicauPlaying = true;
    if (isTauriRuntime()) {
      void invokeTauri("play_kicau").catch((e) => {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn("Rust play_kicau:", msg);
        this.kicauPlaying = false;
      });
      return;
    }
    if (this.kicauEl) {
      this.ensureWebAudioMixer();
      this.resumeAudioCtx();
      if (!this.appGain) this.kicauEl.volume = this.volume;
      this.kicauEl.currentTime = 0;
      void this.kicauEl.play().catch((e) => {
        console.warn("Web kicau blocked:", e);
        this.kicauPlaying = false;
      });
    }
  }

  public stopKicau(): void {
    if (!this.kicauPlaying) return;
    this.kicauPlaying = false;
    if (isTauriRuntime()) {
      void invokeTauri("stop_kicau").catch(() => {});
      return;
    }
    if (this.kicauEl && !this.kicauEl.paused) this.kicauEl.pause();
  }

  public dispose(): void {
    void this.stopMusic();
    this.stopKicau();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
