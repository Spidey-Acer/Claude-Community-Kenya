/**
 * KaribuJoin: the "Join" page on the page kit. A no-application,
 * WhatsApp-first join flow with a 3-step guide and per-city links.
 */

import type { SocialLinks } from "@/lib/social-links-schema";
import { SiteImage } from "./kit/SiteImage";
import { BTN_GROUP, Button, LEAD, Masthead, Section, SlabMotion, SUBHEAD, WRAP } from "@/components/karibu/kit";
import { CtaBand } from "@/components/karibu/CtaBand";
import { FaqList } from "@/components/karibu/inner/FaqList";
import inner from "@/components/karibu/inner/Inner.module.css";
import { faqs } from "@/data/faq";

const STEPS = [
  { n: "1", title: "Tap Join on WhatsApp", body: "Opens the main community group instantly — no forms." },
  { n: "2", title: "Introduce yourself", body: "Your city and what you're building or curious about. We all did." },
  { n: "3", title: "Come to an event", body: "Meet the community in person in your city." },
];

// The 5 questions a first-timer actually asks before saying hello.
const JOIN_FAQ_IDS = ["gen-2", "gen-3", "gen-4", "gen-6", "evt-8"];
const JOIN_FAQS = JOIN_FAQ_IDS.map((id) => faqs.find((f) => f.id === id)).filter(
  (f): f is NonNullable<typeof f> => f != null,
);

export function KaribuJoin({
  mastheadPhoto,
  closingPhoto,
  links,
}: {
  links: SocialLinks;
  /** Static photos, with any an admin has hidden already left out (null). */
  mastheadPhoto: string | null;
  /** The shared closing photo already opens this page, so the band gets another. */
  closingPhoto: string | null;
}) {
  const { whatsapp, discord, lumaNairobi, lumaMombasa } = links;
  // Only cities whose link actually resolved (DB or constant fallback) show
  // a card — a city with neither is omitted rather than a dead link.
  const cities = [
    { name: "Nairobi", note: "Meetups & hackathons", href: lumaNairobi, cta: "Luma" },
    { name: "Mombasa", note: "Coast chapter", href: lumaMombasa, cta: "Luma" },
    { name: "Kisumu", note: "Growing — say hi", href: whatsapp, cta: "WhatsApp" },
  ].filter((c): c is { name: string; note: string; href: string; cta: string } => Boolean(c.href));

  return (
    <>
      <SlabMotion />
      <Masthead
        title="Say hello and you're one of us."
        lead="Free, no application. Introduce yourself and start building with a community across Kenya."
        media={
          <SiteImage
            filteredPhoto
            src={mastheadPhoto}
            alt="A full room at a CCK workshop"
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
        }
      >
        <div className={`mt-6 ${BTN_GROUP}`}>
          {whatsapp && (
            <Button href={whatsapp} external>
              Join on WhatsApp
            </Button>
          )}
          {discord && (
            <Button href={discord} external variant="outline">
              Join Discord
            </Button>
          )}
        </div>
      </Masthead>

      <Section id="steps" title="Three steps">
        <ol className="grid gap-8 sm:grid-cols-3 lg:gap-14">
          {STEPS.map((s) => (
            <li key={s.n}>
              <h3 className={`${inner.words} mb-3 text-ink`}><span className="text-clay">{s.n}. </span>{s.title}</h3>
              <p className={LEAD}>{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="cities" title="Meet the community in person">
        <ul className="divide-y divide-sand border-y border-sand">
          {cities.map((c) => (
            <li key={c.name} className="flex items-center justify-between gap-4 py-4">
              <div>
                <h3 className={SUBHEAD}>{c.name}</h3>
                <p className="font-inter text-body sm:text-small text-ink-soft">{c.note}</p>
              </div>
              <Button href={c.href} external variant="outline">
                {c.cta}<span className="sr-only"> for {c.name}</span>
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <p className={LEAD}>Not in these cities?</p>
          <Button href="/get-involved?role=volunteer" variant="outline">Request a chapter</Button>
        </div>
      </Section>

      <Section id="quick-answers" title="Quick answers">
        <FaqList items={JOIN_FAQS} />
        <Button href="/faq" variant="outline" className="mt-6">All questions</Button>
      </Section>

      <section className={`${WRAP} pb-16`} aria-label="Join CTA">
        <CtaBand photo={closingPhoto} />
      </section>
    </>
  );
}
