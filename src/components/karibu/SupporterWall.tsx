/**
 * SupporterWall: Anthropic and the venue partners as one plain row of names
 * on /about. A supporter without a logo file is set as a word, never as an
 * empty logo slot.
 */

import Image from "next/image";
import { META, NewTabNote, SUBHEAD } from "./kit";

export interface Supporter {
  name: string;
  /** Optional logo image. Falls back to a serif wordmark when absent. */
  logo?: string;
  href?: string;
  /** True for a dark-on-transparent mark (Anthropic's) that needs the
   * `.anthropic-mark` dark-theme invert filter from globals.css. */
  invertInDark?: boolean;
}

interface SupporterWallProps {
  supporters: Supporter[];
  caption?: string;
  className?: string;
}

export function SupporterWall({ supporters, caption, className }: SupporterWallProps) {
  if (supporters.length === 0) return null;
  return (
    <div className={className}>
      <h3 className={SUBHEAD}>Supported by</h3>
      <ul className="mt-3 flex flex-wrap items-center gap-x-10 gap-y-1 border-y border-sand py-4">
        {supporters.map((s) => (
          <li key={s.name}><Name supporter={s} /></li>
        ))}
      </ul>
      {caption && <p className={`${META} mt-4`}>{caption}</p>}
    </div>
  );
}

function Name({ supporter }: { supporter: Supporter }) {
  const name = supporter.logo ? (
    <Image
      src={supporter.logo}
      alt={supporter.name}
      width={154}
      height={18}
      className={supporter.invertInDark ? "anthropic-mark" : ""}
    />
  ) : (
    <span className="font-display text-subtitle font-medium text-ink">{supporter.name}</span>
  );
  const row = "inline-flex min-h-11 items-center";
  return supporter.href ? (
    <a href={supporter.href} target="_blank" rel="noopener noreferrer" className={row}>
      {name}
      <NewTabNote />
    </a>
  ) : (
    <span className={row}>{name}</span>
  );
}
