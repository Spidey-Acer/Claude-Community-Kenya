import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/redesign/lib/format";

type Variant = "primary" | "secondary" | "ghost" | "ghostDark" | "dark" | "light";
type Size = "md" | "lg" | "sm";

const base =
  "group inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.005em] transition-[transform,background-color,box-shadow,color] duration-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-3";
const variants: Record<Variant, string> = {
  primary: "bg-clay text-[var(--t-bg,var(--paper-card))] shadow-[0_10px_24px_-12px_rgba(168,78,45,0.8)] hover:bg-clay-dark hover:shadow-[0_14px_30px_-12px_rgba(143,64,35,0.85)]",
  secondary: "border-[1.5px] border-ink/80 text-ink hover:bg-ink hover:text-[var(--t-bg,var(--paper-card))]",
  ghost: "text-clay hover:bg-clay/8 underline-offset-4",
  ghostDark: "text-on-dark hover:bg-white/5 hover:text-clay-light",
  dark: "bg-ink text-[var(--t-bg,var(--paper-card))] hover:opacity-90",
  light: "bg-[#faf9f5] text-[#141413] hover:bg-white shadow-[var(--shadow-card)]",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-7 text-base",
};

export function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  arrow,
  external,
  className,
}: { href: string; children: ReactNode; variant?: Variant; size?: Size; arrow?: boolean; external?: boolean; className?: string }) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
        {arrow && <Arrow />}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
      {arrow && <Arrow />}
    </Link>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </button>
  );
}
