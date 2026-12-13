import type { ReactNode } from "react";
import { cn } from "@/redesign/lib/format";

/** UIStacks card: 12px radius, surface fill, the kit's ring shadow. */
export function Panel({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div"; "aria-labelledby"?: string; id?: string }) {
  return <As {...rest} className={cn("overflow-hidden rounded-[12px] bg-surface text-fg shadow-[var(--shadow-card)]", className)}>{children}</As>;
}

export function PanelHead({ id, title, children, className }: { id: string; title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-12 items-center justify-between gap-3 border-b border-[var(--border)] px-5", className)}>
      <h2 id={id} className="text-sm font-medium leading-5 text-fg">{title}</h2>
      {children && <div className="flex items-center gap-1.5">{children}</div>}
    </div>
  );
}

/** Pill badge. tone "strong" is the inverse fill. */
export function Badge({ children, tone = "muted", className }: { children: ReactNode; tone?: "muted" | "outline" | "strong"; className?: string }) {
  return (
    <span className={cn(
      "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium leading-4",
      tone === "muted" && "bg-subtle text-fg-muted",
      tone === "outline" && "bg-surface text-fg-muted shadow-[var(--shadow-control)]",
      tone === "strong" && "bg-[image:var(--grad-primary)] text-[var(--inverse-fg)] shadow-[var(--shadow-btn-primary)]",
      className,
    )}>{children}</span>
  );
}

export const btn = {
  base: "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
  quiet: "border border-[var(--dash-line)] bg-[var(--dash-surface)] text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink",
  strong: "bg-ink text-paper hover:opacity-90",
  ghost: "text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink",
};
