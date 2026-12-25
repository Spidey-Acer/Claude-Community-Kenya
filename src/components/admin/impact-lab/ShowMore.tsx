"use client"

import { useState } from "react"
import { STEP, takeStep } from "./steps"

/** The first 25 of `items`; a new `resetKey` (a new search) starts again at 25. */
export function useSteps<T>(items: T[], resetKey = "") {
  const [state, setState] = useState({ key: resetKey, shown: STEP })
  const shown = state.key === resetKey ? state.shown : STEP
  return { ...takeStep(items, shown), more: () => setState({ key: resetKey, shown: shown + STEP }) }
}

export function ShowMore({ rest, next, more }: { rest: number; next: number; more: () => void }) {
  if (rest === 0) return null
  return (
    <button type="button" className="adm-btn lab-show-more" onClick={more}>
      Show {next} more, {rest} left
    </button>
  )
}
