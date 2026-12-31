"use client"

/**
 * The first walk through a guest's dashboard. Starts once per person and device,
 * after the page has loaded and gone quiet; "Show me around" plays it again.
 * The panel and Redio load only when it opens.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import { BTN_OUTLINE } from "@/components/karibu/kit/tokens"
import { claimAutoStart, scrollBehaviour, tourSteps, type TourInfo, type TourStep } from "./tour-logic"

const TourPanel = lazy(() => import("./TourPanel").then((m) => ({ default: m.TourPanel })))

const find = (name: string) => document.querySelector<HTMLElement>(`section[aria-label="${name}"]`)

type Props = Omit<TourInfo, "now"> & {
  /** The account id: the only thing about a person that is stored on the device. */
  userKey: string
  /** The server's clock, so a phone set wrong still reads the right state. */
  serverNow: string
}

export function GuestTour({ userKey, serverNow, firstName, eventDate, stage, sent, opensAt, closesAt }: Props) {
  const [steps, setSteps] = useState<TourStep[] | null>(null)
  const [index, setIndex] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement | null>(null)
  const opener = useRef<Element | null>(null)
  const focusOnOpen = useRef(false)
  const skew = useRef(0)
  const step = steps?.[index]

  const open = useCallback((byHand: boolean) => {
    opener.current = document.activeElement
    focusOnOpen.current = byHand
    setIndex(0)
    const info = { firstName, eventDate, stage, sent, opensAt, closesAt, now: new Date(Date.now() + skew.current) }
    setSteps(tourSteps(info, (name) => find(name) !== null))
  }, [firstName, eventDate, stage, sent, opensAt, closesAt])

  useEffect(() => {
    skew.current = Date.parse(serverNow) - Date.now()
  }, [serverNow])

  const close = useCallback(() => {
    // Focus goes back only if the tour holds it; nobody is pulled off the page.
    if (panel.current?.contains(document.activeElement)) {
      const from = opener.current
      const back = from instanceof HTMLElement && from !== document.body ? from : button.current
      back?.focus({ preventScroll: true })
    }
    setSteps(null)
  }, [])

  useEffect(() => {
    let idle = 0
    const start = () => {
      if (claimAutoStart(() => window.localStorage, userKey)) open(false)
    }
    const whenQuiet = () => {
      // Safari has no requestIdleCallback.
      idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 4000 }) : window.setTimeout(start, 1500)
    }
    if (document.readyState === "complete") whenQuiet()
    else window.addEventListener("load", whenQuiet, { once: true })
    return () => {
      window.removeEventListener("load", whenQuiet)
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
  }, [userKey, open])

  // The panel arrives after its chunk: take focus then, and leave room to scroll past it.
  const attach = useCallback((node: HTMLDivElement | null) => {
    panel.current = node
    if (!node) return
    document.body.style.paddingBottom = `${node.offsetHeight + 16}px`
    if (focusOnOpen.current) {
      focusOnOpen.current = false
      node.focus({ preventScroll: true })
    }
    return () => {
      panel.current = null
      document.body.style.paddingBottom = ""
    }
  }, [])

  useEffect(() => {
    if (!step) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    window.addEventListener("keydown", escape)
    return () => window.removeEventListener("keydown", escape)
  }, [step, close])

  useEffect(() => {
    if (!step) return
    const behavior = scrollBehaviour(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    const target = step.section ? find(step.section) : null
    if (!target) {
      window.scrollTo({ top: 0, behavior })
      return
    }
    target.scrollIntoView({ block: "start", behavior })
    target.style.outline = "3px solid var(--clay)"
    target.style.outlineOffset = "6px"
    return () => {
      target.style.outline = ""
      target.style.outlineOffset = ""
    }
  }, [step])

  return (
    <>
      <button ref={button} type="button" onClick={() => open(true)} className={`${BTN_OUTLINE} !min-h-11 !text-small`}>
        Show me around
      </button>
      {/* Always on the page, so a screen reader hears each step as it changes. */}
      <p aria-live="polite" className="sr-only">{step ? `${step.title}. ${step.text}` : ""}</p>
      {steps && step && (
        <Suspense fallback={null}>
          <TourPanel
            ref={attach}
            step={step}
            index={index}
            count={steps.length}
            onNext={() => (index === steps.length - 1 ? close() : setIndex(index + 1))}
            onSkip={close}
          />
        </Suspense>
      )}
    </>
  )
}
