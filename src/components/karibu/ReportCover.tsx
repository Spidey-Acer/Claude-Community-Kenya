import type { ReactNode } from "react"
import { BrandPattern } from "./kit/BrandPattern"
import { SiteImage } from "./kit/SiteImage"
import { HEALTH_LAB_COHORT, type StaticPhoto } from "./photos"

interface Props {
  href: string
  healthLabCover?: StaticPhoto
  thumbnail?: boolean
  /** Fill the positioned parent instead of drawing a rounded frame. */
  fill?: boolean
  /** Shown when the report has no visible photo. The pattern by default. */
  fallback?: ReactNode
}

/** Only the exact recap URL may use its first visible photo. */
export function ReportCover({ href, healthLabCover, thumbnail = false, fill = false, fallback }: Props) {
  const cover = href === "/impact-lab/" + HEALTH_LAB_COHORT ? healthLabCover : undefined
  return (
    <div className={fill ? "absolute inset-0" : thumbnail
      ? "relative size-14 shrink-0 overflow-hidden rounded-ctl"
      : "relative aspect-[2/1] overflow-hidden rounded-card sm:aspect-[5/2] lg:aspect-[3/2]"
    }>
      <SiteImage
        filteredPhoto
        src={cover?.src}
        alt={cover?.alt ?? ""}
        fill
        sizes={thumbnail ? "56px" : "(min-width: 1024px) 360px, 100vw"}
        className="object-cover"
        fallback={fallback ?? <BrandPattern seed={href} />}
      />
    </div>
  )
}
