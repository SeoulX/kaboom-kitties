// Central registry for the generated game art, so components reference assets by
// name rather than hard-coded paths. Paths are the real files under public/assets.

import type { CardType } from "@/lib/game-engine/types";

/** Full-body cat characters used for cinematic cut-in "summons". */
export const CHARACTERS = {
  cool: "/assets/characters/cool.png",
  hungry: "/assets/characters/hungry.png",
  sleepy: "/assets/characters/sleepy.png",
  alien: "/assets/characters/alien.png",
  pirate: "/assets/characters/pirate.png",
  wizard: "/assets/characters/wizard.png",
  bomb: "/assets/characters/bomb.png",
  hero: "/assets/characters/hero.png",
  ninja: "/assets/characters/ninja.png",
  king: "/assets/characters/king.png",
  robot: "/assets/characters/robot.png",
} as const;

/** Each playable cat type maps to its own full-body character. */
export const CAT_CHARACTER: Partial<Record<CardType, string>> = {
  CAT_COOL: CHARACTERS.cool,
  CAT_HUNGRY: CHARACTERS.hungry,
  CAT_SLEEPY: CHARACTERS.sleepy,
  CAT_ALIEN: CHARACTERS.alien,
  CAT_PIRATE: CHARACTERS.pirate,
  CAT_WIZARD: CHARACTERS.wizard,
};

export const BACKGROUNDS = {
  festive: "/assets/backgrounds/arena-festive.jpg",
  lobby: "/assets/backgrounds/lobby-room.jpg",
  dramatic: "/assets/backgrounds/arena-dramatic.jpg",
  versus: "/assets/backgrounds/arena-versus.jpg",
  grand: "/assets/backgrounds/arena-grand.jpg",
  elimination: "/assets/backgrounds/elimination.jpg",
} as const;

export const ANNOUNCEMENTS = {
  yourTurn: "/assets/announcements/your-turn.png",
  danger: "/assets/announcements/danger.png",
  exploding: "/assets/announcements/exploding.png",
  eliminated: "/assets/announcements/eliminated.png",
  doubleTurn: "/assets/announcements/double-turn.png",
  finalPlayer: "/assets/announcements/final-player.png",
  gameOver: "/assets/announcements/game-over.png",
  nope: "/assets/announcements/nope.png",
  skip: "/assets/announcements/skip.png",
  favor: "/assets/announcements/favor.png",
  shuffle: "/assets/announcements/shuffle.png",
  seeFuture: "/assets/announcements/see-the-future.png",
  defuse: "/assets/announcements/defuse.png",
} as const;

/** Transparent effect sprites sliced from the FX sheets. */
export const FX_SPRITES = {
  explosion: "/assets/fx/explosion.png",
  magicSwirl: "/assets/fx/magic-swirl.png",
  cardTornado: "/assets/fx/card-tornado.png",
  lightning: "/assets/fx/lightning.png",
  sparkleBurst: "/assets/fx/sparkle-burst.png",
  smokeCloud: "/assets/fx/smoke-cloud.png",
  planet: "/assets/fx/planet.png",
  powBurst: "/assets/fx/pow-burst.png",
  smokePuff: "/assets/fx/smoke-puff.png",
} as const;

/**
 * Raw sprite sheets kept for later slicing (announcements, expressions, and the
 * explosion / magic / particle / UI kits). Not yet wired into components.
 */
export const SHEETS = {
  announcements: "/assets/sheets/announcements.png",
  expressions: "/assets/sheets/expressions.png",
  fxExplosions: "/assets/sheets/fx-explosions.png",
  fxMagic: "/assets/sheets/fx-magic.png",
  fxParticles: "/assets/sheets/fx-particles.png",
  uiKit: "/assets/sheets/ui-kit.png",
  cutinsA: "/assets/sheets/cutins-a.png",
  cutinsB: "/assets/sheets/cutins-b.png",
} as const;
