"use client";

// Reusable, self-contained visual primitives. Each is pointer-events-none,
// animates only transform/opacity (cheap, GPU-friendly), and is kept small so
// several can run at once on mobile. Compose them into cinematics in FxStage.

import Image from "next/image";
import { motion } from "framer-motion";
import { CARD_BACK_SRC } from "../card-art";
import { FX_SPRITES } from "@/lib/assets";

/** A hand-lettered announcement graphic that slams in comic-book style. */
export function AnnouncementArt({
  src,
  className = "h-auto w-[min(72vw,440px)]",
  reduced = false,
}: {
  src: string;
  className?: string;
  reduced?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <motion.img
      src={src}
      alt=""
      initial={reduced ? { opacity: 0 } : { scale: 1.7, rotate: -9, opacity: 0 }}
      animate={reduced ? { opacity: 1 } : { scale: [1.7, 0.92, 1], rotate: [-9, 2, 0], opacity: 1 }}
      transition={reduced ? { duration: 0.2 } : { duration: 0.5, times: [0, 0.62, 1], ease: "backOut" }}
      className={`pointer-events-none select-none drop-shadow-[0_8px_0_rgba(37,37,37,0.3)] ${className}`}
    />
  );
}

/** A full-screen illustrated arena that fades/zooms in behind a big cinematic. */
export function CineBackdrop({ src, reduced = false }: { src: string; reduced?: boolean }) {
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.08 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0.2 } : { duration: 0.6, ease: "easeOut" }}
      className="pointer-events-none fixed inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url(${src})` }}
    >
      <div className="absolute inset-0 bg-ink/35" />
    </motion.div>
  );
}

/** A transparent effect sprite that pops behind a cinematic's focal art. */
export function FxSprite({
  src,
  className = "w-[min(80vw,520px)]",
  spin = false,
  reduced = false,
}: {
  src: string;
  className?: string;
  spin?: boolean;
  reduced?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <motion.img
      src={src}
      alt=""
      initial={reduced ? { opacity: 0 } : { scale: 0.4, opacity: 0, rotate: spin ? -40 : -6 }}
      animate={
        reduced
          ? { opacity: 0.85 }
          : { scale: [0.4, 1.12, 1], opacity: [0, 0.95, 0.88], rotate: spin ? [-40, 12, 0] : [-6, 2, 0] }
      }
      transition={reduced ? { duration: 0.2 } : { duration: 0.6, ease: "easeOut" }}
      className={`pointer-events-none absolute left-1/2 top-1/2 h-auto -translate-x-1/2 -translate-y-1/2 select-none ${className}`}
    />
  );
}

/** The big comic kaboom sprite, bursting outward behind an elimination. */
export function BlastSprite({ reduced = false }: { reduced?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <motion.img
      src={FX_SPRITES.explosion}
      alt=""
      initial={reduced ? { opacity: 0 } : { scale: 0.2, opacity: 0, rotate: -12 }}
      animate={reduced ? { opacity: 0.9 } : { scale: [0.2, 1.15, 1], opacity: [0, 1, 1], rotate: [-12, 4, 0] }}
      transition={reduced ? { duration: 0.2 } : { duration: 0.55, ease: "easeOut" }}
      className="pointer-events-none absolute left-1/2 top-1/2 h-[70vh] w-auto -translate-x-1/2 -translate-y-1/2 select-none"
    />
  );
}

/** A face-down card flying between the opponents row and your hand (a steal/favor). */
export function TransferCard({ toMe }: { toMe: boolean }) {
  return (
    <motion.div
      initial={{ y: toMe ? "-34vh" : "34vh", x: toMe ? "9vw" : "-9vw", rotate: toMe ? -14 : 14, opacity: 0, scale: 0.8 }}
      animate={{
        y: toMe ? "36vh" : "-36vh",
        x: 0,
        rotate: toMe ? [-14, 0, 8] : [14, 0, -8],
        opacity: [0, 1, 1, 0],
        scale: [0.8, 1, 1, 0.9],
      }}
      transition={{ duration: 1.1, ease: "easeInOut", times: [0, 0.2, 0.8, 1] }}
      className="pointer-events-none absolute left-1/2 top-1/2 -ml-[52px] -mt-[75px] h-[150px] w-[104px] overflow-hidden rounded-xl border-[3px] border-ink cartoon-shadow"
    >
      <Image src={CARD_BACK_SRC} alt="" fill sizes="110px" className="scale-105 object-cover" />
    </motion.div>
  );
}

