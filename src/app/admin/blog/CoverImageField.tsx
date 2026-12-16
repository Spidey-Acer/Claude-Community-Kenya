"use client"

import { useState, type ChangeEvent } from "react"
import Image from "next/image"
import { Loader2, Trash2, Upload } from "lucide-react"
import { isBlogCover } from "@/lib/blog-cover"
import { UPLOAD_IMAGE_TYPES, validateUpload } from "@/lib/upload-validation"

interface CoverImageFieldProps {
  title: string
  value: string
  onChange: (value: string) => void
  uploading: boolean
  onUploadingChange: (uploading: boolean) => void
  disabled: boolean
}

export function CoverImageField({
  title, value, onChange, uploading, onUploadingChange, disabled,
}: CoverImageFieldProps) {
  const [error, setError] = useState("")
  const src = value.trim()

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    const validation = validateUpload({ folder: "blog", contentType: file.type, size: file.size })
    if (!validation.ok) return setError(validation.error)

    setError("")
    onUploadingChange(true)
    try {
      const token = await fetch("/api/csrf-token")
      const { csrfToken } = await token.json()
      const form = new FormData()
      // Keep a usable extension even for clipboard images named just "image".
      const name = /\.(jpe?g|png|webp|gif)$/i.test(file.name) ? file.name : `${file.name}.${file.type.split("/")[1]}`
      form.append("file", file, name)
      form.append("folder", "blog")
      const res = await fetch("/api/admin/upload?folder=blog", {
        method: "POST",
        headers: { "x-csrf-token": csrfToken },
        body: form,
      })
      const data = await res.json()
      if (!res.ok || !data.url || !isBlogCover(data.url)) throw new Error(data.error || "Cover upload failed")
      onChange(data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover upload failed")
    } finally {
      onUploadingChange(false)
    }
  }

  return (
    <fieldset disabled={disabled || uploading} className="space-y-2 font-mono text-xs text-[#ccc]">
      <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wider">Cover image (optional)</legend>
      {isBlogCover(src) && (
        <Image src={src} alt={title || "Blog cover preview"} width={320} height={180}
          className="aspect-video h-auto w-full max-w-xs rounded-lg border border-[#1e1e1e] object-cover" />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded border border-dashed border-[#555] px-3 py-2 focus-within:ring-2 focus-within:ring-[#00ff41]">
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {uploading ? "Uploading…" : "Upload cover"}
          <input type="file" accept={UPLOAD_IMAGE_TYPES.join(",")} onChange={upload} className="sr-only" />
        </label>
        <span className="text-[#aaa]">JPEG, PNG, WebP or GIF up to 5 MB</span>
        {value && (
          <button type="button" onClick={() => { onChange(""); setError("") }}
            className="flex items-center gap-1.5 text-[#ff7777] hover:underline">
            <Trash2 className="size-3" /> Remove cover
          </button>
        )}
      </div>
      <label className="block">
        Cover URL or public image path
        <input type="text" value={value} onChange={(e) => { onChange(e.target.value); setError("") }}
          placeholder="/images/…" maxLength={1024}
          className="mt-1.5 w-full rounded border border-[#1e1e1e] bg-[#0a0a0a] px-3 py-2 focus:border-[#00ff41]/50 focus:outline-none" />
      </label>
      {error && <p role="alert" className="text-[#ff7777]">{error}</p>}
    </fieldset>
  )
}
