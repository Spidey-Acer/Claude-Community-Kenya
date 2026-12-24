"use client"

import { useCallback, useState } from "react"
import { ChevronDown, Expand } from "lucide-react"
import { PhotoLightbox } from "@/components/gallery/PhotoLightbox"
import { BrandPattern } from "./kit/BrandPattern"
import { Slab } from "./kit/Slab"
import { SiteImage } from "./kit/SiteImage"
import { BTN_OUTLINE, BTN_QUIET } from "./kit/tokens"
import inner from "./inner/Inner.module.css"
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
        className={`${inner.pointed} block w-full rounded-ctl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay ${lead ? "col-span-full" : ""}`}
      >
        <Slab form="print" flat className={inner.frame}>
        <span className={`${inner.photo} block ${lead ? "aspect-[4/3] sm:aspect-[2/1]" : "aspect-[4/3]"}`}>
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
        </span>
        </Slab>
      </button>
    )
  }

  return (
    <section aria-label="Photos from the event" className="space-y-2">
      <div className={`grid gap-x-1 gap-y-2 ${photos.length <= 2 ? "grid-cols-1" : photos.length === 3 ? "grid-cols-2" : "grid-cols-3"}`}>
        {photos.slice(0, PREVIEW_COUNT).map(tile)}
      </div>
      <div className="pt-2">
        {photos.length > PREVIEW_COUNT && (
          <details className="group">
            <summary className={`${BTN_OUTLINE} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <span className="group-open:hidden">All {photos.length} photos</span>
              <span className="hidden group-open:inline">Show fewer</span>
              <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
            </summary>
            <div className="grid grid-cols-3 gap-x-1 gap-y-2 pt-4">
              {photos.slice(PREVIEW_COUNT).map((photo, i) => tile(photo, i + PREVIEW_COUNT))}
            </div>
          </details>
        )}
        <a className={`${BTN_QUIET} -ml-5 mt-1`} href="/photos/remove">
          Request removal
        </a>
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
