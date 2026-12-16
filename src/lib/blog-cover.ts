import { z } from "zod"
import { STORAGE_BUCKET } from "@/lib/upload-validation"

// Canonical paths only. Alternate spellings (escapes, dot segments, query
// strings) must not let a static photo evade the exact-path hide list.
const IMAGE_PATH = /^(?:[\w-]+\/)*[\w-][\w.-]*\.(?:jpe?g|png|webp|gif|avif)$/i

export function isBlogCover(src: string): boolean {
  if (src.startsWith("/")) {
    return /^\/(?:images|brand|favicon|judges|reports)\//.test(src) && IMAGE_PATH.test(src.slice(1))
  }

  // next/image allows *.supabase.co. Only accept this project's public bucket.
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")
  if (!project || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(project)) return false
  const prefix = `${project}/storage/v1/object/public/${STORAGE_BUCKET}/`
  return src.startsWith(prefix) && IMAGE_PATH.test(src.slice(prefix.length))
}

export const blogCoverSchema = z.string().trim().max(1024).refine(isBlogCover, {
  message: "Use an uploaded cover or a public image path such as /images/cck-logo.webp.",
}).nullish()
