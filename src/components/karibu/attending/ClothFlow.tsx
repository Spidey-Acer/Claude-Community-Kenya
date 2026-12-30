"use client"

/**
 * The Finale's card maker: pick a design, a line and colours, type a name, add a
 * photo if you like, download. The preview and the download are drawn by the
 * same function. The name and photo live only in this component's memory; this
 * file makes no network calls (a test scans it).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { CircleCheck, ImagePlus, TriangleAlert, X } from "lucide-react"
import { BTN_OUTLINE, BTN_PRIMARY, INPUT } from "@/components/karibu/kit/tokens"
import { CARD_LINES, type CardLine } from "@/lib/attending/card-lines"
import { MAX_NAME_LENGTH, buildCaption, type PhotoTransform } from "@/lib/attending/card-layout"
import { defaultTransform } from "@/lib/attending/cloth-art"
import { CLOTH_MIXES } from "@/lib/attending/cloth-colours"
import { CLOTH_DESIGNS } from "@/lib/attending/cloth-designs"
import { CLOTH_HEIGHTS, type ClothSize } from "@/lib/attending/cloth-layout"
import { decodePhoto, type CardFonts } from "@/lib/attending/compose-card"
import { loadClothFonts, renderCardBlob, type ClothCard } from "@/lib/attending/compose-cloth"
import { CARD_BODY_CLASS, CARD_DISPLAY_CLASS } from "@/lib/attending/display-font"
import { cardFileName } from "@/lib/attending/card-file-name"
import { photoProblem } from "@/lib/attending/photo-problem"
import { PAGE_CLOSED, clearPicking, markPicking, takePicking } from "@/lib/attending/picking-mark"
import { PhotoControls } from "./AttendingFlow"
import { ShareButtons } from "./ShareButtons"

const GLOBE_SRC = "/images/cards/community-globe.png"
const SIZES: { id: ClothSize; label: string; note: string }[] = [
  { id: "portrait", label: "Post", note: "4:5" },
  { id: "story", label: "Status", note: "9:16" },
  { id: "square", label: "Square", note: "1:1" },
]
const NO_ZOOM: PhotoTransform = { zoom: 1, panX: 0, panY: 0 }
const PREVIEW_ID = "your-card"
/** Under the 52px main action, still a full thumb target. */
const SMALLER = "min-h-11! text-small!"
/** How long good news stays on screen. A line under the button keeps saying it. */
const GOOD_NEWS_MS = 4000

interface Notice {
  good?: boolean
  title: string
  text: string
}
const notAdded = (text: string): Notice => ({ title: "Photo not added", text })

export interface ClothFlowProps {
  defaultName: string
  eventSlug: string
  eventTitle: string
  city: string
  dateLabel: string
  eventUrl: string
}

/** A radio drawn as a thumb-sized button. */
function Choice({ name, checked, onSelect, children }: { name: string; checked: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <label className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-card border border-sand-2 bg-paper-card px-1 py-2 text-center font-inter text-caption font-semibold text-ink has-[:checked]:border-clay has-[:checked]:bg-band-bg has-[:checked]:text-on-band has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-clay">
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="absolute inset-0 cursor-pointer opacity-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </label>
  )
}

function Group({ title, className, children }: { title: string; className: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-inter text-caption font-semibold text-ink">{title}</legend>
      <div className={className}>{children}</div>
    </fieldset>
  )
}

