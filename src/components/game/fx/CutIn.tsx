"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import type { StaticImageData } from "next/image";

/**
 * A Yu-Gi-Oh-style character "cut-in": a mascot portrait slams in from the side
 * with a title banner and catchphrase, driven by a GSAP timeline. Pointer-events
 * none; it sits inside the FxStage cinematic layer and cleans its timeline up.
 */
export function CutIn({
  img,
  title,
  subtitle,
  color,
  from = "left",
  reduced = false,
}: {
  img: string | StaticImageData;
  title: string;
  subtitle?: string;
  color: string;
  from?: "left" | "right";
  reduced?: boolean;
}) {
  const portrait = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const streaks = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    const dir = from === "left" ? -1 : 1;
    const tl = gsap.timeline();
    tl.set(portrait.current, { xPercent: dir * 150, rotate: dir * -10, opacity: 0 })
      .set(banner.current, { scaleX: 0, opacity: 0 })
      .set(flash.current, { opacity: 0 })
      .set(streaks.current, { opacity: 0, xPercent: dir * 30 })
      .to(flash.current, { opacity: 0.7, duration: 0.08 })
      .to(streaks.current, { opacity: 1, xPercent: 0, duration: 0.25, ease: "power2.out" }, 0)
      .to(flash.current, { opacity: 0, duration: 0.3 }, ">-0.08")
      .to(
        portrait.current,
        { xPercent: 0, rotate: 0, opacity: 1, duration: 0.4, ease: "back.out(1.7)" },
        0.04,
      )
      .to(banner.current, { scaleX: 1, opacity: 1, duration: 0.3, ease: "power3.out" }, 0.2)
      .to({}, { duration: 0.85 })
      .to([portrait.current, banner.current, streaks.current], {
        opacity: 0,
        xPercent: dir * 50,
        duration: 0.3,
        ease: "power2.in",
      });
    return () => {
      tl.kill();
    };
  }, [from, reduced]);

  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
      <div ref={flash} className="absolute inset-0" style={{ background: color }} />
      {/* Speed streaks behind the portrait. */}
      <div
        ref={streaks}
        className="absolute inset-y-0 left-0 right-0"
        style={{
          background: `repeating-linear-gradient(${from === "left" ? "100deg" : "80deg"}, ${color}00 0 14px, ${color}55 14px 18px)`,
          mixBlendMode: "multiply",
        }}
      />
      <div className={`relative flex items-center ${from === "right" ? "flex-row-reverse" : ""}`}>
        <div
          ref={portrait}
          className="relative h-[32vh] w-[23vh] overflow-hidden rounded-2xl border-4 border-ink cartoon-shadow sm:h-[46vh] sm:w-[32vh] sm:rounded-3xl sm:border-[5px]"
          style={{ background: color }}
        >
          <Image src={img} alt="" fill sizes="340px" className="scale-110 object-cover" />
        </div>
        <div
          ref={banner}
          className={`${from === "right" ? "origin-right -mr-4 rounded-l-2xl border-r-0 sm:-mr-6" : "origin-left -ml-4 rounded-r-2xl border-l-0 sm:-ml-6"} border-4 border-ink bg-ivory px-4 py-3 sm:border-[5px] sm:px-7 sm:py-4`}
        >
          <p
            className="font-display text-3xl font-black uppercase leading-none sm:text-5xl"
            style={{ color, WebkitTextStroke: "1.5px #252525" }}
          >
            {title}
          </p>
          {subtitle ? (
            <p className="mt-1.5 font-display text-sm font-bold text-ink sm:mt-2 sm:text-lg">{subtitle}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
