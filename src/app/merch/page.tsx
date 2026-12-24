import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import {
  BTN_OUTLINE, BTN_PRIMARY, LEAD, META, Masthead, NewTabNote, SectionHeading, Slab, SlabMotion, SUBHEAD, WRAP,
} from "@/components/karibu/kit";
import { Ticket } from "@/components/karibu/inner/Ticket";
import inner from "@/components/karibu/inner/Inner.module.css";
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
      <p className={`${inner.kicker} mb-2`}>Design {design.code}</p>
      <h2 id={heading} className={`${inner.heading} mb-6 text-ink`}>{design.name}</h2>
      <div className="space-y-10">
        {design.editions.map(({ city, image, alt }) => (
          <figure key={city} data-slab-group="">
            <Slab form="print" className={inner.lead}>
            <Image
              src={image}
              alt={alt}
              width={1600}
              height={1067}
              sizes={imageSizes}
              loading={design.code === "B" && city === "Mombasa" ? "eager" : "lazy"}
              className="h-auto w-full bg-paper-alt"
            />
            </Slab>
            <figcaption className="mt-6 flex items-center justify-between gap-3">
              <span className={SUBHEAD}>{city}</span>
              <a href={image} target="_blank" rel="noopener noreferrer" className={BTN_OUTLINE}>
                View full size<span className="sr-only">, {design.name} in {city}</span>
                <NewTabNote />
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      <details className="group mt-8 border-y border-sand">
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
        <a className={`${BTN_OUTLINE} my-4`} href={design.sheet.image} target="_blank" rel="noopener noreferrer">
          Open {design.name} print sheet
          <NewTabNote />
        </a>
      </details>
    </section>
  );
}

function Winners() {
  return (
    <section id="winners" aria-labelledby="winners-heading" className="border-t border-sand bg-paper-alt">
      <div className={`${WRAP} py-12 lg:py-20`}>
        <SectionHeading id="winners-heading" title="Winners and prizes" large />
        {merchEvents.map(({ event, date, city, winners }) => (
          <article key={`${event}-${city}-${date}`}>
            <h3 className={SUBHEAD}>{event}</h3>
            <p className={`${LEAD} mt-1`}>{city} · {date}</p>
            <ul className="mt-6 grid gap-x-3 gap-y-4 lg:grid-cols-3">
              {winners.map(({ team, track, champion, prize }) => (
                <li key={team}>
                  <Ticket shape="top" strong={champion} stub={<p>{champion ? "Overall champion" : "Track winner"}</p>}>
                    <h4 className={`${inner.words} text-ink`}>{team}</h4>
                    <p className={`${META} mb-6 mt-2`}>{champion ? `${track} track winner` : track}</p>
                    <p className="mt-auto font-inter text-body font-semibold text-ink">
                      {prize === "TBC" ? "Prize to be announced" : prize}
                    </p>
                  </Ticket>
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
      <SlabMotion />
          <Masthead
            title="Impact Lab merch"
            lead="Explore the Mombasa and Nairobi editions of two black tees printed in ivory and terracotta."
          >
            <a href="#winners" className={`${BTN_PRIMARY} mt-6`}>Winners and prizes</a>
          </Masthead>
      <div className={`${WRAP} pb-14 lg:pb-20`}>
        <div className="grid gap-16 md:grid-cols-2 md:gap-10">
          {impactLabTees.map(design => <TeeGallery key={design.code} design={design} />)}
        </div>
      </div>
      <Winners />
    </>
  );
}
