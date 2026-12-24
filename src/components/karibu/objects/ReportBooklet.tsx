/**
 * ReportBooklet: one published report as a booklet, the same object as Home's
 * latest report. Its cover is a photo from the event with the title below, or
 * the title alone, printed large. `lead` is the big one beside its own words:
 * its cover title is decoration there. In a grid the cover is the title, so
 * the booklet faces the viewer.
 */
import { ReportCover } from "../ReportCover";
import { SiteImage } from "../kit/SiteImage";
import { Slab } from "../kit/Slab";
import type { StaticPhoto } from "../photos";
import styles from "./ReportBooklet.module.css";

interface ReportBookletProps {
  href: string;
  title: string;
  /** The line under the title: place and date. */
  detail: string;
  /** A photo from this event, already through the takedown filter. */
  photo?: StaticPhoto;
  lead?: boolean;
}

export function ReportBooklet({ href, title, detail, photo, lead = false }: ReportBookletProps) {
  const Title = lead ? "span" : "h3";
  return (
    <Slab
      form="booklet"
      flat={!lead}
      className={`${styles.booklet} ${lead ? styles.lead : ""}`}
      cover={
        <div className={`${styles.cover} ${photo ? "" : styles.printed}`} aria-hidden={lead || undefined}>
          {photo && (
            <div className={styles.photo}>
              <ReportCover
                fill
                href={href}
                healthLabCover={photo}
                fallback={
                  <SiteImage filteredPhoto src={photo.src} alt={photo.alt} fill className="object-cover" fallback={<span />}
                    sizes={lead ? "(min-width: 740px) 430px, 88vw" : "(min-width: 1024px) 260px, 46vw"} />
                }
              />
            </div>
          )}
          <div className={styles.words}>
            <Title className={styles.title}>{title}</Title>
            <p>{detail}</p>
          </div>
        </div>
      }
    >
      <span className={styles.page} aria-hidden="true" />
    </Slab>
  );
}
