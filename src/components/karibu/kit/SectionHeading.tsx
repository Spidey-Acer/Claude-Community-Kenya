/**
 * SectionHeading: a section's `h2` in the title size, with an optional link at
 * the right. The heading alone introduces the section; there is no small label
 * above it.
 */

import Link from "next/link";
import styles from "../inner/Inner.module.css";
import { H2, LINK } from "./tokens";

interface SectionHeadingProps {
  title: string;
  id?: string;
  action?: { label: string; href: string };
  /** The home page's section size, for full-width public pages. */
  large?: boolean;
}

export function SectionHeading({ title, id, action, large = false }: SectionHeadingProps) {
  return (
    <div className={`${large ? "mb-6 sm:mb-8" : "mb-4"} flex items-baseline justify-between gap-4`}>
      <h2 id={id} className={`${large ? `${styles.heading} text-ink` : H2} min-w-0 break-words`}>
        {title}
      </h2>
      {action ? (
        <Link href={action.href} className={`${LINK} shrink-0`}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
