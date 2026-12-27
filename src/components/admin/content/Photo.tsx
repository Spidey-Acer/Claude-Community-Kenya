"use client"

import { useState } from "react"
import { ImageOff } from "lucide-react"

/** A picture that shows a quiet frame that says so when it cannot load. */
export function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null)

  if (!src || broken === src) {
    return (
      <span role="img" aria-label={src ? [alt, "Picture not found"].filter(Boolean).join(": ") : alt || "No picture"} className={`adm-nophoto grid min-h-14 place-items-center border ${className}`} style={{ borderColor: "var(--adm-line)", color: "var(--adm-muted)" }}>
        <ImageOff size={18} aria-hidden="true" />
        {src && <span className="adm-nophoto-said px-1 text-center text-xs">Picture not found</span>}
      </span>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin previews
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={className}
      // It may have failed before the page was interactive, when no onError fires.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) setBroken(src)
      }}
      onError={() => setBroken(src)}
    />
  )
}
