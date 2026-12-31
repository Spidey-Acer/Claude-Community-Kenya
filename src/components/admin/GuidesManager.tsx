"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Plus, Upload } from "lucide-react"
import { DataTable } from "@/components/admin/ui/DataTable"
import { Field, Select, Toggle } from "@/components/admin/ui/Field"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar } from "@/components/admin/ui/SaveBar"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { DeleteButton } from "./DeleteButton"
import { adminSend } from "./content/api"
import { TextArea, useLeaveGuard, useSave } from "./content/form"
import { GUIDE_AUDIENCES, GUIDE_AUDIENCE_LABELS, formatFileSize, type GuideAudience } from "@/lib/guides"
import { MAX_PDF_BYTES } from "@/lib/upload-validation"

interface AdminGuide {
  id: string
  slug: string
  title: string
  summary: string
  audience: string
  fileUrl: string
  fileSize: number
  pageCount: number | null
  coverUrl: string | null
  eventSlug: string | null
  sortOrder: number
  publishedAt: string | null
}

interface GuideFormState {
  title: string
  summary: string
  audience: GuideAudience
  fileUrl: string
  fileSize: number
  pageCount: string
  coverUrl: string
  eventSlug: string
  sortOrder: string
  published: boolean
}

const EMPTY_FORM: GuideFormState = {
  title: "",
  summary: "",
  audience: "BEGINNER",
  fileUrl: "",
  fileSize: 0,
  pageCount: "",
  coverUrl: "",
  eventSlug: "",
  sortOrder: "0",
  published: false,
}

function guideToForm(g: AdminGuide): GuideFormState {
  return {
    title: g.title,
    summary: g.summary,
    audience: GUIDE_AUDIENCES.find((a) => a === g.audience) ?? "BEGINNER",
    fileUrl: g.fileUrl,
    fileSize: g.fileSize,
    pageCount: g.pageCount ? String(g.pageCount) : "",
    coverUrl: g.coverUrl ?? "",
    eventSlug: g.eventSlug ?? "",
    sortOrder: String(g.sortOrder),
    published: Boolean(g.publishedAt),
  }
}

/** Builds the JSON body the API expects from a form's string-typed fields. */
function formToPayload(f: GuideFormState, edit: boolean) {
  const empty = edit ? null : undefined
  return {
    title: f.title,
    summary: f.summary,
    audience: f.audience,
    fileUrl: f.fileUrl,
    fileSize: f.fileSize,
    pageCount: f.pageCount ? Number(f.pageCount) : empty,
    coverUrl: f.coverUrl || empty,
    eventSlug: f.eventSlug.trim() || empty,
    sortOrder: f.sortOrder ? Number(f.sortOrder) : 0,
    published: f.published,
  }
}

const audienceOptions = GUIDE_AUDIENCES.map((a) => ({ value: a, label: GUIDE_AUDIENCE_LABELS[a] }))
const audienceLabel = (a: string) => GUIDE_AUDIENCE_LABELS[a as GuideAudience] ?? a
const inOrder = (list: AdminGuide[]) => [...list].sort((a, b) => a.sortOrder - b.sortOrder)

