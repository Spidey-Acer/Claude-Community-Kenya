/**
 * PostCard: one blog post as a quiet row. Date and reading time, title, a
 * two-line summary and at most two tags. The whole row is one link at least
 * 64px tall. The date prints long-form ("15 March 2026"), never raw ISO. No
 * cover image, because blog posts carry none. No counts anywhere. As a tile
 * (lg grid) the excerpt gets a third line and the tags sit on the card's floor.
 */

import Link from "next/link";
import type { BlogPostView } from "@/lib/blog/queries";
import { tagLabel } from "@/lib/blog-tags";
import { formatDate } from "@/lib/utils";
import { toneClass, toneFor } from "@/lib/tones";
import { BADGE_CLAY, BADGE_SAND, META } from "./tokens";

const MAX_TAGS = 2;

/** lg-only card look for the blog grid (mirrors CARD in tokens). Below lg the row is unchanged. */
const TILE = "cck-card cck-card-hover h-full !gap-0";

export function PostCard({ post, tile = false }: { post: BlogPostView; tile?: boolean }) {
  const tags = post.tags.slice(0, MAX_TAGS);
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`block min-h-16 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay ${tile ? `${TILE} ${toneClass(toneFor(post.tags[0] ?? post.slug))}` : "py-4 active:bg-paper-alt"}`}
    >
      <p className={`${META} mb-1 flex flex-wrap items-center gap-x-2 gap-y-1`}>
        <span>{formatDate(post.date)}</span>
        <span aria-hidden="true">·</span>
        <span>{post.readingTime} min read</span>
        {post.featured ? <span className={BADGE_CLAY}>Featured</span> : null}
      </p>
      <h3 className={`break-words font-display text-subtitle font-medium text-ink ${tile ? "cck-card-title sm:!text-[1.35rem]" : ""}`}>{post.title}</h3>
      <p className={`mt-1 line-clamp-2 font-inter text-small text-ink-soft ${tile ? "lg:line-clamp-3" : ""}`}>{post.excerpt}</p>
      {tags.length > 0 && (
        <ul className={`mt-2 flex flex-wrap gap-2 ${tile ? "lg:mt-auto lg:pt-3" : ""}`} aria-label="Tags">
          {tags.map((tag) => (
            <li key={tag} className={tile ? "cck-pill" : BADGE_SAND}>
              {tagLabel(tag)}
            </li>
          ))}
        </ul>
      )}
    </Link>
  );
}
