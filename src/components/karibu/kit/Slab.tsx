/**
 * Slab: the one object with thickness. A front, a shaded right face, a shaded
 * bottom face and a shadow on the table, all lit from the upper left.
 *
 * Three forms: a `print` (white border, thin), a `ticket` (card stock) and a
 * `booklet` (thick, page lines on its edges, a hinged cover). A slab carrying
 * reading text is `flat`: it faces the viewer so the text stays crisp.
 *
 * The slab only draws. `SlabMotion`, mounted once per page, tilts it.
 */
import type { ReactNode } from "react";
import styles from "./Slab.module.css";

interface SlabProps {
  form: "print" | "ticket" | "booklet";
  flat?: boolean;
  /** Loose sheets lying under a print. */
  sheets?: 0 | 1 | 2;
  /** The hinged cover of a booklet. Its children are the first page. */
  cover?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function Slab({ form, flat = false, sheets = 0, cover, className = "", children }: SlabProps) {
  return (
    <div className={`${styles.slab} ${styles[form]} ${className}`} data-slab={flat ? "flat" : "posed"}>
      {sheets > 1 && <span className={styles.sheet} aria-hidden="true" />}
      {sheets > 0 && <span className={styles.sheet} aria-hidden="true" />}
      <span className={styles.ground} aria-hidden="true" />
      <div className={styles.body}>
        <div className={styles.front}>{children}</div>
        {cover && <div className={styles.cover}>{cover}</div>}
      </div>
    </div>
  );
}
