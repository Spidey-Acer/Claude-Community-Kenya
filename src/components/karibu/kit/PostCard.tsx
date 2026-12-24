/**
 * PostCard: one blog post. By default a quiet row: date and reading time,
 * title, a two-line summary and at most two tags, all one link. As a `piece`
 * it is an object: a print when the post has a cover, a printed title card
 * when it has none. The date prints long-form ("15 March 2026"), never raw ISO.
 */

import Image from "next/image";
import Link from "next/link";
import type { BlogSummary } from "@/lib/data";
import { tagLabel } from "@/lib/blog-tags";
import { formatDate } from "@/lib/utils";
import { Piece } from "../objects/Piece";
import { BADGE_CLAY, BADGE_SAND, META } from "./tokens";

const MAX_TAGS = 2;

function Tags({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tags">
      {tags.slice(0, MAX_TAGS).map((tag) => (
        <li key={tag} className={BADGE_SAND}>
          {tagLabel(tag)}
        </li>
      ))}
    </ul>
  );
}

export function PostCard({ post, piece }: { post: BlogSummary; piece?: "lead" | "medium" }) {
  const when = `${formatDate(post.date)} · ${post.readingTime} min read`;
  const lead = piece === "lead";
  if (piece) {
    return (
      <Piece
        href={`/blog/${post.slug}`}
        title={post.title}
        label={when}
        tone={lead ? "clay" : undefined}
        lead={lead}
        picture={post.coverImage && (
          <Image src={post.coverImage} alt={post.title} fill loading={lead ? "eager" : "lazy"}
            sizes={lead ? "(min-width: 1180px) 640px, (min-width: 740px) 58vw, 92vw" : "(min-width: 1180px) 540px, (min-width: 768px) 46vw, 92vw"}
            className="object-cover" />
        )}
      >
        <p className={`text-ink-soft ${lead ? "" : "line-clamp-2"}`}>{post.excerpt}</p>
        <Tags tags={post.tags} />
      </Piece>
    );
  }
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="flow-root min-h-16 py-4 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
    >
      {post.coverImage && (
        <Image src={post.coverImage} alt={post.title} width={720} height={405}
          sizes="(min-width: 1024px) 360px, 100vw"
          className="mb-3 aspect-video h-auto w-full rounded-[2px] object-cover lg:max-w-[360px]" />
      )}
      <p className={`${META} mb-1 flex flex-wrap items-center gap-x-2 gap-y-1`}>
        <span>{when}</span>
        {post.featured ? <span className={BADGE_CLAY}>Featured</span> : null}
      </p>
      <h3 className="break-words font-display text-subtitle font-medium text-ink">{post.title}</h3>
      <p className="mt-1 line-clamp-2 font-inter text-small text-ink-soft">{post.excerpt}</p>
      <Tags tags={post.tags} />
    </Link>
  );
}
