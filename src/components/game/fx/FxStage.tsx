"use client";

import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FastForward } from "lucide-react";
import { useFx } from "@/lib/client/fx/FxProvider";
import type { FxEvent } from "@/lib/client/fx/types";
import { CARD_VISUALS } from "../card-art";
import { CutIn } from "./CutIn";
import {
  Confetti,
  FloatingText,
  ImpactBurst,
  RedFlash,
  ShuffleVortex,
  Sparkles,
  TransferCard,
  Vignette,
} from "./primitives";

const labelOf = (e: FxEvent) => (e.cardType ? CARD_VISUALS[e.cardType]?.name ?? "" : "");

/** The visual content for a queued cinematic. */
function Cinematic({ e }: { e: FxEvent }) {
  if (e.kind === "eliminated") {
    return (
      <>
        <RedFlash />
        <ImpactBurst color="#FF6B6B" size={460} />
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: [0.6, 1.15, 1], opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 flex flex-col items-center gap-1"
        >
          <p
            className="font-display text-7xl font-black uppercase text-ekred"
            style={{ WebkitTextStroke: "2px #252525" }}
          >
            Boom!
          </p>
          <p className="font-display text-2xl font-black uppercase text-ivory drop-shadow-[0_2px_0_rgba(37,37,37,0.9)]">
            {e.mine ? "You have been eliminated!" : `${e.targetName ?? "A player"} is out!`}
          </p>
        </motion.div>
      </>
    );
  }
  if (e.kind === "kittenDrawn") {
    return (
      <>
        <Vignette />
        <CutIn
          img={CARD_VISUALS.EXPLODING_KITTEN.img}
          title="Exploding Creature"
          subtitle="The fuse is lit..."
          color={CARD_VISUALS.EXPLODING_KITTEN.accent}
          from="right"
        />
      </>
    );
  }
  if (e.kind === "defused") {
    return (
      <>
        <Sparkles color="#6BCB77" />
        <CutIn
          img={CARD_VISUALS.DEFUSE.img}
          title="Defuse!"
          subtitle="Safety Cat saves the day"
          color={CARD_VISUALS.DEFUSE.accent}
          from="left"
        />
      </>
    );
  }
  if (e.kind === "nope") {
    return (
      <motion.div
        initial={{ scale: 2.2, rotate: -18, opacity: 0 }}
        animate={{ scale: [2.2, 0.9, 1], rotate: [-18, -8, -12], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.5, times: [0, 0.25, 0.4, 1] }}
        className="pointer-events-none select-none rounded-2xl border-[6px] border-ekred px-8 py-3 font-display text-7xl font-black uppercase text-ekred"
        style={{ WebkitTextStroke: "1px #252525" }}
      >
        Nope
      </motion.div>
    );
  }
  if (e.kind === "shuffle") {
    return (
      <>
        <ShuffleVortex />
        <CutIn
          img={CARD_VISUALS.SHUFFLE.img}
          title="Shuffle!"
          subtitle="Fate reshuffled"
          color={CARD_VISUALS.SHUFFLE.accent}
          from="left"
        />
      </>
    );
  }
  if (e.kind === "favor") {
    return (
      <>
        <CutIn
          img={CARD_VISUALS.FAVOR.img}
          title="Favor!"
          subtitle="Hand one over"
          color={CARD_VISUALS.FAVOR.accent}
          from="right"
        />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "skip") {
    return (
      <CutIn
        img={CARD_VISUALS.SKIP.img}
        title="Skip!"
        subtitle="Not this turn"
        color={CARD_VISUALS.SKIP.accent}
        from="right"
      />
    );
  }
  if (e.kind === "comboDouble") {
    const v = e.cardType ? CARD_VISUALS[e.cardType] : CARD_VISUALS.CAT_COOL;
    return (
      <>
        <Sparkles />
        <CutIn img={v.img} title="Double Trouble!" subtitle="Steal a card" color="#FFC93C" from="left" />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "comboTriple") {
    const v = e.cardType ? CARD_VISUALS[e.cardType] : CARD_VISUALS.CAT_COOL;
    return (
      <>
        <ImpactBurst color="#C780FA" size={440} />
        <Sparkles color="#C780FA" />
        <CutIn img={v.img} title="Triple Cat Combo!" subtitle="Name your prize" color="#E84A91" from="left" />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "victory") {
    return e.won ? (
      <>
        <Confetti />
        <FloatingText text="Victory!" className="text-ekgreen" size="text-8xl" />
      </>
    ) : (
      <>
        <Vignette />
        <FloatingText text="Eliminated" className="text-ekred" size="text-6xl" />
      </>
    );
  }
  // ATTACK arrives as a cinematic cardPlayed.
  if (e.kind === "cardPlayed" && e.cardType === "ATTACK") {
    return (
      <>
        <RedFlash />
        <CutIn
          img={CARD_VISUALS.ATTACK.img}
          title="Attack!"
          subtitle="Take two turns, sucker"
          color={CARD_VISUALS.ATTACK.accent}
          from="left"
        />
      </>
    );
  }
  return <FloatingText text={labelOf(e)} />;
}

export function FxStage() {
  const { ambient, current, reducedMotion, dismissCurrent, skipAll, shake } = useFx();

  // Auto-advance the cinematic queue and trigger screen shake for big hits.
  useEffect(() => {
    if (!current) return;
    if (current.kind === "eliminated") shake("lg");
    else if (current.kind === "kittenDrawn" || current.cardType === "ATTACK") shake("sm");
    const ms = reducedMotion ? 650 : current.ttl;
    const t = setTimeout(dismissCurrent, ms);
    return () => clearTimeout(t);
  }, [current, reducedMotion, dismissCurrent, shake]);

  // Tap to skip the current cinematic; press and hold to fast-forward the queue.
  const ff = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopFF = useCallback(() => {
    if (ff.current) {
      clearInterval(ff.current);
      ff.current = null;
    }
  }, []);
  const startFF = useCallback(() => {
    dismissCurrent(); // a quick tap skips exactly one
    stopFF();
    ff.current = setInterval(dismissCurrent, 200); // holding drains the rest
  }, [dismissCurrent, stopFF]);
  useEffect(() => {
    if (!current) stopFF(); // layer unmounted mid-hold: don't leak the interval
    return stopFF;
  }, [current, stopFF]);

  // Keyboard: Esc clears the queue, Space/Enter advances one.
  useEffect(() => {
    if (!current) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        skipAll();
      } else if (ev.key === " " || ev.key === "Enter") {
        ev.preventDefault();
        dismissCurrent();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, skipAll, dismissCurrent]);

  // A short "PLAYER'S TURN" intro banner (ambient, non-blocking).
  const turnBanner = ambient.filter((e) => e.kind === "turnStart").at(-1) ?? null;

  return (
    <>
      {/* Ambient card-play labels, non-blocking. */}
      <div className="pointer-events-none fixed inset-x-0 top-[28%] z-30 flex flex-col items-center gap-1">
        <AnimatePresence>
          {ambient.map((e) => {
            if (e.kind === "cardPlayed") {
              return <FloatingText key={e.id} text={labelOf(e)} className="text-ink" size="text-2xl" />;
            }
            return null;
          })}
        </AnimatePresence>
      </div>

      {/* Turn intro: "YOUR TURN!" / "NAME'S TURN" banner (non-blocking). */}
      <AnimatePresence>
        {turnBanner ? (
          <motion.div
            key={turnBanner.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-30 grid place-items-center"
          >
            <motion.div
              initial={{ scale: 0.8, y: 14, rotate: -2 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              className="rounded-2xl border-[4px] border-ink bg-ivory/95 px-9 py-3 cartoon-shadow"
            >
              <p
                className="font-display text-4xl font-black uppercase sm:text-5xl"
                style={{ color: turnBanner.mine ? "#6BCB77" : "#252525", WebkitTextStroke: "1px #252525" }}
              >
                {turnBanner.mine ? "Your Turn!" : `${turnBanner.byName ?? "Player"}'s Turn`}
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Cinematic layer: dim backdrop, a tap/hold skip layer, content, skip-all. */}
      <AnimatePresence>
        {current ? (
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-40 grid place-items-center"
          >
            {!reducedMotion ? <div className="absolute inset-0 bg-black/30" /> : null}
            {/* Transparent tap/hold catcher (content above is pointer-events-none). */}
            <div
              className="pointer-events-auto absolute inset-0"
              onPointerDown={startFF}
              onPointerUp={stopFF}
              onPointerLeave={stopFF}
              onPointerCancel={stopFF}
              role="button"
              tabIndex={-1}
              aria-label="Tap to skip effect, hold to fast-forward"
            />
            <div className="pointer-events-none relative grid place-items-center">
              {reducedMotion ? <FloatingText text={reducedLabel(current)} /> : <Cinematic e={current} />}
            </div>
            <div className="pointer-events-none absolute bottom-6 right-6 flex flex-col items-end gap-1">
              <button
                onClick={skipAll}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border-[3px] border-ink bg-ivory px-4 py-1.5 font-display text-sm font-bold cartoon-shadow"
              >
                <FastForward className="h-4 w-4" /> Skip all
              </button>
              <span className="hidden select-none text-[11px] font-semibold text-ivory/80 drop-shadow-[0_1px_0_rgba(37,37,37,0.8)] sm:block">
                tap to skip · hold to fast-forward
              </span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function reducedLabel(e: FxEvent): string {
  switch (e.kind) {
    case "eliminated":
      return "Boom";
    case "kittenDrawn":
      return "Exploding Creature";
    case "defused":
      return "Defused";
    case "nope":
      return "Nope";
    case "shuffle":
      return "Shuffle";
    case "skip":
      return "Skip";
    case "comboDouble":
      return "Double Trouble";
    case "comboTriple":
      return "Triple Cat Combo";
    case "victory":
      return e.won ? "Victory" : "Eliminated";
    default:
      return labelOf(e) || "Play";
  }
}
