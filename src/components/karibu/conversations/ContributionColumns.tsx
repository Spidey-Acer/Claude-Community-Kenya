/**
 * ContributionColumns — the three table-question columns on a Conversations
 * event page (stack on mobile). Each column lists its APPROVED/FEATURED
 * contributions as cards (name + county attribution), FEATURED pinned to
 * the top with a subtle marker, newest first otherwise. An empty column
 * reads as an honest invitation, not a dead end. Server component — display
 * only, the submit form is a separate section (ContributionForm).
 */

import Link from "next/link";
import { SectionHeading } from "@/components/karibu/kit";
import { Reveal } from "@/components/karibu/motion/Reveal";
import type {
  ConversationsContributionView,
  ConversationsTableQuestion,
} from "@/lib/conversations/queries";

interface ContributionColumnsProps {
  tableQuestions: ConversationsTableQuestion[];
  contributionsByQuestionKey: Record<string, ConversationsContributionView[]>;
  /** The conversation has closed: only answered questions are shown. */
  over?: boolean;
  nextHref?: string;
}

export function ContributionColumns({
  tableQuestions,
  contributionsByQuestionKey,
  over = false,
  nextHref = "/events",
}: ContributionColumnsProps) {
  if (tableQuestions.length === 0) return null;

  const shown = over
    ? tableQuestions.filter((q) => contributionsByQuestionKey[q.key]?.length)
    : tableQuestions;

  if (shown.length === 0) {
    return (
      <p className="font-inter text-body text-ink-soft">
        This conversation has closed with no published answers.{" "}
        <Link href={nextHref} className="font-semibold text-clay underline underline-offset-[3px]">
          See the next event
        </Link>
      </p>
    );
  }

  return (
    <section aria-labelledby="conversations-questions-heading">
      <SectionHeading id="conversations-questions-heading" title="What Kenya is telling us" />
      <Reveal>
        <div className="space-y-3">
          {shown.map((q) => (
            <Column key={q.key} question={q} contributions={contributionsByQuestionKey[q.key] ?? []} />
          ))}
        </div>
      </Reveal>
    </section>
  );
}

function Column({
  question,
  contributions,
}: {
  question: ConversationsTableQuestion;
  contributions: ConversationsContributionView[];
}) {
  return (
    <div className="rounded-card border border-sand bg-paper-card p-5">
      <h3 className="mb-1.5 font-display text-subtitle font-medium text-ink">{question.label}</h3>
      {question.description && (
        <p className="mb-4 font-inter text-body sm:text-small text-ink-muted">
          {question.description}
        </p>
      )}
      {contributions.length === 0 ? (
        <p className="rounded-ctl border border-dashed border-sand-2 p-4 font-inter text-body sm:text-small text-ink-muted">
          Nobody&apos;s answered this one yet &mdash; yours could be first.
        </p>
      ) : (
        <ul className="space-y-3" role="list">
          {contributions.map((c) => (
            <li
              key={c.id}
              className={`rounded-ctl border p-4 ${
                c.featured ? "border-clay/40 bg-clay/5" : "border-sand-2 bg-paper"
              }`}
            >
              {c.featured && (
                <span className="mb-1.5 inline-block font-inter text-caption font-semibold text-clay">
                  Featured
                </span>
              )}
              <p className="mb-2 font-inter text-body text-ink">{c.body}</p>
              <p className="font-inter text-caption text-ink-muted">
                {c.submitterName} · {c.county}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
