"use client";

import { useEffect, useRef, useState } from "react";
import { useAudio } from "@/lib/client/AudioProvider";

/**
 * Self-contained turn countdown. It re-renders only itself each second (not the
 * whole table) and calls onExpire exactly once when it hits zero, so the parent
 * can auto-draw. Restarts whenever `resetKey` changes (e.g. a new turn/action).
 */
export function TurnTimer({
  active,
  resetKey,
  seconds = 20,
  onExpire,
}: {
  active: boolean;
  resetKey: string | number;
  seconds?: number;
  onExpire: () => void;
}) {
  const [left, setLeft] = useState(seconds);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const { playSfx } = useAudio();
  const lastTick = useRef(seconds);

  useEffect(() => {
    setLeft(seconds);
    lastTick.current = seconds;
    if (!active) return;
    let fired = false;
    const start = Date.now();
    const id = setInterval(() => {
      const rem = Math.max(0, seconds - Math.floor((Date.now() - start) / 1000));
      setLeft(rem);
      // Audible countdown over the final seconds.
      if (rem < lastTick.current && rem <= 5 && rem >= 1) playSfx("tick");
      lastTick.current = rem;
      if (rem <= 0 && !fired) {
        fired = true;
        clearInterval(id);
        onExpireRef.current();
      }
    }, 250);
    return () => clearInterval(id);
  }, [active, resetKey, seconds, playSfx]);

  if (!active) return null;
  const danger = left <= 5;
  return (
    <div
      className={`rounded-full border-[3px] border-ink px-3 py-0.5 font-display text-sm font-bold tabular-nums ${
        danger ? "animate-pulse bg-ekred text-cream" : "bg-ekyellow text-ink"
      }`}
    >
      {left}s
    </div>
  );
}
