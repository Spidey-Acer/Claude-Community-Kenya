import { getHiddenPhotoSrcs } from "@/lib/hidden-photos";
import { media } from "@/redesign/data/media";
import type { Photo } from "@/redesign/data/types";

/** The gallery wall's real community photos, minus any photo an admin hid. */
export async function loadGalleryPhotos(): Promise<Photo[]> {
  const { realPhotos } = await import("@/redesign/data/media");
  let hidden: ReadonlySet<string>;
  try {
    hidden = await getHiddenPhotoSrcs();
  } catch {
    hidden = new Set(realPhotos.map((m) => m.src ?? ""));
  }
  return realPhotos.filter((m) => m.src && !hidden.has(m.src));
}

export type VisibleMedia = { [K in keyof typeof media]: Photo | null };

/**
 * The redesign's static photos with every photo an admin hid (hidden_photos table) set to null.
 * Fails closed like their loadPublicPhotos(): if the table cannot be read, every photo is hidden.
 */
export async function loadMedia(): Promise<VisibleMedia> {
  let hidden: ReadonlySet<string>;
  try {
    hidden = await getHiddenPhotoSrcs();
  } catch (error) {
    console.error("[HiddenPhotos] Could not read hidden_photos; hiding every static photo:", error);
    hidden = new Set(Object.values(media).map((m) => m.src ?? ""));
  }
  return Object.fromEntries(Object.entries(media).map(([k, m]) => [k, hidden.has(m.src ?? "") ? null : m])) as VisibleMedia;
}
