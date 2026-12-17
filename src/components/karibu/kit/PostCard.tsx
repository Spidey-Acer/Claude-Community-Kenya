/**
 * PostCard: one blog post as a quiet row. Date and reading time, title, a
 * two-line summary and at most two tags. The whole row is one link at least
 * 64px tall. The date prints long-form ("15 March 2026"), never raw ISO.
 * The cover is optional. No counts anywhere. As a tile
 * (lg grid) the excerpt gets a third line and the tags sit on the card's floor.
 */

import Image from "next/image";
import Link from "next/link";
import { BrandPattern } from "./BrandPattern";
import type { BlogSummary } from "@/lib/data";
import { tagLabel } from "@/lib/blog-tags";
import { formatDate } from "@/lib/utils";
import { BADGE_CLAY, BADGE_SAND, META } from "./tokens";

const MAX_TAGS = 2;

/** lg-only card look for the blog grid (mirrors CARD in tokens). Below lg the row is unchanged. */
const TILE =
  "lg:flex lg:h-full lg:flex-col lg:rounded-card lg:border lg:border-sand lg:bg-paper-card lg:p-5 lg:transition-[transform,border-color] lg:duration-150 lg:ease-[var(--ease-reversible)] lg:hover:-translate-y-1 lg:hover:border-clay lg:motion-reduce:transform-none lg:motion-reduce:transition-colors";

export function PostCard({ post, tile = false }: { post: BlogSummary; tile?: boolean }) {
  const tags = post.tags.slice(0, MAX_TAGS);
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`flow-root min-h-16 py-4 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay ${tile ? TILE : ""}`}
    >
      {post.coverImage ? (
        <Image src={post.coverImage} alt={post.title} width={720} height={405}
          sizes="(min-width: 1024px) 360px, 100vw"
          className="mb-3 aspect-video h-auto w-full shrink-0 rounded-card object-cover lg:max-w-[360px]" />
      ) : (
        <div className={`relative float-right mb-2 ml-3 size-16 overflow-hidden rounded-ctl ${tile ? "lg:float-none lg:mb-3 lg:ml-0 lg:h-36 lg:w-full" : ""}`}>
          <BrandPattern seed={post.slug} />
        </div>
      )}
      <p className={`${META} mb-1 flex flex-wrap items-center gap-x-2 gap-y-1`}>
        <span>{formatDate(post.date)}</span>
        <span aria-hidden="true">·</span>
        <span>{post.readingTime} min read</span>
        {post.featured ? <span className={BADGE_CLAY}>Featured</span> : null}
      </p>
      <h3 className="break-words font-display text-subtitle font-medium text-ink">{post.title}</h3>
      <p className={`mt-1 line-clamp-2 font-inter text-small text-ink-soft ${tile ? "lg:line-clamp-3" : ""}`}>{post.excerpt}</p>
      {tags.length > 0 && (
        <ul className={`mt-2 flex flex-wrap gap-2 ${tile ? "lg:mt-auto lg:pt-3" : ""}`} aria-label="Tags">
          {tags.map((tag) => (
            <li key={tag} className={BADGE_SAND}>
              {tagLabel(tag)}
            </li>
          ))}
        </ul>
      )}
    </Link>
  );
}
