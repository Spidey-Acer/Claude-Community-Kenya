/**
 * Card and Chip (UI redesign): the one card on the public site. A solid tone
 * fill, a 24px radius and a same-hue edge, from `.cck-card` in globals.css.
 * Chip is the standard tinted pill and picks up the tone of the card it sits in.
 */

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { toneClass, type Tone } from "@/lib/tones";

export function Card({
  children,
  className,
  as: As = "div",
  tone = "paper",
  hover,
  dense,
  flush,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "li" | "section";
  tone?: Tone;
  hover?: boolean;
  dense?: boolean;
  flush?: boolean;
  "aria-labelledby"?: string;
}) {
  return (
    <As
      className={cn("cck-card", toneClass(tone), hover && "cck-card-hover", dense && "cck-card-dense", flush && "cck-card-flush", className)}
      {...rest}
    >
      {children}
    </As>
  );
}

export function Chip({ children, className, tone = "sand" }: { children: ReactNode; className?: string; tone?: "sand" | "clay" | "ink" | "outline" }) {
  const t = {
    sand: "",
    clay: "!bg-clay !text-[var(--t-bg,var(--paper-card))]",
    ink: "!bg-ink !text-[var(--t-bg,var(--paper-card))]",
    outline: "!bg-transparent ring-1 ring-inset ring-sand-2",
  }[tone];
  return <span className={cn("cck-pill", t, className)}>{children}</span>;
}