export function FloatingText({
  text,
  className = "text-ekyellow",
  size = "text-6xl",
}: {
  text: string;
  className?: string;
  size?: string;
}) {
  return (
    <motion.div
      initial={{ scale: 0.4, opacity: 0, y: 30 }}
      animate={{ scale: [0.4, 1.15, 1], opacity: [0, 1, 1, 0], y: [30, 0, -8, -40] }}
      transition={{ duration: 1.6, times: [0, 0.2, 0.7, 1], ease: "easeOut" }}
      className={`pointer-events-none select-none font-display font-black uppercase tracking-tight drop-shadow-[0_4px_0_rgba(37,37,37,0.6)] ${size} ${className}`}
      style={{ WebkitTextStroke: "2px #252525" }}
    >
      {text}
    </motion.div>
  );
}

/** Comic-book starburst that pops and fades. */
export function ImpactBurst({ color = "#FFC93C", size = 360 }: { color?: string; size?: number }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      initial={{ scale: 0, rotate: -20, opacity: 0.95 }}
      animate={{ scale: [0, 1.1, 1.25], rotate: [-20, 0, 8], opacity: [0.95, 0.9, 0] }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className="pointer-events-none absolute"
    >
      <polygon
        points="50,2 60,32 92,30 66,50 80,80 50,62 20,80 34,50 8,30 40,32"
        fill={color}
        stroke="#252525"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
}

export function RedFlash() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 0.55, 0] }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="pointer-events-none fixed inset-0 bg-ekred"
    />
  );
}

export function Vignette({ color = "rgba(0,0,0,0.65)" }: { color?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="pointer-events-none fixed inset-0"
      style={{ background: `radial-gradient(circle at center, transparent 30%, ${color} 100%)` }}
    />
  );
}

export function MagicCircle({ color = "#6BCB77", size = 300 }: { color?: string; size?: number }) {
  return (
    <motion.div
      initial={{ scale: 0.3, opacity: 0, rotate: 0 }}
      animate={{ scale: [0.3, 1, 1.1], opacity: [0, 1, 0], rotate: 180 }}
      transition={{ duration: 1.8, ease: "easeInOut" }}
      className="pointer-events-none absolute rounded-full"
      style={{ width: size, height: size, border: `6px solid ${color}`, boxShadow: `0 0 40px ${color}` }}
    >
      <div className="absolute inset-4 rounded-full" style={{ border: `3px dashed ${color}` }} />
    </motion.div>
  );
}

export function Sparkles({ count = 14, color = "#FFD93D" }: { count?: number; color?: string }) {
  const bits = Array.from({ length: count });
  return (
    <div className="pointer-events-none absolute inset-0">
      {bits.map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 90 + (i % 3) * 40;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: [0, 1, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 1.1, delay: (i % 5) * 0.04, ease: "easeOut" }}
            className="absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-full"
            style={{ background: color, boxShadow: `0 0 8px ${color}` }}
          />
        );
      })}
    </div>
  );
}

export function Confetti({ count = 60 }: { count?: number }) {
  const colors = ["#FF6B6B", "#FFD93D", "#6BCB77", "#4D96FF", "#C780FA", "#FF9F45"];
  const bits = Array.from({ length: count });
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {bits.map((_, i) => {
        const left = (i / count) * 100;
        const delay = (i % 10) * 0.06;
        const color = colors[i % colors.length];
        return (
          <motion.span
            key={i}
            initial={{ x: `${left}vw`, y: -40, rotate: 0, opacity: 1 }}
            animate={{ y: "110vh", rotate: 540, opacity: [1, 1, 0.8] }}
            transition={{ duration: 2.6 + (i % 5) * 0.3, delay, ease: "easeIn" }}
            className="absolute top-0 h-3 w-2"
            style={{ background: color, left: 0 }}
          />
        );
      })}
    </div>
  );
}

/** Spinning vortex of card backs, used for the shuffle cinematic. */
export function ShuffleVortex() {
  const cards = Array.from({ length: 8 });
  return (
    <div className="pointer-events-none absolute">
      {cards.map((_, i) => {
        const angle = (i / cards.length) * 360;
        return (
          <motion.div
            key={i}
            initial={{ rotate: angle, x: 0, y: 0, opacity: 0 }}
            animate={{ rotate: angle + 720, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            className="absolute h-24 w-16 -translate-x-1/2 -translate-y-1/2 rounded-lg border-[3px] border-ink bg-ekpurple/80"
            style={{ transformOrigin: "50% 120px" }}
          />
        );
      })}
    </div>
  );
}
