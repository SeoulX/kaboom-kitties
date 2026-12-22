"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Bomb, Users, Zap, Bot, ShieldCheck } from "lucide-react";
import { PlayingCard } from "@/components/game/PlayingCard";
import { PlayPanel } from "@/components/PlayPanel";
import { AuthButton } from "@/components/AuthButton";
import { CARD_VISUALS, SCENES } from "@/components/game/card-art";
import { CARD_META } from "@/lib/game-engine/cards";
import { CardType } from "@/lib/game-engine/types";

const HERO_FAN: CardType[] = ["ATTACK", "DEFUSE", "EXPLODING_KITTEN", "SEE_THE_FUTURE"];

const SHOWCASE: CardType[] = [
  "EXPLODING_KITTEN",
  "DEFUSE",
  "ATTACK",
  "SKIP",
  "FAVOR",
  "SHUFFLE",
  "SEE_THE_FUTURE",
  "NOPE",
];

const CAT_GALLERY = [
  { name: "Cool Cat", img: "/cards/cat-cool.jpg" },
  { name: "Hungry Cat", img: "/cards/cat-hungry.jpg" },
  { name: "Sleepy Cat", img: "/cards/cat-sleepy.jpg" },
  { name: "Alien Cat", img: "/cards/cat-alien.jpg" },
  { name: "Pirate Cat", img: "/cards/cat-pirate.jpg" },
  { name: "Wizard Cat", img: "/cards/cat-wizard.jpg" },
];

const MODES = [
  {
    icon: Users,
    title: "Private Room",
    body: "Spin up a room, share a 6-character code or link, and play with friends from anywhere.",
    color: "text-ekpurple",
  },
  {
    icon: Zap,
    title: "Quick Match",
    body: "Jump into matchmaking and get dropped into a lobby with compatible settings.",
    color: "text-ekblue",
  },
  {
    icon: Bot,
    title: "Play vs Bots",
    body: "Practice against Easy, Normal, or Hard AI that bluffs, blocks, and hoards defuses.",
    color: "text-ekorange",
  },
];

function Btn({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <a
      href={href}
      className={`inline-flex items-center justify-center rounded-2xl border-[3px] border-ink px-7 py-3 font-display text-lg font-bold shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_rgba(37,37,37,0.3)] ${
        primary ? "bg-ekyellow text-ink" : "bg-ivory text-ink hover:bg-surface"
      }`}
    >
      {children}
    </a>
  );
}