export function GuidesManager({ initialGuides, band }: { initialGuides: AdminGuide[]; band?: ReactNode }) {
  const router = useRouter()
  const [guides, setGuides] = useState(initialGuides)
  /** null: the list only; "new" or a guide id: its form is open. */
  const [open, setOpen] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)

  // A delete refreshes the page; take the new list.
  const [seen, setSeen] = useState(initialGuides)
  if (seen !== initialGuides) {
    setSeen(initialGuides)
    setGuides(initialGuides)
    setOpen(null)
  }

  const editing = guides.find((g) => g.id === open)
  const term = search.trim().toLowerCase()
  const found = guides.filter((g) => !term || [g.title, g.slug, audienceLabel(g.audience)].join(" ").toLowerCase().includes(term))

  return (
    <div className="adm-content">
      <PageHeader
        title="Guides"
        action={
          open ? undefined : (
            <button type="button" className="adm-btn" data-variant="primary" onClick={() => setOpen("new")}>
              <Plus size={16} aria-hidden="true" />
              New guide
            </button>
          )
        }
      />
      {open ? (
        <GuideForm
          key={open}
          guide={editing}
          onClose={() => setOpen(null)}
          onSaved={(guide) => {
            setGuides((list) => inOrder(editing ? list.map((g) => (g.id === guide.id ? guide : g)) : [...list, guide]))
            setOpen(null)
            setToast({ tone: "go", text: editing ? "Guide saved" : "Guide created" })
            router.refresh()
          }}
        />
      ) : (
        <>
          {band}
          <FilterBar search={search} onSearch={setSearch} placeholder="Search guides" onClear={() => setSearch("")} />
          <p className="text-[13px]" role="status">{found.length} of {guides.length} guides</p>
          <Panel title="Guides" flush>
            <DataTable
              label="Guides"
              filtered={guides.length > 0}
              emptyMessage="No guides yet. Add the first one."
              columns={[{ header: "Title" }, { header: "State" }, { header: "For" }, { header: "Size", nowrap: true }, { header: "Order", numeric: true, hideOnPhone: true }, { header: "Actions" }]}
              rows={found.map((guide) => ({
                id: guide.id,
                cells: [
                  <div key="t">
                    <strong className="break-words">{guide.title}</strong>
                    <p className="break-all font-mono text-[13px]" data-tone="done">/{guide.slug}</p>
                  </div>,
                  <StatusBadge key="s" status={guide.publishedAt ? "PUBLISHED" : "DRAFT"} />,
                  audienceLabel(guide.audience),
                  `${formatFileSize(guide.fileSize)}${guide.pageCount ? `, ${guide.pageCount} pages` : ""}`,
                  guide.sortOrder,
                  <div key="a" className="flex flex-wrap gap-2">
                    <button type="button" className="adm-btn" onClick={() => setOpen(guide.id)}>
                      <Pencil size={16} aria-hidden="true" />
                      Edit
                    </button>
                    <DeleteButton quiet url={`/api/admin/guides/${guide.id}`} label="Delete" title={`Delete "${guide.title}"?`} description="The guide page and its PDF are removed. This cannot be undone." />
                  </div>,
                ],
              }))}
            />
          </Panel>
        </>
      )}
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

function GuideForm({ guide, onClose, onSaved }: { guide?: AdminGuide; onClose: () => void; onSaved: (guide: AdminGuide) => void }) {
  const [initial] = useState(() => (guide ? guideToForm(guide) : EMPTY_FORM))
  const [form, setForm] = useState(initial)
  const [uploading, setUploading] = useState<"file" | "cover" | null>(null)
  const [uploadError, setUploadError] = useState<string>()
  const dirty = JSON.stringify(form) !== JSON.stringify(initial)
  const save = useSave(dirty)
  const leave = useLeaveGuard(dirty && save.state !== "saved")
  const errors = save.fields

  function set<K extends keyof GuideFormState>(key: K, value: GuideFormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    save.touched()
  }

  async function upload(file: File, kind: "file" | "cover") {
    setUploadError(undefined)
    // Refused here before a round trip; the server holds the same cap.
    if (kind === "file" && file.size > MAX_PDF_BYTES) return setUploadError(`The PDF must be under ${Math.round(MAX_PDF_BYTES / (1024 * 1024))} MB.`)
    setUploading(kind)
    try {
      const body = new FormData()
      body.append("file", file)
      body.append("folder", "guides")
      // The route checks permission from the query before it reads the body.
      const data = await adminSend<{ url: string; size: number }>("/api/admin/upload?folder=guides", "POST", body)
      setForm((f) => (kind === "file" ? { ...f, fileUrl: data.url, fileSize: data.size } : { ...f, coverUrl: data.url }))
      save.touched()
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.")
    } finally {
      setUploading(null)
    }
  }

  function submit() {
    if (uploading) return
    const found: Record<string, string> = {}
    if (form.title.trim().length < 3) found.title = "Give the guide a title of 3 characters or more."
    if (form.summary.trim().length < 10) found.summary = "Write at least 10 characters."
    if (!form.fileUrl) found.fileUrl = "Upload the PDF."
    if (Object.keys(found).length) return save.fail("Check the marked fields.", found)
    save.run(async () => {
      const data = await adminSend<{ data: AdminGuide }>(guide ? `/api/admin/guides/${guide.id}` : "/api/admin/guides", guide ? "PATCH" : "POST", formToPayload(form, !!guide))
      onSaved(data.data)
    })
  }

  const picker = (kind: "file" | "cover", label: string, accept: string) => (
    <label className="adm-btn focus-within:outline-2">
      <Upload size={16} aria-hidden="true" />
      {uploading === kind ? "Uploading" : label}
      <input
        type="file"
        className="sr-only"
        accept={accept}
        disabled={uploading !== null}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) upload(file, kind)
        }}
      />
    </label>
  )

  return (
    <form className="grid max-w-4xl grid-cols-1 gap-4" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
      <Panel title={guide ? "Edit guide" : "New guide"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="col-span-full grid gap-4">
            <Field label="Title" maxLength={200} value={form.title} error={errors.title} onChange={(e) => set("title", e.target.value)} />
            <TextArea label="Summary" rows={3} maxLength={1000} value={form.summary} error={errors.summary} onChange={(e) => set("summary", e.target.value)} />
          </div>
          <Select label="For" options={audienceOptions} value={form.audience} onChange={(e) => set("audience", e.target.value as GuideAudience)} />
          <Field label="Event slug" help="Optional." value={form.eventSlug} error={errors.eventSlug} onChange={(e) => set("eventSlug", e.target.value)} />
          <Field label="Page count" help="Optional." type="number" min={1} inputMode="numeric" value={form.pageCount} error={errors.pageCount} onChange={(e) => set("pageCount", e.target.value)} />
          <Field label="Order" help="Lower shows first." type="number" inputMode="numeric" value={form.sortOrder} error={errors.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
        </div>
      </Panel>
      <Panel title="Files">
        <div className="grid justify-items-start gap-3 text-sm">
          {picker("file", form.fileUrl ? "Replace PDF" : "Upload PDF", "application/pdf")}
          <p>{form.fileUrl ? `${formatFileSize(form.fileSize)} uploaded` : `A PDF up to ${Math.round(MAX_PDF_BYTES / (1024 * 1024))} MB is needed.`}</p>
          {errors.fileUrl && <p role="alert" data-tone="fail">{errors.fileUrl}</p>}
          <div className="flex flex-wrap gap-2">
            {picker("cover", form.coverUrl ? "Replace cover" : "Upload cover", "image/jpeg,image/png,image/webp,image/gif")}
            {form.coverUrl && (
              <button type="button" className="adm-btn" data-variant="ghost" onClick={() => set("coverUrl", "")}>Remove cover</button>
            )}
          </div>
          <p>{form.coverUrl ? "Cover uploaded" : "No cover: a title card shows instead."}</p>
          {uploadError && <p role="alert" data-tone="fail">{uploadError}</p>}
          <Toggle label="Published: shown on the resources page" checked={form.published} onChange={(on) => set("published", on)} />
        </div>
      </Panel>
      <div>
        <button type="button" className="adm-btn" data-variant="ghost" onClick={onClose}>Cancel</button>
      </div>
      <SaveBar state={save.state} detail={save.detail} onSave={submit} />
      {leave}
    </form>
  )
}
