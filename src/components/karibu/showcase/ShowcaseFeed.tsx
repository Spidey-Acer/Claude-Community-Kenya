"use client"

/**
 * ShowcaseFeed: the public `/showcase` listing, built for a phone. Order:
 * title, lead and one "Share your work" button; a sticky row of scrolling
 * chips (type, then sort once there are enough posts); the first post that has
 * a picture, large; the rest, one column on a phone and three from `lg`; then
 * the join band.
 *
 * Filter state is URL-driven (`useSearchParams` + `router.push`) because the
 * server page does the filtering and paging. Three empty states, since
 * "nothing posted yet", "nothing matches this filter" and "that page does not
 * exist" read very differently; only the first invites a post, and only the
 * first carries the mascot.
 */

import { useRouter, useSearchParams } from "next/navigation"
import { X } from "lucide-react"
import type { ShowcasePostView } from "@/lib/showcase/queries"
import type { ShowcaseSort } from "@/lib/showcase/ranking"
import { NEED_LABELS, type NeedKey } from "@/lib/showcase/constants"
import { ShowcaseCard } from "@/components/karibu/showcase/ShowcaseCard"
import { FeedPagination, FeedErrorPanel } from "@/components/karibu/FeedPagination"
import { Button, Clawd, LEAD, SlabMotion, WRAP } from "@/components/karibu/kit"
import { CtaBand } from "@/components/karibu/CtaBand"
import objects from "@/components/karibu/objects/Objects.module.css"

/** Below this count, sort chips read as decorative rather than useful. */
const MIN_ITEMS_FOR_SORT_PILLS = 8

/** Type chips; `key` is the `?type=` URL value (see TYPE_PARAM). */
const TYPE_CHIPS: Array<{ key: string | undefined; label: string }> = [
  { key: undefined, label: "All" },
  { key: "project", label: "Projects" },
  { key: "demo", label: "Demos" },
  { key: "tool", label: "Tools" },
  { key: "prompt", label: "Prompts" },
  { key: "workflow", label: "Workflows" },
  { key: "mcp", label: "MCP servers" },
]

const SORTS: Array<{ key: ShowcaseSort; label: string }> = [
  { key: "hot", label: "Hot" },
  { key: "recent", label: "Recent" },
  { key: "popular", label: "Popular" },
  { key: "needs-help", label: "Needs help" },
]

const CHIP_BASE =
  "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 font-inter text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2"
const CHIP_ON = `${CHIP_BASE} border-ink bg-ink text-paper`
const CHIP_OFF = `${CHIP_BASE} border-sand-2 bg-paper-card text-ink hover:border-ink`

interface ShowcaseFeedProps {
  items: ShowcasePostView[]
  total: number
  activeSort: ShowcaseSort
  activeType?: string
  activeEvent?: string
  activeNeed?: string
  page?: number
  dbError?: boolean
}

