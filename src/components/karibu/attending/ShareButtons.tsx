"use client"

/**
 * Download, share-sheet, LinkedIn and caption buttons for the finished card.
 *
 * LinkedIn cannot take an image by URL, so the page says so plainly: download
 * the card first, then attach it to the post. Nothing here sends the card
 * anywhere; the share sheet is the device's own.
 */

import { useState, useSyncExternalStore } from "react"
import { Download, Linkedin, Copy, Share2 } from "lucide-react"
import { BTN_PRIMARY } from "@/components/karibu/kit/tokens"
import { isShareCancelled } from "@/lib/attending/share-outcome"

interface ShareButtonsProps {
  /** Renders the card at the chosen size and returns the picture. */
  getCardBlob: () => Promise<Blob>
  caption: string
  eventUrl: string
  fileName?: string
  fileType?: "image/png" | "image/jpeg"
}

const FILE_NAME = "claude-community-attending.png"
const IMAGE_ERROR = "We could not make the image. Try another photo."
const REVOKE_DELAY_MS = 1000
const BUTTON =
  "flex min-h-12 flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-card border border-sand-2 bg-paper-card px-3 py-2 font-inter text-caption font-semibold text-ink transition-colors hover:border-ink"

function linkedInShareUrl(eventUrl: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(eventUrl)}`
}

/** Browser capability, read after hydration; the server render assumes no share sheet. */
function canShareFilesNow(): boolean {
  const probe = new File([""], FILE_NAME, { type: "image/png" })
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] })
}
const subscribeNever = () => () => undefined

export function ShareButtons({ getCardBlob, caption, eventUrl, fileName = FILE_NAME, fileType = "image/png" }: ShareButtonsProps) {
  const canShareFiles = useSyncExternalStore(subscribeNever, canShareFilesNow, () => false)
  const [status, setStatus] = useState<string | null>(null)

  async function download() {
    try {
      const url = URL.createObjectURL(await getCardBlob())
      const link = document.createElement("a")
      link.href = url
      link.download = fileName
      link.click()
      // Some browsers start the save after click() returns; revoke late.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
    } catch {
      setStatus(IMAGE_ERROR)
      return
    }
    setStatus("Your card is on its way to Downloads. If your phone asks, tap Download. Then attach it to your post.")
  }

  async function shareSheet() {
    let file: File
    try {
      file = new File([await getCardBlob()], fileName, { type: fileType })
    } catch {
      setStatus(IMAGE_ERROR)
      return
    }
    try {
      await navigator.share({ files: [file], text: caption })
    } catch (error) {
      setStatus(isShareCancelled(error) ? "Sharing was cancelled." : IMAGE_ERROR)
    }
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption)
      setStatus("Caption copied. You can edit it after pasting.")
    } catch {
      setStatus("Could not copy. Select the caption text and copy it by hand.")
    }
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={download} className={`w-full px-2! text-small! ${BTN_PRIMARY}`}>
        <Download className="h-5 w-5" aria-hidden /> Download your card
      </button>
      {/* Each row is filled edge to edge, however many buttons the phone has room for. */}
      <div className="flex flex-wrap gap-2 lg:max-w-md">
        {canShareFiles && (
          <button type="button" onClick={shareSheet} className={BUTTON}>
            <Share2 className="h-4 w-4 shrink-0" aria-hidden /> Share
          </button>
        )}
        <button type="button" onClick={copyCaption} className={BUTTON}>
          <Copy className="h-4 w-4 shrink-0" aria-hidden /> Copy caption
        </button>
        <a href={linkedInShareUrl(eventUrl)} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <Linkedin className="h-4 w-4 shrink-0" aria-hidden /> Post on LinkedIn
        </a>
      </div>
      <p role="status" className="font-inter text-caption text-ink-soft">
        {status ?? "Download your card first, then attach it to your post."}
      </p>
      <p className="rounded-card bg-paper-alt p-3 font-inter text-caption text-ink-muted [overflow-wrap:anywhere]">{caption}</p>
    </div>
  )
}
