import Link from "next/link"
import { getEventOptions } from "@/lib/events/queries"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { PhotoUploadForm } from "./PhotoUploadForm"
import { requireAdminSession } from "@/lib/auth-helpers"

/**
 * Admin page for uploading one or more meetup photos.
 * Events list is fetched server-side and passed to the form.
 */
export default async function NewPhotoPage() {
  await requireAdminSession()
  const events = await getEventOptions()

  return (
    <div>
      <AdminHeader title="Upload Photos" />
      <div className="p-6 max-w-2xl">
        <div className="mb-4">
          <Link href="/admin/photos" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            ← Back to Photos
          </Link>
        </div>
        <PhotoUploadForm events={events} />
      </div>
    </div>
  )
}
