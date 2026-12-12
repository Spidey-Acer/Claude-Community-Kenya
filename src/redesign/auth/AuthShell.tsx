import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/redesign/layout/Logo";
import { ThemeToggle } from "@/redesign/layout/ThemeToggle";
import { AuthStage } from "./stage/AuthStage";

/**
 * Split auth layout (rounds 9 and 11): a rounded card on a soft field, the form on the left, and a clay
 * panel on the right with a living dune scene and Claude, who watches the email caret, covers its eyes
 * for the password, peeks when it is shown, hops on success and shakes on an error.
 * On small screens a short clay band with a compact Claude sits above the form instead.
 */
export function AuthShell({
  title,
  lead,
  children,
  panelTitle = "Build with Claude in Nairobi, Kisumu and Mombasa.",
  panelLead = "Sign in to see upcoming events, your Impact Lab team and what the community has shipped.",
  switcher,
  hideThemeToggle = false,
}: {
  title: ReactNode;
  lead: ReactNode;
  children: ReactNode;
  panelTitle?: string;
  panelLead?: string;
  switcher?: ReactNode;
  /** Admin sign-in stays dark and does not offer the site theme switch. */
  hideThemeToggle?: boolean;
}) {
  return (
    <section data-auth-root className="flex min-h-dvh items-stretch bg-paper-alt p-3 sm:p-5 lg:p-6">
      <div className="mx-auto flex w-full max-w-[1280px] overflow-hidden rounded-[28px] bg-paper-card shadow-[0_24px_60px_-28px_rgba(35,32,27,0.35)] ring-1 ring-sand-2">
        <div className="relative flex min-h-[calc(100dvh-1.5rem)] w-full flex-col px-6 py-7 sm:min-h-[calc(100dvh-2.5rem)] sm:px-10 sm:py-8 lg:min-h-[calc(100dvh-3rem)] lg:w-1/2 lg:px-14 lg:py-9">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" aria-label="Claude Community Kenya, home" className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-clay">
              <Wordmark />
            </Link>
            {hideThemeToggle ? <span className="size-10" aria-hidden="true" /> : <ThemeToggle />}
          </div>

          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-8 lg:py-10">
            {/* Phones: a short clay band above the form, so Claude still watches, covers and peeks. */}
            <div className="relative mb-7 h-[150px] overflow-hidden rounded-[18px] lg:hidden">
              <AuthStage compact />
            </div>
            <h1 className="font-[family-name:var(--font-family-poster)] text-[2.6rem] font-medium leading-[0.98] tracking-[-0.045em] text-ink sm:text-[3.4rem]">
              {title}
            </h1>
            <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-ink-muted">{lead}</p>
            <div className="mt-8">{children}</div>
            {switcher && <p className="mt-7 text-sm text-ink-muted">{switcher}</p>}
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 text-[12px] text-ink-muted sm:text-[13px]">
            <p>Copyright © 2026 Claude Community Kenya.</p>
            <Link href="/account/data" className="shrink-0 hover:text-ink hover:underline hover:underline-offset-4">
              Your data
            </Link>
          </div>
        </div>

        <div className="hidden p-3 pl-0 lg:flex lg:w-1/2">
          <div className="relative isolate flex w-full flex-col overflow-hidden rounded-[22px] bg-[#a84e2d] px-12 pb-12 pt-16 text-[#fbf7f0]">
            <AuthStage />
            <h2 className="relative max-w-[22ch] text-[#fbf7f0] [text-shadow:0_1px_18px_rgba(35,32,27,0.25)] font-[family-name:var(--font-family-poster)] text-[2.35rem] font-medium leading-[1.08] tracking-[-0.035em] xl:text-[2.65rem]">
              {panelTitle}
            </h2>
            <p className="relative mt-5 max-w-[36ch] text-[15px] leading-relaxed text-[#fbf7f0]/90">{panelLead}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
