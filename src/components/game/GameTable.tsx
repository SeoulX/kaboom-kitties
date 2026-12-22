"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bomb, Shield, Loader2, Eye, Film } from "lucide-react";
import type { Card, CardType } from "@/lib/game-engine/types";
import { CAT_CARD_TYPES } from "@/lib/game-engine/cards";
import { PlayingCard } from "./PlayingCard";
import { PlayerAvatar, type Mood } from "./PlayerAvatar";
import { TurnTimer } from "./TurnTimer";
import { SoundToggle } from "./SoundToggle";
import { useAudio } from "@/lib/client/AudioProvider";
import { sound, type SfxName } from "@/lib/client/sound";
import { useFx } from "@/lib/client/fx/FxProvider";
import { snapshotOf, deriveFxEvents, type FxSnapshot } from "@/lib/client/fx/director";
import { CARD_VISUALS } from "./card-art";
import { ANNOUNCEMENTS, CHARACTERS } from "@/lib/assets";
import { api, GameStateResponse } from "@/lib/client/api";

const PLAYABLE_SINGLES: CardType[] = ["SKIP", "ATTACK", "SHUFFLE", "SEE_THE_FUTURE", "FAVOR"];

// Turn timer / auto-draw. Re-enabled after the UI pass.
const TIMER_ENABLED = true;

// The sound a newly discarded card makes. Cat cards and anything else just land.
function soundForCard(type: CardType): SfxName {
  switch (type) {
    case "SKIP":
      return "skip";
    case "ATTACK":
      return "attack";
    case "SHUFFLE":
      return "shuffle";
    case "SEE_THE_FUTURE":
      return "future";
    case "NOPE":
      return "nope";
    case "DEFUSE":
      return "defuse";
    default:
      return "play";
  }
}
const ALL_TYPES = Object.keys(CARD_VISUALS) as CardType[];

type ComboMode = "favor" | "pair" | "triple" | "five";
interface ComboState {
  mode: ComboMode;
  cardIds: string[];
}

