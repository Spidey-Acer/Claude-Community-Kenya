"use client";

/**
 * Accessible error modal, built on the shadcn Alert Dialog pattern (Radix UI, MIT).
 * - Focus is trapped inside while open and returns to the trigger on close.
 * - Escape closes it. It is labelled by its title and described by its message.
 * - Focus starts on the primary action, so Enter retries.
 * - Copy comes from src/lib/errors.ts. Never pass raw technical text.
 */
import { ClaudeThinking } from "@/redesign/ui/ClaudeThinking";
import Link from "next/link";
import { useRef } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import type { FriendlyError } from "@/redesign/lib/errors";
import { BeadRing } from "@/redesign/patterns/Patterns";
import { cn } from "@/redesign/lib/format";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";

export interface ErrorModalProps {
  error: FriendlyError | null;
  open: boolean;
  onClose: () => void;
  onPrimary?: () => void;
  onSecondary?: () => void;
  busy?: boolean;
  /** Field-level messages for validation errors */
  details?: string[];
}

function Icon({ kind }: { kind: FriendlyError["kind"] }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "offline":
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19.5" r="1" fill="currentColor" /><path d="M3 3l18 18" /></svg>);
    case "rate-limited":
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></svg>);
    case "session-expired":
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>);
    case "validation":
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><path d="M9 11l3 3 8-8" /><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" /></svg>);
    case "not-found":
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M9 9l4 4M13 9l-4 4" /></svg>);
    default:
      return (<svg viewBox="0 0 24 24" className="size-7" aria-hidden="true" {...common}><path d="M12 3l9.5 17h-19Z" /><path d="M12 10v4" /><circle cx="12" cy="17" r="0.9" fill="currentColor" /></svg>);
  }
}

function readableDetail(text: string) {
  if (text.length > 180) return false;
  return !/prisma|turbopack|node_modules|invocation|digest:|syntaxerror|typeerror|__TURBOPACK__/i.test(text);
}

const secondaryCls =
  "inline-flex h-11 items-center justify-center rounded-full border-[1.5px] border-ink/70 px-5 text-[15px] font-semibold text-ink hover:bg-ink hover:text-paper-card";

export function ErrorModal({ error: e, open, onClose, onPrimary, onSecondary, busy, details }: ErrorModalProps) {
  useScrollLock(open && !!e);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const readable = details?.filter(readableDetail);
  return (
    <AlertDialog.Root open={open && !!e} onOpenChange={(o) => { if (!o) onClose(); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="animate-fade fixed inset-0 z-[400] bg-night/55 backdrop-blur-[3px]" />
        <AlertDialog.Content
          onOpenAutoFocus={(ev) => { ev.preventDefault(); primaryRef.current?.focus(); }}
          data-lenis-prevent
          className="animate-rise fixed left-1/2 top-1/2 z-[401] max-h-[92dvh] overscroll-contain w-[min(92vw,34rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.75rem] text-ink focus:outline-none"
        >
          {e && (
            <div className="relative overflow-hidden rounded-[1.75rem] border border-sand-2 bg-paper-card shadow-[0_40px_80px_-30px_rgba(35,32,27,0.55)]">
              <div aria-hidden="true" className="kanga-strip" />
              <BeadRing size={260} className="pointer-events-none absolute -right-20 -top-10 opacity-[0.12]" />
              <div className="relative px-6 pb-6 pt-7 sm:px-8 sm:pb-8">
                <div className="flex items-start gap-4 pr-8">
                  <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", e.kind === "validation" ? "bg-sand text-clay-dark" : "bg-clay text-paper-card")}>
                    <Icon kind={e.kind} />
                  </span>
                  <div className="min-w-0 pt-1">
                    <p className="font-body text-[11px] uppercase tracking-[0.24em] text-clay">{e.kicker}</p>
                    <AlertDialog.Title className="mt-1.5 font-serif text-[1.75rem] leading-tight text-ink">{e.title}</AlertDialog.Title>
                  </div>
                </div>
                <AlertDialog.Description className="mt-5 text-[15.5px] leading-relaxed text-ink-soft">{e.message}</AlertDialog.Description>
                {readable && readable.length > 0 && (
                  <ul className="mt-4 space-y-1.5 rounded-xl bg-paper-alt px-4 py-3 text-sm text-ink">
                    {readable.map((d) => (
                      <li key={d} className="flex gap-2"><span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-clay" />{d}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-5 rounded-2xl border border-sand-2 bg-paper px-4 py-3.5">
                  <p className="font-body text-[10.5px] uppercase tracking-[0.2em] text-ink-muted">What to do next</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink">{e.next}</p>
                </div>
                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  {e.secondary &&
                    (e.secondary.href ? (
                      <Link href={e.secondary.href} onClick={onClose} className={secondaryCls}>{e.secondary.label}</Link>
                    ) : (
                      <AlertDialog.Cancel className={secondaryCls} onClick={(ev) => { if (onSecondary) { ev.preventDefault(); onSecondary(); } }}>
                        {e.secondary.label}
                      </AlertDialog.Cancel>
                    ))}
                  <button
                    ref={primaryRef}
                    type="button"
                    disabled={busy}
                    onClick={onPrimary ?? onClose}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-clay px-6 text-[15px] font-semibold text-paper-card shadow-[0_10px_24px_-12px_rgba(168,78,45,0.8)] hover:bg-clay-dark disabled:opacity-70"
                  >
                    {busy ? <ClaudeThinking label="Trying again..." tone="inherit" /> : e.primary}
                  </button>
                </div>
              </div>
              <AlertDialog.Cancel aria-label="Close this message" className="absolute right-3 top-7 grid size-9 place-items-center rounded-full text-ink-muted hover:bg-sand hover:text-ink">
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 5l10 10M15 5L5 15" /></svg>
              </AlertDialog.Cancel>
            </div>
          )}
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
