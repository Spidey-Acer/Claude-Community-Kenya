import Link from "next/link";
import type { ReactNode } from "react";
import type { Event, FaqItem, Post } from "@/redesign/data/types";
import { site } from "@/redesign/data/site";
import { cn, formatDate, monthYear } from "@/redesign/lib/format";
import { BeadRing, Contours, KikoiRule } from "@/redesign/patterns/Patterns";
import { Photo } from "@/redesign/ui/Photo";
import { EventPoster } from "@/redesign/ui/EventPoster";
import { Chip, Container, Eyebrow } from "@/redesign/ui/Primitives";
import { cityTone, toneClass, toneFor } from "@/redesign/lib/tones";

/** Interior page hero: big type, layered pattern backdrop, optional aside. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  aside,
  tone = "paper",
}: { eyebrow: string; title: ReactNode; lead?: ReactNode; children?: ReactNode; aside?: ReactNode; tone?: "paper" | "clay" | "ink" }) {
  const dark = tone !== "paper";
  return (
    <section className={cn("relative isolate overflow-hidden", tone === "paper" && "bg-paper", tone === "clay" && "bg-clay text-paper-card", tone === "ink" && "bg-night text-on-dark")}>
      <Contours className="pointer-events-none absolute -right-56 -top-72 -z-10 size-[1000px]" stroke={dark ? "rgba(251,247,240,0.16)" : "var(--sand-2)"} />
      <Container className="relative grid gap-12 pb-16 pt-14 sm:pb-20 sm:pt-20 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
        <div>
          <div data-hero style={{ ["--i" as string]: 0 }}><Eyebrow tone={dark ? "light" : "clay"}>{eyebrow}</Eyebrow></div>
          <h1 data-hero style={{ ["--i" as string]: 1 }} className={cn("mt-6 text-[2.9rem] leading-[0.98] tracking-[-0.025em] sm:text-7xl lg:text-[5.25rem]", dark ? "text-on-dark" : "text-ink")}>{title}</h1>
          {lead && <p data-hero style={{ ["--i" as string]: 2 }} className={cn("mt-7 max-w-2xl text-lg leading-relaxed sm:text-xl", dark ? "text-on-band-soft" : "text-ink-soft")}>{lead}</p>}
          {children && <div data-hero style={{ ["--i" as string]: 3 }} className="mt-9">{children}</div>}
        </div>
        {aside && <div data-hero style={{ ["--i" as string]: 3 }} className="relative">{aside}</div>}
      </Container>
    </section>
  );
}

export function CtaBand({ title = "Come build with us.", lead = "No fees, no application. Say hi, tell us your city and what you are curious about, and come to the next meetup." }: { title?: string; lead?: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-clay text-paper-card">
      <BeadRing size={560} className="pointer-events-none absolute -right-40 top-1/2 -z-10 -translate-y-1/2 opacity-25 [&_circle]:fill-paper-card" />
      <BeadRing size={300} className="pointer-events-none absolute -left-24 -top-24 -z-10 opacity-15 [&_circle]:fill-ink" />
      <Container className="flex flex-col items-start gap-8 py-20 sm:py-24 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <p className="font-body text-xs uppercase tracking-[0.26em] text-on-band-soft">Join us</p>
          <h2 className="mt-4 text-5xl leading-[1] text-paper-card sm:text-7xl">{title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-paper-card">{lead}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={site.links.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-13 items-center rounded-full bg-paper-card px-7 font-semibold text-clay-dark shadow-[var(--shadow-lift)] hover:bg-white">Join on WhatsApp<span className="sr-only"> (opens in a new tab)</span></a>
          <a href={site.links.discord} target="_blank" rel="noopener noreferrer" className="inline-flex h-13 items-center rounded-full border-[1.5px] border-paper-card/80 px-7 font-semibold text-paper-card hover:bg-paper-card/10">Join Discord<span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </Container>
      <KikoiRule />
    </section>
  );
}

export function EventCard({ event, priority }: { event: Event; priority?: boolean }) {
  return (
    <article className={cn("group relative flex flex-col overflow-hidden cck-card cck-card-flush cck-card-hover", toneClass(cityTone(event.city)))}>
      <div className="relative">
        {event.cover.src ? <Photo photo={event.cover} className="aspect-[4/3]" priority={priority} /> : <EventPoster event={event} className="aspect-[4/3]" showDate={false} />}
        <div className="absolute right-4 top-4 flex flex-col items-center rounded-2xl bg-paper-card px-3 py-2 text-center shadow-[var(--shadow-card)]">
          <span className="font-body text-[10px] uppercase tracking-[0.18em] text-clay">{formatDate(event.startsAt, { month: "short" })}</span>
          <span className="font-serif text-3xl leading-none text-ink">{formatDate(event.startsAt, { day: "numeric" })}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="outline">{event.city}</Chip>
          <Chip>{event.kind}</Chip>
          {event.attendees ? <span className="text-xs text-ink-muted">{event.attendees}+ came</span> : null}
        </div>
        <h3 className="cck-card-title mt-4">
          <Link href={`/events/${event.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {event.title}
          </Link>
        </h3>
        <p className="cck-card-body mt-2 line-clamp-3">{event.summary}</p>
        <p className="cck-card-next mt-auto pt-5">{monthYear(event.startsAt)} · {event.status === "past" ? "Recap" : "Register"} →</p>
      </div>
    </article>
  );
}

export function PostCard({ post, large }: { post: Post; large?: boolean }) {
  return (
    <article className={cn("group relative flex h-full flex-col cck-card cck-card-hover", large ? "tone-ink sm:p-10" : toneClass(toneFor(post.tags[0] ?? post.slug)))}>
      <p className="cck-card-label">{formatDate(post.publishedAt)} · {post.readingMinutes} min read</p>
      <h3 className={cn("cck-card-title mt-4", large ? "text-4xl sm:text-5xl" : "text-[1.6rem]")}>
        <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-hover:text-clay-dark">{post.title}</Link>
      </h3>
      <p className={cn("mt-4 leading-relaxed text-ink-soft", large ? "text-lg" : "line-clamp-3 text-[15px]")}>{post.excerpt}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        {post.tags.slice(0, 3).map((t) => <Chip key={t}>{t}</Chip>)}
      </div>
    </article>
  );
}

export function FaqList({ items, className }: { items: FaqItem[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-sand-2 overflow-hidden cck-card tone-paper cck-card-flush", className)}>
      {items.map((f, i) => (
        <details key={f.id} className="group" open={i === 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-5 text-left font-serif text-xl text-ink marker:hidden hover:bg-paper sm:px-8 [&::-webkit-details-marker]:hidden">
            {f.question}
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-sand-2 text-clay transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="px-6 pb-6 text-[15.5px] leading-relaxed text-ink-soft sm:px-8">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function Breadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="font-body text-[11px] uppercase tracking-[0.18em] text-ink-muted">
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {it.href ? <Link href={it.href} className="hover:text-clay">{it.label}</Link> : <span aria-current="page" className="text-ink">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export { Eyebrow };
