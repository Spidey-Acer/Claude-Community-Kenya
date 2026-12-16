import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, ChevronDown, Trophy } from "lucide-react";
import {
  BADGE_CLAY, BTN_PRIMARY, H2, LEAD, LINK, META, Masthead, NewTabNote,
  PANEL_DARK, SectionHeading, SUBHEAD, WRAP,
} from "@/components/karibu/kit";
import { impactLabTees, merchEvents } from "@/data/merch";

const description = "Explore the Mombasa and Nairobi editions of the Impact Lab tees and find your team’s prize.";

export const metadata: Metadata = {
  title: "Impact Lab merch and prizes",
  description,
  alternates: { canonical: "/merch" },
  openGraph: {
    title: "Impact Lab merch and prizes", description, url: "/merch", type: "website",
    images: [COMMUNITY_SHARE_IMAGE],
  },
  robots: { index: false },
};

const imageSizes = "(min-width: 1180px) 534px, (min-width: 768px) calc(50vw - 56px), calc(100vw - 40px)";

function TeeGallery({ design }: { design: (typeof impactLabTees)[number] }) {
  const heading = `design-${design.code}`;
  return (
    <section aria-labelledby={heading} className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 id={heading} className={H2}>{design.name}</h2>
        <span className={BADGE_CLAY}>Design {design.code}</span>
      </div>
      <div className="space-y-4">
        {design.editions.map(({ city, image, alt }) => (
          <figure key={city}>
            <Image
              src={image}
              alt={alt}
              width={1600}
              height={1067}
              sizes={imageSizes}
              loading={design.code === "B" && city === "Mombasa" ? "eager" : "lazy"}
              className="h-auto w-full rounded-card bg-paper-alt"
            />
            <figcaption className="flex items-center justify-between gap-3">
              <span className="font-inter text-body font-semibold text-ink">{city}</span>
              <a href={image} target="_blank" rel="noopener noreferrer" className={`${LINK} gap-1`}>
                View full size<span className="sr-only">, {design.name} in {city}</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
                <NewTabNote />
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      <details className="group mt-2 border-y border-sand">
        <summary className="flex min-h-ctl cursor-pointer list-none items-center justify-between gap-2 font-inter text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
          Print details<span className="sr-only"> for {design.name}</span>
          <ChevronDown className="size-5 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <Image
          src={design.sheet.image}
          alt={design.sheet.alt}
          width={1600}
          height={1833}
          sizes={imageSizes}
          className="h-auto w-full rounded-card"
        />
        <a className={`${LINK} gap-1`} href={design.sheet.image} target="_blank" rel="noopener noreferrer">
          Open {design.name} print sheet <ArrowUpRight className="size-4" aria-hidden="true" />
          <NewTabNote />
        </a>
      </details>
    </section>
  );
}

function Winners() {
  return (
    <section id="winners" aria-labelledby="winners-heading" className="border-t border-sand bg-paper-alt">
      <div className={`${WRAP} space-y-8 py-10 lg:py-16`}>
        <SectionHeading id="winners-heading" title="Winners and prizes" />
        {merchEvents.map(({ event, date, city, winners }) => (
          <article key={`${event}-${city}-${date}`}>
            <h3 className={SUBHEAD}>{event}</h3>
            <p className={`${LEAD} mt-1`}>{city} · {date}</p>
            <ul className="mt-5 grid gap-4 lg:grid-cols-3">
              {winners.map(({ team, track, champion, prize }) => (
                <li
                  key={team}
                  className={`flex flex-col p-6 ${champion ? PANEL_DARK : "rounded-panel border border-sand bg-paper-card text-ink"}`}
                >
                  {champion ? (
                    <p className="flex items-center gap-2 font-inter text-small font-semibold text-clay-light">
                      <Trophy className="size-4" aria-hidden="true" /> Overall champion
                    </p>
                  ) : (
                    <p className="font-inter text-small font-semibold text-clay">Track winner</p>
                  )}
                  <h4 className="mt-3 font-display text-title font-medium">{team}</h4>
                  <p className={`mb-6 mt-1 ${champion ? "font-inter text-caption text-on-panel-dark-muted" : META}`}>
                    {champion ? `${track} track winner` : track}
                  </p>
                  <p className={`mt-auto border-t pt-4 font-inter text-body lg:min-h-[calc(2lh+1rem+1px)] ${champion ? "border-on-panel-dark-muted/40" : "border-sand"}`}>
                    {prize === "TBC" ? "Prize to be announced" : prize}
                  </p>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function MerchPage() {
  return (
    <>
      <div className={`${WRAP} py-8 sm:py-12 lg:py-16`}>
        <div className="mb-8 flex flex-col items-start gap-5 border-b border-sand pb-8 lg:mb-10 lg:flex-row lg:items-center lg:justify-between lg:pb-10">
          <Masthead
            flush
            title="Impact Lab merch"
            lead="Explore the Mombasa and Nairobi editions of two black tees printed in ivory and terracotta."
          />
          <a href="#winners" className={BTN_PRIMARY}>
            Winners and prizes <ArrowDown className="size-5" aria-hidden="true" />
          </a>
        </div>
        <div className="grid gap-10 md:grid-cols-2 md:gap-8">
          {impactLabTees.map(design => <TeeGallery key={design.code} design={design} />)}
        </div>
      </div>
      <Winners />
    </>
  );
}
