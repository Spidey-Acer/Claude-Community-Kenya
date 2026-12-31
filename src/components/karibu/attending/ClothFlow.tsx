"use client"

/**
 * The Finale's card maker: pick a design, a line and colours, type a name, add a
 * photo if you like, download. The preview and the download are drawn by the
 * same function. The name and photo live only in this component's memory; this
 * file makes no network calls (a test scans it). When a photo does not arrive,
 * send-photo-report.ts tells the site about the phone, never about the guest.
 */
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react"
import { Camera, CircleCheck, ImagePlus, TriangleAlert, X } from "lucide-react"
import { BTN_OUTLINE, BTN_PRIMARY, BTN_QUIET, INPUT } from "@/components/karibu/kit/tokens"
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
import type { PhotoReport, PhotoWay } from "@/lib/attending/photo-report"
import { sendPhotoReport } from "@/lib/attending/send-photo-report"
import { PhotoControls } from "./AttendingFlow"
import { SelfieCamera, hasCamera } from "./SelfieCamera"
import { ShareButtons } from "./ShareButtons"

const GLOBE_SRC = "/images/cards/community-globe.png"
const SIZES: { id: ClothSize; label: string; note: string }[] = [
  { id: "portrait", label: "Post", note: "4:5" },
  { id: "story", label: "Status", note: "9:16" },
  { id: "square", label: "Square", note: "1:1" },
]
const NO_ZOOM: PhotoTransform = { zoom: 1, panX: 0, panY: 0 }
/** How long good news stays on screen. A line under the button keeps saying it. */
const GOOD_NEWS_MS = 4000

/**
 * Pictures alone open the phone's own photo picker, and some phones (seen on a
 * Redmi 15C) hand the page nothing after "Done". One more file type makes Chrome
 * ask which app to use instead: Files, the gallery or the camera.
 */
const PHOTO_PICKER = "image/*"
const ANY_APP = "image/*,text/plain"
const CAMERA_BLOCKED = "The camera is blocked for this page. Allow it in the browser's settings for this site, then try again."
const CAMERA_FAILED = "The camera did not open. Close any app that is using it, then try again."

interface Notice {
  good?: boolean
  /** Offers a button that asks for the photo again. */
  retry?: boolean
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
    <label className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-card border border-sand-2 bg-paper-card px-2 py-2 text-center font-inter text-caption font-semibold text-ink has-[:checked]:border-clay has-[:checked]:bg-band-bg has-[:checked]:text-on-band has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-clay">
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="absolute inset-0 cursor-pointer opacity-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </label>
  )
}

