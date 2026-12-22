"use client";

import Image from "next/image";
import { motion, type Variants } from "framer-motion";
import { Crown, Layers } from "lucide-react";

export type Mood = "idle" | "shocked" | "angry" | "happy" | "victory" | "eliminated";

// The emotion sheet, sliced into one image per mood (shared cat for now).
const MOOD_SRC: Record<Mood, string> = {
  idle: "/avatars/cat-idle.png",
  shocked: "/avatars/cat-shocked.png",
  angry: "/avatars/cat-angry.png",
  happy: "/avatars/cat-happy.png",
  victory: "/avatars/cat-victory.png",
  eliminated: "/avatars/cat-eliminated.png",
};

// Until each cat has its own sheet, tint per seat so players stay distinct.
const hueFor = (index: number) => (index % 6) * 42;

const VARIANTS: Variants = {
  idle: { y: [0, -4, 0], rotate: 0, filter: "grayscale(0)", opacity: 1, transition: { y: { repeat: Infinity, duration: 2.4, ease: "easeInOut" } } },
  shocked: { scale: [1, 1.2, 1.06, 1.12, 1], rotate: [0, -5, 5, -3, 0], transition: { duration: 0.6, repeat: Infinity, repeatDelay: 0.7 } },
  angry: { rotate: [0, -7, 7, -7, 7, 0], transition: { duration: 0.5, repeat: Infinity, repeatDelay: 0.5 } },
  happy: { y: [0, -10, 0], transition: { duration: 0.5, repeat: Infinity, repeatDelay: 0.3 } },
  victory: { scale: [1, 1.16, 1], rotate: [0, -6, 6, 0], transition: { duration: 0.7, repeat: Infinity } },
  eliminated: { rotate: 14, opacity: 0.5, filter: "grayscale(1)", transition: { duration: 0.5 } },
};

// Reduced-motion: no loops. A single settled pose per mood so state is still legible.
const STATIC: Variants = {
  idle: { y: 0, rotate: 0, scale: 1, filter: "grayscale(0)", opacity: 1 },
  shocked: { scale: 1.08, rotate: 0, opacity: 1 },
  angry: { rotate: 0, scale: 1.04, opacity: 1 },
  happy: { y: 0, scale: 1.06, opacity: 1 },
  victory: { scale: 1.08, rotate: 0, opacity: 1 },
  eliminated: { rotate: 14, opacity: 0.5, filter: "grayscale(1)" },
};

export function PlayerAvatar({
  name,
  faceIndex,
  handCount,
  isBot,
  isHost,
  isTurn,
  mood,
  connected = true,
  size = 76,
  me = false,
  reduced = false,
}: {
  name: string;
  faceIndex: number;
  handCount: number;
  isBot?: boolean;
  isHost?: boolean;
  isTurn?: boolean;
  mood: Mood;
  connected?: boolean;
  size?: number;
  me?: boolean;
  reduced?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <motion.div
        variants={reduced ? STATIC : VARIANTS}
        animate={mood}
        className={`relative overflow-hidden rounded-full border-[4px] cartoon-shadow ${
          isTurn ? "border-ekyellow ring-4 ring-ekyellow/50" : "border-ink"
        }`}
        style={{ width: size, height: size }}
      >
        <Image
          src={MOOD_SRC[mood]}
          alt=""
          fill
          sizes="96px"
          className="scale-[1.18] object-cover"
          style={{ filter: faceIndex % 6 ? `hue-rotate(${hueFor(faceIndex)}deg)` : undefined }}
        />
      </motion.div>
      <div className="flex max-w-[7rem] items-center gap-1 font-display text-sm font-bold">
        {isHost ? <Crown className="h-3.5 w-3.5 shrink-0 text-ekyellow" /> : null}
        <span className="truncate">{me ? "You" : name}</span>
        {isBot ? <span>🤖</span> : null}
      </div>
      <div className="flex items-center gap-1 text-xs font-bold text-secondary">
        <Layers className="h-3 w-3" /> {handCount}
        {!connected ? <span className="text-ekred">• off</span> : null}
      </div>
    </div>
  );
}
