"use client"

import { useState, useEffect, useTransition } from "react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, Save, Loader2, Plus, X, Upload, Trash2 } from "lucide-react"
import { AUDIENCES, INTENTS, type Audience, type Intent } from "@/lib/karibu/types"
import { UsSelect } from "@/components/uistacks/UsSelect";

const EVENT_TYPES = ["MEETUP", "WORKSHOP", "CAREER_TALK", "HACKATHON", "CONFERENCE"] as const
const EVENT_STATUSES = ["UPCOMING", "REGISTRATION_OPEN", "SOLD_OUT", "COMPLETED", "CANCELLED"] as const

const AUDIENCE_LABELS: Record<Audience, string> = {
  dev: "Developer",
  non_tech_pro: "Non-tech professional",
  student: "Student",
  founder: "Founder",
  creator: "Creator / Educator",
}

const INTENT_LABELS: Record<Intent, string> = {
  learn_basics: "Learn basics",
  find_event: "Find an event",
  find_collaborators: "Find collaborators",
  build: "Build something",
  hire_or_partner: "Hire / partner",
  other: "Other",
}

const TYPE_LABELS: Record<string, string> = {
  MEETUP: "Meetup",
  WORKSHOP: "Workshop",
  CAREER_TALK: "Career Talk",
  HACKATHON: "Hackathon",
  CONFERENCE: "Conference",
}

const STATUS_LABELS: Record<string, string> = {
  UPCOMING: "Upcoming",
  REGISTRATION_OPEN: "Registration Open",
  SOLD_OUT: "Sold Out",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
}

interface EventData {
  id: string
  title: string
  description: string
  fullDescription: string | null
  date: string
  time: string
  venue: string
  city: string
  type: string
  status: string
  host: string | null
  partnerOrg: string | null
  registrationUrl: string | null
  lumaUrl: string | null
  posterUrl: string | null
  featured: boolean
  attendeeCount: number | null
  capacity: number | null
  highlights: string[] | null
  agenda: string[] | null
  audiences: Audience[]
  intents: Intent[]
}

