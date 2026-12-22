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

// Cute-kitten voice callouts, one per signature cinematic. Played one at a time
// (a new line cuts off the previous) through their own gain, a touch louder
// than SFX so the voice sits on top of the effects.
export const VOICE = {
  attack: "/voice/attack.mp3",
  defuse: "/voice/defuse.mp3",
  kitten: "/voice/kitten.mp3",
  boom: "/voice/boom.mp3",
  nope: "/voice/nope.mp3",
  future: "/voice/future.mp3",
  shuffle: "/voice/shuffle.mp3",
  favor: "/voice/favor.mp3",
  double: "/voice/double.mp3",
  triple: "/voice/triple.mp3",
  victory: "/voice/victory.mp3",
} as const;

export type VoiceName = keyof typeof VOICE;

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
  private voiceGain: GainNode | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private voiceBuffers = new Map<VoiceName, AudioBuffer>();
  private currentVoice: AudioBufferSourceNode | null = null;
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
    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = this.settings.muted ? 0 : this.voiceLevel();
    this.voiceGain.connect(this.ctx.destination);
    this.unlocked = true;
    (Object.keys(SFX) as SfxName[]).forEach((n) => void this.preload(n));
    (Object.keys(VOICE) as VoiceName[]).forEach((n) => void this.preloadVoice(n));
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

  /** Voice sits ~40% above the SFX level, capped at 1. */
  private voiceLevel() {
    return Math.min(1, this.settings.sfxVolume * 1.4);
  }

  private async preloadVoice(n: VoiceName) {
    if (!this.ctx || this.voiceBuffers.has(n)) return;
    try {
      const res = await fetch(VOICE[n]);
      if (!res.ok) return; // not generated yet
      const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.voiceBuffers.set(n, buf);
    } catch {
      /* missing or undecodable: stay silent */
    }
  }

  /** Play a voice line, cutting off any line still playing. Missing = silent. */
  playVoice(n: VoiceName) {
    if (this.settings.muted || !this.ctx || !this.voiceGain) return;
    const buf = this.voiceBuffers.get(n);
    if (!buf) {
      void this.preloadVoice(n);
      return;
    }
    if (this.currentVoice) {
      try {
        this.currentVoice.stop();
      } catch {
        /* already stopped */
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceGain);
    src.onended = () => {
      if (this.currentVoice === src) this.currentVoice = null;
    };
    this.currentVoice = src;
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
    if (this.voiceGain) this.voiceGain.gain.value = muted ? 0 : this.voiceLevel();
    if (this.music) this.music.volume = muted ? 0 : this.settings.musicVolume;
    this.persist();
  }

  setSfxVolume(v: number) {
    this.settings.sfxVolume = v;
    if (this.sfxGain && !this.settings.muted) this.sfxGain.gain.value = v;
    if (this.voiceGain && !this.settings.muted) this.voiceGain.gain.value = this.voiceLevel();
    this.persist();
  }

  setMusicVolume(v: number) {
    this.settings.musicVolume = v;
    if (this.music && !this.settings.muted) this.music.volume = v;
    this.persist();
  }
}

export const sound = new SoundManager();
