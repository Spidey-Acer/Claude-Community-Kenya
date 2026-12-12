/**
 * Partners, in the touch of the F1 partner wall: a grid of equal cells split by hairlines, a small
 * "Our partners" label over a poster headline, and a Claude-orange wash on hover.
 * Official logos (sources in src/data/partners.ts) shown as one-colour masks: a light tint on dark,
 * dark on light, and dark on the orange wash. The name stays as the accessible label.
 * Round 7: logos render at 62% of their base size (about 38% smaller), still centred in their cells.
 */
import type { CSSProperties } from "react";
import { Container } from "@/redesign/ui/Primitives";
import type { Partner } from "@/redesign/data/partners";

/** Scale applied to each logo's base size (partners.ts); round 7 asked for smaller logos. */
const LOGO_SCALE = 0.62;

export function PartnersBand({ partners }: { partners: Partner[] }) {
  return (
    <section aria-labelledby="partners-title" className="cck-grain relative bg-paper-alt pb-20 pt-24 text-ink sm:pt-28">
      <Container>
        <div aria-hidden="true" className="h-3 w-48 bg-claude-orange [clip-path:polygon(0_0,100%_0,calc(100%-12px)_100%,0_100%)]" />
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[12px] font-medium uppercase text-ink-muted">Our partners</p>
            <h2 id="partners-title" className="cck-poster mt-3 text-[clamp(48px,6.4vw,104px)]">Supported by</h2>
          </div>
          <p className="max-w-sm text-[14px] leading-relaxed text-ink-muted">Anthropic supports CCK through the Claude Community Ambassadors program. Venues and partners make the rooms possible.</p>
        </div>
        <ul className="mt-12 grid grid-cols-2 border-l border-t border-ink/12 text-[12px] sm:grid-cols-3 sm:text-[14px] lg:grid-cols-5 lg:text-[16px]">
          {partners.map((p) => (
            <li key={p.name} data-reveal className="group relative grid min-h-24 place-items-center last:col-span-2 sm:last:col-span-1 border-b border-r border-ink/12 p-4 sm:min-h-28 sm:p-6">
              <span aria-hidden="true" className="absolute inset-0 origin-bottom scale-y-0 bg-claude-orange transition-transform duration-300 [transition-timing-function:var(--ease-ui)] group-hover:scale-y-100" />
              <span
                role="img"
                aria-label={p.name}
                title={p.name}
                data-partner-logo
                className="relative block bg-current text-ink-soft transition-colors duration-300 [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain] group-hover:text-[#141413]"
                style={{ width: `${(p.w * LOGO_SCALE) / 16}em`, height: `${(p.h * LOGO_SCALE) / 16}em`, maskImage: `url(${p.logo})`, WebkitMaskImage: `url(${p.logo})` } as CSSProperties}
              />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
