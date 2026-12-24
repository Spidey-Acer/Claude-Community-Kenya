/**
 * Ticket: a stub, a row of holes, then the words. `shape` says where the stub
 * sits: `side` for a short date, `top` for a stub that carries words, and
 * `wide` for the same stub moving to the side once there is room.
 */

import type { ReactNode } from "react";
import { Slab } from "../kit/Slab";
import styles from "./Inner.module.css";

interface TicketProps {
  stub: ReactNode;
  shape?: "side" | "top" | "wide";
  /** Clay stub, for the one ticket in a set that matters most. */
  strong?: boolean;
  children: ReactNode;
}

const SHAPE = { side: "", top: styles.tall, wide: `${styles.tall} ${styles.wide}` } as const;

export function Ticket({ stub, shape = "side", strong = false, children }: TicketProps) {
  return (
    <Slab form="ticket" flat className={styles.ticket}>
      <div className={`${styles.face} ${SHAPE[shape]}`}>
        <div className={styles.stub} data-strong={strong || undefined}>{stub}</div>
        <div className={styles.body}>{children}</div>
      </div>
    </Slab>
  );
}
