"use client";

/**
 * KaribuBlog: the blog index. One row of tag chips as the filter (links with a
 * `?tag=` query, an "All" chip clears it), then the newest post large, the next
 * four medium, and every older post as a line in a plain list. The filter reads
 * `useSearchParams`, so the page stays statically rendered: the Suspense
 * fallback is the unfiltered list. No counts.
 */

import { Suspense } from "react";
import { SiteImage } from "./kit/SiteImage";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { BlogSummary } from "@/lib/data";
import { normalizeTag, tagLabel } from "@/lib/blog-tags";
import { formatDay } from "@/lib/dates";
import { CtaBand } from "@/components/karibu/CtaBand";
import { EmptyState, LEAD, PostCard, Slab, SlabMotion, WRAP } from "@/components/karibu/kit";
import objects from "@/components/karibu/objects/Objects.module.css";

/** A tag needs this many posts before it earns a chip; the active tag always shows. */
const MIN_POSTS_FOR_CHIP = 2;
/** Posts shown as objects under the lead; older ones are a plain list. */
const MEDIUM_POSTS = 4;

const CHIP =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 font-inter text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay";
const CHIP_IDLE = `${CHIP} border-sand bg-paper-card text-ink hover:border-clay hover:text-clay`;
const CHIP_ACTIVE = `${CHIP} border-clay bg-paper-alt text-clay`;

/** Normalised tags worth a chip, most used first. Never exposes the counts. */
function chipTags(posts: readonly BlogSummary[], activeTag: string | null): string[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const key of new Set(post.tags.map(normalizeTag))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const keys = [...counts.entries()]
    .filter(([key, count]) => count >= MIN_POSTS_FOR_CHIP || key === activeTag)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
  return keys;
}

function TagChips({ tags, activeTag }: { tags: string[]; activeTag: string | null }) {
  return (
    <nav aria-label="Filter posts by topic">
      <ul className="flex gap-2 overflow-x-auto py-1">
        <li className="shrink-0">
          <Link href="/blog" aria-current={activeTag === null ? "true" : undefined} className={activeTag === null ? CHIP_ACTIVE : CHIP_IDLE}>
            All
          </Link>
        </li>
        {tags.map((key) => (
          <li key={key} className="shrink-0">
            <Link
              href={`/blog?tag=${encodeURIComponent(key)}`}
              aria-current={activeTag === key ? "true" : undefined}
              className={activeTag === key ? CHIP_ACTIVE : CHIP_IDLE}
            >
              {tagLabel(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Every older post on one line: date, title, reading time. */
function OlderPosts({ posts }: { posts: readonly BlogSummary[] }) {
  return (
    <>
      <h2 className={`${objects.heading} mb-6 mt-16 sm:mt-24`}>Older posts</h2>
      <ul className="divide-y divide-sand-2 border-y border-sand-2">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link
              href={`/blog/${post.slug}`}
              className="grid min-h-16 content-center gap-x-6 gap-y-1 py-4 text-small tabular-nums text-ink-soft transition-colors hover:text-clay-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay md:grid-cols-[10rem_minmax(0,1fr)_6rem] md:items-baseline"
            >
              <span>{formatDay(post.date)}</span>
              <h3 className="font-inter text-body font-semibold text-ink [a:hover_&]:text-clay-dark">{post.title}</h3>
              <span className="md:text-right">{post.readingTime} min read</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function BlogList({ posts, activeTag }: { posts: readonly BlogSummary[]; activeTag: string | null }) {
  const shown = activeTag ? posts.filter((post) => post.tags.some((tag) => normalizeTag(tag) === activeTag)) : posts;
  const [lead, ...others] = shown;
  const medium = others.slice(0, MEDIUM_POSTS);
  const older = others.slice(MEDIUM_POSTS);
  return (
    <>
      <section className={`${WRAP} pb-8`} aria-label="Topics">
        <TagChips tags={chipTags(posts, activeTag)} activeTag={activeTag} />
      </section>
      <section className={`${WRAP} pb-10`} aria-label="Posts">
        {shown.length === 0 ? (
          <EmptyState title="No posts under that topic." body="Choose All to see every post." />
        ) : (
          <>
            <h2 className="sr-only">Newest posts</h2>
            <PostCard post={lead} piece="lead" />
            {medium.length > 0 && (
              <div className="mt-14 grid gap-x-8 gap-y-12 sm:mt-20 md:grid-cols-2 md:[--piece-ratio:1.7] lg:[--piece-title:2.1rem]">
                {medium.map((post) => (
                  <PostCard key={post.slug} post={post} piece="medium" />
                ))}
              </div>
            )}
            {older.length > 0 && <OlderPosts posts={older} />}
          </>
        )}
      </section>
    </>
  );
}

/** Reads the `?tag=` query on the client. */
function FilteredBlogList({ posts }: { posts: readonly BlogSummary[] }) {
  const tag = useSearchParams().get("tag");
  return <BlogList posts={posts} activeTag={tag ? normalizeTag(tag) : null} />;
}

export function KaribuBlog({
  posts,
  mastheadPhoto,
}: {
  posts: readonly BlogSummary[];
  /** Static photos, with any an admin has hidden already left out (null). */
  mastheadPhoto: string | null;
}) {
  return (
    <div className={objects.page}>
      <SlabMotion />
      <header className={`${WRAP} grid items-center gap-x-14 gap-y-8 pb-8 pt-8 sm:pt-12 ${mastheadPhoto ? "md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""}`}>
        <div className="space-y-5">
          <h1 className={objects.title}>Notes from the&nbsp;community.</h1>
          <p className={`${LEAD} max-w-[34rem]`}>
            Tutorials, meetup recaps and developer stories from Kenya&apos;s Claude community, written by the people building with it.
          </p>
        </div>
        {mastheadPhoto && (
          <Slab form="print" sheets={1} className="mb-3 mr-4">
            <div className={objects.print}>
              <SiteImage
                filteredPhoto
                src={mastheadPhoto}
                alt="A member presenting at a CCK event"
                fill
                priority
                sizes="(min-width: 1180px) 490px, (min-width: 768px) 44vw, 92vw"
                className="object-cover"
              />
            </div>
          </Slab>
        )}
      </header>

      {posts.length === 0 ? (
        <section className={`${WRAP} pb-10`} aria-label="No posts yet">
          <EmptyState
            title="No posts yet."
            body="We're writing up our first recaps and guides. Check back soon."
          />
        </section>
      ) : (
        <Suspense fallback={<BlogList posts={posts} activeTag={null} />}>
          <FilteredBlogList posts={posts} />
        </Suspense>
      )}

      <section className={`${WRAP} pb-16 pt-6`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </div>
  );
}
