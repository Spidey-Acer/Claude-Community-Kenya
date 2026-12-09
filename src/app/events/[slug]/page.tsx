import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, EventCard } from "@/redesign/sections/Shared";
import { EventPoster } from "@/redesign/ui/EventPoster";
import { Photo } from "@/redesign/ui/Photo";
import { Chip, Container, Eyebrow } from "@/redesign/ui/Primitives";
import { ButtonLink } from "@/redesign/ui/Button";
import { KenyaMap } from "@/redesign/patterns/Patterns";
import { getEvent, getEvents } from "@/redesign/lib/repository";
import { formatDate } from "@/redesign/lib/format";
import { site } from "@/redesign/data/site";

export const revalidate = 1800;

export async function generateStaticParams() {
  return (await getEvents()).map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await getEvent((await params).slug);
  return e ? { title: e.title, description: e.summary } : { title: "Event not found" };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [event, all] = await Promise.all([getEvent(slug), getEvents()]);
  if (!event) notFound();
  const upcoming = event.status === "upcoming";
  const related = all.filter((e) => e.slug !== event.slug && e.city === event.city).slice(0, 3);
  const time = new Date(event.startsAt).toLocaleTimeString("en-KE", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" });
  const cta = upcoming
    ? { label: "RSVP on Luma", href: event.lumaUrl ?? site.links.lumaGlobal }
    : { label: "Hear about the next one", href: site.links.whatsapp };

  return (
    <>
      <div className="relative isolate overflow-hidden bg-paper">
        <div aria-hidden="true" className="beads-field absolute inset-x-0 top-0 -z-10 h-[420px] opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <Container className="pb-24 pt-8">
          <Breadcrumb items={[{ href: "/events", label: "Events" }, { label: event.title }]} />
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
            <article className="min-w-0">
              <div className="overflow-hidden rounded-[var(--card-radius)]">
                {event.cover.src ? <Photo photo={event.cover} priority className="aspect-[16/9]" sizes="(min-width: 1024px) 60vw, 100vw" /> : <EventPoster event={event} size="lg" className="aspect-[16/9] p-8 sm:p-10" />}
              </div>
              <div className="mt-10 flex flex-wrap gap-2">
                <Chip tone={upcoming ? "clay" : "sand"}>{upcoming ? "Upcoming" : "Past event"}</Chip>
                <Chip>{event.city}</Chip>
                <Chip>{event.kind}</Chip>
              </div>
              <h1 className="mt-5 text-[2.6rem] leading-[1.02] tracking-[-0.02em] text-ink sm:text-6xl">{event.title}</h1>
              <p className="mt-5 text-xl leading-relaxed text-ink-soft">{event.summary}</p>

              <div className="mt-10 border-t border-sand-2 pt-10">
                <Eyebrow>About this event</Eyebrow>
                <div className="prose-cck mt-5">{event.body.map((p, i) => <p key={i}>{p}</p>)}</div>
              </div>

              {event.photos.some((p) => p.src) && (
                <div className="mt-14">
                  <div className="flex items-end justify-between"><Eyebrow>Photos</Eyebrow><Link href="/gallery" className="text-sm font-semibold text-clay hover:underline">Open the gallery →</Link></div>
                  {/* TODO(r2): event photos from R2 under events/<slug>/ */}
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {event.photos.filter((p) => p.src).slice(0, 6).map((p) => <Photo key={p.id} photo={p} className="aspect-[4/3] rounded-[var(--card-radius)]" sizes="(min-width: 640px) 20vw, 50vw" />)}
                  </div>
                </div>
              )}
            </article>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="overflow-hidden cck-card tone-paper cck-card-flush">
                <div className="kikoi h-2" aria-hidden="true" />
                <dl className="divide-y divide-sand-2/70 px-6">
                  <div className="flex gap-4 py-5">
                    <div className="w-14 shrink-0 overflow-hidden rounded-xl border border-sand-2 text-center">
                      <p className="bg-clay py-0.5 text-[10px] font-bold uppercase text-paper-card">{formatDate(event.startsAt, { month: "short" })}</p>
                      <p className="py-1 font-serif text-2xl text-ink">{formatDate(event.startsAt, { day: "numeric" })}</p>
                    </div>
                    <div><dt className="sr-only">Date</dt><dd className="font-semibold text-ink">{formatDate(event.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</dd><dd className="text-sm text-ink-muted">{time} EAT</dd></div>
                  </div>
                  <div className="flex gap-4 py-5">
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl border border-sand-2 text-clay"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg></span>
                    <div><dt className="sr-only">Venue</dt><dd className="font-semibold text-ink">{event.venue}</dd><dd className="text-sm text-ink-muted">{event.city}, Kenya</dd></div>
                  </div>
                  {event.attendees && (
                    <div className="py-5"><dt className="text-sm text-ink-muted">Attendance</dt><dd className="font-serif text-3xl text-ink">{event.attendees}+ people</dd></div>
                  )}
                </dl>
                <div className="bg-paper-alt px-6 py-6">
                  <p className="text-sm text-ink-soft">{upcoming ? "Free to attend. Registration is on Luma." : "This one has happened. Get the invite for the next one."}</p>
                  <ButtonLink href={cta.href} external arrow className="mt-4 w-full">{cta.label}</ButtonLink>
                  {event.reportSlug && <ButtonLink href="/reports" variant="secondary" className="mt-3 w-full">Read the report</ButtonLink>}
                </div>
              </div>
              <div className="mt-6 cck-card tone-oat">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-clay">{event.city} on the map</p>
                <KenyaMap className="mx-auto mt-2 w-full max-w-[240px]" fill="var(--paper-card)" />
              </div>
            </aside>
          </div>
        </Container>
      </div>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-2 bg-paper-card/95 px-5 py-3 backdrop-blur lg:hidden">
        <ButtonLink href={cta.href} external arrow className="w-full">{cta.label}</ButtonLink>
      </div>

      {related.length > 0 && (
        <section className="bg-paper-alt pb-32 pt-20 lg:pb-24">
          <Container>
            <h2 className="text-4xl text-ink">More in {event.city}</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">{related.map((e) => <EventCard key={e.id} event={e} />)}</div>
          </Container>
        </section>
      )}
    </>
  );
}
