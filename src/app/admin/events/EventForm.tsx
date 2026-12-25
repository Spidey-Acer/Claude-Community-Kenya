"use client"

import { useState, type ChangeEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Trash2, Upload } from "lucide-react"
import { adminSend } from "@/components/admin/content/api"
import { CheckGroup, ListEditor, TextArea, useLeaveGuard, useSave } from "@/components/admin/content/form"
import { DateField, Field, Select, Toggle } from "@/components/admin/ui/Field"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar } from "@/components/admin/ui/SaveBar"
import { AUDIENCES, AUDIENCE_LABELS, INTENTS, INTENT_LABELS } from "@/lib/karibu/types"
import { overnightWarning, toBody, toForm, validateEvent, type EventRecord, type EventValues } from "./event-form"
import { EVENT_STATUS_OPTIONS, EVENT_TYPE_OPTIONS } from "./labels"

/** New and edit are the same form: `event` is what makes it an edit. */
export function EventForm({ event }: { event?: EventRecord }) {
  const router = useRouter()
  const [initial] = useState(() => toForm(event))
  const [values, setValues] = useState(initial)
  const [done, setDone] = useState(false)
  const dirty = !done && JSON.stringify(values) !== JSON.stringify(initial)
  const save = useSave(dirty)
  const leave = useLeaveGuard(dirty)
  const back = event ? `/admin/events/${event.id}` : "/admin/events"
  const errors = save.fields
  const warning = overnightWarning(values.date, values.time)

  function set<K extends keyof EventValues>(key: K, value: EventValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
    save.touched()
  }
  const input = (key: "title" | "date" | "time" | "venue" | "city" | "host" | "partnerOrg" | "registrationUrl" | "lumaUrl" | "attendeeCount" | "capacity") => ({
    value: values[key],
    error: errors[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set(key, e.target.value),
  })

  function submit() {
    const found = validateEvent(values)
    if (Object.keys(found).length) return save.fail("Check the marked fields.", found)
    save.run(async () => {
      const url = event ? `/api/admin/events/${event.id}` : "/api/admin/events"
      await adminSend(url, event ? "PATCH" : "POST", toBody(values, event))
      setDone(true)
      router.push(back)
      router.refresh()
    })
  }

  return (
    <form className="adm-content flex! flex-col flex-nowrap! max-w-4xl!" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
      <PageHeader
        title={event ? "Edit event" : "New event"}
        description={event?.title}
        action={<Link href={back} className="adm-btn" data-variant="ghost">Cancel</Link>}
      />

      <Panel title="Basics">
        <div className="grid gap-4">
          <Field label="Title" maxLength={200} {...input("title")} />
          <TextArea label="Description" help={`Shown on cards. ${values.description.length} of 500.`} rows={3} maxLength={500} value={values.description} error={errors.description} onChange={(e) => set("description", e.target.value)} />
          <TextArea label="Full description" help="Optional. The long text on the event page." rows={6} maxLength={5000} value={values.fullDescription} error={errors.fullDescription} onChange={(e) => set("fullDescription", e.target.value)} />
        </div>
      </Panel>

      <Panel title="When and where">
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField label="Date" help="The day in Nairobi." {...input("date")} />
          <div className="grid gap-1">
            <Field label="Time" maxLength={50} placeholder="2:00 PM - 5:00 PM" help="As it should read on the site." {...input("time")} />
            {warning && <p role="alert" data-tone="wait" className="text-[13px]">{warning}</p>}
          </div>
          <Field label="Venue" maxLength={200} {...input("venue")} />
          <Field label="City" maxLength={100} {...input("city")} />
        </div>
      </Panel>

      <Panel title="Type and seats">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Type" options={EVENT_TYPE_OPTIONS} value={values.type} error={errors.type} onChange={(e) => set("type", e.target.value)} />
          <Select label="Status" options={EVENT_STATUS_OPTIONS} value={values.status} error={errors.status} onChange={(e) => set("status", e.target.value)} />
          <Field label="Signed up" type="number" inputMode="numeric" min={0} {...input("attendeeCount")} />
          <Field label="Capacity" type="number" inputMode="numeric" min={0} help="Leave empty to show no seat count." {...input("capacity")} />
          <Toggle label="Featured event" checked={values.featured} onChange={(on) => set("featured", on)} />
        </div>
      </Panel>

      <Panel title="Poster">
        <Poster url={values.posterUrl} onChange={(url) => set("posterUrl", url)} />
      </Panel>

      <Panel title="Hosts and links">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Host" maxLength={200} help="Optional." {...input("host")} />
          {/* Shown publicly under "With thanks to": never framed as partner or sponsor. */}
          <Field label="Venue and host organisations" maxLength={200} help='Optional. Listed under "With thanks to".' {...input("partnerOrg")} />
          <Field label="Registration link" type="url" inputMode="url" placeholder="https://" {...input("registrationUrl")} />
          <Field label="Luma link" type="url" inputMode="url" placeholder="https://" {...input("lumaUrl")} />
        </div>
      </Panel>

      <Panel title="Agenda">
        <ListEditor label="Agenda line" items={values.agenda} error={errors.agenda} placeholder="2:00 PM - Welcome" onChange={(next) => set("agenda", next)} />
      </Panel>
      <Panel title="Highlights">
        <ListEditor label="Highlight" items={values.highlights} error={errors.highlights} placeholder="Live coding demo" onChange={(next) => set("highlights", next)} />
      </Panel>

      <Panel title="Who sees it first">
        <div className="grid gap-4">
          <CheckGroup label="Audiences" value={values.audiences} onChange={(next) => set("audiences", next)} options={AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_LABELS[a] }))} />
          <CheckGroup label="Intents" value={values.intents} onChange={(next) => set("intents", next)} options={INTENTS.map((i) => ({ value: i, label: INTENT_LABELS[i] }))} />
        </div>
      </Panel>

      {/* A new event keeps the bar up, so there is always a way to save. */}
      <SaveBar
        state={!event && save.state === "clean" && !done ? "unsaved" : save.state}
        detail={save.detail}
        onSave={submit}
        onDiscard={dirty ? () => (setValues(initial), save.touched()) : undefined}
      />
      {leave}
    </form>
  )
}

const POSTER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

function Poster({ url, onChange }: { url: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!POSTER_TYPES.includes(file.type)) return setError("Use a JPEG, PNG, WebP or GIF picture.")
    if (file.size > 5 * 1024 * 1024) return setError("The picture must be under 5 MB.")
    setError(undefined)
    setBusy(true)
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("folder", "events")
      const data = await adminSend<{ url: string }>("/api/admin/upload", "POST", form)
      onChange(data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid justify-items-start gap-3">
      {url && <Image src={url} alt="Event poster" width={320} height={180} unoptimized className="h-auto w-full max-w-xs rounded" />}
      <div className="flex flex-wrap gap-2">
        <label className="adm-btn focus-within:outline-2">
          <Upload size={16} aria-hidden="true" />
          {busy ? "Uploading" : url ? "Replace poster" : "Upload poster"}
          <input type="file" className="sr-only" accept={POSTER_TYPES.join(",")} disabled={busy} onChange={upload} />
        </label>
        {url && (
          <button type="button" className="adm-btn" data-variant="ghost" onClick={() => onChange("")}>
            <Trash2 size={16} aria-hidden="true" />
            Remove poster
          </button>
        )}
      </div>
      <p className="text-[13px]">JPEG, PNG, WebP or GIF up to 5 MB.</p>
      {error && <p role="alert" data-tone="fail">{error}</p>}
    </div>
  )
}