/** A file field that also says when it closed without a file. React does not pass that event on. */
function PhotoField({ fieldRef, onFile, onNone, ...rest }: { fieldRef: RefObject<HTMLInputElement | null>; onFile: (file: File) => void; onNone: () => void } & ComponentProps<"input">) {
  useEffect(() => {
    const field = fieldRef.current
    field?.addEventListener("cancel", onNone)
    return () => field?.removeEventListener("cancel", onNone)
  }, [fieldRef, onNone])
  return (
    <input
      ref={fieldRef}
      type="file"
      onChange={(e) => {
        const file = e.target.files?.[0]
        if (file) onFile(file)
        else onNone()
      }}
      {...rest}
    />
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
  /** A picker closed without a photo, so the next one is opened the other way. */
  const [cameBackEmpty, setCameBackEmpty] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const plainInput = useRef<HTMLInputElement>(null)
  /** The try under way, for the report if it brings no photo. */
  const attempt = useRef<{ way: PhotoWay; openedAt: number; hidden: boolean }>({ way: "picker", openedAt: 0, hidden: false })
  const failedBefore = useRef(false)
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

  useEffect(() => {
    const covered = () => {
      if (document.hidden) attempt.current.hidden = true
    }
    document.addEventListener("visibilitychange", covered)
    return () => document.removeEventListener("visibilitychange", covered)
  }, [])

  const pageWasClosed = useRef(notice?.text === PAGE_CLOSED)
  useEffect(() => {
    if (!pageWasClosed.current) return
    pageWasClosed.current = false
    failedBefore.current = true
    void sendPhotoReport({ way: "picker", outcome: "page-closed" })
  }, [])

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

  function begin(way: PhotoWay) {
    attempt.current = { way, openedAt: Date.now(), hidden: false }
  }

  function report(outcome: PhotoReport["outcome"], facts: { file?: File; errorName?: string } = {}) {
    const { way, openedAt, hidden } = attempt.current
    failedBefore.current = outcome !== "added-after-failure"
    void sendPhotoReport({
      way,
      outcome,
      files: facts.file ? 1 : 0,
      fileType: facts.file?.type,
      fileKb: facts.file ? Math.round(facts.file.size / 1024) : 0,
      secondsOpen: Math.max(0, Math.round((Date.now() - openedAt) / 1000)),
      pageWasHidden: hidden,
      errorName: facts.errorName,
    })
  }

  function openPicker() {
    const input = photoInput.current
    if (!input) return
    // Emptied here, not after a choice, so the same photo can be chosen again and the field keeps its file while it is read.
    input.value = ""
    begin(cameBackEmpty ? "any-app" : "picker")
    markPicking()
    input.click()
  }

  function openCamera() {
    setNotice(null)
    begin("camera")
    setCameraOpen(true)
  }

  function addPhoto(next: ImageBitmap) {
    setTransform(defaultTransform(next))
    setPhoto(next)
    setNotice({ good: true, title: "Photo added", text: "It is on your card now." })
    if (failedBefore.current) report("added-after-failure")
  }

  /** The guest left the picker, or the phone lost their choice. The page cannot tell which, so the message covers both. */
  const nothingArrived = () => {
    clearPicking()
    setCameBackEmpty(true)
    setNotice({ ...notAdded("Your phone sent no photo to this page. If you picked one, take a photo here instead, or try another way."), retry: true })
    report("cancelled")
  }

  async function choosePhoto(file: File) {
    clearPicking()
    setNotice(null)
    setOpening(true)
    try {
      addPhoto(await decodePhoto(file))
    } catch {
      report("unreadable", { file })
      setNotice({ ...notAdded(await photoProblem(file)), retry: true })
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

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-8">
      <span ref={displayProbe} className={`sr-only ${CARD_DISPLAY_CLASS}`} aria-hidden>.</span>
      <span ref={bodyProbe} className={`sr-only ${CARD_BODY_CLASS}`} aria-hidden>.</span>
      {cameraOpen && (
        <SelfieCamera
          onPhoto={(next) => {
            setCameraOpen(false)
            addPhoto(next)
          }}
          onClose={() => setCameraOpen(false)}
          onFail={(errorName) => {
            setCameraOpen(false)
            setCameBackEmpty(true)
            setNotice(notAdded(errorName === "NotAllowedError" ? CAMERA_BLOCKED : CAMERA_FAILED))
            report("camera-failed", { errorName })
          }}
        />
      )}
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
          {notice.retry && (
            <div className="space-y-2 pr-3 pt-3">
              {hasCamera() && <button type="button" onClick={openCamera} className={`w-full px-2! text-small! ${BTN_PRIMARY}`}>Take a photo here</button>}
              <button type="button" onClick={openPicker} className={`w-full px-2! text-small! ${BTN_OUTLINE}`}>Try again another way</button>
            </div>
          )}
        </div>
      )}
      {/* Stays in sight below the header while the choices scroll under it. */}
      <div className="sticky top-header z-10 -mx-5 bg-paper px-5 py-2 lg:mx-0 lg:self-start lg:px-0">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Preview of your ${design.name} card: ${printed}, ${line}`}
          className="mx-auto block h-auto max-h-[40svh] w-auto max-w-full rounded-card border border-sand-2 lg:max-h-[75svh]"
        />
      </div>

      <div className="mt-4 space-y-6 lg:mt-0">
        <div className="space-y-2">
          <PhotoField
            fieldRef={photoInput}
            accept={cameBackEmpty ? ANY_APP : PHOTO_PICKER}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onFile={(file) => void choosePhoto(file)}
            onNone={nothingArrived}
          />
          <button type="button" disabled={opening} onClick={openPicker} className={`w-full gap-2 text-small! ${photo ? BTN_OUTLINE : BTN_PRIMARY}`}>
            <ImagePlus className="h-5 w-5" aria-hidden /> {opening ? "Opening your photo…" : photo ? "Change the photo" : "Add your photo"}
          </button>
          {hasCamera() && (
            <button type="button" disabled={opening} onClick={openCamera} className={`w-full gap-2 text-small! ${BTN_OUTLINE}`}>
              <Camera className="h-5 w-5" aria-hidden /> Take a photo here
            </button>
          )}
          {cameBackEmpty && !photo && (
            // The browser's own button, with no help from this page's code and no limit on the kind of file.
            <div className="rounded-card border border-sand-2 bg-paper-card p-3 font-inter text-caption text-ink">
              <label htmlFor="plain-photo" className="mb-2 block font-semibold">Or choose the photo with this plain button</label>
              <PhotoField
                id="plain-photo"
                fieldRef={plainInput}
                className="block min-h-11 w-full"
                onClick={() => begin("plain-field")}
                onFile={(file) => void choosePhoto(file)}
                onNone={nothingArrived}
              />
              <p className="mt-2 text-ink-muted">When a photo does not arrive, this page tells us your browser and phone model so we can fix it. Never your photo or name.</p>
            </div>
          )}
          {photo ? (
            <>
              <p className="flex items-center gap-2 font-inter text-caption text-ink">
                <CircleCheck className="h-4 w-4 shrink-0 text-success" aria-hidden /> Photo added. Move it with the sliders.
              </p>
              <PhotoControls transform={transform} onChange={setTransform} />
              <button type="button" onClick={() => { setPhoto(null); setNotice(null) }} className={`w-full text-small! ${BTN_QUIET}`}>Remove the photo</button>
            </>
          ) : (
            <p className="font-inter text-caption text-ink-muted">You can leave it out. Your initials or the pattern take its place.</p>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="font-inter text-caption font-semibold text-ink">Name on the card</span>
          <input className={INPUT} value={name} maxLength={MAX_NAME_LENGTH} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block space-y-1.5">
          <span className="font-inter text-caption font-semibold text-ink">Your line</span>
          <select className={INPUT} value={line} onChange={(e) => setLine(e.target.value as CardLine)}>
            {Object.entries(CARD_LINES).map(([heading, lines]) => (
              <optgroup key={heading} label={heading}>
                {lines.map((option) => <option key={option}>{option}</option>)}
              </optgroup>
            ))}
          </select>
        </label>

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
        <button type="button" onClick={() => setShuffle(shuffle + 1)} className={`w-full text-small! ${BTN_OUTLINE}`}>
          Shuffle the pattern
        </button>

        <Group title="Size" className="grid grid-cols-3 gap-2">
          {SIZES.map((option) => (
            <Choice key={option.id} name="card-size" checked={size === option.id} onSelect={() => setSize(option.id)}>
              {option.label}
              <span className="block text-caption font-normal">{option.note}</span>
            </Choice>
          ))}
        </Group>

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
