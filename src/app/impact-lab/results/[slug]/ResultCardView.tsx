import { SiteImage, Slab, SlabMotion } from "@/components/karibu/kit"
import inner from "@/components/karibu/inner/Inner.module.css"
import { SITE_CONFIG } from "@/lib/constants"
import { cardHeadline, cardHonours, resultCardPath, type PublicResultCard } from "@/lib/impact-lab/result-card"
import { CopyLinkButton } from "./CopyLinkButton"

// Literal hex, never a Karibu token: `--paper`/`--ink` re-define themselves
// under the visitor's theme, and this page must be the same ink field for
// everyone. The values are `CARD_POSTER` / `CARD_DARK` in result-card.ts —
// Tailwind only sees a literal class string, so they are repeated here.
const BUTTON =
  "inline-flex w-full items-center justify-center whitespace-nowrap min-h-ctl rounded-ctl px-3 py-3 font-sans text-small font-semibold motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97757]"
const BUTTON_PRIMARY = `${BUTTON} bg-[#D97757] text-[#141413] hover:bg-[#E58A6B]`
const BUTTON_SECONDARY = `${BUTTON} border border-[#FAF9F5]/30 text-[#FAF9F5] hover:bg-[#FAF9F5]/10`

/**
 * The page body, split from the data fetch so it can be rendered with a
 * known card (the fetch needs a published run in the database).
 *
 * One block per honour (see `cardHonours`): the card image, then its
 * download buttons. Share and Copy link sit on the first block only, since
 * they act on the page, not on one card. The second card and beyond get a
 * one-line heading naming the honour.
 */
export function ResultCardView({ card, slug }: { card: PublicResultCard; slug: string }) {
  const path = resultCardPath(slug)
  const url = `${SITE_CONFIG.url}${path}`
  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
  const honours = cardHonours(card)
  const headline = cardHeadline(card, honours[0])

  return (
    <main className={`${inner.fixedPaper} min-h-screen bg-[#141413] px-4 py-10 sm:py-16`}>
      <SlabMotion />
      <div className="mx-auto w-full max-w-[780px]">
        <h1 className="sr-only">{headline}</h1>

        {honours.map((honour, index) => {
          const query = index === 0 ? "" : `?honour=${index}`
          const cardSrc = (size: "square" | "portrait" | "story") => `${path}/card/${size}${query}`
          return (
            <section key={honour.slug} className={index === 0 ? "" : "mt-14"}>
              {index > 0 && (
                <h2 className="mb-5 text-center font-sans text-body font-semibold text-[#FAF9F5]">Also: {honour.label}</h2>
              )}

              {/* Keep the download uncached. The fallback carries the same public honour. */}
              <div className="mx-auto w-full max-w-[560px] pr-3">
                <Slab form="print">
                <div className="relative aspect-square overflow-hidden">
                <SiteImage
                  src={cardSrc("square")}
                  fill
                  unoptimized
                  alt={cardHeadline(card, honour)}
                  fallback={
                    <div className="flex h-full flex-col bg-[#FAF9F5]">
                      <p className="my-auto break-words px-6 font-display text-title text-[#141413]">
                        {cardHeadline(card, honour)}
                      </p>
                    </div>
                  }
                />
                </div>
                </Slab>
              </div>

              <div className={`mt-8 grid grid-cols-1 gap-2 ${index === 0 ? "md:grid-cols-5" : "md:grid-cols-3"}`}>
                <a href={cardSrc("square")} download className={BUTTON_SECONDARY}>
                  Download square
                </a>
                <a href={cardSrc("portrait")} download className={BUTTON_SECONDARY}>
                  Download portrait
                </a>
                <a href={cardSrc("story")} download className={BUTTON_SECONDARY}>
                  Download story
                </a>
                {index === 0 && (
                  <>
                    <a href={linkedInShareUrl} target="_blank" rel="noopener noreferrer" className={BUTTON_PRIMARY}>
                      Share on LinkedIn
                    </a>
                    <CopyLinkButton url={url} className={BUTTON_SECONDARY} />
                  </>
                )}
              </div>
            </section>
          )
        })}

        <p className="mt-4 text-center font-sans text-caption leading-relaxed text-[#B8AE9C]">
          Square for LinkedIn and X, portrait for Instagram, story for WhatsApp status and Instagram stories.
        </p>

        <p className="mt-8 text-center font-sans text-caption leading-relaxed text-[#A89F90]">
          Hosted by Claude Community Kenya in Nairobi. Scores and judges&apos; notes stay private to the team.
        </p>
      </div>
    </main>
  )
}
