"use client"

import { useCallback, useState } from "react"
import { ChevronDown, Expand } from "lucide-react"
import { PhotoLightbox } from "@/components/gallery/PhotoLightbox"
import { BrandPattern } from "./kit/BrandPattern"
import { SiteImage } from "./kit/SiteImage"
import type { StaticPhoto } from "./photos"

interface Props {
  href: string
  priority?: boolean
  /** Only the server-filtered photos for this recap may reach the viewer. */
  photos: readonly StaticPhoto[]
}

const PREVIEW_COUNT = 4

export function RecapGallery({ href, photos, priority = true }: Props) {
  const [index, setIndex] = useState<number | null>(null)
  const close = useCallback(() => setIndex(null), [])

  if (!photos.length) {
    return (
      <div className="relative h-28 overflow-hidden rounded-card sm:h-48">
        <BrandPattern seed={href} />
      </div>
    )
  }

  function tile(photo: StaticPhoto, i: number) {
    const lead = i === 0
    return (
      <button
        key={photo.src}
        type="button"
        aria-label={`Open photo ${i + 1} of ${photos.length} — ${photo.alt}`}
        aria-haspopup="dialog"
        onClick={() => setIndex(i)}
        className={`relative w-full overflow-hidden rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay ${
          lead ? "col-span-full aspect-[4/3] sm:aspect-[2/1]" : "aspect-[4/3]"
        }`}
      >
        <SiteImage
          filteredPhoto
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={lead ? "(max-width: 768px) 100vw, 768px" : "(max-width: 768px) 33vw, 256px"}
          className={lead ? "object-cover" : "object-cover object-[50%_30%]"}
          priority={lead && priority}
        />
        {lead && (
          <span aria-hidden="true" className="absolute right-3 bottom-3 rounded-full bg-scrim/70 p-2 text-scrim-text">
            <Expand className="size-5" />
          </span>
        )}
      </button>
    )
  }

  return (
    <section aria-label="Photos from the event" className="space-y-2">
      <div className={`grid gap-2 ${photos.length <= 2 ? "grid-cols-1" : photos.length === 3 ? "grid-cols-2" : "grid-cols-3"}`}>
        {photos.slice(0, PREVIEW_COUNT).map(tile)}
      </div>
      <div className="flow-root font-inter text-small">
        <a className="float-right inline-flex min-h-11 items-center text-clay underline underline-offset-4" href="/photos/remove">
          Request removal
        </a>
        {photos.length > PREVIEW_COUNT && (
          <details className="group">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 font-semibold text-ink [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">All {photos.length} photos</span>
              <span className="hidden group-open:inline">Show fewer</span>
              <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
            </summary>
            <div className="clear-both grid grid-cols-3 gap-2 pt-1">
              {photos.slice(PREVIEW_COUNT).map((photo, i) => tile(photo, i + PREVIEW_COUNT))}
            </div>
          </details>
        )}
      </div>
      <PhotoLightbox
        photos={photos.map(({ src, alt }) => ({ id: src, url: src, alt }))}
        currentIndex={index}
        onClose={close}
        onIndexChange={setIndex}
      />
    </section>
  )
}
