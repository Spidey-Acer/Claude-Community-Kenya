/**
 * Piece: one member project or blog post as a link. With a picture it is a
 * print with its words below; without one it is a printed title card. `lead`
 * sets it large, with the words beside it. The whole piece is one link, so
 * nothing interactive may nest inside.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { titleStep } from "../kit/title-step";
import { withArrows } from "../kit/arrows";
import { Slab } from "../kit/Slab";
import objects from "./Objects.module.css";
import styles from "./Piece.module.css";

interface PieceProps {
  href: string;
  title: string;
  /** The short line that names the kind or the date. */
  label: ReactNode;
  /** An image that fills its positioned parent. Without it the title is printed. */
  picture?: ReactNode;
  tone?: "clay";
  lead?: boolean;
  children?: ReactNode;
}

export function Piece({ href, title, label, picture, tone, lead = false, children }: PieceProps) {
  return (
    <Link href={href} className={`${styles.link} ${lead ? styles.lead : ""}`} data-slab-group="">
      <Slab form="print" flat={!picture} className={styles.slab}>
        {picture ? (
          <div className={`${objects.print} ${styles.picture}`}>{picture}</div>
        ) : (
          <div className={`${objects.card} ${styles.card}`} data-tone={tone}>
            <h3 data-title={titleStep(title)} className={`${objects.words} ${styles.title}`}>{withArrows(title)}</h3>
            <p>{label}</p>
          </div>
        )}
      </Slab>
      <div className={styles.text}>
        {picture && (
          <>
            <p className={objects.kicker}>{label}</p>
            <h3 data-title={titleStep(title)} className={`${objects.display} ${styles.title}`}>{withArrows(title)}</h3>
          </>
        )}
        {children}
      </div>
    </Link>
  );
}
