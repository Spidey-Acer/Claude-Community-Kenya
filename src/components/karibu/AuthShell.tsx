/**
 * Shared frame for the sign-in family of pages (login, signup, forgot/reset
 * password, verify email). UI redesign: a split layout. On wide screens an ink
 * card with Claude, the community mascot, sits on the left and the form on the
 * right; on phones the mascot card shrinks to a strip above the form. The form
 * goes in `children`; `footer` is the line under it. Every page keeps its own
 * NextAuth logic; this frame is presentation only. Server component.
 */

import type { ReactNode } from "react";
import { Clawd, H1, LEAD } from "@/components/karibu/kit";

interface AuthShellProps {
  heading: string;
  lead?: ReactNode;
  /** Kept for the existing callers; the mascot card now shows on every auth page. */
  mascot?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ heading, lead, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-5 px-5 pb-12 pt-6 md:px-10 lg:min-h-[calc(100dvh-var(--spacing-header)-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-stretch lg:gap-10 lg:pt-10">
      <aside aria-label="About the community" className="cck-card tone-ink !gap-3 lg:justify-between lg:p-10">
        <Clawd size="md" className="lg:scale-150 lg:origin-top-left" />
        <div className="hidden space-y-3 lg:block">
          <p className="cck-card-title !text-[2.25rem]">Learn Claude with people near you.</p>
          <p className="cck-card-body max-w-[420px]">
            Free meetups, workshops and build days in Nairobi, Mombasa and Kisumu. Claude, our mascot, will keep you
            company while you sign in.
          </p>
        </div>
        <p className="cck-card-body lg:hidden">Claude, our mascot, says welcome.</p>
      </aside>
      <div className="flex w-full flex-col justify-center lg:py-6">
        <header className="flex flex-col items-start gap-2">
          <h1 className={H1}>{heading}</h1>
          {lead && <p className={LEAD}>{lead}</p>}
        </header>
        <div className="mt-5">{children}</div>
        {footer && <p className="mt-5 text-center font-inter text-small text-ink-soft">{footer}</p>}
      </div>
    </div>
  );
}
