"use client"

import { Fragment, useRef, useState, useTransition } from "react"
import {
  BookOpen,
  Plus,
  X,
  Pencil,
  Trash2,
  Loader2,
  CheckCircle,
  AlertTriangle,
  UploadCloud,
  FileText,
} from "lucide-react"
import { csrfHeaders, csrfToken } from "@/lib/csrf-client"
import { GUIDE_AUDIENCES, GUIDE_AUDIENCE_LABELS, formatFileSize, type GuideAudience } from "@/lib/guides"
import { MAX_PDF_BYTES } from "@/lib/upload-validation"
import { UsSelect } from "@/components/uistacks/UsSelect";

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
    audience: (g.audience as GuideAudience) ?? "BEGINNER",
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
function formToPayload(f: GuideFormState) {
  return {
    title: f.title,
    summary: f.summary,
    audience: f.audience,
    fileUrl: f.fileUrl,
    fileSize: f.fileSize,
    pageCount: f.pageCount ? Number(f.pageCount) : undefined,
    coverUrl: f.coverUrl || undefined,
    eventSlug: f.eventSlug || undefined,
    sortOrder: f.sortOrder ? Number(f.sortOrder) : 0,
    published: f.published,
  }
}

async function uploadToGuides(file: File, folder: "guides" = "guides"): Promise<{ url: string; size: number }> {
  const token = await csrfToken()
  const formData = new FormData()
  formData.append("file", file)
  formData.append("folder", folder)

  // Folder goes in the query string AND the form field — the route checks
  // permission from the query string before it parses the body, and then
  // requires the form field to agree (see src/app/api/admin/upload/route.ts).
  const res = await fetch(`/api/admin/upload?folder=${folder}`, {
    method: "POST",
    headers: { "x-csrf-token": token },
    body: formData,
  })
  const data = await res.json()
  if (!res.ok || !data.success) throw new Error(data.error || "Upload failed")
  return { url: data.url as string, size: data.size as number }
}

