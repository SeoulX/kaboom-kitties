"use client";

// Lightweight audio engine: Web Audio for low-latency, overlapping SFX and a
// plain looping <audio> element for background music. One shared instance.
//
// Browsers block audio until a user gesture, so nothing plays until init() is
// called from a real click/keypress/touch (see AudioProvider). Missing files
// (e.g. draw/play before they are generated) are skipped silently.

export const SFX = {
  draw: "/sfx/draw.mp3",
  play: "/sfx/play.mp3",
  shuffle: "/sfx/shuffle.mp3",
  explode: "/sfx/explode.mp3",
  defuse: "/sfx/defuse.mp3",
  skip: "/sfx/skip.mp3",
  attack: "/sfx/attack.mp3",
  future: "/sfx/future.mp3",
  steal: "/sfx/steal.mp3",
  nope: "/sfx/nope.mp3",
  turn: "/sfx/turn.mp3",
  tick: "/sfx/tick.mp3",
  chat: "/sfx/chat.mp3",
  win: "/sfx/win.mp3",
  lose: "/sfx/lose.mp3",
} as const;

export type SfxName = keyof typeof SFX;

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
}

const STORAGE_KEY = "kk-audio";
const DEFAULTS: AudioSettings = { muted: false, sfxVolume: 0.5, musicVolume: 0.25 };

class SoundManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private music: HTMLAudioElement | null = null;
  private musicSrc = "";
  private settings: AudioSettings = { ...DEFAULTS };
  unlocked = false;

  loadSettings(): AudioSettings {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) this.settings = { ...DEFAULTS, ...JSON.parse(raw) };
      } catch {
        /* ignore */
      }
    }
    return { ...this.settings };
  }

  private persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
  }

  /** Must run inside a user gesture. Creates the context and preloads SFX. */
  init() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.settings.muted ? 0 : this.settings.sfxVolume;
    this.sfxGain.connect(this.ctx.destination);
    this.unlocked = true;
    (Object.keys(SFX) as SfxName[]).forEach((n) => void this.preload(n));
    // A track may have been requested before unlock; start it now.
    if (this.music && this.musicSrc) void this.music.play().catch(() => {});
    void this.ctx.resume().catch(() => {});
  }

  private async preload(n: SfxName) {
    if (!this.ctx || this.buffers.has(n)) return;
    try {
      const res = await fetch(SFX[n]);
      if (!res.ok) return; // file not present yet
      const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.buffers.set(n, buf);
    } catch {
      /* missing or undecodable: stay silent */
    }
  }

  play(n: SfxName) {
    if (this.settings.muted || !this.ctx || !this.sfxGain) return;
    const buf = this.buffers.get(n);
    if (!buf) {
      void this.preload(n);
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.sfxGain);
    src.start();
  }

  /** Loop a background track; no-op if already on it. */
  setMusic(src: string | null) {
    if (src === null) {
      this.musicSrc = "";
      if (this.music) this.music.pause();
      return;
    }
    if (this.musicSrc === src) return;
    this.musicSrc = src;
    if (!this.music) {
      this.music = new Audio();
      this.music.loop = true;
    }
    this.music.src = src;
    this.music.volume = this.settings.muted ? 0 : this.settings.musicVolume;
    void this.music.play().catch(() => {}); // blocked until unlocked; init() retries
  }

  get(): AudioSettings {
    return { ...this.settings };
  }

  setMuted(muted: boolean) {
    this.settings.muted = muted;
    if (this.sfxGain) this.sfxGain.gain.value = muted ? 0 : this.settings.sfxVolume;
    if (this.music) this.music.volume = muted ? 0 : this.settings.musicVolume;
    this.persist();
  }

  setSfxVolume(v: number) {
    this.settings.sfxVolume = v;
    if (this.sfxGain && !this.settings.muted) this.sfxGain.gain.value = v;
    this.persist();
  }

  setMusicVolume(v: number) {
    this.settings.musicVolume = v;
    if (this.music && !this.settings.muted) this.music.volume = v;
    this.persist();
  }
}

export const sound = new SoundManager();
