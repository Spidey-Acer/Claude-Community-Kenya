"use client";

/**
 * PrintGallery: an event's photos as prints on a table. A print opens the
 * viewer. Only the first `limit` show until the visitor asks for the rest.
 */
import { useId, useState } from "react";
import type { PhotoView } from "@/lib/data";
import { PhotoLightbox } from "@/components/gallery/PhotoLightbox";
import { Button } from "../kit/Button";
import { BTN_GROUP } from "../kit/tokens";
import { SiteImage } from "../kit/SiteImage";
import { Slab } from "../kit/Slab";
import styles from "./PrintGallery.module.css";

type GalleryPhoto = Pick<PhotoView, "id" | "url" | "alt"> & Partial<PhotoView>;

const wordsFor = (photo: GalleryPhoto) => photo.alt || photo.caption || photo.event?.title || "Community gathering";

export function PrintGallery({ photos, limit = 9 }: { photos: readonly GalleryPhoto[]; limit?: number }) {
  const gridId = useId();
  const [index, setIndex] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={styles.gallery}>
      <ul id={gridId} className={styles.grid} data-more={(photos.length > limit && !expanded) || undefined}>
        {photos.map((photo, i) => (
          <li key={photo.id} hidden={!expanded && i >= limit}>
            <button
              type="button"
              className={styles.open}
              data-slab-group=""
              onClick={() => setIndex(i)}
              aria-haspopup="dialog"
              aria-label={`Open photo ${i + 1} of ${photos.length}: ${wordsFor(photo)}`}
            >
              <Slab form="print">
                <span className={styles.photo}>
                  <SiteImage
                    filteredPhoto
                    unoptimized={photo.fromR2}
                    src={photo.thumbnailUrl ?? photo.url}
                    alt={wordsFor(photo)}
                    fill
                    sizes="(min-width: 1024px) 240px, (min-width: 640px) 30vw, 45vw"
                    className="object-cover"
                  />
                </span>
              </Slab>
            </button>
          </li>
        ))}
      </ul>
      <div className={`mt-6 ${BTN_GROUP}`}>
        {photos.length > limit && (
          <Button variant="outline" aria-controls={gridId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show fewer" : `Show all ${photos.length} photos`}
          </Button>
        )}
        <Button variant="outline" href="/photos/remove">Request removal</Button>
      </div>
      <PhotoLightbox photos={[...photos]} currentIndex={index} onClose={() => setIndex(null)} onIndexChange={setIndex} />
    </div>
  );
}
