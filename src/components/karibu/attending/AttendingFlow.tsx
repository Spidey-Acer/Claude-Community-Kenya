"use client"

/**
 * The attending-card flow: type a name, choose a photo, preview, share. Who may
 * reach it is decided by the page on the server.
 *
 * The name and the photo live only in this component's memory and are drawn on
 * a local canvas. This file makes no network calls (a test scans it).
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { CARD_SIZES, MAX_NAME_LENGTH, buildCaption, type CardContent, type CardSize, type PhotoTransform } from "@/lib/attending/card-layout"
import { decodePhoto, loadCardFonts, renderCardBlob, type CardFonts } from "@/lib/attending/compose-card"
import { CARD_BODY_CLASS, CARD_DISPLAY_CLASS } from "@/lib/attending/display-font"
import { photoProblem } from "@/lib/attending/photo-problem"
import { designs } from "@/lib/attending/card-designs"
import { ShareButtons } from "./ShareButtons"

export interface AttendingFlowProps {
  eventTitle: string
  city: string
  dateLabel: string
  infoLine: string
  eventUrl: string
}

const NO_ZOOM: PhotoTransform = { zoom: 1, panX: 0, panY: 0 }
const INPUT =
  "w-full rounded-lg border border-sand-2 bg-paper-card px-3 py-2.5 font-inter text-sm text-ink placeholder:text-ink-muted focus:border-clay focus:outline-none focus:ring-2 focus:ring-clay/20"

export function AttendingFlow(props: AttendingFlowProps) {
  const { eventTitle, city, dateLabel, infoLine, eventUrl } = props
  const [designId, setDesignId] = useState(designs[0].id)
  const design = designs.find((d) => d.id === designId) ?? designs[0]
  const [name, setName] = useState("")
  const [photo, setPhoto] = useState<ImageBitmap | null>(null)
  const [transform, setTransform] = useState<PhotoTransform>(NO_ZOOM)
  const [size, setSize] = useState<CardSize>("portrait")
  const [fonts, setFonts] = useState<CardFonts | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const displayProbe = useRef<HTMLSpanElement>(null)
  const bodyProbe = useRef<HTMLSpanElement>(null)

  const content: CardContent = { eventTitle, name: name.trim() || "Your name", infoLine, eventUrl }

  useEffect(() => {
    const resolved: CardFonts = {
      display: getComputedStyle(displayProbe.current!).fontFamily || "serif",
      body: getComputedStyle(bodyProbe.current!).fontFamily || "sans-serif",
    }
    // A failed font load still lets the card draw, with the fallback faces.
    loadCardFonts(resolved)
      .catch(() => undefined)
      .then(() => setFonts(resolved))
  }, [])

  // Free the decoded bitmap when it is replaced and when the component unmounts.
  useEffect(() => () => photo?.close(), [photo])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx || !fonts) return
    canvas.width = CARD_SIZES[size].width
    canvas.height = CARD_SIZES[size].height
    design.draw(ctx, size, content, fonts, photo, transform)
  })

  async function choosePhoto(file: File | undefined) {
    setPhotoError(null)
    if (!file) return
    try {
      setPhoto(await decodePhoto(file))
      setTransform(NO_ZOOM)
    } catch {
      setPhotoError(await photoProblem(file))
    }
  }

  const getCardBlob = useCallback(
    () => {
      if (!fonts) return Promise.reject(new Error("Card fonts are not ready"))
      return renderCardBlob(size, content, fonts, photo, transform, design.draw)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `content` is rebuilt from the listed fields every render
    [size, eventTitle, name, infoLine, eventUrl, fonts, photo, transform, design],
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <span ref={displayProbe} className={`sr-only ${CARD_DISPLAY_CLASS}`} aria-hidden>.</span>
      <span ref={bodyProbe} className={`sr-only ${CARD_BODY_CLASS}`} aria-hidden>.</span>
      <div className="space-y-5">
        {designs.length > 1 && (
          <fieldset className="flex flex-wrap gap-4 font-inter text-small text-ink">
            <legend className="mb-1 font-semibold">Design</legend>
            {designs.map((option) => (
              <label key={option.id} className="flex min-h-11 items-center gap-2">
                <input type="radio" name="card-design" checked={design.id === option.id} onChange={() => setDesignId(option.id)} />
                {option.name}
              </label>
            ))}
          </fieldset>
        )}
        <label className="block space-y-1.5">
          <span className="font-inter text-small font-semibold text-ink">Name to print on the card</span>
          <input
            className={INPUT}
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="font-inter text-small font-semibold text-ink">Your photo</span>
          <input
            type="file"
            accept="image/*"
            className="block w-full font-inter text-sm text-ink-soft"
            onChange={(event) => choosePhoto(event.target.files?.[0])}
          />
        </label>
        {photoError && <p role="alert" className="font-inter text-small text-ink-soft">{photoError}</p>}
        {photo && <PhotoControls transform={transform} onChange={setTransform} />}
        <SizePicker size={size} onChange={setSize} />
        <ShareButtons
          getCardBlob={getCardBlob}
          caption={buildCaption(eventTitle, city, dateLabel, eventUrl)}
          eventUrl={eventUrl}
        />
      </div>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Preview of your attending card for ${eventTitle}`}
        className="h-auto w-full rounded-lg border border-sand-2"
      />
    </div>
  )
}

function SizePicker({ size, onChange }: { size: CardSize; onChange: (size: CardSize) => void }) {
  return (
    <fieldset className="flex gap-4 font-inter text-small text-ink">
      <legend className="mb-1 font-semibold">Size</legend>
      {(["portrait", "square"] as const).map((option) => (
        <label key={option} className="flex items-center gap-2">
          <input type="radio" name="card-size" checked={size === option} onChange={() => onChange(option)} />
          {option === "portrait" ? "Portrait 1080 x 1350" : "Square 1080 x 1080"}
        </label>
      ))}
    </fieldset>
  )
}

interface PhotoControlsProps {
  transform: PhotoTransform
  onChange: (transform: PhotoTransform) => void
}

/** Zoom and pan sliders: how the photo sits inside the circle. */
export function PhotoControls({ transform, onChange }: PhotoControlsProps) {
  const slider = (label: string, key: keyof PhotoTransform, min: number, max: number, step: number) => (
    <label className="flex min-h-11 items-center gap-2 font-inter text-caption text-ink">
      <span className="w-24 shrink-0 whitespace-nowrap">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={transform[key]}
        onChange={(event) => onChange({ ...transform, [key]: Number(event.target.value) })}
        className="h-11 min-w-0 flex-1 accent-clay"
      />
    </label>
  )
  return (
    <div className="space-y-2">
      {slider("Zoom", "zoom", 1, 4, 0.05)}
      {slider("Left / right", "panX", -1, 1, 0.02)}
      {slider("Up / down", "panY", -1, 1, 0.02)}
    </div>
  )
}
