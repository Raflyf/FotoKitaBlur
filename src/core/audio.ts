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

  constructor() {
    if (!isTauriRuntime() && typeof document !== "undefined") {
      this.bgmEl = new Audio("/media/foto-kita-blur.mp3");
      this.bgmEl.preload = "auto";
      this.bgmEl.addEventListener("timeupdate", () => {
        if (this.bgmPlaying && this.bgmEl && this.bgmEl.currentTime >= 52) this.bgmEl.currentTime = 23;
      });
      this.kicauEl = new Audio("/media/kicau-mania.mp3");
      this.kicauEl.preload = "auto";
      this.kicauEl.addEventListener("timeupdate", () => {
        if (this.kicauPlaying && this.kicauEl && this.kicauEl.currentTime >= 146) this.kicauEl.currentTime = 133;
      });
    }
  }

  public unlockWebAudio(): void {
    if (this.unlocked || isTauriRuntime()) return;
    this.unlocked = true;
    for (const el of [this.bgmEl, this.kicauEl]) {
      if (!el) continue;
      const m = el.muted;
      el.muted = true;
      el.play().then(() => { el.pause(); el.currentTime = 0; el.muted = m; }).catch(() => { el.muted = m; this.unlocked = false; });
    }
  }

  public get isMusicPlaying(): boolean { return this.bgmPlaying; }

  public async toggleMusic(): Promise<boolean> {
    if (this.bgmPlaying) { await this.stopMusic(); return false; }
    return this.playMusic();
  }

  public async playMusic(): Promise<boolean> {
    if (isTauriRuntime()) {
      try { await invokeTauri("play_bgm"); this.bgmPlaying = true; return true; }
      catch (e) { console.error("Rust play_bgm failed:", e); return false; }
    }
    if (!this.bgmEl) return false;
    try { this.bgmEl.currentTime = 23; await this.bgmEl.play(); this.bgmPlaying = true; return true; }
    catch (e) { console.warn("Web BGM blocked:", e); return false; }
  }

  public async stopMusic(): Promise<void> {
    this.bgmPlaying = false;
    if (isTauriRuntime()) { await invokeTauri("stop_bgm").catch(() => {}); return; }
    if (this.bgmEl && !this.bgmEl.paused) this.bgmEl.pause();
  }

  public playKicau(): void {
    if (this.kicauPlaying) return;
    this.kicauPlaying = true;
    if (isTauriRuntime()) { void invokeTauri("play_kicau").catch((e) => console.warn("Rust play_kicau:", e)); return; }
    if (this.kicauEl) { this.kicauEl.currentTime = 133; void this.kicauEl.play().catch((e) => console.warn("Web kicau blocked:", e)); }
  }

  public stopKicau(): void {
    if (!this.kicauPlaying) return;
    this.kicauPlaying = false;
    if (isTauriRuntime()) { void invokeTauri("stop_kicau").catch(() => {}); return; }
    if (this.kicauEl && !this.kicauEl.paused) this.kicauEl.pause();
  }

  public dispose(): void { void this.stopMusic(); this.stopKicau(); }
}