export function GameTable({
  gameId,
  data,
  refetch,
}: {
  gameId: string;
  data: GameStateResponse;
  refetch: () => void;
}) {
  const view = data.view;
  const me = data.you;
  const hand = view.you.hand;

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [combo, setCombo] = useState<ComboState | null>(null);
  const [comboTarget, setComboTarget] = useState<string>("");
  const [comboType, setComboType] = useState<CardType | "">("");
  const [futureDismissed, setFutureDismissed] = useState<string>("");
  const [hovered, setHovered] = useState<string | null>(null);
  const [drawFx, setDrawFx] = useState(0);
  const [showEnd, setShowEnd] = useState(false);
  const prevDeck = useRef(view.deckCount);
  const { playSfx, setMusic } = useAudio();

  // Fan sizing: measure the hand area and viewport so the card fan always fits
  // on screen no matter how many cards are held (no more off-edge overflow).
  const fanRef = useRef<HTMLDivElement>(null);
  const [fanW, setFanW] = useState(0);
  const [vpH, setVpH] = useState(0);
  useEffect(() => {
    const measure = () => {
      setVpH(window.innerHeight);
      if (fanRef.current) setFanW(fanRef.current.clientWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && fanRef.current) ro.observe(fanRef.current);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, []);

  // Never leave a card stuck enlarged: clear hover if that card left the hand.
  useEffect(() => {
    if (hovered && !hand.some((c) => c.id === hovered)) setHovered(null);
  }, [hand, hovered]);

  // Fire the "card lifts off the deck" animation whenever the deck shrinks.
  useEffect(() => {
    if (view.deckCount < prevDeck.current) setDrawFx((n) => n + 1);
    prevDeck.current = view.deckCount;
  }, [view.deckCount]);

  const nameOf = (id: string | null) => view.players.find((p) => p.id === id)?.name ?? "—";
  const isMyTurn = view.status === "IN_PROGRESS" && view.currentPlayerId === me;
  const opponents = view.players.filter((p) => p.id !== me);
  const aliveTargets = view.players.filter((p) => p.id !== me && p.alive);
  const faceIndexById = new Map(view.players.map((p, i) => [p.id, i] as const));
  const meP = view.players.find((p) => p.id === me) ?? null;
  const moodOf = (p: { id: string; alive: boolean }): Mood => {
    if (!p.alive) return "eliminated";
    if (view.status === "FINISHED") return view.winnerId === p.id ? "victory" : "idle";
    if (view.status === "AWAITING_DEFUSE" && view.pending.defuse?.playerId === p.id) return "shocked";
    if (view.status === "AWAITING_KITTEN_PLACEMENT" && view.pending.kittenPlacement?.playerId === p.id) return "shocked";
    if (view.status === "AWAITING_FAVOR_RESPONSE" && view.pending.favor?.targetId === p.id) return "shocked";
    return "idle";
  };

  // Sound effects, driven by authoritative state deltas (so bots trigger them too).
  const prevSnap = useRef({
    deck: view.deckCount,
    discardId: view.discardTop?.id ?? "",
    status: view.status,
    alive: view.players.filter((p) => p.alive).length,
    myTurn: isMyTurn,
  });
  useEffect(() => {
    const prev = prevSnap.current;
    const alive = view.players.filter((p) => p.alive).length;
    if (view.deckCount < prev.deck) playSfx("draw");
    if (view.discardTop && view.discardTop.id !== prev.discardId) {
      playSfx(soundForCard(view.discardTop.type));
    }
    if (alive < prev.alive) playSfx("explode");
    else if (prev.status === "AWAITING_DEFUSE" && view.status !== "AWAITING_DEFUSE") playSfx("defuse");
    if (isMyTurn && !prev.myTurn) playSfx("turn");
    if (view.status === "FINISHED" && prev.status !== "FINISHED") {
      playSfx(view.winnerId === me ? "win" : "lose");
    }
    prevSnap.current = {
      deck: view.deckCount,
      discardId: view.discardTop?.id ?? "",
      status: view.status,
      alive,
      myTurn: isMyTurn,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.version]);

  // Background music: tense when the deck runs low, cozy otherwise.
  useEffect(() => {
    if (view.status === "FINISHED") return;
    setMusic(view.deckCount <= 5 ? "/music/tense-loop.mp3" : "/music/ingame-loop.mp3");
  }, [view.deckCount, view.status, setMusic]);

  // Cinematic FX: diff the authoritative state and emit effects (deduped by id).
  const { emit: emitFx, reducedMotion, setReducedMotion } = useFx();
  const fxPrev = useRef<FxSnapshot>(snapshotOf(data.version, view));
  useEffect(() => {
    const next = snapshotOf(data.version, view);
    emitFx(deriveFxEvents(fxPrev.current, next, me));
    fxPrev.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.version]);

  // See-the-Future reveal: play the voice line, then auto-dismiss after a few seconds.
  useEffect(() => {
    if (!view.you.seeFuture?.length) return;
    const key = view.you.seeFuture.join("|");
    sound.playVoice("future");
    const t = setTimeout(() => setFutureDismissed(key), 5000);
    return () => clearTimeout(t);
  }, [view.you.seeFuture]);

  // Let the win/defeat cinematic breathe before the end screen covers it.
  useEffect(() => {
    if (view.status !== "FINISHED") {
      setShowEnd(false);
      return;
    }
    const t = setTimeout(() => setShowEnd(true), reducedMotion ? 450 : 3200);
    return () => clearTimeout(t);
  }, [view.status, reducedMotion]);

  async function act(a: Parameters<typeof api.sendAction>[1]) {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.sendAction(gameId, a);
      setSelected(new Set());
      setCombo(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      refetch();
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function onCardClick(c: Card) {
    if (!isMyTurn || busy) return;
    if (CAT_CARD_TYPES.includes(c.type)) {
      toggle(c.id);
      return;
    }
    if (PLAYABLE_SINGLES.includes(c.type)) {
      if (c.type === "FAVOR") {
        setComboTarget("");
        setCombo({ mode: "favor", cardIds: [c.id] });
      } else {
        void act({ type: "PLAY_CARD", cardType: c.type });
      }
    }
  }

  // Derive which combo the current selection forms.
  const selCards = hand.filter((c) => selected.has(c.id));
  const selTypes = new Set(selCards.map((c) => c.type));
  const sameCat = selCards.length > 0 && selTypes.size === 1 && CAT_CARD_TYPES.includes(selCards[0].type);
  const isPair = sameCat && selCards.length === 2;
  const isTriple = sameCat && selCards.length === 3;
  const isFive =
    selCards.length === 5 && selTypes.size === 5 && selCards.every((c) => CAT_CARD_TYPES.includes(c.type));

  function openCombo(mode: ComboMode) {
    setComboTarget("");
    setComboType("");
    setCombo({ mode, cardIds: selCards.map((c) => c.id) });
  }

  async function confirmCombo() {
    if (!combo) return;
    const { mode, cardIds } = combo;
    if (mode === "favor") {
      if (!comboTarget) return;
      await act({ type: "PLAY_CARD", cardType: "FAVOR", targetId: comboTarget });
    } else if (mode === "pair") {
      if (!comboTarget) return;
      await act({ type: "PLAY_COMBO", cardIds, targetId: comboTarget });
    } else if (mode === "triple") {
      if (!comboTarget || !comboType) return;
      await act({ type: "PLAY_COMBO", cardIds, targetId: comboTarget, requestedType: comboType });
    } else if (mode === "five") {
      if (!comboType) return;
      await act({ type: "PLAY_COMBO", cardIds, requestedType: comboType });
    }
  }

  // Reactive overlays for me
  const amDefusing = view.status === "AWAITING_DEFUSE" && view.pending.defuse?.playerId === me;
  const amPlacing = view.status === "AWAITING_KITTEN_PLACEMENT" && view.pending.kittenPlacement?.playerId === me;
  const amFavorGiving = view.status === "AWAITING_FAVOR_RESPONSE" && view.pending.favor?.targetId === me;
  const amNoping = view.status === "AWAITING_NOPE_RESPONSE" && data.mustAct.includes(me);
  const future = view.you.seeFuture;
  const futureKey = future ? future.join("|") : "";

  return (
    <div className="relative flex min-h-screen flex-col text-ink">
      {/* Cozy illustrated table background, used as-is */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-cover bg-center"
        style={{ backgroundImage: "url('/game-bg.jpg?v=4')" }}
      />

      <div className="fixed right-4 top-4 z-40 flex flex-col items-end gap-2">
        <SoundToggle />
        <button
          type="button"
          onClick={() => setReducedMotion(!reducedMotion)}
          title={reducedMotion ? "Cinematics off (tap for full motion)" : "Full motion (tap to reduce)"}
          className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-ivory cartoon-shadow"
          aria-label={reducedMotion ? "Enable cinematics" : "Reduce motion"}
        >
          {reducedMotion ? <Film className="h-5 w-5 text-muted" /> : <Film className="h-5 w-5 text-ekpurple" />}
        </button>
      </div>

      {/* Opponents */}
      <div className="flex flex-wrap items-start justify-center gap-7 px-6 pt-6">
        {opponents.map((p) => (
          <PlayerAvatar
            key={p.id}
            name={p.name}
            faceIndex={faceIndexById.get(p.id) ?? 0}
            handCount={p.handCount}
            isBot={p.isBot}
            isTurn={view.currentPlayerId === p.id}
            mood={moodOf(p)}
            connected={p.connected}
            reduced={reducedMotion}
          />
        ))}
      </div>

      {/* Your own avatar, bottom corner. */}
      {meP ? (
        <div className="fixed bottom-6 left-6 z-30">
          <PlayerAvatar
            me
            name={meP.name}
            faceIndex={faceIndexById.get(me) ?? 0}
            handCount={meP.handCount}
            isTurn={isMyTurn}
            mood={moodOf(meP)}
            size={92}
            reduced={reducedMotion}
          />
        </div>
      ) : null}

      {/* Center: deck + discard + status */}
      <div className="mt-10 flex flex-col items-center gap-3">
        <div className="flex items-end gap-10">
          <div className="text-center">
            <button
              type="button"
              disabled={!isMyTurn || busy}
              onClick={() => act({ type: "DRAW_CARD" })}
              title={isMyTurn ? "Draw a card to end your turn" : undefined}
              className={`relative block h-[216px] w-[150px] rounded-2xl ${
                isMyTurn && !busy ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <PlayingCard faceDown size="lg" />
              {/* Pulsing highlight when it's your turn: draw here. */}
              {isMyTurn ? (
                <span className="pointer-events-none absolute -inset-1.5 animate-pulse rounded-2xl ring-4 ring-ekyellow" />
              ) : null}
              {/* A face-down card lifts off the deck each time one is drawn. */}
              <AnimatePresence>
                {drawFx > 0 ? (
                  <motion.div
                    key={drawFx}
                    initial={{ y: 0, x: 0, rotate: 0, scale: 1, opacity: 1 }}
                    animate={reducedMotion ? { opacity: 0 } : { y: -90, x: 60, rotate: 10, scale: 0.72, opacity: 0 }}
                    transition={{ duration: reducedMotion ? 0.2 : 0.5, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <PlayingCard faceDown size="lg" />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </button>
            <p className="mt-2 font-display text-base font-bold">
              {isMyTurn ? `Tap to draw · ${view.deckCount}` : `Deck · ${view.deckCount}`}
            </p>
          </div>
          <div className="text-center">
            <div className="relative h-[216px] w-[150px]">
              {view.discardTop ? (
                <AnimatePresence>
                  {/* Each newly played card is tossed in from the lower left. */}
                  <motion.div
                    key={view.discardTop.id}
                    initial={reducedMotion ? { opacity: 0 } : { y: 440, x: 0, rotate: -8, scale: 1.3, opacity: 0 }}
                    animate={{ y: 0, x: 0, rotate: 0, scale: 1, opacity: 1 }}
                    transition={reducedMotion ? { duration: 0.2 } : { type: "spring", stiffness: 260, damping: 22 }}
                    className="absolute inset-0"
                  >
                    <PlayingCard type={view.discardTop.type} size="lg" />
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="grid h-[216px] w-[150px] place-items-center rounded-2xl border-[3px] border-dashed border-ink/40 text-sm text-muted">
                  discard
                </div>
              )}
            </div>
            <p className="mt-2 font-display text-base font-bold">Discard</p>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <div className="rounded-full border-[3px] border-ink bg-ivory px-5 py-1.5 font-display font-bold">
            {view.status === "IN_PROGRESS" ? (
              isMyTurn ? (
                <span className="text-ekgreen">Your turn{view.turnsRemaining > 1 ? ` · ${view.turnsRemaining} turns` : ""}</span>
              ) : (
                <span>{nameOf(view.currentPlayerId)}&apos;s turn</span>
              )
            ) : (
              <span className="text-ekpurple">{view.status.replaceAll("_", " ").toLowerCase()}</span>
            )}
          </div>
          {TIMER_ENABLED ? (
            <TurnTimer
              active={isMyTurn && !busy}
              resetKey={`${view.currentPlayerId}-${data.version}`}
              seconds={20}
              onExpire={() => act({ type: "DRAW_CARD" })}
            />
          ) : null}
        </div>
        {err ? <p className="text-sm font-bold text-ekred">⚠ {err}</p> : null}
      </div>

      {/* Combo action bar */}
      {isMyTurn && (isPair || isTriple || isFive) ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {isPair ? (
            <button onClick={() => openCombo("pair")} className={barBtn}>
              Steal random ({CARD_VISUALS[selCards[0].type].name} pair)
            </button>
          ) : null}
          {isTriple ? (
            <button onClick={() => openCombo("triple")} className={barBtn}>
              Demand a card (triple)
            </button>
          ) : null}
          {isFive ? (
            <button onClick={() => openCombo("five")} className={barBtn}>
              Take from discard (5 different)
            </button>
          ) : null}
          <button onClick={() => setSelected(new Set())} className="text-sm font-bold text-secondary underline">
            clear
          </button>
        </div>
      ) : null}

      {/* My hand — a fan that tightens to always fit the screen, lifts on hover */}
      <div
        ref={fanRef}
        className="relative flex flex-1 items-center justify-center px-6 py-8"
        onMouseLeave={() => setHovered(null)}
      >
        <div className="flex items-end justify-center" style={{ perspective: "1200px" }}>
          {(() => {
            const n = hand.length;
            // Card width (xl = 26vh tall, 150/216 aspect) in px, from the viewport.
            const cardW = (vpH || 800) * 0.26 * (150 / 216);
            const avail = (fanW ? fanW - 48 : 1200) * 0.98;
            // Advance between adjacent cards: a loose fan when there's room,
            // tightening (more overlap) as the hand grows so it never overflows.
            const preferredStep = cardW * 0.56;
            const step =
              n > 1
                ? Math.max(cardW * 0.16, Math.min(preferredStep, (avail - cardW) / (n - 1)))
                : 0;
            const overlap = cardW - step; // how far to pull each card left
            const mid = (n - 1) / 2;
            const spreadDeg = Math.min(4, 42 / Math.max(1, n)); // flatten arc when crowded
            return hand.map((c, i) => {
              const canPlay =
                isMyTurn && (CAT_CARD_TYPES.includes(c.type) || PLAYABLE_SINGLES.includes(c.type));
              const offset = i - mid;
              const isHov = hovered === c.id;
              const transform = isHov
                ? "translateY(-16%) rotate(0deg) scale(1.32)"
                : `translateY(${Math.abs(offset) * 1.1}%) rotate(${offset * spreadDeg}deg)`;
              return (
                <div
                  key={c.id}
                  onMouseEnter={() => setHovered(c.id)}
                  onMouseLeave={() => setHovered((h) => (h === c.id ? null : h))}
                  className="origin-bottom transition-transform duration-200 ease-out"
                  style={{ transform, zIndex: isHov ? 50 : i, marginLeft: i === 0 ? 0 : -overlap }}
                >
                  <PlayingCard
                    type={c.type}
                    size="xl"
                    selected={selected.has(c.id)}
                    disabled={!canPlay}
                    onClick={canPlay ? () => onCardClick(c) : undefined}
                  />
                </div>
              );
            });
          })()}
        </div>

        <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-center text-sm font-semibold text-ink drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]">
          {isMyTurn
            ? `Your turn: play a card, or tap the deck to draw.${TIMER_ENABLED ? " Auto-draws when the timer runs out." : ""}`
            : "Hover a card to read it."}
        </p>
      </div>

      {/* See the Future: a cinematic reveal, shown only to you (non-blocking). */}
      <AnimatePresence>
        {future && future.length && futureDismissed !== futureKey ? (
          <motion.div
            key="future"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-40 grid place-items-center"
          >
            <div className="absolute inset-0 bg-ekpurple/20 backdrop-blur-[1.5px]" />
            <motion.div
              initial={{ scale: 0.7, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="relative flex flex-col items-center"
            >
              <p className="mb-5 flex items-center gap-2 font-display text-3xl font-black uppercase text-ekpurple drop-shadow-[0_3px_0_rgba(37,37,37,0.35)]">
                <Eye className="h-7 w-7" /> See the Future
              </p>
              <div
                className="flex origin-top scale-[0.72] items-end gap-5 sm:scale-100"
                style={{ perspective: 1000 }}
              >
                {future.map((t, i) => (
                  <motion.div
                    key={i}
                    initial={reducedMotion ? { opacity: 0 } : { rotateY: 180, y: 40, opacity: 0 }}
                    animate={reducedMotion ? { opacity: 1 } : { rotateY: 0, y: 0, opacity: 1 }}
                    transition={
                      reducedMotion
                        ? { duration: 0.2 }
                        : { delay: 0.15 + i * 0.2, type: "spring", stiffness: 220, damping: 18 }
                    }
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    <PlayingCard type={t} size="lg" />
                    <p className="mt-2 text-center font-display font-bold text-ivory drop-shadow-[0_2px_0_rgba(37,37,37,0.6)]">
                      {i === 0 ? "Next" : `+${i}`}
                    </p>
                  </motion.div>
                ))}
              </div>
              <button
                onClick={() => setFutureDismissed(futureKey)}
                className="pointer-events-auto mt-6 rounded-2xl border-[3px] border-ink bg-ekyellow px-7 py-2 font-display font-bold cartoon-shadow transition hover:brightness-105 active:translate-y-0.5"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Defuse */}
      {amDefusing ? (
        <Modal>
          <Bomb className="mx-auto h-10 w-10 text-ekred" />
          <h3 className="mt-3 text-center font-display text-2xl font-black">Exploding Creature!</h3>
          <p className="mt-2 text-center text-secondary">Use a Defuse to survive and slip it back into the deck.</p>
          <div className="mt-5 flex justify-center gap-3">
            <button disabled={busy} onClick={() => act({ type: "DEFUSE", use: true })} className={primaryBtn}>
              <Shield className="h-4 w-4" /> Use Defuse
            </button>
            <button disabled={busy} onClick={() => act({ type: "DEFUSE", use: false })} className={dangerBtn}>
              Don&apos;t
            </button>
          </div>
        </Modal>
      ) : null}

      {/* Kitten placement */}
      {amPlacing ? (
        <Modal>
          <h3 className="text-center font-display text-2xl font-black">Hide the creature</h3>
          <p className="mt-2 text-center text-secondary">
            Secretly slip it back into the {view.deckCount + 1}-card deck. 0 = next draw.
          </p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: view.deckCount + 1 }, (_, i) => i).map((pos) => (
              <button
                key={pos}
                disabled={busy}
                onClick={() => act({ type: "PLACE_KITTEN", position: pos })}
                className="rounded-xl border-[3px] border-ink bg-surface py-2 font-display font-bold hover:bg-ekyellow disabled:opacity-50"
              >
                {pos === 0 ? "Top" : pos === view.deckCount ? "Bottom" : pos}
              </button>
            ))}
          </div>
        </Modal>
      ) : null}

      {/* Favor response */}
      {amFavorGiving ? (
        <Modal>
          <h3 className="text-center font-display text-2xl font-black">
            Give {nameOf(view.pending.favor?.requesterId ?? null)} a card
          </h3>
          <p className="mt-2 text-center text-secondary">Choose one card to hand over.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {hand.map((c) => (
              <PlayingCard key={c.id} type={c.type} size="sm" disabled={busy} onClick={() => act({ type: "FAVOR_RESPOND", cardId: c.id })} />
            ))}
          </div>
        </Modal>
      ) : null}

      {/* Nope window */}
      {amNoping ? (
        <Modal>
          <h3 className="text-center font-display text-2xl font-black">
            {nameOf(view.pending.nope?.originatorId ?? null)} played {labelKind(view.pending.nope?.effectKind)}
          </h3>
          <p className="mt-2 text-center text-secondary">
            {view.pending.nope && view.pending.nope.nopeCount % 2 === 1 ? "It's currently NOPED. " : ""}
            Nope it?
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button disabled={busy} onClick={() => act({ type: "PLAY_NOPE" })} className={dangerBtn}>
              NOPE!
            </button>
            <button disabled={busy} onClick={() => act({ type: "PASS_NOPE" })} className={primaryBtn}>
              Let it happen
            </button>
          </div>
        </Modal>
      ) : null}

      {/* Combo / target / requested-type picker */}
      {combo ? (
        <Modal>
          <h3 className="text-center font-display text-2xl font-black">
            {combo.mode === "favor" ? "Ask a favor" : combo.mode === "five" ? "Take from discard" : "Choose a target"}
          </h3>
          {combo.mode !== "five" ? (
            <div className="mt-4">
              <p className="text-sm font-bold text-secondary">Target player</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {aliveTargets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setComboTarget(p.id)}
                    className={`rounded-xl border-[3px] border-ink px-4 py-2 font-display font-bold ${
                      comboTarget === p.id ? "bg-ekyellow" : "bg-surface"
                    }`}
                  >
                    {p.name} ({p.handCount})
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {combo.mode === "triple" || combo.mode === "five" ? (
            <div className="mt-4">
              <p className="text-sm font-bold text-secondary">
                {combo.mode === "triple" ? "Name a card to demand" : "Name a card from the discard"}
              </p>
              <select
                value={comboType}
                onChange={(e) => setComboType(e.target.value as CardType)}
                className="mt-2 w-full rounded-xl border-[3px] border-ink bg-surface px-3 py-2 font-display font-bold"
              >
                <option value="">Choose…</option>
                {(combo.mode === "five"
                  ? Array.from(new Set(view.discard.map((c) => c.type)))
                  : ALL_TYPES
                ).map((t) => (
                  <option key={t} value={t}>
                    {CARD_VISUALS[t].name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="mt-5 flex justify-center gap-3">
            <button disabled={busy} onClick={confirmCombo} className={primaryBtn}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm
            </button>
            <button disabled={busy} onClick={() => setCombo(null)} className={dangerBtn}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}

      {/* Winner — held back until the win/defeat cinematic has played. */}
      {view.status === "FINISHED" && showEnd ? (
        <Modal>
          {view.winnerId === me ? (
            <>
              <div className="mx-auto h-28 w-28 overflow-hidden rounded-2xl border-[3px] border-ink cartoon-shadow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={CHARACTERS.king} alt="" className="h-full w-full object-cover" />
              </div>
              <h3 className="mt-4 text-center font-display text-3xl font-black">You survived! 🎉</h3>
              <p className="mt-1 text-center text-secondary">Last cat standing.</p>
            </>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ANNOUNCEMENTS.gameOver} alt="Game over" className="mx-auto h-auto w-56" />
              <h3 className="mt-3 text-center font-display text-2xl font-black">{nameOf(view.winnerId)} wins</h3>
            </>
          )}
          <div className="mt-6 flex justify-center">
            <a href="/" className={primaryBtn}>
              Back to home
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Modal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-6"
    >
      <motion.div
        initial={{ scale: 0.9, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border-[3px] border-ink bg-ivory p-7 cartoon-shadow"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function labelKind(kind?: string) {
  if (!kind) return "a card";
  return kind.replaceAll("_", " ").toLowerCase();
}

const barBtn =
  "rounded-2xl border-[3px] border-ink bg-ekpurple px-5 py-2.5 font-display font-bold text-ivory shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1";
const primaryBtn =
  "inline-flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ekyellow px-6 py-2.5 font-display font-bold text-ink shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 disabled:opacity-50";
const dangerBtn =
  "inline-flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ivory px-6 py-2.5 font-display font-bold text-ekred shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 disabled:opacity-50";
