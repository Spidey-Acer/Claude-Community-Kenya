import type { Metadata } from "next";
import { cityTone, toneClass } from "@/redesign/lib/tones";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CtaBand, EventCard, PageHero } from "@/redesign/sections/Shared";
import { Container } from "@/redesign/ui/Primitives";
import { ButtonLink } from "@/redesign/ui/Button";
import { cityChapters } from "@/redesign/data/cities";
import { countyScenes } from "@/redesign/data/countyScenes";
import { getEvents } from "@/redesign/lib/repository";
import { team } from "@/redesign/data/team";
import { site } from "@/redesign/data/site";

export function generateStaticParams() {
  return cityChapters.map((c) => ({ city: c.slug }));
}

const chapterFor = (slug: string) => cityChapters.find((c) => c.slug === slug) ?? null;

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const c = chapterFor((await params).city);
  return c ? { title: `${c.city} chapter`, description: c.lead } : { title: "City not found" };
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const chapter = chapterFor((await params).city);
  if (!chapter) notFound();
  const allEvents = await getEvents();
  const events = allEvents.filter((e) => e.city === chapter.city);
  const upcoming = events.filter((e) => e.status === "upcoming");
  const past = events.filter((e) => e.status === "past");
  const venues = [...new Set(events.map((e) => e.venue).filter(Boolean))];
  const organisers = team.filter((t) => !t.placeholder && t.city === chapter.city);
  const scene = countyScenes.find((s) => s.key === chapter.scene)!;

  return (
    <>
      <PageHero
        eyebrow={`${chapter.code} · ${scene.county}`}
        title={<>{chapter.city} <em className="font-display text-clay">chapter.</em></>}
        lead={chapter.lead}
        aside={
          <figure className="m-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] bg-paper-alt">
              <Image src={scene.src} alt={scene.alt} fill sizes="(min-width: 1024px) 420px, 100vw" className="object-cover" style={{ objectPosition: scene.focus }} priority />
            </div>
            <figcaption className="mt-2 text-[12.5px] text-ink-muted">
              {scene.doing}. Photo:{" "}
              <a href={scene.credit.source} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-clay">{scene.credit.author}</a>,{" "}
              <a href={scene.credit.licenceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-clay">{scene.credit.licence}</a>
            </figcaption>
          </figure>
        }
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={site.links.whatsapp} external arrow>Join on WhatsApp</ButtonLink>
          {chapter.luma && <ButtonLink href={chapter.luma} external variant="secondary">{chapter.city} calendar on Luma</ButtonLink>}
        </div>
      </PageHero>

      <section aria-labelledby="city-facts" className="pb-6">
        <Container>
          <h2 id="city-facts" className="sr-only">{chapter.city} at a glance</h2>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ...(events.length ? [{ k: "Events so far", v: String(events.length) }] : []),
              { k: "Coming up", v: upcoming.length ? String(upcoming.length) : "Date to be announced" },
              { k: "Where we meet", v: venues.length ? venues.slice(0, 3).join(" · ") : "Venue to be announced" },
            ].map((f) => (
              <div key={f.k} className={`cck-card ${toneClass(cityTone(chapter.city))}`}>
                <dt className="cck-card-label">{f.k}</dt>
                <dd className="cck-card-title m-0 mt-6 text-[1.25rem]">{f.v}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section aria-labelledby="city-events" className="py-16 sm:py-20">
        <Container>
          <h2 id="city-events" className="text-4xl text-ink">Events in {chapter.city}</h2>
          {events.length ? (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[...upcoming, ...past].map((e, i) => (
                <li key={e.id}><EventCard event={e} priority={i === 0} /></li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 max-w-xl text-ink-soft">The first event here is being planned. Join the WhatsApp group to hear first.</p>
          )}
        </Container>
      </section>

      {organisers.length > 0 && (
        <section aria-labelledby="city-organisers" className="pb-20">
          <Container>
            <h2 id="city-organisers" className="text-4xl text-ink">Organisers</h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {organisers.map((m) => (
                <li key={m.id} className="rounded-full border border-ink/15 bg-paper-card px-4 py-2 text-[15px] text-ink">
                  {m.name} <span className="text-ink-muted">· {m.role}</span>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <CtaBand title={`Come build with us in ${chapter.city}.`} />
    </>
  );
}