export function ShowcaseFeed({
  items,
  total,
  activeSort,
  activeType,
  activeEvent,
  activeNeed,
  page = 1,
  dbError = false,
}: ShowcaseFeedProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const hasFilters = Boolean(activeType || activeEvent || activeNeed)

  function update(key: string, value: string | undefined) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    // Changing a filter or sort restarts from the first page: a page number
    // only means anything within the result set it was computed for.
    if (key !== "page") params.delete("page")
    router.push(`/showcase${params.toString() ? `?${params.toString()}` : ""}`)
  }

  // Every returned item already belongs to the filtered event, so the first
  // one's name is the filter's name. When the filter matches zero posts there
  // is no row to read it from, and "selected event" still names the chip to clear.
  const eventLabel = activeEvent ? (items[0]?.eventName ?? "selected event") : null
  const lead = items.find((post) => post.coverImageUrl)
  const rest = items.filter((post) => post !== lead)
  const showSort = total >= MIN_ITEMS_FOR_SORT_PILLS

  return (
    <div className={objects.page}>
      <SlabMotion />
      <div className={`${WRAP} flex flex-col items-start gap-4 pb-6 pt-8 sm:pt-12`}>
        <h1 className={objects.title}>What the community is building.</h1>
        <p className={`${LEAD} max-w-[620px]`}>
          Projects, demos, tools, prompts and workflows from members across the country. React, comment, and help
          each other ship.
        </p>
        <Button href="/showcase/submit">Share your work</Button>
      </div>

      <div className="sticky top-header z-10 border-b border-sand bg-paper">
        <div className={`${WRAP} flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
          <div role="group" aria-label="Filter by type" className="flex shrink-0 gap-2">
            {TYPE_CHIPS.map(({ key, label }) => {
              const on = activeType === key
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update("type", key)}
                  className={on ? CHIP_ON : CHIP_OFF}
                >
                  {label}
                </button>
              )
            })}
          </div>
          {showSort && (
            <div role="group" aria-label="Sort showcase" className="flex shrink-0 gap-2 border-l border-sand pl-2">
              {SORTS.map(({ key, label }) => {
                const on = activeSort === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => update("sort", key === "hot" ? undefined : key)}
                    className={on ? CHIP_ON : CHIP_OFF}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {(activeNeed || activeEvent) && (
        <div className={`${WRAP} flex flex-wrap items-center gap-2 pt-4`}>
          {activeNeed && (
            <FilterChip
              label={`Looking for: ${NEED_LABELS[activeNeed as NeedKey] ?? activeNeed}`}
              onClear={() => update("need", undefined)}
            />
          )}
          {activeEvent && <FilterChip label={`Event: ${eventLabel}`} onClear={() => update("event", undefined)} />}
        </div>
      )}

      <section className={`${WRAP} pb-16 pt-8 sm:pt-12`} aria-labelledby="showcase-posts-heading">
        <h2 id="showcase-posts-heading" className="sr-only">
          Showcase posts
        </h2>
        {dbError ? (
          <FeedErrorPanel surface="showcase" />
        ) : total > 0 ? (
          <>
            {items.length > 0 ? (
              <>
                {lead && <ShowcaseCard post={lead} lead />}
                {rest.length > 0 && (
                  <div className={`grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3 ${lead ? "mt-14 sm:mt-20" : ""}`}>
                    {rest.map((post) => (
                      <ShowcaseCard key={post.slug} post={post} />
                    ))}
                  </div>
                )}
              </>
            ) : (
              // An out-of-range ?page (stale bookmark, removed post): keep the
              // pagination visible so the visitor can get back.
              <p className="font-inter text-body text-ink-soft">
                That page number has no posts. Use the page controls to go back.
              </p>
            )}
            <FeedPagination
              page={page}
              total={total}
              onPageChange={(p) => update("page", p > 1 ? String(p) : undefined)}
            />
          </>
        ) : hasFilters ? (
          <div className="flex flex-col items-start gap-2">
            <p className="font-inter text-body text-ink-soft">Nothing matches this filter yet.</p>
            <Button variant="outline" onClick={() => router.push("/showcase")}>
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-card border border-sand bg-paper-card p-5">
            <Clawd size="sm" />
            <p className="font-inter text-body text-ink-soft">
              <span className="font-semibold text-ink">Nothing here yet. Be the first.</span> Built something with
              Claude, such as a demo, a launch or a work in progress? Post it and let the community react.
            </p>
            <Button href="/showcase/submit" className="w-full sm:w-auto">
              Share something
            </Button>
          </div>
        )}
      </section>

      <section className={`${WRAP} pb-16`} aria-label="Join the community">
        <CtaBand />
      </section>
    </div>
  )
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={`Remove filter: ${label}`}
      className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border border-clay bg-paper-card px-4 font-inter text-small font-semibold text-clay transition-colors hover:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2"
    >
      <span className="min-w-0 break-words text-left">{label}</span>
      <X className="size-4 shrink-0" aria-hidden="true" />
    </button>
  )
}
