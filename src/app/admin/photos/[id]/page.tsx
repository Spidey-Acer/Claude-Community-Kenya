import { notFound } from "next/navigation"
import Link from "next/link"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { resolvePhotoUrls } from "@/lib/data"
import { prisma } from "@/lib/prisma"
import { PhotoEditForm } from "./PhotoEditForm"
import { decodeForEdit, decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function EditPhotoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const [photo, events] = await Promise.all([
    prisma.meetupPhoto.findUnique({ where: { id } }),
    prisma.event.findMany({ orderBy: { date: "desc" }, select: { id: true, title: true } }),
  ])
  if (!photo) notFound()

  // R2-backed rows store no URL: resolve it as the public gallery does.
  const resolved = resolvePhotoUrls(photo)

  return (
    <div className="adm-content">
      <PageHeader title="Edit photo" action={<Link href="/admin/photos" className="adm-btn" data-variant="ghost">Back to photos</Link>} />
      <PhotoEditForm
        events={decodeStored(events)}
        photo={{ ...decodeForEdit(photo), url: resolved.url, thumbnailUrl: resolved.thumbnailUrl, takenAt: photo.takenAt?.toISOString() ?? null }}
      />
    </div>
  )
}
