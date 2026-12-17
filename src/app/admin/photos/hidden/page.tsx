/**
 * /admin/photos/hidden: hide or show the site's static photos (the ribbon, mastheads,
 * event galleries and recaps). Hidden photos come first. Anyone who can
 * view photos sees the list; only photos:edit (admins) gets the buttons.
 * Database uploads are managed separately at /admin/photos/[id].
 */
import Link from "next/link"
import { auth } from "@/auth"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { PUBLIC_STATIC_PHOTOS, RETIRED_PHOTOS, SAME_PHOTO_GROUPS } from "@/components/karibu/photos"
import { expandHiddenPhotos, getDirectHiddenPhotoSrcs } from "@/lib/hidden-photos"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { HiddenPhotoToggle } from "./HiddenPhotoToggle"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

/** Retain the event and date for numbered photos from different albums. */
function photoName(src: string): string {
  const parts = src.split("/")
  const file = parts.at(-1)!.replace(/\.webp$/, "")
  return parts.length > 4 ? parts.at(-2) + "/" + file : file
}

export default async function HiddenPhotosPage() {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  if (!role || !hasPermission(role, "photos", "view")) {
    return (
      <div>
        <AdminHeader title="Hidden Site Photos" />
        <p className="p-6 text-xs font-mono text-[#ff3333]">You do not have access to photos.</p>
      </div>
    )
  }
  const canEdit = hasPermission(role, "photos", "edit")

  const direct = await getDirectHiddenPhotoSrcs()
  const hidden = expandHiddenPhotos(direct)
  const hiddenPhotos = PUBLIC_STATIC_PHOTOS.filter((src) => hidden.has(src))
  const photos = [
    ...hiddenPhotos,
    ...PUBLIC_STATIC_PHOTOS.filter((src) => !hidden.has(src)),
  ]

  return (
    <div>
      <AdminHeader title="Hidden Site Photos" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-xs font-mono text-[#555]">
            {hiddenPhotos.length} hidden of {PUBLIC_STATIC_PHOTOS.length} site photos
          </p>
          <Link href="/admin/photos" className="text-[11px] font-mono text-[#555] hover:text-[#ccc] transition-colors">
            ← Album photos
          </Link>
        </div>

        <div className="bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg p-4 space-y-2 text-[11px] font-mono text-[#888] leading-relaxed">
          <p>
            Hiding removes a photo from public pages on the next load. Its URL still works until a
            developer deletes the file. Check for separate copies of ribbon, recap and event photos in{" "}
            <Link href="/admin/photos" className="text-[#00ff41] hover:underline">Album photos</Link>
            {" "}and delete those copies too.
          </p>
          <p>
            Hiding one photo in a group hides every photo listed with it. To restore the group,
            choose Show again on each photo you hid directly.
          </p>
        </div>

        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {photos.map((src) => {
            const isHidden = hidden.has(src)
            const group = SAME_PHOTO_GROUPS.find((members) => members.includes(src))
            const others = group?.filter((member) => member !== src) ?? []
            const retired = [...RETIRED_PHOTOS].find(([old, current]) => current === src && direct.has(old))
            const inherited = isHidden && !direct.has(src)
            return (
              <li
                key={src}
                className={`bg-[#0d0d0d] border rounded-lg overflow-hidden ${
                  isHidden ? "border-[#ff3333]/40" : "border-[#1e1e1e]"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail, same as /admin/photos */}
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  className={`aspect-square w-full object-cover bg-[#1a1a1a] ${isHidden ? "opacity-40 grayscale" : ""}`}
                />
                <div className="p-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-mono text-[#888]" title={src}>
                      {photoName(src)}
                    </span>
                    {isHidden && (
                      <span className="shrink-0 text-[10px] font-mono uppercase tracking-wider text-[#ff3333]">
                        Hidden
                      </span>
                    )}
                  </div>
                  {others.length > 0 && (
                    <p className="break-words text-[11px] font-mono text-[#ccc]">
                      {inherited ? "Hidden by " : "Hides together with "}
                      {others.filter((member) => !inherited || direct.has(member)).map(photoName).join(", ")}.
                    </p>
                  )}
                  {retired && (
                    <p className="break-words text-[11px] font-mono text-[#ccc]">
                      Hidden under the retired name {photoName(retired[0])}. Ask a developer to review the original request.
                    </p>
                  )}
                  {canEdit && !inherited && !retired && <HiddenPhotoToggle src={src} hidden={isHidden} />}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
