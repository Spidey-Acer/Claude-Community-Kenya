"use client";

/**
 * KaribuBlog: the Blog index on the page kit. One row of tag chips as the
 * filter (links with a `?tag=` query, an "All" chip clears it), then the posts
 * as rows. The filter reads `useSearchParams`, so the page stays statically
 * rendered: the Suspense fallback is the unfiltered list. No counts.
 */

import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { BlogPostView } from "@/lib/blog/queries";
import { normalizeTag, tagLabel } from "@/lib/blog-tags";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { CtaBand } from "@/components/karibu/CtaBand";
import { EmptyState, Masthead, PostCard, WRAP } from "@/components/karibu/kit";

/** A tag needs this many posts before it earns a chip; the active tag always shows. */
const MIN_POSTS_FOR_CHIP = 2;

const CHIP =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 font-inter text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay";
const CHIP_IDLE = `${CHIP} border-sand bg-paper-card text-ink hover:border-clay hover:text-clay`;
const CHIP_ACTIVE = `${CHIP} border-clay bg-paper-alt text-clay`;

/** Normalised tags worth a chip, most used first. Never exposes the counts. */
function chipTags(posts: readonly BlogPostView[], activeTag: string | null): string[] {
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

function BlogList({ posts, activeTag }: { posts: readonly BlogPostView[]; activeTag: string | null }) {
  const shown = activeTag ? posts.filter((post) => post.tags.some((tag) => normalizeTag(tag) === activeTag)) : posts;
  return (
    <>
      <section className={`${WRAP} pb-4`} aria-label="Topics">
        <TagChips tags={chipTags(posts, activeTag)} activeTag={activeTag} />
      </section>
      <section className={`${WRAP} pb-10`} aria-label="Posts">
        {shown.length === 0 ? (
          <EmptyState title="No posts under that topic." body="Choose All to see every post." />
        ) : (
          <Reveal>
            <ul className="divide-y divide-sand border-y border-sand lg:grid lg:grid-cols-3 lg:gap-4 lg:divide-y-0 lg:border-y-0">
              {shown.map((post) => (
                <li key={post.slug}>
                  <PostCard post={post} tile />
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </section>
    </>
  );
}

/** Reads the `?tag=` query on the client. */
function FilteredBlogList({ posts }: { posts: readonly BlogPostView[] }) {
  const tag = useSearchParams().get("tag");
  return <BlogList posts={posts} activeTag={tag ? normalizeTag(tag) : null} />;
}

export function KaribuBlog({
  posts,
  mastheadPhoto,
}: {
  posts: readonly BlogPostView[];
  /** Static photos, with any an admin has hidden already left out (null). */
  mastheadPhoto: string | null;
}) {
  return (
    <>
      <Masthead
        title="Notes from the community."
        lead="Tutorials, meetup recaps and developer stories from Kenya's Claude community, written by the people building with it."
        media={
          mastheadPhoto ? (
            <Image
              src={mastheadPhoto}
              alt="A member presenting at a CCK event"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          ) : undefined
        }
      />

      {posts.length === 0 ? (
        <section className={`${WRAP} pb-10`} aria-label="No posts yet">
          <Reveal>
            <EmptyState
              title="No posts yet."
              body="We're writing up our first recaps and guides. Check back soon."
            />
          </Reveal>
        </section>
      ) : (
        <Suspense fallback={<BlogList posts={posts} activeTag={null} />}>
          <FilteredBlogList posts={posts} />
        </Suspense>
      )}

      <section className={`${WRAP} pb-16 pt-6`} aria-label="Join CTA">
        <CtaBand />
      </section>
    </>
  );
}
