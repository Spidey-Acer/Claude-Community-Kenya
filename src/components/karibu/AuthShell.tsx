/**
 * Shared frame for the sign-in family of pages (login, signup, forgot/reset
 * password, verify email). One column, at most 420px wide and centred from `sm`,
 * 24px of top padding. The form goes in `children`; `footer` is the line under
 * it, such as "New here? Create an account". `mascot` puts the small Clawd
 * above the heading. Server component.
 */

import type { ReactNode } from "react";
import { Clawd, H1, LEAD } from "@/components/karibu/kit";

interface AuthShellProps {
  heading: string;
  lead?: ReactNode;
  mascot?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ heading, lead, mascot = false, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto w-full max-w-[420px] px-5 pb-10 pt-6 sm:px-0">
      <header className="flex flex-col items-start gap-2">
        {mascot && <Clawd size="sm" />}
        <h1 className={H1}>{heading}</h1>
        {lead && <p className={LEAD}>{lead}</p>}
      </header>
      <div className="mt-5">{children}</div>
      {footer && (
        <p className="mt-5 text-center font-inter text-small text-ink-soft">{footer}</p>
      )}
    </div>
  );
}
