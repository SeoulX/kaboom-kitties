"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { sound, type AudioSettings, type SfxName } from "./sound";

interface AudioApi extends AudioSettings {
  playSfx: (n: SfxName) => void;
  setMusic: (src: string | null) => void;
  toggleMute: () => void;
  setSfxVolume: (v: number) => void;
  setMusicVolume: (v: number) => void;
}

const Ctx = createContext<AudioApi | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AudioSettings>(() => sound.get());

  // Load persisted settings, then unlock audio on the first user gesture.
  useEffect(() => {
    setSettings(sound.loadSettings());
    const unlock = () => {
      sound.init();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);

  const playSfx = useCallback((n: SfxName) => sound.play(n), []);
  const setMusic = useCallback((src: string | null) => sound.setMusic(src), []);
  const toggleMute = useCallback(() => {
    const next = !sound.get().muted;
    sound.setMuted(next);
    setSettings(sound.get());
  }, []);
  const setSfxVolume = useCallback((v: number) => {
    sound.setSfxVolume(v);
    setSettings(sound.get());
  }, []);
  const setMusicVolume = useCallback((v: number) => {
    sound.setMusicVolume(v);
    setSettings(sound.get());
  }, []);

  const api = useMemo<AudioApi>(
    () => ({ ...settings, playSfx, setMusic, toggleMute, setSfxVolume, setMusicVolume }),
    [settings, playSfx, setMusic, toggleMute, setSfxVolume, setMusicVolume],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAudio(): AudioApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAudio must be used within <AudioProvider>");
  return ctx;
}
