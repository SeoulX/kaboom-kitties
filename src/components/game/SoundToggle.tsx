"use client";

import { useState } from "react";
import { Volume2, VolumeX, Music, Zap } from "lucide-react";
import { useAudio } from "@/lib/client/AudioProvider";

/** Corner control: click to mute/unmute, hover/expand for the two sliders. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const { muted, sfxVolume, musicVolume, toggleMute, setSfxVolume, setMusicVolume } = useAudio();
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`flex items-center gap-2 ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {open ? (
        <div className="flex flex-col gap-1.5 rounded-2xl border-[3px] border-ink bg-ivory px-3 py-2 cartoon-shadow">
          <label className="flex items-center gap-2 text-xs font-bold">
            <Zap className="h-3.5 w-3.5 text-ekyellow" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfxVolume}
              onChange={(e) => setSfxVolume(Number(e.target.value))}
              className="w-24 accent-ekpurple"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <Music className="h-3.5 w-3.5 text-ekblue" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={musicVolume}
              onChange={(e) => setMusicVolume(Number(e.target.value))}
              className="w-24 accent-ekpurple"
            />
          </label>
        </div>
      ) : null}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-ivory cartoon-shadow"
      >
        {muted ? <VolumeX className="h-5 w-5 text-ekred" /> : <Volume2 className="h-5 w-5 text-ink" />}
      </button>
    </div>
  );
}
