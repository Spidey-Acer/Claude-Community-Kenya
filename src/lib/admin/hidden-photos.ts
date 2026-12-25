/**
 * The rule for hiding a static site photo or showing it again. See ./common.
 * Apart from ./photos so that it does not load the storage clients.
 */
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { isPublicStaticPhoto } from "@/lib/hidden-photos"
import { recordAudit, type Actor, type AdminOptions, type Db } from "./common"

const hiddenSchema = z.object({
  src: z.string().refine(isPublicStaticPhoto, { message: "Not a site photo" }),
})

export const cleanHiddenPhoto = (body: unknown) => hiddenSchema.safeParse(body)

/** Hide a static site photo, or show it again, then refresh every public page. */
export async function setPhotoHidden(
  src: string,
  hidden: boolean,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<{ ok: true }> {
  if (hidden) await db.hiddenPhoto.upsert({ where: { src }, create: { src }, update: {} })
  else await db.hiddenPhoto.deleteMany({ where: { src } })

  await recordAudit(actor, { action: "UPDATE", entity: "HiddenPhoto", entityId: src, changes: { hidden } }, db, options)
  revalidatePath("/", "layout")
  return { ok: true }
}
