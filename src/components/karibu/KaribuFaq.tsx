"use client";

/**
 * KaribuFaq: the FAQ page on the page kit.
 *
 * Preserves every question/answer from src/data/faq.ts, grouped by category,
 * plus a search box and a closing
 * still-have-questions panel with Discord + email contact options. Renders
 * each group through the shared FaqAccordion rather than a second inline
 * accordion implementation.
 */

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { CONTACT } from "@/lib/constants";
import { useSocialLinks } from "@/contexts/SocialLinksContext";
import { Reveal } from "@/components/karibu/motion/Reveal";
import Image from "next/image";
import { Button, EmptyState, INPUT, Masthead, SectionHeading, WRAP } from "@/components/karibu/kit";
import { CtaBand } from "@/components/karibu/CtaBand";
import { FaqAccordion } from "@/components/karibu/FaqAccordion";
import type { FAQ } from "@/data/faq";

export interface FaqCategory {
  key: string;
  label: string;
  command: string;
}

export function KaribuFaq({
  faqs,
  categories,
  mastheadPhoto,
}: {
  faqs: FAQ[];
  categories: FaqCategory[];
  /** Static photos, with any an admin has hidden already left out (null). */
  mastheadPhoto: string | null;
}) {
  const [query, setQuery] = useState("");
  const { discord } = useSocialLinks();

  const filtered = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.toLowerCase();
    return faqs.filter(
      (faq) => faq.question.toLowerCase().includes(q) || faq.answer.toLowerCase().includes(q)
    );
  }, [query, faqs]);

  return (
    <>
      <Masthead
        title="Questions, answered."
        lead="Everything you need to know about Claude Community Kenya: who we are, how our events work, and getting started with Claude."
        media={
          mastheadPhoto ? (
            <Image
              src={mastheadPhoto}
              alt="A member asking a question at a CCK event"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          ) : undefined
        }
      />

      {/* Below lg: search above the list. At lg: search sticky in a 380px column, questions to its right. */}
      <div className={`${WRAP} lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-12`}>
      <section className="pb-5 pt-10 lg:sticky lg:top-24" aria-label="Search FAQ">
        <Reveal className="mx-auto max-w-xl">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="faq-search" className="sr-only">
              Search FAQ
            </label>
            <input
              id="faq-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions..."
              className={`${INPUT} pl-11 pr-12`}
            />
            {query && (
              <span className="absolute right-0 top-0">
                <Button variant="quiet" onClick={() => setQuery("")} className="w-12 px-0!">
                  <X className="size-4" aria-hidden="true" />
                  <span className="sr-only">Clear search</span>
                </Button>
              </span>
            )}
          </div>
          {filtered !== null && (
            <p role="status" className="mt-3 text-center font-inter text-small text-ink-muted">
              {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &ldquo;{query}&rdquo;
            </p>
          )}
        </Reveal>
      </section>

      {/* FAQ list */}
      <section className="py-6 lg:pt-10" aria-label="Frequently asked questions">
        {filtered !== null ? (
          <Reveal className="mx-auto max-w-3xl lg:max-w-none">
            {filtered.length === 0 ? (
              <EmptyState
                title="No matching questions found."
                body="Try a different search term or browse the categories."
                action={
                  <Button variant="outline" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <FaqAccordion items={filtered} variant="card" />
            )}
          </Reveal>
        ) : (
          <div className="mx-auto max-w-3xl space-y-12 lg:max-w-none">
            {categories.map((category) => {
              const items = faqs.filter((faq) => faq.category === category.key);
              if (items.length === 0) return null;
              return (
                <Reveal key={category.key} className="scroll-mt-24" >
                  <div id={`faq-${category.key}`}>
                    <SectionHeading id={`faq-${category.key}-heading`} title={`${category.label} (${items.length})`} />
                    <FaqAccordion items={items} variant="card" />
                  </div>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>
      </div>

      {/* Still have questions? */}
      <section className={`${WRAP} py-14`} aria-label="Still have questions">
        <Reveal>
          <div className="rounded-panel bg-panel-dark p-8 text-center text-on-panel-dark sm:p-12">
            <h2 className="mb-3 font-display text-title font-medium text-on-panel-dark sm:text-title-sm">
              Still have questions?
            </h2>
            <p className="mx-auto mb-8 max-w-lg font-inter text-body text-on-panel-dark-muted">
              Can&apos;t find what you&apos;re looking for? Reach out to us directly.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {discord && (
                <Button href={discord} external>
                  Ask on Discord
                </Button>
              )}
              <Button href={`mailto:${CONTACT.email}`}>
                Email us
              </Button>
            </div>
          </div>
        </Reveal>
      </section>

      <section className={`${WRAP} pb-16`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </>
  );
}
