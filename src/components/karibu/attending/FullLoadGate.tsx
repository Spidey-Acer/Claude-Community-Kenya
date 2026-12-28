"use client"

/**
 * Backstop for the card page. Its rules travel with the document, so after a
 * client navigation the page reloads itself before the photo field is shown.
 */
import { useEffect, useState, type ReactNode } from "react"
import { needsFullLoad } from "@/lib/attending/attending-path"

export function FullLoadGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const [first] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[]
    const entry = first && { url: first.name, type: first.type }
    const tracker = document.querySelector('script[src*="googletagmanager.com"]') !== null
    if (needsFullLoad(entry, tracker)) return window.location.reload()
    const frame = window.requestAnimationFrame(() => setReady(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return ready ? children : <p role="status" className="font-inter text-body text-ink-soft">Opening your card...</p>
}
