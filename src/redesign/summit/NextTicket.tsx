"use client";

/**
 * Fixed "Next meetup" ticket: bottom-left on desktop, a slim bottom bar on phones.
 * It waits until the hero buttons have scrolled away, hides over the KE hero and the footer,
 * and on desktop it also checks what lies under its resting spot on every scroll frame: if any
 * text, link, button or image would be covered, it slides away until the spot is clear.
 */
import { useEffect, useRef } from "react";
import type { Event } from "@/redesign/data/types";
import { site } from "@/redesign/data/site";
import { formatDate } from "@/redesign/lib/format";

export function NextTicket({ next }: { next: Event | null }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const covers = Array.from(document.querySelectorAll("footer, [data-ticket-hide]"));
    const over = new Set<Element>();
    const desktop = window.matchMedia("(min-width: 640px)");
    const CONTENT = "p,h1,h2,h3,h4,h5,a,button,img,li,label,input,textarea,select,figcaption,blockquote,dt,dd,td,th";
    let blocked = false;
    let raf = 0;

    // On desktop, look at what sits under the ticket's resting spot. If any readable or
    // clickable element would be covered, the ticket steps aside until the spot is clear.
    const sample = () => {
      raf = 0;
      // The resting spot plus a 10px safety margin on every side.
      const M = 10;
      // Resting spot, even while the ticket is slid away: bottom-left on desktop, full width at the bottom on phones.
      const w = el.offsetWidth + M * 2, h = el.offsetHeight + M * 2;
      const left = (desktop.matches ? 20 : 0) - M, bottom = window.innerHeight - (desktop.matches ? 20 : 0) + M, top = bottom - h;
      const vpArea = window.innerWidth * window.innerHeight;
      blocked = false;
      // A 24px grid, so even a small logo or icon under the ticket is found.
      const nx = Math.ceil(w / 24), ny = Math.ceil(h / 24);
      outer: for (let ix = 0; ix <= nx; ix++) {
        for (let iy = 0; iy <= ny; iy++) {
          const x = Math.max(0, left + ((w * ix) / nx));
          const y = Math.min(window.innerHeight - 1, top + ((h * iy) / ny));
          for (const hit of document.elementsFromPoint(x, y)) {
            if (el.contains(hit)) continue;
            const c = hit.closest(CONTENT);
            if (!c || el.contains(c)) continue;
            const r = c.getBoundingClientRect();
            if (r.width * r.height > vpArea * 0.5) continue;
            blocked = true;
            break outer;
          }
        }
      }
      // Decorative photos ignore the pointer, so elementsFromPoint cannot see them: check their boxes.
      if (!blocked) {
        for (const a of document.querySelectorAll("[data-ticket-avoid]")) {
          const r = a.getBoundingClientRect();
          if (r.width && r.right > left && r.left < left + w && r.bottom > top && r.top < bottom) { blocked = true; break; }
        }
      }
      apply();
    };
    const apply = () => {
      el.dataset.hidden = blocked || over.size > 0 || window.scrollY < window.innerHeight * 0.45 ? "true" : "false";
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(sample); };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? over.add(e.target) : over.delete(e.target)));
      queue();
    }, { rootMargin: "0px 0px -40px 0px" });
    covers.forEach((c) => io.observe(c));
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    queue();
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  const when = next ? formatDate(next.startsAt, { day: "numeric", month: "short" }) : "Date to be announced";
  const where = next ? next.city : "Nairobi · Mombasa · Kisumu";
  const href = next?.lumaUrl ?? site.links.whatsapp;
  const cta = next?.lumaUrl ? "Register" : "Get the invite";

  return (
    <div
      ref={ref}
      data-hidden="true"
      data-next-ticket
      className="fixed inset-x-0 bottom-0 z-40 transition-[transform,opacity] duration-300 [transition-timing-function:var(--ease-ui)] data-[hidden=true]:pointer-events-none data-[hidden=true]:translate-y-[120%] data-[hidden=true]:opacity-0 sm:inset-x-auto sm:bottom-5 sm:left-5"
    >
      <div className="flex items-stretch border-t border-ink/10 bg-paper-card shadow-[0_-10px_30px_-18px_rgba(35,32,27,0.5)] sm:overflow-hidden sm:rounded-2xl sm:border sm:shadow-[var(--shadow-lift)]">
        <div className="hidden w-2 kikoi sm:block" aria-hidden="true" />
        <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 sm:gap-4 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <p className="font-body text-[11px] uppercase tracking-[0.18em] text-clay">Next meetup</p>
            <p className="truncate text-[14.5px] font-semibold text-ink sm:text-base">{when}</p>
            <p className="hidden truncate text-[13px] text-ink-muted sm:block">{where}</p>
          </div>
          <span aria-hidden="true" className="hidden h-10 border-l-2 border-dashed border-sand-2 sm:block" />
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex h-10 shrink-0 items-center rounded-full bg-ink px-4 text-sm font-semibold text-paper-card transition-colors duration-200 hover:bg-claude-black"
          >
            {cta}
            <span className="sr-only"> for the next meetup (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
