"use client";

import { useEffect } from "react";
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
        <FloatingText text="BOOM!" className="text-ekred" size="text-8xl" />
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

  return (
    <>
      {/* Ambient, non-blocking effects (card plays, turn start). */}
      <div className="pointer-events-none fixed inset-x-0 top-[28%] z-30 flex flex-col items-center gap-1">
        <AnimatePresence>
          {ambient.map((e) => {
            if (e.kind === "turnStart") {
              return (
                <FloatingText key={e.id} text="Your turn" className="text-ekgreen" size="text-3xl" />
              );
            }
            if (e.kind === "cardPlayed") {
              return <FloatingText key={e.id} text={labelOf(e)} className="text-ink" size="text-2xl" />;
            }
            return null;
          })}
        </AnimatePresence>
      </div>

      {/* Cinematic layer: dim backdrop (clicks pass through), content, skip. */}
      <AnimatePresence>
        {current ? (
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-40 grid place-items-center"
          >
            {!reducedMotion ? (
              <div className="absolute inset-0 bg-black/30" />
            ) : null}
            <div className="relative grid place-items-center">
              {reducedMotion ? <FloatingText text={reducedLabel(current)} /> : <Cinematic e={current} />}
            </div>
            <button
              onClick={skipAll}
              className="pointer-events-auto absolute bottom-6 right-6 inline-flex items-center gap-1.5 rounded-full border-[3px] border-ink bg-ivory px-4 py-1.5 font-display text-sm font-bold cartoon-shadow"
            >
              <FastForward className="h-4 w-4" /> Skip
            </button>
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
