/**
 * /admin/photos/hidden: hide or show the site's static photos (the ribbon, mastheads,
 * event galleries and recaps). Hidden photos come first. Anyone who can
 * view photos sees the list; only photos:edit (admins) gets the buttons.
 * Database uploads are managed separately at /admin/photos/[id].
 */
import Link from "next/link"
import { auth } from "@/auth"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { PUBLIC_STATIC_PHOTOS, RETIRED_PHOTOS, SAME_PHOTO_GROUPS } from "@/components/karibu/photos"
import { expandHiddenPhotos, getDirectHiddenPhotoSrcs } from "@/lib/hidden-photos"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { HiddenGrid } from "./HiddenGrid"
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
      <div className="adm-content">
        <PageHeader title="Hidden site photos" />
        <p data-tone="fail">You do not have access to photos.</p>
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

  const items = photos.map((src) => {
    const isHidden = hidden.has(src)
    const group = SAME_PHOTO_GROUPS.find((members) => members.includes(src))
    const others = group?.filter((member) => member !== src) ?? []
    const retired = [...RETIRED_PHOTOS].find(([old, current]) => current === src && direct.has(old))
    const inherited = isHidden && !direct.has(src)
    const named = others.filter((member) => !inherited || direct.has(member)).map(photoName).join(", ")
    return {
      src,
      name: photoName(src),
      hidden: isHidden,
      note: others.length ? `${inherited ? "Hidden by " : "Hides together with "}${named}.` : null,
      retired: retired ? `Hidden under the retired name ${photoName(retired[0])}. Ask a developer to review the original request.` : null,
      canToggle: canEdit && !inherited && !retired,
    }
  })

  return (
    <div className="adm-content">
      <PageHeader
        title="Hidden site photos"
        description={`${hiddenPhotos.length} hidden of ${PUBLIC_STATIC_PHOTOS.length} site photos`}
        action={<Link href="/admin/photos" className="adm-btn" data-variant="ghost">Album photos</Link>}
      />
      <Panel title="How hiding works">
        <div className="grid max-w-prose gap-2 text-sm">
          <p>
            Hiding removes a photo from public pages on the next load. Its URL still works until a
            developer deletes the file. Check for separate copies of ribbon, recap and event photos in{" "}
            <Link href="/admin/photos" className="underline">Album photos</Link>
            {" "}and delete those copies too.
          </p>
          <p>
            Hiding one photo in a group hides every photo listed with it. To restore the group,
            choose Show again on each photo you hid directly.
          </p>
        </div>
      </Panel>
      <HiddenGrid photos={items} />
    </div>
  )
}
