"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteImage } from "./kit/SiteImage";
import type { StaticPhoto } from "./photos";
import { Slab } from "./kit/Slab";
import styles from "./Home.module.css";

/** A manual contact sheet. Only request the frame the reader chose. */
export function StoryPhotos({ photos, context }: { photos: StaticPhoto[]; context: string }) {
  const [current, setCurrent] = useState(0);
  if (!photos.length) return null;
  const index = current % photos.length;
  const { src, alt } = photos[index];
  return (
    <figure className={styles.album} aria-label={context}>
      <Slab form="print" sheets={2}>
        <div className={styles.print}>
          <SiteImage filteredPhoto src={src} alt={alt} fill sizes="(min-width: 900px) 550px, 95vw"
            className="object-cover object-[50%_36%]" />
        </div>
      </Slab>
      <figcaption>
        <span className="min-w-0" aria-live="polite" aria-atomic="true">
          {photos.length > 1 && <span className="mr-2 font-semibold text-clay">{index + 1} / {photos.length}</span>}
          {context}<span className="sr-only">. {alt}</span>
        </span>
        {photos.length > 1 && (
          <div className="flex shrink-0 gap-2">
            <button type="button" aria-label="Previous photo" onClick={() => setCurrent((index + photos.length - 1) % photos.length)}>
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => setCurrent((index + 1) % photos.length)}>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </figcaption>
    </figure>
  );
}
