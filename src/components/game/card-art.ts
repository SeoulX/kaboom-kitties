// Card artwork metadata. Illustrations are original, whimsical cartoon assets
// authored for this project (served from /public/cards). Not derived from any
// proprietary Exploding Kittens assets.
import { CardType } from "@/lib/game-engine/types";

export interface CardVisual {
  /** Display name as printed on the illustration. */
  name: string;
  /** Served image path for the full card front. */
  img: string;
  /** Accent color (matches the card art) for banners, chips and glows. */
  accent: string;
}

export const CARD_BACK_SRC = "/cards/back.jpg";

export const CARD_VISUALS: Record<CardType, CardVisual> = {
  EXPLODING_KITTEN: { name: "Exploding Creature", img: "/cards/exploding-kitten.jpg", accent: "#E94B3C" },
  DEFUSE:           { name: "Defuse",             img: "/cards/defuse.jpg",           accent: "#79A96B" },
  ATTACK:           { name: "Attack",             img: "/cards/attack.jpg",           accent: "#F28C38" },
  SKIP:             { name: "Skip",               img: "/cards/skip.jpg",             accent: "#318BC4" },
  FAVOR:            { name: "Favor",              img: "/cards/favor.jpg",            accent: "#E84A91" },
  SHUFFLE:          { name: "Shuffle",            img: "/cards/shuffle.jpg",          accent: "#9A7B52" },
  SEE_THE_FUTURE:   { name: "See the Future",     img: "/cards/see-the-future.jpg",   accent: "#8264B5" },
  NOPE:             { name: "Nope",               img: "/cards/nope.jpg",             accent: "#E94B3C" },
  // Cat cards (6 collectible designs, 4 of each in the deck).
  CAT_COOL:   { name: "Cool Cat",   img: "/cards/cat-cool.jpg",   accent: "#318BC4" },
  CAT_HUNGRY: { name: "Hungry Cat", img: "/cards/cat-hungry.jpg", accent: "#F28C38" },
  CAT_SLEEPY: { name: "Sleepy Cat", img: "/cards/cat-sleepy.jpg", accent: "#8264B5" },
  CAT_ALIEN:  { name: "Alien Cat",  img: "/cards/cat-alien.jpg",  accent: "#79A96B" },
  CAT_PIRATE: { name: "Pirate Cat", img: "/cards/cat-pirate.jpg", accent: "#9A7B52" },
  CAT_WIZARD: { name: "Wizard Cat", img: "/cards/cat-wizard.jpg", accent: "#8264B5" },
};

/** Scene backgrounds (original cartoon art) for menus and the game table. */
export const SCENES = {
  gameRoom: "/scenes/game-room.jpg",
  village: "/scenes/village.jpg",
  nightSky: "/scenes/night-sky.jpg",
} as const;
