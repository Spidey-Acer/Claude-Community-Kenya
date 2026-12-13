/**
 * Fixtures, in the touch of Stripe Sessions (hairline rules, a label column, a large headline
 * with a short note on the right, small pill buttons) and the Tomorrowland ticket cards (dark
 * ticket bodies, a white tear-off date stub with notches, artwork on top, "More info" pills).
 * Only events with a verified photo show a photo; every other ticket shows our own woven
 * artwork with the city code, so no photo is ever attached to the wrong event.
 */
import { cityTone, toneClass } from "@/redesign/lib/tones";
import Link from "next/link";
import Image from "next/image";
import { EventPoster } from "@/redesign/ui/EventPoster";
import type { Event } from "@/redesign/data/types";
import { formatDate } from "@/redesign/lib/format";
import { site } from "@/redesign/data/site";
import { Container } from "@/redesign/ui/Primitives";
import { ContourField } from "./ContourField";
import { RailButtons } from "./RailButtons";


function Pill({ href, children, external, tone = "light" }: { href: string; children: React.ReactNode; external?: boolean; tone?: "light" | "dark" | "orange" }) {
  const cls = {
    light: "bg-paper-card text-ink hover:bg-white",
    dark: "bg-ink text-paper-card hover:bg-claude-black",
    orange: "bg-claude-orange text-claude-black hover:bg-clay-light",
  }[tone];
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-medium transition-colors duration-200 ${cls}`}>
      {children} <span aria-hidden="true" className="cck-arrow">›</span>
    </a>
  );
}

function Stub({ e }: { e: Event }) {
  const past = e.status === "past";
  const cover = e.cover.src;
  return (
    <li className="w-[17rem] shrink-0 snap-start sm:w-[18.5rem]">
      <Link href={`/events/${e.slug}`} className={`cck-card cck-card-flush cck-card-hover group flex h-full flex-col ${toneClass(cityTone(e.city))}`}>
        <div className="relative aspect-[4/3] overflow-hidden">
          {cover ? (
            <Image src={cover} alt={e.cover.alt} fill sizes="300px" className={`object-cover transition-[filter,transform] duration-500 group-hover:scale-[1.04] ${past ? "grayscale group-hover:grayscale-0" : ""}`} />
          ) : (
            <EventPoster event={e} size="md" showDate={false} className="absolute inset-0 pt-12 transition-transform duration-500 group-hover:scale-[1.04]" />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-claude-black/80 px-2.5 py-1 text-[11px] font-medium uppercase text-[#faf9f5] backdrop-blur-sm">{past ? "Recap" : "Upcoming"}</span>
        </div>
        <div className="flex flex-1">
          <div className="flex w-[4.75rem] shrink-0 flex-col items-center justify-center py-4 text-ink">
            <span className="text-[11px] font-medium uppercase text-ink-soft">{formatDate(e.startsAt, { month: "short" })}</span>
            <span className="cck-poster text-[44px]">{formatDate(e.startsAt, { day: "numeric" })}</span>
            <span className="text-[11px] text-ink-soft">{formatDate(e.startsAt, { year: "numeric" })}</span>
          </div>
          <div aria-hidden="true" className="my-3 w-0 border-l-2 border-dashed border-sand-2" />
          <div className="flex min-w-0 flex-1 flex-col p-4">
            <p className="cck-card-label">{e.city} · {e.kind}</p>
            <p className="cck-card-title mt-2 line-clamp-3 text-[1.15rem]">{e.title.replace(/^(Nairobi|Mombasa|Kisumu) \| /, "")}</p>
            <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full border border-sand-2 px-3 py-1 text-[12px] font-medium transition-colors duration-200 group-hover:border-ink group-hover:bg-ink group-hover:text-[var(--t-bg)]">
              More info <span aria-hidden="true" className="cck-arrow">›</span>
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

export function Fixtures({ events, next, seasonLabel }: { events: Event[]; next: Event | null; seasonLabel: string }) {
  const rail = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <section id="fixtures" aria-labelledby="fixtures-title" className="relative scroll-mt-24 bg-paper pb-24 pt-10 sm:pb-32">
      <Container>
        {/* Stripe-style header: hairline, label column, headline, note on the right. */}
        <div className="border-t border-ink/15 pt-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-end">
            <p className="text-[12px] font-medium uppercase text-ink-soft lg:self-start">Fixtures · {seasonLabel}</p>
            <p className="text-[15px] leading-relaxed text-ink-soft">Every meetup, build day and talk since January. Free, always, in Nairobi, Mombasa and Kisumu.</p>
          </div>
          {/* One straight line on desktop; it wraps gracefully on phones. */}
          {/* <h2 id="fixtures-title" data-reveal className="cck-poster mt-6 text-balance text-[clamp(48px,11vw,96px)] text-ink lg:whitespace-nowrap lg:text-[min(9.4vw,148px)]">The season so far.</h2> */}
        </div>

        {/* Next fixture: one large dark ticket. */}
        <div data-reveal className="mt-14 grid overflow-hidden rounded-[var(--card-radius)] border border-[var(--tone-ink-edge)] bg-claude-black text-on-dark lg:grid-cols-[1fr_15rem]">
          <div className="cck-grain-dark relative isolate overflow-hidden p-7 sm:p-10">
            <ContourField className="pointer-events-none absolute inset-0 -z-10 h-full w-full" stroke="var(--claude-orange)" strokeOpacity={0.16} rings={14} />
            <p className="text-[12px] font-medium uppercase text-claude-orange">Next fixture</p>
            <p className="cck-poster mt-4 text-[clamp(40px,5.2vw,84px)]">{next ? next.title : "The next meetup is being planned."}</p>
            <p className="mt-4 max-w-xl text-[15px] text-on-dark-soft">
              {next ? `${next.venue} · ${formatDate(next.startsAt, { weekday: "long", day: "numeric", month: "long" })}` : "Invites go out on WhatsApp and Luma first. Nairobi, Mombasa and Kisumu, always free."}
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Pill href={next?.lumaUrl ?? site.links.whatsapp} external tone="orange">{next?.lumaUrl ? "Register" : "Get the invite"}</Pill>
              <Pill href={site.links.lumaNairobi} external>Follow on Luma</Pill>
            </div>
          </div>
          <div className="cck-notch flex flex-col items-center justify-center gap-1 border-t-2 border-dashed border-claude-black/25 bg-paper-card py-8 text-ink lg:border-l-2 lg:border-t-0" style={{ ["--notch-bg" as string]: "var(--paper)" }}>
            {next ? (
              <>
                <span className="text-[12px] font-medium uppercase text-ink-soft">{formatDate(next.startsAt, { month: "long" })}</span>
                <span className="cck-poster text-[112px]">{formatDate(next.startsAt, { day: "numeric" })}</span>
                <span className="text-[12px] font-medium uppercase text-ink-soft">{next.city}</span>
              </>
            ) : (
              <>
                <span className="cck-poster text-[72px]">TBA</span>
                <span className="text-[12px] font-medium uppercase text-ink-soft">Date to be announced</span>
              </>
            )}
          </div>
        </div>
      </Container>

      <div className="relative mt-10">
        <ol id="cck-fixture-rail" aria-label="All fixtures, oldest first" tabIndex={0} className="cck-rail flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-6 pt-2 focus-visible:outline-2 focus-visible:outline-offset-4 sm:scroll-px-8 sm:px-8 xl:px-[max(2rem,calc((100vw-80rem)/2+2rem))] xl:scroll-px-[max(2rem,calc((100vw-80rem)/2+2rem))]">
          {rail.map((e) => (
            <Stub key={e.slug} e={e} />
          ))}
        </ol>
        <div aria-hidden="true" className="mx-5 mt-2 h-px bg-night/15 sm:mx-8" />
      </div>
      {/* Arrows sit under the cards, so the events stay in view while people scroll. */}
      <Container className="mt-6 flex items-center justify-end gap-4">
        <span className="text-[12px] font-medium uppercase text-ink-soft">All fixtures</span>
        <RailButtons target="cck-fixture-rail" />
      </Container>
    </section>
  );
}
