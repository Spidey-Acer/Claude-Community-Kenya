/** The one next step, on the clay band so it is the first thing seen. */
import Link from "next/link";
import { BTN_ON_BAND } from "@/components/karibu/kit/tokens";
import type { NextStep, StepAction } from "@/lib/member/next-step";
import { CARD_PATH } from "@/lib/member/guest-view";
import { deadlineLabel } from "./dates";

const QUIET =
  "inline-flex min-h-ctl items-center justify-center rounded-card border border-on-band/50 px-5 font-inter text-body font-semibold text-on-band transition-colors hover:border-on-band hover:bg-on-band/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-band";

function Action({ action, className }: { action: StepAction; className: string }) {
  // The card page needs a full document load: its content policy and the
  // analytics switch-off apply to the document, not to a client-side move.
  if (action.href === CARD_PATH) return <a href={action.href} className={className}>{action.label}</a>;
  return action.external ? (
    <a href={action.href} target="_blank" rel="noopener noreferrer" className={className}>{action.label}</a>
  ) : (
    <Link href={action.href} className={className}>{action.label}</Link>
  );
}

export function NextStepCard({ step }: { step: NextStep }) {
  return (
    <section aria-label="Your next step" className="rounded-panel bg-band-bg p-5 text-on-band sm:p-8 lg:flex lg:items-end lg:justify-between lg:gap-10">
      <div className="min-w-0">
        <h2 className="break-words font-display text-title font-medium tracking-tight sm:text-title-sm">{step.title}</h2>
        <p className="mt-2 max-w-[56ch] font-inter text-body">{step.body}</p>
        {step.deadline && <p className="mt-1 font-inter text-small font-semibold tabular-nums">Closes {deadlineLabel(new Date(step.deadline))}</p>}
      </div>
      {step.action && (
        <div className="mt-5 flex shrink-0 flex-col gap-2 sm:flex-row lg:mt-0">
          <Action action={step.action} className={BTN_ON_BAND} />
          {step.secondary && <Action action={step.secondary} className={QUIET} />}
        </div>
      )}
    </section>
  );
}
