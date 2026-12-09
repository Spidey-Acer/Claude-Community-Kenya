"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Photo } from "@/redesign/data/types";
import { cn } from "@/redesign/lib/format";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";

/** Masonry wall of real photos with an accessible lightbox (native dialog: focus trap and Escape for free). */
export function PhotoWall({ photos }: { photos: Photo[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  useScrollLock(index !== null);
  const open = (i: number) => { setIndex(i); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  const step = useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [step]);

  const current = index === null ? null : photos[index];
  return (
    <>
      <ul className="columns-2 gap-3 sm:gap-4 md:columns-3">
        {photos.map((p, i) => (
          <li key={p.id} className="mb-3 break-inside-avoid sm:mb-4">
            <button type="button" onClick={() => open(i)} className="group relative block w-full overflow-hidden rounded-[var(--card-radius)] bg-sand">
              <Image src={p.src!} alt={p.alt} width={p.width} height={p.height} sizes="(min-width: 768px) 33vw, 50vw" className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.03]" />
              {p.caption && (
                <span className="absolute inset-x-2 bottom-2 translate-y-1 rounded-full bg-paper-card/90 px-3 py-1.5 text-left text-xs font-semibold text-ink opacity-0 transition [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">{p.caption}</span>
              )}
              <span className="sr-only">Open photo: {p.alt}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={ref} onClose={() => setIndex(null)} aria-label="Photo viewer" data-lenis-prevent className="overscroll-contain m-auto max-h-[92vh] w-[min(1100px,94vw)] overflow-visible bg-transparent p-0 backdrop:bg-night/85 backdrop:backdrop-blur-sm">
        {current && (
          <figure className="relative">
            <div className="kanga-frame overflow-hidden rounded-sm bg-night p-0">
              <Image src={current.src!} alt={current.alt} width={current.width} height={current.height} sizes="94vw" className="max-h-[78vh] w-full object-contain" />
            </div>
            <figcaption className="mt-3 flex items-center justify-between gap-4 text-on-dark">
              <span className="text-sm">{current.alt}</span>
              <span className="font-mono text-xs text-on-dark-muted">{(index ?? 0) + 1} / {photos.length}</span>
            </figcaption>
            <div className="absolute -top-14 right-0 flex gap-2">
              {[["Previous photo", -1, "M12 4 6 10l6 6"], ["Next photo", 1, "m8 4 6 6-6 6"]].map(([label, d, path]) => (
                <button key={label as string} type="button" onClick={() => step(d as number)} aria-label={label as string} className={cn("grid size-11 place-items-center rounded-full bg-paper-card text-ink hover:bg-white")}>
                  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={path as string} /></svg>
                </button>
              ))}
              <button type="button" onClick={close} aria-label="Close photo viewer" className="grid size-11 place-items-center rounded-full bg-clay text-paper-card hover:bg-clay-dark">
                <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
              </button>
            </div>
          </figure>
        )}
      </dialog>
    </>
  );
}
