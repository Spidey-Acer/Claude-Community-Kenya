/** EventPrint: an event with a public photo, as a print with its name below. */
import Link from "next/link";
import type { Event } from "@/lib/types";
import { TYPE_LABEL } from "../kit/event-format";
import { SiteImage } from "../kit/SiteImage";
import { Slab } from "../kit/Slab";
import { formatDay } from "@/lib/dates";
import { splitEventTitle } from "../kit/event-title";
import styles from "./Objects.module.css";

export function EventPrint({ event, sizes }: { event: Event & Required<Pick<Event, "coverPhoto">>; sizes: string }) {
  return (
    <Link href={`/events/${event.slug}`} className={styles.printLink} data-slab-group="">
      <Slab form="print" sheets={1}>
        <div className={styles.print}>
          <SiteImage filteredPhoto src={event.coverPhoto.src} alt={event.coverPhoto.alt} fill sizes={sizes} className="object-cover" />
        </div>
      </Slab>
      <div className={styles.printText}>
        <p className={styles.kicker}><time dateTime={event.date}>{formatDay(event.date)}</time></p>
        <p className={styles.name}>{splitEventTitle(event.title, event.city)}</p>
        <p>{event.city} · {TYPE_LABEL[event.type]}</p>
      </div>
    </Link>
  );
}
