"use client"

import { useState, type ChangeEvent } from "react"
import Image from "next/image"
import { Trash2, Upload } from "lucide-react"
import { adminSend } from "@/components/admin/content/api"
import { Field } from "@/components/admin/ui/Field"
import { isBlogCover } from "@/lib/blog-cover"
import { UPLOAD_IMAGE_TYPES, validateUpload } from "@/lib/upload-validation"

interface Props {
  title: string
  value: string
  onChange: (value: string) => void
  uploading: boolean
  onUploadingChange: (uploading: boolean) => void
  error?: string
}

export function CoverImageField({ title, value, onChange, uploading, onUploadingChange, error: refused }: Props) {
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
      const form = new FormData()
      // Keep a usable extension even for clipboard images named just "image".
      const name = /\.(jpe?g|png|webp|gif)$/i.test(file.name) ? file.name : `${file.name}.${file.type.split("/")[1]}`
      form.append("file", file, name)
      form.append("folder", "blog")
      const data = await adminSend<{ url?: string }>("/api/admin/upload?folder=blog", "POST", form)
      if (!data.url || !isBlogCover(data.url)) throw new Error("Cover upload failed")
      onChange(data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover upload failed")
    } finally {
      onUploadingChange(false)
    }
  }

  return (
    <div className="grid justify-items-start gap-3">
      {isBlogCover(src) && (
        <Image src={src} alt={title || "Blog cover preview"} width={320} height={180} unoptimized className="aspect-video h-auto w-full max-w-xs rounded object-cover" />
      )}
      <div className="flex flex-wrap gap-2">
        <label className="adm-btn focus-within:outline-2">
          <Upload size={16} aria-hidden="true" />
          {uploading ? "Uploading" : "Upload cover"}
          <input type="file" accept={UPLOAD_IMAGE_TYPES.join(",")} disabled={uploading} onChange={upload} className="sr-only" />
        </label>
        {value && (
          <button type="button" className="adm-btn" data-variant="ghost" onClick={() => (onChange(""), setError(""))}>
            <Trash2 size={16} aria-hidden="true" />
            Remove cover
          </button>
        )}
      </div>
      <div className="w-full">
        <Field label="Cover address or public image path" placeholder="/images/..." maxLength={1024} value={value} error={error || refused} help="Optional. JPEG, PNG, WebP or GIF up to 5 MB." onChange={(e) => (onChange(e.target.value), setError(""))} />
      </div>
    </div>
  )
}