export default function Home() {
  return (
    <main className="flex-1">
      {/* Nav */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-display text-xl font-bold">
          <Bomb className="text-ekred" /> Kaboom Kitties
        </div>
        <nav className="flex items-center gap-5 text-sm font-bold">
          <a href="#how-to-play" className="hidden hover:text-ekred sm:inline">How to play</a>
          <a href="#modes" className="hidden hover:text-ekred sm:inline">Modes</a>
          <AuthButton />
        </nav>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <Image src={SCENES.nightSky} alt="" fill priority sizes="100vw" className="object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-b from-cream/70 via-cream/85 to-cream" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-12 md:grid-cols-2 md:py-20">
          <div>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="font-display text-5xl font-bold leading-[1.05] md:text-6xl"
            >
              One deck. One wrong move.{" "}
              <span className="text-ekred">Total chaos.</span>
            </motion.h1>
            <p className="mt-5 max-w-md text-lg text-secondary">
              Gather your friends, play your cards, and try not to explode. A real-time, server-authoritative
              party card game you can play from different devices.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Btn href="#modes" primary>
                PLAY NOW
              </Btn>
              <Btn href="#how-to-play">HOW TO PLAY</Btn>
            </div>
            <p className="mt-4 text-sm text-muted">
              Online lobbies are being wired up. The full game engine is built and fully tested.
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex items-center justify-center"
          >
            <div className="flex -space-x-8">
              {HERO_FAN.map((t, i) => (
                <motion.div
                  key={t}
                  whileHover={{ y: -14, rotate: 0, zIndex: 10 }}
                  style={{ rotate: (i - 1.5) * 9 }}
                  className="origin-bottom"
                >
                  <PlayingCard type={t} size="lg" priority />
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Modes */}
      <section id="modes" className="paw-pattern mx-auto w-full max-w-6xl px-6 py-14">
        <h2 className="font-display text-3xl font-bold">Ways to play</h2>
        <div className="mt-6">
          <PlayPanel />
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {MODES.map((m) => (
            <div
              key={m.title}
              className="paper-grain rounded-3xl border-[3px] border-ink bg-ivory p-6 cartoon-shadow"
            >
              <m.icon className={`${m.color} h-9 w-9`} />
              <h3 className="mt-3 font-display text-xl font-bold">{m.title}</h3>
              <p className="mt-2 text-secondary">{m.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Play from anywhere — scene band */}
      <section className="mx-auto w-full max-w-6xl px-6 py-6">
        <div className="grid items-center gap-6 overflow-hidden rounded-3xl border-[3px] border-ink bg-surface cartoon-shadow md:grid-cols-2">
          <div className="relative aspect-[16/10] border-b-[3px] border-ink md:border-b-0 md:border-r-[3px]">
            <Image src={SCENES.gameRoom} alt="A cozy game room with a card table" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
          </div>
          <div className="p-7">
            <h2 className="font-display text-3xl font-bold">Pull up a chair</h2>
            <p className="mt-3 text-secondary">
              Same cozy table, every device. Deal into a private room with friends or a quick match with
              strangers, watch the pile shrink, and sweat every draw.
            </p>
          </div>
        </div>
      </section>

      {/* How to play */}
      <section id="how-to-play" className="mx-auto w-full max-w-6xl px-6 py-14">
        <h2 className="font-display text-3xl font-bold">How to play</h2>
        <p className="mt-3 max-w-2xl text-secondary">
          On your turn, play any number of cards, then{" "}
          <strong className="text-ink">draw one card to end your turn</strong>. If you draw an Exploding
          Creature and cannot play a Defuse, you are out. The last player standing wins.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {SHOWCASE.map((t) => (
            <div key={t} className="flex items-start gap-3">
              <PlayingCard type={t} size="sm" />
              <div className="min-w-0">
                <div className="font-display font-bold">{CARD_VISUALS[t].name}</div>
                <div className="text-sm text-secondary">{CARD_META[t].description}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Meet the cats */}
      <section className="mx-auto w-full max-w-6xl px-6 py-10">
        <h2 className="font-display text-3xl font-bold">Meet the cats</h2>
        <p className="mt-2 text-secondary">Collect a matching pair to swipe a card from another player.</p>
        <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-6">
          {CAT_GALLERY.map((c) => (
            <div key={c.name} className="text-center">
              <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border-[3px] border-ink bg-ivory cartoon-shadow">
                <Image src={c.img} alt={c.name} fill sizes="160px" className="scale-[1.05] object-cover" />
              </div>
              <div className="mt-2 text-sm font-bold">{c.name}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Fair play */}
      <section className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="paper-grain flex items-start gap-4 rounded-3xl border-[3px] border-ink bg-ivory p-6 cartoon-shadow">
          <ShieldCheck className="h-9 w-9 shrink-0 text-ekteal" />
          <div>
            <h3 className="font-display text-xl font-bold">Server-authoritative &amp; fair</h3>
            <p className="mt-1 text-secondary">
              The deck is shuffled and resolved on the server. Your hand, the draw pile, and See the Future
              peeks are never sent to other players. No peeking in dev tools.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto mt-6 w-full max-w-6xl px-6 py-10 text-center text-sm text-muted">
        <p>Kaboom Kitties · an original party card game · v0.1</p>
        <p className="mt-1">
          All artwork is original. Inspired by the tabletop genre; not affiliated with any existing brand.
        </p>
      </footer>
    </main>
  );
}