export default function EditEventPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id
  const [isPending, startTransition] = useTransition()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [fullDescription, setFullDescription] = useState("")
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [venue, setVenue] = useState("")
  const [city, setCity] = useState("")
  const [type, setType] = useState("MEETUP")
  const [status, setStatus] = useState("UPCOMING")
  const [host, setHost] = useState("")
  const [partnerOrg, setPartnerOrg] = useState("")
  const [registrationUrl, setRegistrationUrl] = useState("")
  const [lumaUrl, setLumaUrl] = useState("")
  const [featured, setFeatured] = useState(false)
  const [attendeeCount, setAttendeeCount] = useState("")
  const [capacity, setCapacity] = useState("")
  const [posterUrl, setPosterUrl] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [agenda, setAgenda] = useState<string[]>([])
  const [highlights, setHighlights] = useState<string[]>([])
  const [audiences, setAudiences] = useState<Audience[]>([])
  const [intents, setIntents] = useState<Intent[]>([])

  useEffect(() => {
    async function fetchEvent() {
      try {
        const res = await fetch(`/api/admin/events/${id}`)
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Failed to fetch event")
        const ev: EventData = json.data
        setTitle(ev.title)
        setDescription(ev.description)
        setFullDescription(ev.fullDescription ?? "")
        setDate(ev.date.split("T")[0])
        setTime(ev.time)
        setVenue(ev.venue)
        setCity(ev.city)
        setType(ev.type)
        setStatus(ev.status)
        setHost(ev.host ?? "")
        setPartnerOrg(ev.partnerOrg ?? "")
        setRegistrationUrl(ev.registrationUrl ?? "")
        setLumaUrl(ev.lumaUrl ?? "")
        setPosterUrl(ev.posterUrl ?? "")
        setFeatured(ev.featured)
        setAttendeeCount(ev.attendeeCount !== null ? String(ev.attendeeCount) : "")
        setCapacity(ev.capacity !== null ? String(ev.capacity) : "")
        setAgenda(ev.agenda ?? [])
        setHighlights(ev.highlights ?? [])
        setAudiences(ev.audiences ?? [])
        setIntents(ev.intents ?? [])
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load event")
      } finally {
        setLoading(false)
      }
    }
    fetchEvent()
  }, [id])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json()

        const body: Record<string, unknown> = {
          title,
          description,
          fullDescription: fullDescription || undefined,
          date: new Date(date).toISOString(),
          time,
          venue,
          city,
          type,
          status,
          host: host || undefined,
          partnerOrg: partnerOrg || undefined,
          registrationUrl: registrationUrl || undefined,
          lumaUrl: lumaUrl || undefined,
          featured,
          posterUrl: posterUrl || null,
          agenda: agenda.filter(Boolean),
          highlights: highlights.filter(Boolean),
          audiences,
          intents,
        }

        if (attendeeCount) {
          body.attendeeCount = parseInt(attendeeCount, 10)
        }
        if (capacity) {
          body.capacity = parseInt(capacity, 10)
        }

        const res = await fetch(`/api/admin/events/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify(body),
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to update event")
        setSuccess(true)
        router.push(`/admin/events/${id}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  if (loading) {
    return (
      <div>
        <header className="h-14 border-b border-border-default bg-bg-secondary px-6 flex items-center"><h1 className="text-sm font-body font-semibold text-text-primary tracking-wide">Edit Event</h1></header>
        <div className="p-6 flex items-center gap-2 text-sm font-body text-text-faint">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading event...
        </div>
      </div>
    )
  }

  return (
    <div>
      <header className="h-14 border-b border-border-default bg-bg-secondary px-6 flex items-center"><h1 className="text-sm font-body font-semibold text-text-primary tracking-wide">Edit Event</h1></header>
      <div className="p-6 max-w-3xl space-y-4">
        <Link href={`/admin/events/${id}`} className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to event
        </Link>

        {error && (
          <div className="p-3 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary">
            Event updated successfully. Redirecting...
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title & Description */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Basic Info</h2>
            <FieldInput label="Title" value={title} onChange={setTitle} required />
            <FieldTextarea label="Description" value={description} onChange={setDescription} rows={3} required />
            <FieldTextarea label="Full Description" value={fullDescription} onChange={setFullDescription} rows={5} />
          </div>

          {/* Event Poster */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Event Poster</h2>
            <PosterUpload
              posterUrl={posterUrl}
              onUpload={setPosterUrl}
              onRemove={() => setPosterUrl("")}
              isUploading={isUploading}
              setIsUploading={setIsUploading}
            />
          </div>

          {/* Date, Time, Venue */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Schedule & Location</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldInput label="Date" type="date" value={date} onChange={setDate} required />
              <FieldInput label="Time" value={time} onChange={setTime} placeholder="e.g. 2:00 PM - 5:00 PM" required />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldInput label="Venue" value={venue} onChange={setVenue} required />
              <FieldInput label="City" value={city} onChange={setCity} required />
            </div>
          </div>

          {/* Type, Status, Featured */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Classification</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldSelect label="Type" value={type} onChange={setType} options={EVENT_TYPES.map(t => ({ value: t, label: TYPE_LABELS[t] }))} />
              <FieldSelect label="Status" value={status} onChange={setStatus} options={EVENT_STATUSES.map(s => ({ value: s, label: STATUS_LABELS[s] }))} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FieldInput label="Attendee Count" type="number" value={attendeeCount} onChange={setAttendeeCount} placeholder="Signed up" />
              <FieldInput label="Capacity" type="number" value={capacity} onChange={setCapacity} placeholder="Max seats" />
              <div className="flex items-center gap-3 pt-5">
                <input
                  type="checkbox"
                  id="featured"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 bg-bg-card border border-border-default rounded accent-green-primary"
                />
                <label htmlFor="featured" className="text-xs font-body text-text-dim">Featured event</label>
              </div>
            </div>
          </div>

          {/* Organizer & Links */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Organizer & Links</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldInput label="Host" value={host} onChange={setHost} placeholder="Optional" />
              {/* Renders publicly under "With thanks to" — per ambassador program
                  rules, never use "partner"/"co-host"/"sponsor" framing for orgs
                  that are not listed Claude customers. */}
              <FieldInput label="Venue / host orgs (thanks)" value={partnerOrg} onChange={setPartnerOrg} placeholder="Optional" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldInput label="Registration URL" type="url" value={registrationUrl} onChange={setRegistrationUrl} placeholder="Optional" />
              <FieldInput label="Luma URL" type="url" value={lumaUrl} onChange={setLumaUrl} placeholder="Optional" />
            </div>
          </div>

          {/* Agenda */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Agenda</h2>
            <DynamicList items={agenda} onChange={setAgenda} placeholder="e.g. 2:00 PM - Welcome & Introductions" />
          </div>

          {/* Highlights */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Highlights</h2>
            <DynamicList items={highlights} onChange={setHighlights} placeholder="e.g. Live coding demo" />
          </div>

          {/* Audiences & Intents */}
          <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
            <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider">Personalization Tags</h2>
            <fieldset className="space-y-2">
              <legend className="font-body text-xs text-text-faint">Audiences</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {AUDIENCES.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-xs font-body text-text-dim cursor-pointer">
                    <input
                      type="checkbox"
                      checked={audiences.includes(a)}
                      onChange={(e) =>
                        setAudiences(e.target.checked ? [...audiences, a] : audiences.filter((x) => x !== a))
                      }
                      className="accent-green-primary"
                    />
                    {AUDIENCE_LABELS[a]}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="font-body text-xs text-text-faint">Intents</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {INTENTS.map((i) => (
                  <label key={i} className="flex items-center gap-2 text-xs font-body text-text-dim cursor-pointer">
                    <input
                      type="checkbox"
                      checked={intents.includes(i)}
                      onChange={(e) =>
                        setIntents(e.target.checked ? [...intents, i] : intents.filter((x) => x !== i))
                      }
                      className="accent-green-primary"
                    />
                    {INTENT_LABELS[i]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-2">
            <Link
              href={`/admin/events/${id}`}
              className="px-4 py-2 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-xs font-body text-text-dim transition-all"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-xs font-body font-semibold text-green-primary transition-all disabled:opacity-50"
            >
              {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ─── Reusable Form Components ────────────────────────────────────────── */

function FieldInput({
  label, value, onChange, type = "text", placeholder, required,
}: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; required?: boolean
}) {
  const inputId = `field-${label.toLowerCase().replace(/\s+/g, "-")}`
  return (
    <div>
      <label htmlFor={inputId} className="block text-[11px] font-body text-text-faint mb-1.5">
        {label}{required && <span className="text-red ml-0.5">*</span>}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-xs font-body text-text-secondary placeholder:text-text-faint focus:outline-none focus:border-green-primary/50"
      />
    </div>
  )
}

function FieldTextarea({
  label, value, onChange, rows = 3, required,
}: {
  label: string; value: string; onChange: (v: string) => void; rows?: number; required?: boolean
}) {
  const inputId = `field-${label.toLowerCase().replace(/\s+/g, "-")}`
  return (
    <div>
      <label htmlFor={inputId} className="block text-[11px] font-body text-text-faint mb-1.5">
        {label}{required && <span className="text-red ml-0.5">*</span>}
      </label>
      <textarea
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        required={required}
        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-xs font-body text-text-secondary placeholder:text-text-faint focus:outline-none focus:border-green-primary/50 resize-none"
      />
    </div>
  )
}

function FieldSelect({
  label, value, onChange, options,
}: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  const inputId = `field-${label.toLowerCase().replace(/\s+/g, "-")}`
  return (
    <div>
      <label htmlFor={inputId} className="block text-[11px] font-body text-text-faint mb-1.5">{label}</label>
      <UsSelect
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-bg-card border border-border-default rounded px-3 py-2 text-xs font-body text-text-secondary focus:outline-none focus:border-green-primary/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </UsSelect>
    </div>
  )
}

function PosterUpload({
  posterUrl, onUpload, onRemove, isUploading, setIsUploading,
}: {
  posterUrl: string; onUpload: (url: string) => void; onRemove: () => void; isUploading: boolean; setIsUploading: (v: boolean) => void
}) {
  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    try {
      const csrfRes = await fetch("/api/csrf-token")
      const { csrfToken } = await csrfRes.json()

      const formData = new FormData()
      formData.append("file", file)
      formData.append("folder", "events")

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "x-csrf-token": csrfToken },
        body: formData,
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Upload failed")
      onUpload(data.url)
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setIsUploading(false)
      e.target.value = ""
    }
  }

  if (posterUrl) {
    return (
      <div className="space-y-3">
        <div className="relative w-full max-w-xs overflow-hidden rounded-lg border border-border-default">
          <Image src={posterUrl} alt="Event poster" width={320} height={180} className="w-full h-auto object-cover" />
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="flex items-center gap-1.5 text-[11px] font-body text-red hover:text-red transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Remove poster
        </button>
      </div>
    )
  }

  return (
    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border-default rounded-lg cursor-pointer hover:border-green-primary/30 transition-colors">
      {isUploading ? (
        <Loader2 className="w-5 h-5 text-green-primary animate-spin" />
      ) : (
        <>
          <Upload className="w-5 h-5 text-text-faint mb-2" />
          <span className="text-[11px] font-body text-text-faint">Click to upload poster</span>
          <span className="text-[10px] font-body text-text-faint mt-1">JPEG, PNG, WebP, GIF — max 5MB</span>
        </>
      )}
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFileChange} className="hidden" />
    </label>
  )
}

function DynamicList({
  items, onChange, placeholder,
}: {
  items: string[]; onChange: (items: string[]) => void; placeholder?: string
}) {
  function addItem() {
    onChange([...items, ""])
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index))
  }

  function updateItem(index: number, value: string) {
    const updated = [...items]
    updated[index] = value
    onChange(updated)
  }

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-[10px] font-body text-text-faint w-5 text-right">{i + 1}.</span>
          <input
            type="text"
            value={item}
            onChange={(e) => updateItem(i, e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-bg-card border border-border-default rounded px-3 py-2 text-xs font-body text-text-secondary placeholder:text-text-faint focus:outline-none focus:border-green-primary/50"
          />
          <button
            type="button"
            onClick={() => removeItem(i)}
            className="p-1.5 text-text-faint hover:text-red transition-colors"
            aria-label={`Remove item ${i + 1}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addItem}
        className="flex items-center gap-1.5 text-[11px] font-body text-text-faint hover:text-green-primary transition-colors"
      >
        <Plus className="w-3 h-3" />
        Add item
      </button>
    </div>
  )
}
