"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CircleCheck, CircleX, Clock, LoaderCircle, Upload, X } from "lucide-react"
import { adminSend } from "@/components/admin/content/api"
import { useLeaveGuard } from "@/components/admin/content/form"
import { Field, Select, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { GALLERY_CONTENT_TYPES } from "@/lib/gallery/content-types"
import { photoType, refusal } from "../photo-fields"

interface PresignedUpload {
  photoId: string
  fileName: string
  uploadUrl: string
  contentType: string
  ext: string
}

/** Enough to saturate a link, few enough not to starve a phone. */
const UPLOAD_CONCURRENCY = 4
const MAX_FILES = 200

type Status = "ready" | "uploading" | "done" | "failed" | "refused"

interface Entry {
  key: string
  file: File
  alt: string
  caption: string
  status: Status
  note?: string
}

const VIEW = {
  ready: ["done", "Ready", Clock],
  uploading: ["info", "Uploading", LoaderCircle],
  done: ["go", "Uploaded", CircleCheck],
  failed: ["fail", "Failed", CircleX],
  refused: ["fail", "Cannot upload", CircleX],
} as const

export function PhotoUploadForm({ events }: { events: { id: string; title: string }[] }) {
  const router = useRouter()
  const [entries, setEntries] = useState<Entry[]>([])
  const [eventId, setEventId] = useState("")
  const [photographer, setPhotographer] = useState("")
  const [featured, setFeatured] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const pending = entries.filter((e) => e.status === "ready" || e.status === "failed")
  const done = entries.filter((e) => e.status === "done").length
  const leave = useLeaveGuard(pending.length > 0)

  const update = (key: string, patch: Partial<Entry>) => setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)))

  function pick(files: FileList | null) {
    setError(undefined)
    const picked = Array.from(files ?? []).map((file, i): Entry => {
      const why = refusal(file)
      return { key: `${Date.now()}-${i}`, file, alt: "", caption: "", status: why ? "refused" : "ready", note: why ?? undefined }
    })
    setEntries((list) => [...list, ...picked])
  }

  async function upload() {
    if (!eventId) return setError("Choose an event: the gallery shows photos by event.")
    if (!pending.length) return setError("Choose at least one photo.")
    if (pending.length > MAX_FILES) return setError(`Upload ${MAX_FILES} photos at a time.`)
    setError(undefined)
    setBusy(true)
    const batch = [...pending]
    batch.forEach((e) => update(e.key, { status: "uploading", note: undefined }))
    let failed = 0

    try {
      // Makes the rows and returns one signed upload address per file.
      const { data } = await adminSend<{ data: { uploads: PresignedUpload[] } }>("/api/admin/photos/presign", "POST", {
        eventId,
        photographer: photographer.trim() || null,
        featured,
        files: batch.map((e) => ({ fileName: e.file.name, contentType: photoType(e.file), size: e.file.size, alt: e.alt, caption: e.caption })),
      })
      let cursor = 0
      await Promise.all(
        Array.from({ length: Math.min(UPLOAD_CONCURRENCY, data.uploads.length) }, async () => {
          while (cursor < data.uploads.length) {
            const i = cursor++
            const item = data.uploads[i]
            try {
              const put = await fetch(item.uploadUrl, { method: "PUT", headers: { "Content-Type": item.contentType }, body: batch[i].file })
              if (!put.ok) throw new Error(`Storage refused the file (${put.status}).`)
              await adminSend("/api/admin/photos/finalize", "POST", { photoId: item.photoId, ext: item.ext, contentType: item.contentType })
              update(batch[i].key, { status: "done" })
            } catch (err) {
              failed++
              update(batch[i].key, { status: "failed", note: err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Could not reach storage." })
            }
          }
        }),
      )
      // Stay on the page when anything failed or was refused, so it is seen.
      if (!failed && !entries.some((e) => e.status === "refused")) {
        router.push("/admin/photos")
        router.refresh()
      } else if (failed) {
        setError(`${failed} of ${batch.length} failed. Try them again.`)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start the upload."
      batch.forEach((e) => update(e.key, { status: "failed", note: message }))
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="flex flex-col flex-nowrap! gap-4" noValidate onSubmit={(e) => (e.preventDefault(), upload())}>
      <Panel title="Album">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Event" value={eventId} disabled={busy} onChange={(e) => (setEventId(e.target.value), setError(undefined))} options={[{ value: "", label: "Choose an event" }, ...events.map((ev) => ({ value: ev.id, label: ev.title }))]} help="A photo with no event has no page to appear on." />
          <Field label="Photographer" maxLength={100} value={photographer} disabled={busy} onChange={(e) => setPhotographer(e.target.value)} help="Optional. Applies to every file." />
          <Toggle label="Mark all as featured" checked={featured} disabled={busy} onChange={setFeatured} />
        </div>
      </Panel>

      <Panel title="Files">
        <div className="grid gap-3">
          <label className="adm-btn justify-self-start focus-within:outline-2">
            <Upload size={16} aria-hidden="true" />
            Choose photos
            <input type="file" multiple className="sr-only" accept={[...GALLERY_CONTENT_TYPES, ".heic", ".heif"].join(",")} disabled={busy} onChange={(e) => (pick(e.target.files), (e.target.value = ""))} />
          </label>
          <p className="text-[13px]">Up to {MAX_FILES} pictures of 25 MB each. Leave alt text empty for crowd shots; write it when who or what matters.</p>
          <ul className="grid gap-3">
            {entries.map((entry) => {
              const [tone, label, Icon] = VIEW[entry.status]
              const locked = entry.status === "done" || entry.status === "uploading"
              return (
                <li key={entry.key} className="grid gap-2 sm:grid-cols-2">
                  <div className="col-span-full flex items-center gap-2">
                    <span className="min-w-0 flex-1 break-all text-sm">{entry.file.name}</span>
                    <span className="adm-badge" data-tone={tone}>
                      <Icon size={13} aria-hidden="true" />
                      {label}
                    </span>
                    {!locked && (
                      <button type="button" className="adm-btn" data-variant="ghost" data-icon aria-label={`Remove ${entry.file.name}`} disabled={busy} onClick={() => setEntries((l) => l.filter((e) => e.key !== entry.key))}>
                        <X size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {entry.note && <p role="alert" data-tone="fail" className="col-span-full text-[13px]">{entry.note}</p>}
                  {(entry.status === "ready" || entry.status === "failed") && (
                    <>
                      <Field label="Alt text" maxLength={500} value={entry.alt} disabled={busy} onChange={(e) => update(entry.key, { alt: e.target.value })} />
                      <Field label="Caption" maxLength={500} value={entry.caption} disabled={busy} onChange={(e) => update(entry.key, { caption: e.target.value })} />
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </Panel>

      <div className="adm-savebar">
        <span role="status" data-tone={error ? "fail" : undefined}>
          {error ?? (busy ? `Uploading: ${done} done of ${entries.length}` : entries.length ? `${pending.length} to upload, ${done} uploaded` : "No files chosen")}
        </span>
        <button type="submit" className="adm-btn flex-none" data-variant="primary" disabled={busy}>
          {busy ? "Uploading" : entries.some((e) => e.status === "failed") ? "Try again" : "Upload"}
        </button>
      </div>
      {leave}
    </form>
  )
}
