"use client"

/**
 * Takes the card's photo with the phone's camera, inside the page. It opens no
 * other app, so it works on phones whose photo picker hands the page nothing.
 * The picture goes straight to the card's memory; nothing is recorded or sent.
 */
import { useEffect, useRef, useState } from "react"
import { Camera, SwitchCamera, X } from "lucide-react"
import { BTN_ON_DARK, BTN_PRIMARY } from "@/components/karibu/kit/tokens"

export const hasCamera = () => typeof navigator.mediaDevices?.getUserMedia === "function"

interface SelfieCameraProps {
  onPhoto: (photo: ImageBitmap) => void
  onClose: () => void
  /** The camera could not open, with the browser's own name for the reason. */
  onFail: (errorName: string) => void
}

export function SelfieCamera({ onPhoto, onClose, onFail }: SelfieCameraProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<"user" | "environment">("user")
  const [ready, setReady] = useState(false)
  // The camera must not restart because the page around it drew again.
  const fail = useRef(onFail)
  useEffect(() => {
    fail.current = onFail
  })

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => {
    let closed = false
    let stream: MediaStream | null = null
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then(async (opened) => {
        stream = opened
        if (closed || !video.current) return stop()
        video.current.srcObject = opened
        await video.current.play()
        if (!closed) setReady(true)
      })
      .catch((error: unknown) => {
        // Closing during play() also lands here, and is no failure.
        if (!closed) fail.current(error instanceof Error ? error.name : "Unknown")
      })
    return () => {
      closed = true
      stop()
    }
  }, [facing])

  async function take() {
    const source = video.current
    if (!source?.videoWidth) return
    const canvas = document.createElement("canvas")
    canvas.width = source.videoWidth
    canvas.height = source.videoHeight
    // Main memory, for the same reason as decodePhoto.
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return onFail("NoCanvas")
    ctx.drawImage(source, 0, 0)
    try {
      onPhoto(await createImageBitmap(canvas))
    } catch (error) {
      onFail(error instanceof Error ? error.name : "Unknown")
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Take a photo"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-panel-dark p-0 text-on-panel-dark"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between py-1 pl-5 pr-2">
          <p className="font-inter text-small">{ready ? "Look at the camera" : "Opening the camera…"}</p>
          <button type="button" onClick={onClose} aria-label="Close the camera" className="flex size-11 items-center justify-center">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {/* Shown like a mirror; the photo itself is not flipped. */}
        <video ref={video} muted playsInline className={`min-h-0 flex-1 object-contain ${facing === "user" ? "-scale-x-100" : ""}`} />
        <div className="flex flex-wrap gap-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button type="button" disabled={!ready} onClick={() => void take()} className={`flex-auto px-3! ${BTN_PRIMARY}`}>
            <Camera className="h-5 w-5 shrink-0" aria-hidden /> Take photo
          </button>
          <button
            type="button"
            onClick={() => {
              setReady(false)
              setFacing(facing === "user" ? "environment" : "user")
            }}
            className={`flex-auto px-3! ${BTN_ON_DARK}`}
          >
            <SwitchCamera className="h-5 w-5 shrink-0" aria-hidden /> Turn camera
          </button>
        </div>
      </div>
    </dialog>
  )
}
