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
import { ArrowUpRight } from "lucide-react";
import { toneClass, toneCycle } from "@/lib/tones";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { Button, LEAD, SectionHeading, WRAP } from "@/components/karibu/kit";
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

/** "Suggested path": three steps as toned cards in a native ordered list, then the workshops link. */
export function SuggestedPath() {
  return (
    <section aria-labelledby="path-heading" className={`${WRAP} py-6 sm:py-10`}>
      <SectionHeading id="path-heading" title="Suggested path" />
      <ol className="mb-4 grid gap-3 md:grid-cols-3">
        {PATH.map((step, index) => (
          <li key={step.title} className={`cck-card ${index === 0 ? "tone-ink" : index === 1 ? "tone-clay" : "tone-paper"}`}>
            <p className="cck-card-label">Step {index + 1}</p>
            <p className="cck-card-title">{step.title}</p>
            <p className="cck-card-body">{step.body}</p>
          </li>
        ))}
      </ol>
      <Button href="/events" variant="outline">
        See upcoming workshops
      </Button>
    </section>
  );
}

/** The six reference guides as toned cards (UI redesign): title and one line, the whole card a link. */
export function GuideRows({ cards }: { cards: readonly LearnCard[] }) {
  return (
    <section id="start-here" aria-labelledby="start-here-heading" className={`${WRAP} py-6 sm:py-10`}>
      <SectionHeading id="start-here-heading" title="Pick where to begin" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, index) => (
          <li key={card.href} className="min-w-0">
            <Link href={card.href} className={`cck-card cck-card-hover h-full min-h-[168px] ${toneClass(toneCycle(index))}`}>
              <span className="flex items-center justify-between gap-3">
                <span className="cck-card-label">Guide</span>
                <ArrowUpRight className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
              </span>
              <span className="cck-card-title cck-card-foot block break-words">{card.title}</span>
              <span className="cck-card-body block">{card.description}</span>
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
