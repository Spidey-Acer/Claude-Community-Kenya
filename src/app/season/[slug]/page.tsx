import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CtaBand } from "@/redesign/sections/Shared";
import { Container, Eyebrow } from "@/redesign/ui/Primitives";
import { BeadRing, Contours, KenyaMap } from "@/redesign/patterns/Patterns";
import { getSeason, getSeasons } from "@/redesign/lib/repository";
import { formatDate } from "@/redesign/lib/format";

export const revalidate = 600;

export async function generateStaticParams() {
  return (await getSeasons()).map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await getSeason((await params).slug);
  return s ? { title: s.title, description: s.summary } : { title: "Season not found" };
}

export default async function SeasonPage({ params }: { params: Promise<{ slug: string }> }) {
  const season = await getSeason((await params).slug);
  if (!season) notFound();
  const [first, ...restWords] = season.title.split(" ");
  return (
    <>
      <section className="relative isolate overflow-hidden bg-night text-on-dark">
        <Contours className="pointer-events-none absolute -right-40 -top-40 -z-10 size-[1100px]" stroke="rgba(230,144,111,0.22)" />
        <BeadRing size={520} className="pointer-events-none absolute -bottom-52 -left-40 -z-10 opacity-15" />
        <Container className="grid gap-12 pb-20 pt-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <Eyebrow tone="light">{season.region}</Eyebrow>
            <h1 className="mt-6 text-7xl leading-[0.92] text-on-dark sm:text-[8.5rem]">{first} <em className="font-display text-clay-light">{restWords.slice(0, -1).join(" ")}</em> {restWords.at(-1)}</h1>
            <p className="mt-7 max-w-xl text-xl text-on-dark-soft">{season.summary}</p>
          </div>
          <KenyaMap className="mx-auto w-full max-w-[340px]" stroke="var(--on-dark)" fill="rgba(251,247,240,0.05)" />
        </Container>
        <div aria-hidden="true" className="kanga-strip h-3" />
      </section>
      <section className="py-24">
        <Container size="lg">
          <Eyebrow>Calendar</Eyebrow>
          {season.calendar.length === 0 && (
            <p className="mt-8 rounded-[var(--card-radius)] border border-dashed border-ink/15 px-6 py-12 text-center text-ink-soft">The season calendar will appear here soon.</p>
          )}
          <ol className="mt-8 space-y-4 empty:hidden">
            {season.calendar.map((c, i) => (
              <li key={c.eventSlug}>
                <Link href={`/events/${c.eventSlug}`} className="group grid grid-cols-[80px_1fr] items-center gap-6 cck-card tone-paper p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:grid-cols-[110px_1fr_auto] sm:p-7">
                  <div className="text-center">
                    <p className="font-display text-6xl leading-none text-clay">{formatDate(c.date, { day: "numeric" })}</p>
                    <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">{formatDate(c.date, { month: "short" })}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">Stop {i + 1} · {c.city}</p>
                    <h2 className="mt-1 text-3xl text-ink group-hover:text-clay-dark">{c.title}</h2>
                  </div>
                  <span className="col-span-2 justify-self-start rounded-full bg-paper-alt px-4 py-1.5 text-sm font-semibold text-ink-soft sm:col-span-1">{c.status}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <CtaBand title="Come build with us." />
    </>
  );
}
