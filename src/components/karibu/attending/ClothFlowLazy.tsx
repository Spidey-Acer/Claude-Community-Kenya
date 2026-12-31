"use client"

/** The Finale's card maker, fetched only on the card page, in the browser. */
import dynamic from "next/dynamic"

export const ClothFlowLazy = dynamic(() => import("./ClothFlow").then((m) => m.ClothFlow), {
  ssr: false,
  loading: () => <p role="status" className="font-inter text-body text-ink-soft">Opening your card...</p>,
})
