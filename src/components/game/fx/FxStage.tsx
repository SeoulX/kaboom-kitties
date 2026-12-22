"use client";

import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FastForward } from "lucide-react";
import { useFx } from "@/lib/client/fx/FxProvider";
import type { FxEvent } from "@/lib/client/fx/types";
import { CARD_VISUALS } from "../card-art";
import { CHARACTERS, CAT_CHARACTER, ANNOUNCEMENTS, FX_SPRITES, BACKGROUNDS } from "@/lib/assets";
import { sound, type VoiceName } from "@/lib/client/sound";
import type { FxKind } from "@/lib/client/fx/types";
import { CutIn } from "./CutIn";

// Which cute-kitten voice line goes with each cinematic.
const VOICE_FOR: Partial<Record<FxKind, VoiceName>> = {
  eliminated: "boom",
  kittenDrawn: "kitten",
  defused: "defuse",
  nope: "nope",
  shuffle: "shuffle",
  favor: "favor",
  seeFuture: "future",
  comboDouble: "double",
  comboTriple: "triple",
  comboFive: "triple",
};
import {
  AnnouncementArt,
  BlastSprite,
  CineBackdrop,
  Confetti,
  FloatingText,
  FxSprite,
  ImpactBurst,
  RedFlash,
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
        <CineBackdrop src={BACKGROUNDS.elimination} />
        <RedFlash />
        <BlastSprite />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="relative z-10 flex flex-col items-center gap-3"
        >
          <AnnouncementArt src={ANNOUNCEMENTS.eliminated} className="h-auto w-[min(74vw,460px)]" />
          <p className="font-display text-2xl font-black uppercase text-ivory drop-shadow-[0_2px_0_rgba(37,37,37,0.9)]">
            {e.mine ? "You're out!" : `${e.targetName ?? "A player"} is out!`}
          </p>
        </motion.div>
      </>
    );
  }
  if (e.kind === "kittenDrawn") {
    return (
      <>
        <Vignette />
        <div className="absolute inset-x-0 top-[11%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.danger} className="h-auto w-[min(58vw,320px)]" />
        </div>
        <CutIn
          img={CHARACTERS.bomb}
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
        <div className="absolute inset-x-0 top-[11%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.defuse} className="h-auto w-[min(58vw,320px)]" />
        </div>
        <CutIn
          img={CHARACTERS.hero}
          title="Phew!"
          subtitle="Safety Cat saves the day"
          color={CARD_VISUALS.DEFUSE.accent}
          from="left"
        />
      </>
    );
  }
  if (e.kind === "nope") {
    return (
      <>
        <FxSprite src={FX_SPRITES.lightning} className="w-[min(92vw,640px)]" />
        <AnnouncementArt src={ANNOUNCEMENTS.nope} className="relative z-10 h-auto w-[min(72vw,430px)]" />
      </>
    );
  }
  if (e.kind === "shuffle") {
    return (
      <>
        <FxSprite src={FX_SPRITES.cardTornado} className="w-[min(78vw,500px)]" spin />
        <div className="absolute inset-x-0 top-[11%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.shuffle} className="h-auto w-[min(60vw,340px)]" />
        </div>
        <CutIn
          img={CHARACTERS.wizard}
          title="Reshuffled!"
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
        <div className="absolute inset-x-0 top-[11%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.favor} className="h-auto w-[min(56vw,300px)]" />
        </div>
        <CutIn
          img={CHARACTERS.cool}
          title="Gimme!"
          subtitle="You owe me one"
          color={CARD_VISUALS.FAVOR.accent}
          from="right"
        />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "skip") {
    return (
      <>
        <FxSprite src={FX_SPRITES.lightning} className="w-[min(82vw,540px)] opacity-80" />
        <AnnouncementArt src={ANNOUNCEMENTS.skip} className="relative z-10 h-auto w-[min(70vw,420px)]" />
      </>
    );
  }
  if (e.kind === "seeFuture") {
    return (
      <>
        <FxSprite src={FX_SPRITES.magicSwirl} className="w-[min(86vw,580px)]" />
        <Sparkles color="#C780FA" />
        <div className="absolute inset-x-0 top-[10%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.seeFuture} className="h-auto w-[min(62vw,340px)]" />
        </div>
        <CutIn
          img={CHARACTERS.wizard}
          title="Peek!"
          subtitle="Peeking the deck"
          color={CARD_VISUALS.SEE_THE_FUTURE.accent}
          from="left"
        />
      </>
    );
  }
  if (e.kind === "comboDouble") {
    const img = (e.cardType && CAT_CHARACTER[e.cardType]) || CHARACTERS.cool;
    return (
      <>
        <FxSprite src={FX_SPRITES.powBurst} className="w-[min(70vw,460px)]" />
        <Sparkles />
        <CutIn img={img} title="Cat Combo!" subtitle="Steal a card" color="#FFC93C" from="left" />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "comboTriple") {
    const img = (e.cardType && CAT_CHARACTER[e.cardType]) || CHARACTERS.cool;
    return (
      <>
        <FxSprite src={FX_SPRITES.powBurst} className="w-[min(82vw,560px)]" />
        <Sparkles color="#C780FA" />
        <CutIn img={img} title="Triple Cat Combo!" subtitle="Steal activated" color="#E84A91" from="left" />
        <TransferCard toMe={!!e.mine} />
      </>
    );
  }
  if (e.kind === "comboFive") {
    const img = (e.cardType && CAT_CHARACTER[e.cardType]) || CHARACTERS.king;
    return (
      <>
        <CineBackdrop src={BACKGROUNDS.festive} />
        <ImpactBurst color="#FFC93C" size={480} />
        <Sparkles color="#FFC93C" />
        <CutIn img={img} title="Five Card Combo!" subtitle="Raid the discard" color="#FF8A3C" from="right" />
      </>
    );
  }
  if (e.kind === "victory") {
    return e.won ? (
      <>
        <CineBackdrop src={BACKGROUNDS.grand} />
        <FxSprite src={FX_SPRITES.sparkleBurst} className="w-[min(120vw,900px)]" />
        <Confetti />
        <motion.div
          initial={{ scale: 0.5, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="relative z-10 flex flex-col items-center gap-4"
        >
          <div className="relative h-[34vh] w-[25vh] overflow-hidden rounded-3xl border-[5px] border-ink cartoon-shadow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CHARACTERS.king} alt="" className="h-full w-full object-cover" />
          </div>
          <AnnouncementArt src={ANNOUNCEMENTS.finalPlayer} className="h-auto w-[min(70vw,380px)]" />
        </motion.div>
      </>
    ) : (
      <>
        <CineBackdrop src={BACKGROUNDS.dramatic} />
        <FxSprite src={FX_SPRITES.smokeCloud} className="w-[min(96vw,680px)]" />
        <AnnouncementArt src={ANNOUNCEMENTS.gameOver} className="relative z-10 h-auto w-[min(76vw,440px)]" />
      </>
    );
  }
  // ATTACK arrives as a cinematic cardPlayed.
  if (e.kind === "cardPlayed" && e.cardType === "ATTACK") {
    return (
      <>
        <CineBackdrop src={BACKGROUNDS.versus} />
        <RedFlash />
        <div className="absolute inset-x-0 top-[11%] flex justify-center">
          <AnnouncementArt src={ANNOUNCEMENTS.doubleTurn} className="h-auto w-[min(58vw,320px)]" />
        </div>
        <CutIn
          img={CHARACTERS.ninja}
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
    // Cute-kitten voice callout (audio plays regardless of reduced motion).
    let voice: VoiceName | undefined = VOICE_FOR[current.kind];
    if (current.kind === "cardPlayed" && current.cardType === "ATTACK") voice = "attack";
    if (current.kind === "victory") voice = current.won ? "victory" : undefined;
    if (voice) sound.playVoice(voice);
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
            className="pointer-events-none fixed inset-x-0 top-[13vh] z-30 flex justify-center"
          >
            <motion.div
              initial={{ scale: 0.8, y: -14, rotate: -2 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
            >
              {turnBanner.mine ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ANNOUNCEMENTS.yourTurn}
                  alt="Your turn"
                  className="h-auto w-[min(46vw,260px)] drop-shadow-[0_6px_0_rgba(37,37,37,0.25)]"
                />
              ) : (
                <div className="rounded-2xl border-[4px] border-ink bg-ivory/95 px-7 py-2.5 cartoon-shadow">
                  <p
                    className="font-display text-2xl font-black uppercase text-ink sm:text-3xl"
                    style={{ WebkitTextStroke: "1px #252525" }}
                  >
                    {`${turnBanner.byName ?? "Player"}'s Turn`}
                  </p>
                </div>
              )}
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
            <div className="pointer-events-none absolute inset-0 isolate grid place-items-center">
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
    case "seeFuture":
      return "See the Future";
    case "comboDouble":
      return "Double Trouble";
    case "comboTriple":
      return "Triple Cat Combo";
    case "comboFive":
      return "Five Card Combo";
    case "victory":
      return e.won ? "Victory" : "Eliminated";
    default:
      return labelOf(e) || "Play";
  }
}
