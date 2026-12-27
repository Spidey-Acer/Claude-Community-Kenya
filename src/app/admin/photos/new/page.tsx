import Link from "next/link"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { PhotoUploadForm } from "./PhotoUploadForm"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function NewPhotoPage() {
  await requireAdminSession()
  const events = await prisma.event.findMany({ orderBy: { date: "desc" }, select: { id: true, title: true } })

  return (
    <div className="adm-content max-w-4xl!">
      <PageHeader title="Upload photos" action={<Link href="/admin/photos" className="adm-btn" data-variant="ghost">Back to photos</Link>} />
      <PhotoUploadForm events={decodeStored(events)} />
    </div>
  )
}