export function ClothFlow({ defaultName, eventSlug, eventTitle, city, dateLabel, eventUrl }: ClothFlowProps) {
  const [designId, setDesignId] = useState(CLOTH_DESIGNS[0].id)
  const [line, setLine] = useState<CardLine>(CARD_LINES.Professional[0])
  const [mix, setMix] = useState<0 | 1 | 2 | 3>(0)
  const [shuffle, setShuffle] = useState(0)
  const [size, setSize] = useState<ClothSize>("portrait")
  const [name, setName] = useState(defaultName.slice(0, MAX_NAME_LENGTH))
  const [photo, setPhoto] = useState<ImageBitmap | null>(null)
  const [transform, setTransform] = useState<PhotoTransform>(NO_ZOOM)
  const [globe, setGlobe] = useState<ImageBitmap | null>(null)
  // This component renders in the browser only (ClothFlowLazy), so storage is there on the first render.
  const [notice, setNotice] = useState<Notice | null>(() => (takePicking() ? notAdded(PAGE_CLOSED) : null))
  const [, setRedraws] = useState(0)
  const [opening, setOpening] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const rendering = useRef<Promise<void>>(Promise.resolve())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const displayProbe = useRef<HTMLSpanElement>(null)
  const bodyProbe = useRef<HTMLSpanElement>(null)

  const design = CLOTH_DESIGNS.find((d) => d.id === designId) ?? CLOTH_DESIGNS[0]
  const printed = name.trim() || "Your name"
  const card: ClothCard = { design: design.id, size, name: printed, line, mix, shuffle, transform }

  const fonts = useCallback(
    (): CardFonts => ({
      display: getComputedStyle(displayProbe.current!).fontFamily || "serif",
      body: getComputedStyle(bodyProbe.current!).fontFamily || "sans-serif",
    }),
    [],
  )

  useEffect(() => {
    const image = new Image()
    image.src = GLOBE_SRC
    image
      .decode()
      .then(() => createImageBitmap(image))
      .then(setGlobe)
      .catch(() => setNotice({ title: "Card not loaded", text: "Refresh the page to try again." }))
  }, [])

  // Free the decoded bitmap when it is replaced or the page closes, but not under a download that still draws it.
  useEffect(() => () => void rendering.current.finally(() => photo?.close()), [photo])

  // A phone may drop the preview's graphics memory behind the photo picker. It comes back empty, so draw again.
  useEffect(() => {
    const canvas = canvasRef.current
    const redraw = () => setRedraws((n) => n + 1)
    canvas?.addEventListener("contextrestored", redraw)
    return () => canvas?.removeEventListener("contextrestored", redraw)
  }, [])

  // The picker was closed without a photo. React does not pass this event on for a file field.
  useEffect(() => {
    const input = photoInput.current
    const cancelled = () => {
      clearPicking()
      setNotice(notAdded(photo ? "No new photo was chosen. The card keeps the one it has." : "No photo was chosen."))
    }
    input?.addEventListener("cancel", cancelled)
    return () => input?.removeEventListener("cancel", cancelled)
  }, [photo])

  useEffect(() => {
    if (!notice?.good) return
    const timer = setTimeout(() => setNotice(null), GOOD_NEWS_MS)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx || !globe) return
    let current = true
    const faces = fonts()
    // A failed font load still lets the card draw, with the fallback faces.
    loadClothFonts(faces, card)
      .catch(() => undefined)
      .then(() => {
        if (!current) return
        canvas.width = 1080
        canvas.height = CLOTH_HEIGHTS[size]
        design.draw(ctx, card, faces, globe, photo)
      })
    return () => {
      current = false
    }
  })

  function openPicker() {
    const input = photoInput.current
    if (!input) return
    // Emptied here, not after a choice, so the same photo can be chosen again and the field keeps its file while it is read.
    input.value = ""
    markPicking()
    input.click()
  }

  async function choosePhoto(file: File | undefined) {
    clearPicking()
    setNotice(null)
    if (!file) return
    setOpening(true)
    try {
      const next = await decodePhoto(file)
      setTransform(defaultTransform(next))
      setPhoto(next)
      setNotice({ good: true, title: "Photo added", text: "It is on your card now." })
    } catch {
      setNotice(notAdded(await photoProblem(file)))
    } finally {
      setOpening(false)
    }
  }

  async function getCardBlob() {
    if (!globe) throw new Error("The card is not ready")
    const blob = renderCardBlob(card, fonts(), globe, photo)
    rendering.current = blob.then(() => undefined, () => undefined)
    return blob
  }

  const pickerButton = (label: string) => (
    <button type="button" disabled={opening} onClick={openPicker} className={`${SMALLER} ${photo ? `px-2! ${BTN_OUTLINE}` : BTN_PRIMARY}`}>
      {!photo && <ImagePlus className="h-5 w-5 shrink-0" aria-hidden />}
      {opening ? "Opening your photo…" : label}
    </button>
  )

  /** The way back up on a phone, where the card scrolls away while its colours change. */
  const seeCard = (width: string) => <a href={`#${PREVIEW_ID}`} className={`lg:hidden ${width} ${SMALLER} ${BTN_OUTLINE}`}>See your card</a>

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-8">
      <span ref={displayProbe} className={`sr-only ${CARD_DISPLAY_CLASS}`} aria-hidden>.</span>
      <span ref={bodyProbe} className={`sr-only ${CARD_BODY_CLASS}`} aria-hidden>.</span>
      {/* Fixed under the header: anywhere on the page itself, a short screen or enlarged text can hide it. */}
      {notice && (
        <div
          role={notice.good ? "status" : "alert"}
          className={`fixed inset-x-4 top-[calc(var(--spacing-header)+0.5rem)] z-40 max-h-[70svh] overflow-y-auto rounded-card border-2 bg-paper-card pb-3 pl-3 shadow-lg lg:left-auto lg:w-96 ${notice.good ? "border-success" : "border-error"}`}
        >
          <div className="flex items-center gap-2">
            {notice.good ? <CircleCheck className="h-5 w-5 shrink-0 text-success" aria-hidden /> : <TriangleAlert className="h-5 w-5 shrink-0 text-error" aria-hidden />}
            <strong className="min-w-0 flex-1 font-inter text-small font-semibold text-ink">{notice.title}</strong>
            <button type="button" aria-label="Close this message" onClick={() => setNotice(null)} className="flex size-11 shrink-0 items-center justify-center text-ink">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <p className="pr-3 font-inter text-caption text-ink">{notice.text}</p>
        </div>
      )}
      {/* Stays in sight beside the choices on wide screens only. On a phone it would cover half the
          screen, and everything above an open keyboard. */}
      <div id={PREVIEW_ID} className="lg:sticky lg:top-header lg:self-start lg:py-2">
        {/* These are the first size drawn, so the page does not jump when the card appears. */}
        <canvas
          ref={canvasRef}
          width={1080}
          height={CLOTH_HEIGHTS.portrait}
          role="img"
          aria-label={`Preview of your ${design.name} card: ${printed}, ${line}`}
          className="mx-auto block h-auto max-h-[max(40svh,260px)] w-auto max-w-full rounded-card border border-sand-2 lg:max-h-[75svh]"
        />
      </div>

      <div className="mt-4 space-y-6 lg:mt-0">
        <div className="space-y-2">
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void choosePhoto(e.target.files?.[0])}
          />
          {photo ? (
            // The sliders come first, so they and the card they move fit on one small screen.
            <>
              <p className="flex items-center gap-2 font-inter text-caption text-ink">
                <CircleCheck className="h-4 w-4 shrink-0 text-success" aria-hidden /> Photo added. You can move it.
              </p>
              <PhotoControls transform={transform} onChange={setTransform} />
              <div className="grid grid-cols-2 gap-2">
                {pickerButton("Change photo")}
                <button type="button" onClick={() => { setPhoto(null); setNotice(null) }} className={`px-2! ${SMALLER} ${BTN_OUTLINE}`}>Remove photo</button>
              </div>
            </>
          ) : (
            <div className="text-center lg:text-left">
              {pickerButton("Add your photo")}
              <p className="mt-2 font-inter text-caption text-ink-muted">You can leave it out. Your initials or the pattern take its place.</p>
            </div>
          )}
        </div>

        <Group title="Design" className="grid grid-cols-2 gap-2">
          {CLOTH_DESIGNS.map((option) => (
            <Choice key={option.id} name="card-design" checked={design.id === option.id} onSelect={() => setDesignId(option.id)}>
              {option.name}
            </Choice>
          ))}
        </Group>

        <Group title="Colours" className="grid grid-cols-2 gap-2">
          {CLOTH_MIXES[design.id].map((option, index) => (
            <Choice key={option.label} name="card-colours" checked={mix === index} onSelect={() => setMix(index as 0 | 1 | 2 | 3)}>
              {/* The name drops under its colours where the two do not fit side by side. */}
              <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                <span aria-hidden className="flex shrink-0 overflow-hidden rounded-full border border-sand-2">
                  {[option.pairs.field, option.pairs.name, option.pairs.event].map((pair, i) => (
                    <span key={i} className="h-4 w-2.5" style={{ background: pair.background }} />
                  ))}
                </span>
                {option.label}
              </span>
            </Choice>
          ))}
        </Group>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <button type="button" onClick={() => setShuffle(shuffle + 1)} className={`px-2! ${SMALLER} ${BTN_OUTLINE}`}>Shuffle pattern</button>
          {seeCard("px-2!")}
        </div>

        {/* Three in a row where "Square" fits whole, two where enlarged text needs the room. */}
        <Group title="Size" className="grid grid-cols-[repeat(auto-fit,minmax(3.7rem,1fr))] gap-2">
          {SIZES.map((option) => (
            <Choice key={option.id} name="card-size" checked={size === option.id} onSelect={() => setSize(option.id)}>
              {option.label}
              <span className="block text-caption font-normal">{option.note}</span>
            </Choice>
          ))}
        </Group>

        <label className="block">
          <span className="mb-2 block font-inter text-caption font-semibold text-ink">Name on the card</span>
          <input className={INPUT} value={name} maxLength={MAX_NAME_LENGTH} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-2 block font-inter text-caption font-semibold text-ink">Your line</span>
          <select className={INPUT} value={line} onChange={(e) => setLine(e.target.value as CardLine)}>
            {Object.entries(CARD_LINES).map(([heading, lines]) => (
              <optgroup key={heading} label={heading}>
                {lines.map((option) => <option key={option}>{option}</option>)}
              </optgroup>
            ))}
          </select>
        </label>

        {seeCard("w-full")}
        <ShareButtons
          getCardBlob={getCardBlob}
          caption={buildCaption(eventTitle, city, dateLabel, eventUrl)}
          eventUrl={eventUrl}
          fileName={cardFileName(eventSlug, card)}
          fileType="image/jpeg"
        />
      </div>
    </div>
  )
}
