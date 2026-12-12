import type { Metadata } from "next";
import { Container, Eyebrow, SectionHeader } from "@/redesign/ui/Primitives";
import { ButtonLink } from "@/redesign/ui/Button";
import { BeadRing, KenyaMap } from "@/redesign/patterns/Patterns";
import { Photo } from "@/redesign/ui/Photo";
import { loadMedia } from "@/redesign/lib/visible-media";
import { site } from "@/redesign/data/site";

export const metadata: Metadata = { title: "Join", description: "Join Claude Community Kenya for free: WhatsApp, Discord and meetups in Nairobi, Mombasa and Kisumu." };

const cities = [
  { name: "Nairobi", note: "Monthly meetups, workshops and Impact Labs at Hackhouse Africa and friends.", href: site.links.lumaNairobi, cta: "Nairobi calendar" },
  { name: "Mombasa", note: "Claude for Everyone and career talks with the Technical University of Mombasa.", href: site.links.lumaMombasa, cta: "Mombasa calendar" },
  { name: "Kisumu", note: "Mini hackathons with Zone01 Kisumu. A city host role is open.", href: "/get-involved?role=volunteer", cta: "Host in Kisumu" },
];

export default async function JoinPage() {
  const media = await loadMedia();
  return (
    <>
      <section className="relative isolate overflow-hidden bg-clay text-paper-card">
        <BeadRing size={760} className="pointer-events-none absolute -right-60 -top-52 -z-10 opacity-20 [&_circle]:fill-paper-card" />
        <Container className="grid gap-12 pb-20 pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p data-hero style={{ ["--i" as string]: 0 }} className="font-body text-xs uppercase tracking-[0.26em] text-on-band-soft">Join · free, always</p>
            <h1 data-hero style={{ ["--i" as string]: 1 }} className="mt-6 font-display text-[clamp(3.6rem,19vw,5rem)] leading-[0.85] text-paper-card sm:text-[9rem]">Welcome.</h1>
            <p data-hero style={{ ["--i" as string]: 2 }} className="mt-6 max-w-xl text-xl text-paper-card">No fees, no application. Three ways in, and you can do all of them in the next five minutes.</p>
            <ol data-hero style={{ ["--i" as string]: 3 }} className="mt-9 grid gap-3 sm:grid-cols-3">
              {[["01", "WhatsApp", site.links.whatsapp], ["02", "Discord", site.links.discord], ["03", "Next event", "/events"]].map(([n, l, h]) => (
                <li key={n}><a href={h} {...(h.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="group flex h-full flex-col rounded-2xl bg-black/10 p-4 ring-1 ring-paper-card/25 transition hover:bg-paper-card hover:text-clay-dark"><span className="font-body text-xs">{n}</span><span className="mt-6 text-lg font-semibold">{l} →</span></a></li>
              ))}
            </ol>
          </div>
          <div className="relative hidden lg:block">
            {media.audience && <Photo photo={media.audience} priority className="aspect-[4/5] rounded-[var(--card-radius)] shadow-[var(--shadow-lift)]" sizes="40vw" />}
            {media.micQuestion && <Photo photo={media.micQuestion} className="absolute -bottom-10 -left-14 aspect-square w-52 rounded-[var(--card-radius)] ring-8 ring-clay" sizes="210px" />}
          </div>
        </Container>
        <div aria-hidden="true" className="kanga-strip h-3" />
      </section>

      <section className="py-24">
        <Container>
          <SectionHeader eyebrow="Pick your city" title="Three cities, one community" />
          <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
            <ul className="grid gap-5 md:grid-cols-3">
              {cities.map((c, i) => (
                <li key={c.name} className={`flex flex-col rounded-[1.75rem] p-7 ${i === 0 ? "bg-night text-on-dark" : "border border-sand-2/80 bg-paper-card"}`}>
                  <p className={`font-display text-5xl ${i === 0 ? "text-clay-light" : "text-clay"}`}>{c.name}</p>
                  <p className={`mt-4 flex-1 ${i === 0 ? "text-on-dark-soft" : "text-ink-soft"}`}>{c.note}</p>
                  <ButtonLink href={c.href} external={c.href.startsWith("http")} variant={i === 0 ? "light" : "secondary"} className="mt-6 self-start">{c.cta}</ButtonLink>
                </li>
              ))}
            </ul>
            <div className="cck-card tone-oat"><KenyaMap className="mx-auto w-full max-w-[260px]" fill="var(--paper-card)" /></div>
          </div>
        </Container>
      </section>

      <section className="bg-paper-alt py-24">
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <Eyebrow>Get on the list</Eyebrow>
            <h2 className="mt-4 text-5xl text-ink">Join where the community talks</h2>
            <p className="mt-4 text-lg text-ink-soft">There is no form to fill in. Join the WhatsApp community or the Discord server, and every meetup invite reaches you there and on Luma.</p>
            <ol className="mt-10 divide-y divide-sand-2 border-y border-sand-2">
              {[
                ["01", "Join WhatsApp or Discord, or both."],
                ["02", "Meetup invites go out on WhatsApp and Luma first."],
                ["03", "Every event is free, and you can leave at any time."],
              ].map(([n, t]) => (
                <li key={n} className="flex gap-5 py-4 text-[15.5px] text-ink">
                  <span className="text-[13px] font-medium text-clay">{n}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:self-center">
            {[
              { name: "WhatsApp", note: "The main community room. Questions, event invites and help from other builders.", href: site.links.whatsapp, cta: "Join on WhatsApp" },
              { name: "Discord", note: "Longer threads, project help and channels for each city.", href: site.links.discord, cta: "Join on Discord" },
            ].map((c) => (
              <div key={c.name} className="cck-card flex flex-col bg-paper-card">
                <p className="font-display text-4xl text-clay">{c.name}</p>
                <p className="mt-4 flex-1 text-ink-soft">{c.note}</p>
                <ButtonLink href={c.href} external className="mt-6 self-start">{c.cta}</ButtonLink>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
