/**
 * Learn hub parts, in page order: the suggested path, and the FAQ teaser with
 * the closing band. The path is the page's one order. Each step carries the
 * guides that belong to it as printed title cards, and the last step is a
 * workshop. The page puts the curated links (ResourceLinks) between the two.
 *
 * Server components only.
 */

import Link from "next/link";
import { Button, LEAD, SectionHeading, Slab, WRAP } from "@/components/karibu/kit";
import { CtaBand } from "@/components/karibu/CtaBand";
import { FaqList } from "@/components/karibu/inner/FaqList";
import inner from "@/components/karibu/inner/Inner.module.css";
import { faqs } from "@/data/faq";

const RESOURCES_FAQS = faqs.filter((f) => f.category === "general").slice(0, 5);

export interface LearnCard {
  title: string;
  href: string;
  description: string;
}

export interface LearnStep {
  title: string;
  body: string;
  /** Guides for this step, in reading order. */
  cards: readonly LearnCard[];
}

/** The path as a native ordered list; a step with no guides ends at the workshops. */
export function LearnPath({ steps }: { steps: readonly LearnStep[] }) {
  return (
    <section id="start-here" aria-labelledby="path-heading" className={`${WRAP} ${inner.section} scroll-mt-20`}>
      <SectionHeading id="path-heading" title="Suggested path" large />
      <ol>
        {steps.map((step, i) => (
          <li key={step.title} className="grid gap-6 border-t border-sand py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-14 lg:py-12">
            <div>
              <h3 className={`${inner.words} text-ink`}>
                <span className="text-clay">{i + 1}. </span>{step.title}
              </h3>
              <p className={`${LEAD} mt-3 max-w-[34ch]`}>{step.body}</p>
            </div>
            {step.cards.length > 0 ? (
              <ul className="grid gap-x-3 gap-y-4 sm:grid-cols-2 lg:gap-x-5">
                {step.cards.map((card) => (
                  <li key={card.href}>
                    <Link href={card.href} className={inner.cardLink}>
                      <Slab form="print" flat className={inner.frame}>
                        <div className={inner.card} data-tone={i === 0 ? "clay" : undefined}>
                          <span className={inner.words}>{card.title}</span>
                          <p>{card.description}</p>
                        </div>
                      </Slab>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="lg:self-center">
                <Button href="/events">See upcoming workshops</Button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** FAQ teaser and the closing band, last on the page. */
export function LearnFaq() {
  return (
    <>
      <section
        className={`${WRAP} ${inner.section} grid gap-8 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-14`}
        aria-labelledby="learn-faq-heading"
      >
        <div>
          <SectionHeading id="learn-faq-heading" title="Before you start" large />
          <p className={`mb-6 ${LEAD}`}>Common questions from people picking up Claude for the first time.</p>
          <Button href="/faq" variant="outline">All questions</Button>
        </div>
        <FaqList items={RESOURCES_FAQS} />
      </section>
      <section className={`${WRAP} pb-16`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </>
  );
}
