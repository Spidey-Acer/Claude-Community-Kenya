import type { Metadata } from "next";
import { cityTone, toneClass } from "@/redesign/lib/tones";
import Link from "next/link";
import { CtaBand, PageHero } from "@/redesign/sections/Shared";
import { PhotoWall } from "@/redesign/gallery/Lightbox";
import { EventPoster } from "@/redesign/ui/EventPoster";
import { Container, SectionHeader } from "@/redesign/ui/Primitives";
import { getAlbums, getEvents } from "@/redesign/lib/repository";
import { formatDate } from "@/redesign/lib/format";
import { loadGalleryPhotos } from "@/redesign/lib/visible-media";

export const metadata: Metadata = { title: "Gallery", description: "Faces and moments from Claude Community Kenya meetups, workshops and build days." };

export default async function GalleryPage() {
  const [albums, events, realPhotos] = await Promise.all([getAlbums(), getEvents(), loadGalleryPhotos()]);
  const eventAlbums = albums.filter((a) => a.eventSlug);
  return (
    <>
      <PageHero eyebrow="Gallery" title={<>The faces <em className="font-display text-clay">of CCK.</em></>} lead="Every photo here is from a real community event. Select one to see it larger.">
        {(realPhotos.length > 0 || eventAlbums.length > 0) && (
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-muted">
            {[realPhotos.length > 0 && `${realPhotos.length} ${realPhotos.length === 1 ? "photo" : "photos"}`, eventAlbums.length > 0 && `${eventAlbums.length} event ${eventAlbums.length === 1 ? "album" : "albums"}`].filter(Boolean).join(" · ")}
          </p>
        )}
      </PageHero>
      <section className="pb-20">
        <Container>
          {/* TODO(r2): photos come from the R2 bucket; see getAlbums() in src/lib/repository.ts */}
          {realPhotos.length > 0 ? (
            <PhotoWall photos={realPhotos} />
          ) : (
            <p className="rounded-[var(--card-radius)] border border-dashed border-ink/15 px-6 py-16 text-center text-ink-soft">Photos from our meetups will appear here soon.</p>
          )}
        </Container>
      </section>
      <section className="bg-paper-alt py-24">
        <Container>
          <SectionHeader eyebrow="Albums" title="By event" lead="Event albums fill up as organisers upload photos after each meetup." />
          {eventAlbums.length === 0 && (
            <p className="mt-10 rounded-[var(--card-radius)] border border-dashed border-ink/15 px-6 py-12 text-center text-ink-soft">No event albums yet.</p>
          )}
          <ul className="mt-10 grid gap-5 empty:hidden sm:grid-cols-2 lg:grid-cols-4">
            {eventAlbums.map((a) => {
              const ev = events.find((e) => e.slug === a.eventSlug)!;
              const ready = a.photos.filter((p) => p.src).length;
              return (
                <li key={a.id}>
                  <Link href={`/events/${a.eventSlug}`} className={`cck-card cck-card-flush cck-card-hover group block h-full ${toneClass(cityTone(ev.city))}`}>
                    <EventPoster event={ev} size="sm" showDate={false} className="aspect-[4/3]" />
                    <div className="p-5">
                      <p className="cck-card-label">{formatDate(a.date, { day: "numeric", month: "short", year: "numeric" })}</p>
                      <h3 className="cck-card-title mt-1 text-xl">{a.title}</h3>
                      <p className="cck-card-body mt-2 text-sm">{ready ? `${ready} photos` : "Photos being uploaded"}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>
      <CtaBand title="Be in the next photo." />
    </>
  );
}
