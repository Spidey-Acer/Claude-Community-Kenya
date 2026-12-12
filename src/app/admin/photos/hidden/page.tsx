/**
 * /admin/photos/hidden: hide or show the site's static photos (the home hero
 * ribbon and the page mastheads). Hidden photos come first. Anyone who can
 * view photos sees the list; only photos:edit (admins) gets the buttons.
 * Album photos are not here: they are deleted from /admin/photos/[id].
 */
import Link from "next/link"
import { auth } from "@/auth"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { PUBLIC_STATIC_PHOTOS } from "@/lib/gallery/static-photos"
import { getHiddenPhotoSrcs } from "@/lib/hidden-photos"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { HiddenPhotoToggle } from "./HiddenPhotoToggle"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

/** The file name without folder or extension, e.g. "flag-a31". */
function photoName(src: string): string {
  return src.slice(src.lastIndexOf("/") + 1).replace(/\.webp$/, "")
}

export default async function HiddenPhotosPage() {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "photos", "view")) {
    return (
      <div>
        <AdminHeader title="Hidden Site Photos" />
        <p className="p-6 text-xs font-body text-red">You do not have access to photos.</p>
      </div>
    )
  }
  const canEdit = hasPermission(role, "photos", "edit")

  const hidden = await getHiddenPhotoSrcs()
  const photos = [
    ...PUBLIC_STATIC_PHOTOS.filter((src) => hidden.has(src)),
    ...PUBLIC_STATIC_PHOTOS.filter((src) => !hidden.has(src)),
  ]

  return (
    <div>
      <AdminHeader title="Hidden Site Photos" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-xs font-body text-text-faint">
            {hidden.size} hidden of {PUBLIC_STATIC_PHOTOS.length} site photos
          </p>
          <Link href="/admin/photos" className="text-[11px] font-body text-text-faint hover:text-text-secondary transition-colors">
            ← Album photos
          </Link>
        </div>

        <div className="bg-bg-secondary border border-border-default rounded-lg p-4 space-y-2 text-[11px] font-body text-text-dim leading-relaxed">
          <p>
            Hiding takes a photo off every public page on the next page load. It is quick, not final: the
            file still exists at its address until a developer deletes it in a follow-up commit. After that
            commit, show the photo again here to clear its entry.
          </p>
          <p>
            The flag photos (the home page strip) are copies of album photos, so a removal request also
            needs the album copy deleted at{" "}
            <Link href="/admin/photos" className="text-green-primary hover:underline">Album photos</Link>.
          </p>
          <p className="text-text-faint">
            Album photos on event pages are not listed here. Delete those from{" "}
            <Link href="/admin/photos" className="text-green-primary hover:underline">Album photos</Link>.
          </p>
        </div>

        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {photos.map((src) => {
            const isHidden = hidden.has(src)
            return (
              <li
                key={src}
                className={`bg-bg-secondary border rounded-lg overflow-hidden ${
                  isHidden ? "border-red/40" : "border-border-default"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail, same as /admin/photos */}
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  className={`aspect-square w-full object-cover bg-bg-elevated ${isHidden ? "opacity-40 grayscale" : ""}`}
                />
                <div className="p-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-body text-text-dim" title={src}>
                      {photoName(src)}
                    </span>
                    {isHidden && (
                      <span className="shrink-0 text-[10px] font-body uppercase tracking-wider text-red">
                        Hidden
                      </span>
                    )}
                  </div>
                  {canEdit && <HiddenPhotoToggle src={src} hidden={isHidden} />}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
