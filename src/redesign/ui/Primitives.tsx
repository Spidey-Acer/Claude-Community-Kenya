import type { ReactNode } from "react";
import { cn } from "@/redesign/lib/format";
import { toneClass, type Tone } from "@/redesign/lib/tones";

export function Eyebrow({ children, className, tone = "clay" }: { children: ReactNode; className?: string; tone?: "clay" | "light" | "muted" }) {
  const color = tone === "light" ? "text-clay-light" : tone === "muted" ? "text-ink-muted" : "text-clay";
  return (
    <p className={cn("flex items-center gap-2.5 font-body text-[11.5px] font-medium uppercase tracking-[0.22em]", color, className)}>
      <span aria-hidden="true" className="inline-flex gap-[3px]">
        <span className="size-[5px] rounded-full bg-current" />
        <span className="size-[5px] rounded-full bg-current opacity-60" />
        <span className="size-[5px] rounded-full bg-current opacity-30" />
      </span>
      {children}
    </p>
  );
}

export function Container({ children, className, size = "xl" }: { children: ReactNode; className?: string; size?: "md" | "lg" | "xl" }) {
  const w = size === "md" ? "max-w-3xl" : size === "lg" ? "max-w-5xl" : "max-w-7xl";
  return <div className={cn("mx-auto w-full px-5 sm:px-8", w, className)}>{children}</div>;
}

export function SectionHeader({
  eyebrow,
  title,
  lead,
  align = "left",
  className,
  action,
  tone = "light",
}: { eyebrow?: string; title: ReactNode; lead?: ReactNode; align?: "left" | "center"; className?: string; action?: ReactNode; tone?: "light" | "dark" }) {
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", align === "center" && "items-center text-center md:flex-col md:items-center", className)}>
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <Eyebrow tone={tone === "dark" ? "light" : "clay"} className={align === "center" ? "justify-center" : ""}>{eyebrow}</Eyebrow>}
        <h2 className={cn("mt-4 text-[2.25rem] leading-[1.05] sm:text-5xl", tone === "dark" ? "text-on-dark" : "text-ink")}>{title}</h2>
        {lead && <p className={cn("mt-4 text-lg leading-relaxed", tone === "dark" ? "text-on-dark-soft" : "text-ink-soft")}>{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export function Chip({ children, className, tone = "sand" }: { children: ReactNode; className?: string; tone?: "sand" | "clay" | "ink" | "outline" }) {
  // Round 13: one pill style. "sand" is the standard tinted pill; the others keep their emphasis.
  const t = {
    sand: "",
    clay: "!bg-clay !text-[var(--t-bg,var(--paper-card))]",
    ink: "!bg-ink !text-[var(--t-bg,var(--paper-card))]",
    outline: "!bg-transparent ring-1 ring-inset ring-sand-2",
  }[tone];
  return <span className={cn("cck-pill", t, className)}>{children}</span>;
}

/** The site card. Solid tone fill, 20px radius, same-hue edge at 3:1. See .cck-card in globals.css. */
export function Card({
  children,
  className,
  as: As = "div",
  tone = "paper",
  hover,
  dense,
  flush,
}: { children: ReactNode; className?: string; as?: "div" | "article" | "li" | "section"; tone?: Tone; hover?: boolean; dense?: boolean; flush?: boolean }) {
  return <As className={cn("cck-card", toneClass(tone), hover && "cck-card-hover", dense && "cck-card-dense", flush && "cck-card-flush", className)}>{children}</As>;
}

/** Big serif numerals and short labels. */
export function Stat({ value, label, tone = "light" }: { value: string; label: string; tone?: "light" | "dark" }) {
  return (
    <div>
      <p className={cn("font-serif text-5xl leading-none tracking-tight sm:text-6xl", tone === "dark" ? "text-on-dark" : "text-ink")}>{value}</p>
      <p className={cn("mt-2 font-body text-[11px] uppercase tracking-[0.2em]", tone === "dark" ? "text-on-dark-muted" : "text-ink-muted")}>{label}</p>
    </div>
  );
}
