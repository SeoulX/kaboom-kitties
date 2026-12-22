"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { FxEvent } from "./types";

interface FxApi {
  ambient: FxEvent[];
  current: FxEvent | null;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  emit: (events: FxEvent[]) => void;
  dismissCurrent: () => void;
  skipAll: () => void;
  shake: (level?: "sm" | "lg") => void;
}

const Ctx = createContext<FxApi | null>(null);

export function FxProvider({ children }: { children: React.ReactNode }) {
  const [ambient, setAmbient] = useState<FxEvent[]>([]);
  const [queue, setQueue] = useState<FxEvent[]>([]);
  const [reduced, setReduced] = useState(false);
  const [shakeClass, setShakeClass] = useState("");
  const seen = useRef<Set<string>>(new Set());
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("kk-motion");
    } catch {
      /* ignore */
    }
    if (stored === "reduced") return setReduced(true);
    if (stored === "full") return setReduced(false);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  const setReducedMotion = useCallback((v: boolean) => {
    setReduced(v);
    try {
      localStorage.setItem("kk-motion", v ? "reduced" : "full");
    } catch {
      /* ignore */
    }
  }, []);

  const emit = useCallback((events: FxEvent[]) => {
    for (const e of events) {
      if (seen.current.has(e.id)) continue;
      seen.current.add(e.id);
      if (e.priority === "cinematic") {
        setQueue((q) => [...q, e]);
      } else {
        setAmbient((a) => [...a, e]);
        const t = setTimeout(() => {
          setAmbient((a) => a.filter((x) => x.id !== e.id));
          timers.current.delete(t);
        }, e.ttl);
        timers.current.add(t);
      }
    }
  }, []);

  const dismissCurrent = useCallback(() => setQueue((q) => q.slice(1)), []);
  const skipAll = useCallback(() => setQueue([]), []);

  const shake = useCallback(
    (level: "sm" | "lg" = "lg") => {
      if (reduced) return;
      setShakeClass(level === "lg" ? "fx-shake-lg" : "fx-shake-sm");
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
      shakeTimer.current = setTimeout(() => setShakeClass(""), level === "lg" ? 600 : 350);
    },
    [reduced],
  );

  useEffect(() => {
    const live = timers.current;
    return () => {
      live.forEach(clearTimeout);
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
    };
  }, []);

  const current = queue[0] ?? null;
  const api = useMemo<FxApi>(
    () => ({ ambient, current, reducedMotion: reduced, setReducedMotion, emit, dismissCurrent, skipAll, shake }),
    [ambient, current, reduced, setReducedMotion, emit, dismissCurrent, skipAll, shake],
  );

  return (
    <Ctx.Provider value={api}>
      <div className={shakeClass}>{children}</div>
    </Ctx.Provider>
  );
}

export function useFx(): FxApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFx must be used within <FxProvider>");
  return c;
}
