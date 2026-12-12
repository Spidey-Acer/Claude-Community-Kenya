"use client";

/**
 * "Pick your role", in the touch of Champions for Good: a bright flat field, huge black
 * condensed capitals set low and left, flat solid geometric shapes that tumble in as you
 * scroll, and flat cards with no shadows, big pictograms and round icon pills.
 * Four cards are held as a fanned deck. On desktop the deck spreads into a row
 * as you scroll (scrubbed, editorial ease). On phones it is a native swipe stack.
 * Reduced motion: the row, already spread, with no scrub.
 */
import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { motion, EASE, MQ, SCRUB } from "@/redesign/lib/motion";
import { Container } from "@/redesign/ui/Primitives";
import { ClawdFigure, type Figure } from "./ClawdFigure";

const roles: { n: string; title: string; body: string; cta: string; href: string; fig: Figure; tone: string }[] = [
  { n: "01", title: "Member", body: "Join the WhatsApp room, come to a meetup and build beside people who have used the tool.", cta: "Join free", href: "/join", fig: "typing", tone: "cck-card tone-oat" },
  { n: "02", title: "Speaker", body: "Show what you built in five minutes. Lightning talks, demos and honest war stories.", cta: "Offer a talk", href: "/get-involved", fig: "presenting", tone: "cck-card tone-ink" },
  { n: "03", title: "Host a city", body: "Bring CCK to your campus or town. We help with the format, the invites and the credits.", cta: "Host a city", href: "/get-involved", fig: "flag", tone: "cck-card tone-clay" },
  { n: "04", title: "Partner", body: "Open your venue, fund a build day or mentor a team. Always free for the people who come.", cta: "Partner with us", href: "/get-involved", fig: "pair", tone: "cck-card tone-lavender" },
];

export function RoleDeck() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const { gsap } = motion();
    const mm = gsap.matchMedia();
    mm.add(MQ.desktop, () => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-role]", el);
      const mid = (cards.length - 1) / 2;
      gsap.fromTo(
        cards,
        {
          xPercent: (i: number) => (mid - i) * 92,
          yPercent: (i: number) => Math.abs(i - mid) * 6,
          rotation: (i: number) => (i - mid) * 7,
        },
        {
          xPercent: 0,
          yPercent: 0,
          rotation: (i: number) => (i - mid) * 1.2,
          ease: EASE.editorial,
          scrollTrigger: { trigger: el.querySelector("[data-deck]"), start: SCRUB.start, end: "bottom 75%", scrub: SCRUB.scrub },
        },
      );
    });
    mm.add(MQ.full, () => {
      gsap.utils.toArray<HTMLElement>("[data-shape]", el).forEach((sh, i) => {
        gsap.fromTo(sh, { y: -160 - i * 60, rotation: -40 + i * 25 }, {
          y: 0, rotation: Number(sh.dataset.shape), ease: "none",
          scrollTrigger: { trigger: el, start: "top 90%", end: "top 20%", scrub: SCRUB.scrub },
        });
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} aria-labelledby="roles-title" className="relative overflow-hidden bg-paper-card py-24 sm:py-32">
      <Container>
        <div className="relative grid min-h-[22rem] items-end lg:grid-cols-[1fr_24rem]">
          <div data-reveal>
            <p className="cck-poster text-[22px] text-ink">Your turn.</p>
            <h2 id="roles-title" className="cck-poster mt-1 text-[clamp(64px,11vw,188px)] text-ink">Pick your<br />role.</h2>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 hidden h-full w-[26rem] lg:block">
            <span data-shape="0" className="absolute left-[38%] top-[6%] size-14 rounded-full bg-ink" />
            <span data-shape="12" className="absolute left-[52%] top-[36%] h-10 w-28 rounded-full bg-claude-orange" />
            <span data-shape="-18" className="absolute left-[14%] top-[44%] h-14 w-28 rounded-t-full bg-ink" />
            <span data-shape="8" className="absolute left-[78%] top-[20%] size-16 rounded-full border-[10px] border-ink" />
            <span data-shape="30" className="absolute left-[70%] top-[72%] size-0 border-x-[28px] border-b-[48px] border-x-transparent border-b-ink" />
          </div>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-ink-soft lg:col-start-1">Every role is volunteer and every event is free. Come as you are. <span className="lg:hidden">Swipe through the deck.</span></p>
        </div>
      </Container>
      <ul data-deck className="cck-rail mx-auto mt-14 flex max-w-7xl snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 sm:px-8 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible">
        {roles.map((r) => (
          <li key={r.n} data-role className="w-[82%] shrink-0 snap-center sm:w-[46%] lg:w-auto">
            <Link href={r.href} className={`cck-card-hover group flex h-full min-h-[29rem] flex-col ${r.tone}`}>
              <div className="flex items-start justify-between">
                <span className="cck-card-label">{r.n}</span>
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-current/10 ring-1 ring-current/30 transition-transform duration-300 group-hover:rotate-90">
                  <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>
                </span>
              </div>
              <div className="cck-card-media my-5 grid flex-1 place-items-center bg-paper p-5">
                <ClawdFigure kind={r.fig} className="w-full max-w-[12rem] transition-transform duration-500 group-hover:scale-105" />
              </div>
              <p className="cck-card-title text-[2rem]">{r.title}</p>
              <p className="cck-card-body mt-2">{r.body}</p>
              <span className="mt-5 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-current/10 px-4 text-[13.5px] font-medium ring-1 ring-current/25">{r.cta} <span aria-hidden="true" className="cck-arrow">›</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