export function GuidesManager({ initialGuides }: { initialGuides: AdminGuide[] }) {
  const [guides, setGuides] = useState<AdminGuide[]>(initialGuides)
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState<GuideFormState>(EMPTY_FORM)
  const [addUploading, setAddUploading] = useState<"file" | "cover" | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<GuideFormState>(EMPTY_FORM)
  const [editUploading, setEditUploading] = useState<"file" | "cover" | null>(null)

  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)

  const addFileInput = useRef<HTMLInputElement>(null)
  const editFileInput = useRef<HTMLInputElement>(null)

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message })
    if (type === "success") setTimeout(() => setFeedback(null), 3000)
  }

  async function handleFileUpload(
    file: File,
    target: "add" | "edit",
    kind: "file" | "cover"
  ) {
    // Refuse an oversized PDF before spending a round trip on it — the
    // server enforces the same cap (see MAX_PDF_BYTES in upload-validation.ts,
    // 4MB because Vercel's serverless body limit is 4.5MB), this just gives
    // a faster, clearer error than a network round trip would.
    if (kind === "file" && file.size > MAX_PDF_BYTES) {
      showFeedback("error", `PDF must be under ${Math.round(MAX_PDF_BYTES / (1024 * 1024))}MB`)
      return
    }

    const setUploading = target === "add" ? setAddUploading : setEditUploading
    const setForm = target === "add" ? setAddForm : setEditForm
    setUploading(kind)
    try {
      const { url, size } = await uploadToGuides(file)
      setForm((prev) =>
        kind === "file" ? { ...prev, fileUrl: url, fileSize: size } : { ...prev, coverUrl: url }
      )
    } catch (err) {
      showFeedback("error", err instanceof Error ? err.message : "Upload failed")
    } finally {
      setUploading(null)
    }
  }

  function handleCreate() {
    if (!addForm.title || !addForm.summary || !addForm.fileUrl) {
      showFeedback("error", "Title, summary and a PDF file are required")
      return
    }
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/guides", {
          method: "POST",
          headers: await csrfHeaders(),
          body: JSON.stringify(formToPayload(addForm)),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to create guide")
          return
        }
        setGuides((prev) => [...prev, data.data].sort((a, b) => a.sortOrder - b.sortOrder))
        setShowAddForm(false)
        setAddForm(EMPTY_FORM)
        showFeedback("success", "Guide created")
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  function startEdit(guide: AdminGuide) {
    setEditingId(guide.id)
    setEditForm(guideToForm(guide))
    setConfirmingDelete(null)
  }

  function handleUpdate(id: string) {
    if (!editForm.title || !editForm.summary || !editForm.fileUrl) {
      showFeedback("error", "Title, summary and a PDF file are required")
      return
    }
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/guides/${id}`, {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify(formToPayload(editForm)),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to update guide")
          return
        }
        setGuides((prev) =>
          prev.map((g) => (g.id === id ? data.data : g)).sort((a, b) => a.sortOrder - b.sortOrder)
        )
        setEditingId(null)
        showFeedback("success", "Guide updated")
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  function handleDelete(id: string) {
    if (confirmingDelete !== id) {
      setConfirmingDelete(id)
      return
    }
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/guides/${id}`, {
          method: "DELETE",
          headers: await csrfHeaders(),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to delete guide")
          setConfirmingDelete(null)
          return
        }
        setGuides((prev) => prev.filter((g) => g.id !== id))
        setConfirmingDelete(null)
        showFeedback("success", "Guide deleted")
      } catch {
        showFeedback("error", "Network error — please try again")
        setConfirmingDelete(null)
      }
    })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-green-primary" />
          <h2 className="text-sm font-body font-semibold text-text-primary">Guides</h2>
          <span className="text-[10px] font-body text-text-faint">({guides.length})</span>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-primary/10 border border-green-primary/30 text-green-primary rounded text-[11px] font-body font-semibold hover:bg-green-primary/20 transition-all"
        >
          {showAddForm ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
          {showAddForm ? "Cancel" : "New Guide"}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3 rounded border text-[11px] font-body ${
            feedback.type === "success"
              ? "bg-green-primary/5 border-green-primary/20 text-green-primary"
              : "bg-red/5 border-red/20 text-red"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          )}
          {feedback.message}
        </div>
      )}

      {showAddForm && (
        <GuideForm
          form={addForm}
          setForm={setAddForm}
          uploading={addUploading}
          fileInputRef={addFileInput}
          onFileUpload={(file) => handleFileUpload(file, "add", "file")}
          onCoverUpload={(file) => handleFileUpload(file, "add", "cover")}
          onSubmit={handleCreate}
          isPending={isPending}
          submitLabel="Create Guide"
          heading="New Guide"
        />
      )}

      <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
        {guides.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <BookOpen className="w-8 h-8 text-text-faint mb-3" />
            <p className="text-sm font-body text-text-faint">No guides yet</p>
            <p className="text-xs font-body text-text-faint mt-1">Add the first one above</p>
          </div>
        ) : (
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="border-b border-border-default">
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Title</th>
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Audience</th>
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Published</th>
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Size</th>
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Pages</th>
                <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Order</th>
                <th className="px-4 py-3 text-right text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {guides.map((guide) => (
                <Fragment key={guide.id}>
                  <tr className="hover:bg-bg-card transition-colors group">
                    <td className="px-4 py-3">
                      <div className="text-sm font-body text-text-primary">{guide.title}</div>
                      <div className="text-[11px] font-body text-text-faint">/{guide.slug}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">
                        {GUIDE_AUDIENCE_LABELS[guide.audience as GuideAudience] ?? guide.audience}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] font-body px-2 py-0.5 rounded border ${
                          guide.publishedAt
                            ? "text-green-primary bg-green-primary/5 border-green-primary/20"
                            : "text-text-dim bg-text-dim/5 border-border-hover"
                        }`}
                      >
                        {guide.publishedAt ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{formatFileSize(guide.fileSize)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{guide.pageCount ?? "—"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-body text-text-dim">{guide.sortOrder}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => (editingId === guide.id ? setEditingId(null) : startEdit(guide))}
                          title="Edit"
                          className="p-1.5 rounded text-text-faint hover:text-amber hover:bg-amber/10 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(guide.id)}
                          disabled={isPending}
                          title={confirmingDelete === guide.id ? "Click again to confirm" : "Delete"}
                          className={`p-1.5 rounded transition-colors ${
                            confirmingDelete === guide.id
                              ? "text-red bg-red/10"
                              : "text-text-faint hover:text-red hover:bg-red/10"
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {editingId === guide.id && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <GuideForm
                          form={editForm}
                          setForm={setEditForm}
                          uploading={editUploading}
                          fileInputRef={editFileInput}
                          onFileUpload={(file) => handleFileUpload(file, "edit", "file")}
                          onCoverUpload={(file) => handleFileUpload(file, "edit", "cover")}
                          onSubmit={() => handleUpdate(guide.id)}
                          onCancel={() => setEditingId(null)}
                          isPending={isPending}
                          submitLabel="Save Changes"
                          heading={`Editing "${guide.title}"`}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function GuideForm({
  form,
  setForm,
  uploading,
  fileInputRef,
  onFileUpload,
  onCoverUpload,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
  heading,
}: {
  form: GuideFormState
  setForm: React.Dispatch<React.SetStateAction<GuideFormState>>
  uploading: "file" | "cover" | null
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileUpload: (file: File) => void
  onCoverUpload: (file: File) => void
  onSubmit: () => void
  onCancel?: () => void
  isPending: boolean
  submitLabel: string
  heading: string
}) {
  return (
    <div className="bg-bg-secondary border border-green-primary/20 rounded-lg p-4 space-y-3 m-3">
      <div className="text-[11px] font-body font-semibold text-green-primary uppercase tracking-wider">{heading}</div>

      <div>
        <label className="block text-[10px] font-body text-text-faint mb-1">Title</label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors"
          placeholder="Build Day notes: Claude from zero"
        />
      </div>

      <div>
        <label className="block text-[10px] font-body text-text-faint mb-1">Summary</label>
        <textarea
          value={form.summary}
          onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
          rows={3}
          className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors resize-y"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-[10px] font-body text-text-faint mb-1">Audience</label>
          <UsSelect
            value={form.audience}
            onChange={(e) => setForm((p) => ({ ...p, audience: e.target.value as GuideAudience }))}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors"
          >
            {GUIDE_AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {GUIDE_AUDIENCE_LABELS[a]}
              </option>
            ))}
          </UsSelect>
        </div>
        <div>
          <label className="block text-[10px] font-body text-text-faint mb-1">Page count (optional)</label>
          <input
            type="number"
            min={1}
            value={form.pageCount}
            onChange={(e) => setForm((p) => ({ ...p, pageCount: e.target.value }))}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="block text-[10px] font-body text-text-faint mb-1">Order</label>
          <input
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors"
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-body text-text-faint mb-1">Event slug (optional)</label>
        <input
          type="text"
          value={form.eventSlug}
          onChange={(e) => setForm((p) => ({ ...p, eventSlug: e.target.value }))}
          className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary focus:border-green-primary/50 focus:outline-none transition-colors"
          placeholder="build-day-2026-09"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[10px] font-body text-text-faint mb-1">
            PDF file (up to {Math.round(MAX_PDF_BYTES / (1024 * 1024))}MB)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onFileUpload(file)
              e.target.value = ""
            }}
            className="w-full text-[11px] font-body text-text-dim file:mr-3 file:px-3 file:py-1.5 file:rounded file:border file:border-border-default file:bg-bg-primary file:text-text-dim file:text-[11px] file:font-body"
          />
          <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-body">
            {uploading === "file" ? (
              <span className="flex items-center gap-1 text-amber">
                <Loader2 className="w-3 h-3 animate-spin" /> Uploading...
              </span>
            ) : form.fileUrl ? (
              <span className="flex items-center gap-1 text-green-primary">
                <FileText className="w-3 h-3" /> {formatFileSize(form.fileSize)} uploaded
              </span>
            ) : (
              <span className="flex items-center gap-1 text-text-faint">
                <UploadCloud className="w-3 h-3" /> No file yet — required
              </span>
            )}
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-body text-text-faint mb-1">Cover image (optional)</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onCoverUpload(file)
              e.target.value = ""
            }}
            className="w-full text-[11px] font-body text-text-dim file:mr-3 file:px-3 file:py-1.5 file:rounded file:border file:border-border-default file:bg-bg-primary file:text-text-dim file:text-[11px] file:font-body"
          />
          <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-body">
            {uploading === "cover" ? (
              <span className="flex items-center gap-1 text-amber">
                <Loader2 className="w-3 h-3 animate-spin" /> Uploading...
              </span>
            ) : form.coverUrl ? (
              <span className="text-green-primary">Cover uploaded</span>
            ) : (
              <span className="text-text-faint">No cover — title card will show instead</span>
            )}
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 text-[11px] font-body text-text-dim">
        <input
          type="checkbox"
          checked={form.published}
          onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
          className="accent-green-primary"
        />
        Published — visible on /resources
      </label>
      <p className="text-[10px] font-body text-text-faint">
        Unpublishing hides the page. Delete the guide to remove the file.
      </p>

      <div className="flex items-center gap-2">
        <button
          onClick={onSubmit}
          disabled={isPending || uploading !== null}
          className="flex items-center gap-2 px-4 py-2 bg-green-primary/10 border border-green-primary/30 text-green-primary rounded text-xs font-body font-semibold hover:bg-green-primary/20 disabled:opacity-40 transition-all"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          {isPending ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-4 py-2 text-xs font-body text-text-faint hover:text-text-dim transition-colors"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
