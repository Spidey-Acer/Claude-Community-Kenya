import type { Metadata } from "next";
import { toneClass, toneCycle } from "@/redesign/lib/tones";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { People } from "@/redesign/sections/People";
import { BeadRing } from "@/redesign/patterns/Patterns";
import { Photo } from "@/redesign/ui/Photo";
import { Container, Eyebrow, SectionHeader } from "@/redesign/ui/Primitives";
import { getEvents } from "@/redesign/lib/repository";
import { team } from "@/redesign/data/team";
import { formatDate } from "@/redesign/lib/format";
import { loadMedia } from "@/redesign/lib/visible-media";

export const metadata: Metadata = { title: "About", description: "How Claude Community Kenya started, what we stand for, and who you will meet." };

const values = [
  { title: "Free, always", body: "No fees, no gatekeeping. The community stays open to everyone.", sw: "Free" },
  { title: "Hands-on", body: "We learn by building real things together.", sw: "By doing" },
  { title: "Local", body: "Run by people in Kenya, for people in Kenya. Everyone is welcome.", sw: "Welcome" },
];

const partners = ["Hackhouse Africa", "Blockchain Centre", "Zone01 Kisumu", "Technical University of Mombasa"];

export default async function AboutPage() {
  const [events, media] = await Promise.all([getEvents(), loadMedia()]);
  const timeline = [...events].reverse();
  return (
    <>
      <PageHero
        eyebrow="About"
        title={<>We are a free, <em className="font-display text-clay">founder-led</em> community.</>}
        lead="For anyone in Kenya who is learning or building with Claude."
        aside={
          <div className="relative">
            {media.founderTalk && <Photo photo={media.founderTalk} className="aspect-[4/5] rounded-[var(--card-radius)] shadow-[var(--shadow-lift)]" priority sizes="(min-width: 1024px) 30vw, 100vw" />}
            <div className="float-card absolute -bottom-6 -left-6 rounded-2xl bg-paper-card px-5 py-4 shadow-[var(--shadow-lift)]" style={{ ["--r" as string]: "-2deg" }}>
              <p className="font-body text-[10px] uppercase tracking-[0.2em] text-clay">First meetup</p>
              <p className="font-serif text-2xl text-ink">24 January 2026</p>
            </div>
          </div>
        }
      />

      <section className="py-24">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1fr] lg:items-center">
          {media.firstMeetup && <Photo photo={media.firstMeetup} className="aspect-[16/10] rounded-[var(--card-radius)]" sizes="(min-width: 1024px) 45vw, 100vw" />}
          <div>
            <Eyebrow>Our story</Eyebrow>
            <h2 className="mt-4 text-5xl leading-tight text-ink">How CCK started</h2>
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink-soft">
              <p>It began with a few people in Nairobi sharing what they were building with Claude. The group grew, and meetups followed in Mombasa and Kisumu. Today CCK connects students, founders, marketers and engineers on WhatsApp and Discord.</p>
              <p>We are free and volunteer-run on purpose. We do not sell anything. If you are in Kenya and curious about AI, there is a room for you.</p>
            </div>
          </div>
        </Container>
      </section>

      <section className="relative isolate overflow-hidden bg-night py-24 text-on-dark">
        <BeadRing size={700} className="pointer-events-none absolute -left-60 -top-40 -z-10 opacity-[0.08]" />
        <Container>
          <SectionHeader tone="dark" eyebrow="Our values" title="What we stand for" />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {values.map((v, i) => (
              <div key={v.title} className={`cck-card flex min-h-[300px] flex-col ${toneClass(toneCycle(i))}`}>
                <p className="cck-card-label">0{i + 1}</p>
                <p className="mt-6 font-display text-6xl text-clay">{v.sw}</p>
                <h3 className="cck-card-title cck-card-foot pt-6 text-3xl">{v.title}</h3>
                <p className="cck-card-body mt-3">{v.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <div id="team" className="scroll-mt-24">
        <People team={team} id="about-people-title" />
      </div>

      <section className="bg-paper-alt py-24">
        <Container size="lg">
          <SectionHeader eyebrow="Timeline" title="How we got here" />
          <ol className="relative mt-14 space-y-8 border-l-[3px] border-dotted border-clay/50 pl-8 sm:pl-12">
            {timeline.map((e) => (
              <li key={e.id} className="relative">
                <span aria-hidden="true" className="bead-ring absolute -left-[47px] top-1 size-7 rounded-full p-[3px] sm:-left-[63px]"><span className="block size-full rounded-full bg-paper-alt" /></span>
                <p className="font-body text-[11px] uppercase tracking-[0.2em] text-clay">{formatDate(e.startsAt, { day: "numeric", month: "short", year: "numeric" })}</p>
                <h3 className="mt-1 text-2xl text-ink"><a href={`/events/${e.slug}`} className="hover:text-clay-dark">{e.title}</a></h3>
                <p className="mt-1 max-w-2xl text-ink-soft">{e.summary}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-24">
        <Container className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <Eyebrow>The Anthropic connection</Eyebrow>
            <h2 className="mt-4 text-5xl leading-tight text-ink">Independent, and in service of the community</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">CCK is an independent, volunteer-run community led by Kenya&apos;s Claude Community Ambassador. Anthropic supports it through the Claude Community Ambassadors program. It is not a sales channel.</p>
            <p className="mt-8 font-body text-[11px] uppercase tracking-[0.2em] text-ink-muted">Supported by</p>
            <ul className="mt-4 flex flex-wrap gap-3">
              {["Anthropic", ...partners].map((p) => <li key={p} className="rounded-full border border-sand-2 bg-paper-card px-4 py-2 text-sm font-semibold text-ink">{p}</li>)}
            </ul>
            <p className="mt-4 text-sm text-ink-muted">Anthropic, via the Claude Community Ambassadors program, and the venues that open their doors to us.</p>
          </div>
          {media.presenting && <Photo photo={media.presenting} className="aspect-[4/3] rounded-[var(--card-radius)]" sizes="(min-width: 1024px) 45vw, 100vw" />}
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
