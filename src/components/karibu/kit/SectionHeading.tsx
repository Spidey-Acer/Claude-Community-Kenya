/**
 * SectionHeading: a section's `h2` in the title size, with an optional link at
 * the right. The heading alone introduces the section; there is no small label
 * above it.
 */

import Link from "next/link";
import { H2, LINK } from "./tokens";

interface SectionHeadingProps {
  title: string;
  id?: string;
  action?: { label: string; href: string };
}

export function SectionHeading({ title, id, action }: SectionHeadingProps) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 id={id} className={`${H2} min-w-0 break-words`}>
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
