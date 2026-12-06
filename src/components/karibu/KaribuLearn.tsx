/**
 * Learn hub parts, in page order: the suggested path (a real numbered list),
 * the guide rows (title plus one line, each row one 44px+ link), and the FAQ
 * teaser with the join CTA. The page composes them, with the curated links
 * (ResourceLinks) between the guides and the FAQ. Redesign, don't remove: every
 * guide, path step and link from the old hub is still reachable.
 *
 * Server components only. ProgressLine (the decorative drawing line from the
 * old dark path panel) is no longer used and was removed with it.
 */

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { Button, LEAD, SectionHeading, SUBHEAD, WRAP } from "@/components/karibu/kit";
import { CtaBand } from "@/components/karibu/CtaBand";
import { FaqAccordion } from "@/components/karibu/FaqAccordion";
import { faqs } from "@/data/faq";

const RESOURCES_FAQS = faqs.filter((f) => f.category === "general").slice(0, 5);

export interface LearnCard {
  title: string;
  href: string;
  description: string;
}

const PATH = [
  { title: "Prompt with confidence", body: "Learn the basics and get a real result in an afternoon." },
  { title: "Build with Claude Code", body: "Ship a small app or tool end to end." },
  { title: "Come to a workshop", body: "Go further with people who'll help in person." },
];

/** "Suggested path": three steps as a native ordered list, then the workshops link. */
export function SuggestedPath() {
  return (
    <section aria-labelledby="path-heading" className={`${WRAP} py-6 sm:py-10`}>
      <SectionHeading id="path-heading" title="Suggested path" />
      <ol className="mb-3 list-decimal space-y-4 pl-7 marker:font-semibold marker:text-clay">
        {PATH.map((step) => (
          <li key={step.title} className="pl-1">
            <p className={SUBHEAD}>{step.title}</p>
            <p className="font-inter text-small text-ink-soft">{step.body}</p>
          </li>
        ))}
      </ol>
      <Button href="/events" variant="outline">
        See upcoming workshops
      </Button>
    </section>
  );
}

/** The six reference guides as rows: title and one line, the whole row a link. */
export function GuideRows({ cards }: { cards: readonly LearnCard[] }) {
  return (
    <section id="start-here" aria-labelledby="start-here-heading" className={`${WRAP} py-6 sm:py-10`}>
      <SectionHeading id="start-here-heading" title="Pick where to begin" />
      <ul className="divide-y divide-sand border-y border-sand">
        {cards.map((card) => (
          <li key={card.href}>
            <Link
              href={card.href}
              className="flex min-h-16 items-center justify-between gap-3 py-3 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
            >
              <span className="min-w-0">
                <span className="block break-words font-inter text-subtitle font-semibold text-ink">{card.title}</span>
                <span className="block font-inter text-small text-ink-soft">{card.description}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** FAQ teaser and the join CTA, last on the page. */
export function LearnFaq() {
  return (
    <>
      <section
        className={`${WRAP} grid gap-8 py-10 lg:grid-cols-[380px_1fr] lg:gap-[88px]`}
        aria-labelledby="learn-faq-heading"
      >
        <Reveal className="min-w-0">
          <SectionHeading id="learn-faq-heading" title="Before you start" />
          <p className={`mb-2 ${LEAD}`}>Common questions from people picking up Claude for the first time.</p>
          <Link
            href="/faq"
            className="inline-flex min-h-11 items-center font-inter text-body font-semibold text-clay hover:text-clay-dark"
          >
            All questions
          </Link>
        </Reveal>
        <Reveal className="min-w-0">
          <FaqAccordion items={RESOURCES_FAQS} variant="rule" />
        </Reveal>
      </section>
      <section className={`${WRAP} pb-16`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </>
  );
}
