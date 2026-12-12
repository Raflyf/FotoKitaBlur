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

export class AudioBridge {
  private bgmEl: HTMLAudioElement | null = null;
  private kicauEl: HTMLAudioElement | null = null;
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
      this.bgmEl.volume = this.volume;
      this.bgmEl.addEventListener("timeupdate", () => {
        if (this.bgmPlaying && this.bgmEl && this.bgmEl.currentTime >= 52) this.bgmEl.currentTime = 23;
      });
      this.kicauEl = new Audio("/media/kicau-mania.mp3");
      this.kicauEl.preload = "auto";
      this.kicauEl.volume = this.volume;
      this.kicauEl.addEventListener("timeupdate", () => {
        if (this.kicauPlaying && this.kicauEl && this.kicauEl.currentTime >= 146) this.kicauEl.currentTime = 133;
      });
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
    if (this.bgmEl) this.bgmEl.volume = v;
    if (this.kicauEl) this.kicauEl.volume = v;
  }

  public unlockWebAudio(): void {
    if (this.unlocked || isTauriRuntime()) return;
    this.unlocked = true;
    for (const el of [this.bgmEl, this.kicauEl]) {
      if (!el) continue;
      const m = el.muted;
      el.muted = true;
      el.play()
        .then(() => { el.pause(); el.currentTime = 0; el.muted = m; })
        .catch(() => { el.muted = m; this.unlocked = false; });
    }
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
    try {
      this.bgmEl.volume = this.volume;
      this.bgmEl.currentTime = 23;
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
      this.kicauEl.volume = this.volume;
      this.kicauEl.currentTime = 133;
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
  }
}
