"use client";

import Image from "next/image";
import { CardType } from "@/lib/game-engine/types";
import { CARD_VISUALS, CARD_BACK_SRC } from "./card-art";

const SIZES = {
  sm: "w-[76px] h-[110px] rounded-lg",
  md: "w-[104px] h-[150px] rounded-xl",
  lg: "w-[150px] h-[216px] rounded-2xl",
  // Viewport-sized: roughly a quarter of the screen height, aspect kept.
  xl: "h-[26vh] aspect-[150/216] rounded-2xl",
} as const;

export interface PlayingCardProps {
  type?: CardType;
  faceDown?: boolean;
  selected?: boolean;
  disabled?: boolean;
  size?: keyof typeof SIZES;
  onClick?: () => void;
  priority?: boolean;
  className?: string;
}

/** Shared frame: thick charcoal outline + offset cartoon shadow. */
const FRAME =
  "relative shrink-0 overflow-hidden border-[3px] border-ink bg-ivory " +
  "shadow-[3px_4px_0_rgba(37,37,37,0.22)]";

export function PlayingCard({
  type,
  faceDown,
  selected,
  disabled,
  size = "md",
  onClick,
  priority,
  className = "",
}: PlayingCardProps) {
  if (faceDown || !type) {
    return (
      <div className={`${SIZES[size]} ${FRAME} ${className}`}>
        <Image
          src={CARD_BACK_SRC}
          alt="Card back"
          fill
          sizes="150px"
          className="scale-[1.04] object-cover"
          priority={priority}
        />
      </div>
    );
  }

  const v = CARD_VISUALS[type];
  const interactive = Boolean(onClick) && !disabled;

  const inner = (
    <Image
      src={v.img}
      alt={v.name}
      fill
      sizes="150px"
      className="scale-[1.04] object-cover"
      priority={priority}
    />
  );

  const shared = `${SIZES[size]} ${FRAME} block
    ${selected ? "-translate-y-3 ring-4 ring-ekyellow ring-offset-2 ring-offset-cream" : ""}
    ${disabled ? "opacity-55 saturate-[.6]" : ""}
    ${className}`;

  // Non-interactive cards are plain divs (no stray focus ring, no button semantics).
  if (!interactive) {
    return (
      <div className={shared} title={v.name}>
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={v.name}
      className={`${shared} cursor-pointer transition-transform duration-150 hover:-translate-y-2 hover:rotate-[-1deg]`}
    >
      {inner}
    </button>
  );
}
