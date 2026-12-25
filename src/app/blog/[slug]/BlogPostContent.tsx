/**
 * BlogPostContent: one blog post on the article layout (`ArticleLayout`).
 * `parseBlocks` turns the markdown body into typed blocks and this file maps
 * each block to React elements only (never raw HTML). Code fences go through
 * `CodeBlock`; pipe tables sit in a sideways-scrolling wrapper. Then tags,
 * share links and two related posts as kit rows.
 */

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/karibu/motion/Reveal";
import { ARTICLE_CODE, ARTICLE_LINK, ArticleLayout } from "@/components/karibu/ArticleLayout";
import { CodeBlock } from "@/components/karibu/CodeBlock";
import { SiteImage, Slab, SlabMotion, BTN_OUTLINE, H2, NewTabNote, PostCard, SUBHEAD, WRAP } from "@/components/karibu/kit";
import { parseBlocks, type Block, type InlineToken } from "@/lib/blog-markdown";
import { dedupeTags, normalizeTag, tagLabel } from "@/lib/blog-tags";
import { CopyLinkButton } from "./CopyLinkButton";
import { withArrows } from "@/components/karibu/kit/arrows";
import { formatDay } from "@/lib/dates";
import type { BlogPostView, BlogSummary } from "@/lib/data";

// ─── Inline renderer ─────────────────────────────────────────────────────────

/** A post image with its alt text shown as a caption. */
function ImageBlock({ alt, src }: { alt: string; src: string }) {
  return (
    <span className="block">
      <SiteImage
        src={src}
        alt={alt || "Illustration in this article"}
        width={1200}
        height={800}
        unoptimized
        className="h-auto w-full rounded-card border border-sand"
        fallback={<span className="relative block h-20 overflow-hidden rounded-card"><span className="absolute inset-0 bg-paper-alt" /></span>}
      />
      {alt && <span className="mt-2 block font-inter text-caption text-ink-muted">{alt}</span>}
    </span>
  );
}

/** Renders one inline token; targets were already vetted by `tokenizeInline`. */
function renderInlineToken(token: InlineToken, key: number): React.ReactNode {
  switch (token.type) {
    case "bold":
      return (
        <strong key={key} className="font-semibold text-ink">
          {token.text}
        </strong>
      );
    case "italic":
      return <em key={key} className="font-medium not-italic text-ink">{token.text}</em>;
    case "code":
      return (
        <code key={key} className={`${ARTICLE_CODE} break-words`}>
          {token.text}
        </code>
      );
    case "link": {
      const external = /^https?:/i.test(token.href);
      return (
        <a
          key={key}
          href={token.href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={`${ARTICLE_LINK} break-words`}
        >
          {token.text}
          {external && <NewTabNote />}
        </a>
      );
    }
    case "image":
      return <ImageBlock key={key} alt={token.alt} src={token.src} />;
    default:
      return withArrows(token.text);
  }
}

function renderInline(tokens: InlineToken[]): React.ReactNode {
  return tokens.map(renderInlineToken);
}

/** A list item that is only a link (Further reading) becomes a 44px tap target. */
function renderListItem(item: InlineToken[], key: number): React.ReactNode {
  const [only] = item;
  if (item.length === 1 && only.type === "link") {
    const external = /^https?:/i.test(only.href);
    return (
      <li key={key} className="break-words">
        <a
          href={only.href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={`${ARTICLE_LINK} inline-flex min-h-11 items-center`}
        >
          {only.text}
          {external && <NewTabNote />}
        </a>
      </li>
    );
  }
  return (
    <li key={key} className="break-words">
      {renderInline(item)}
    </li>
  );
}

// ─── Block renderer ──────────────────────────────────────────────────────────

function renderTable(block: Extract<Block, { type: "table" }>): React.ReactNode {
  return (
    <div className="overflow-x-auto rounded-card border border-sand" tabIndex={0} role="region" aria-label="Table">
      <table className="w-max min-w-full border-collapse text-left font-inter text-small">
        <thead className="bg-paper-alt text-ink">
          <tr>
            {block.header.map((cell, i) => (
              <th key={i} scope="col" className="border-b border-sand px-3 py-2 font-semibold">
                {renderInline(cell)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r} className="border-b border-sand last:border-b-0">
              {row.map((cell, c) => (
                <td key={c} className="px-3 py-2 align-top tabular-nums text-ink-soft">
                  {renderInline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderBlock(block: Block, index: number): React.ReactNode {
  switch (block.type) {
    case "hr":
      return <hr key={index} className="border-sand" />;
    case "heading":
      return block.level === 2 ? (
        <h2 key={index} className={`${H2} pt-4`}>
          {renderInline(block.tokens)}
        </h2>
      ) : (
        <h3 key={index} className={`${SUBHEAD} break-words pt-2`}>
          {renderInline(block.tokens)}
        </h3>
      );
    case "image":
      return (
        <figure key={index}>
          <ImageBlock alt={block.alt} src={block.src} />
        </figure>
      );
    case "quote":
      return (
        <blockquote key={index} className="border-l-4 border-clay pl-4 text-ink">
          {renderInline(block.tokens)}
        </blockquote>
      );
    case "code":
      return <CodeBlock key={index} code={block.code} label={block.lang ? `${block.lang} code` : "Code"} />;
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List key={index} className={`space-y-2 pl-5 marker:text-clay ${block.ordered ? "list-decimal" : "list-disc"}`}>
          {block.items.map((item, i) => renderListItem(item, i))}
        </List>
      );
    }
    case "table":
      return <React.Fragment key={index}>{renderTable(block)}</React.Fragment>;
    default:
      return (
        <p key={index} className="break-words">
          {renderInline(block.tokens)}
        </p>
      );
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

interface BlogPostContentProps {
  post: BlogPostView;
  relatedPosts: BlogSummary[];
  twitterShareUrl: string;
  linkedinShareUrl: string;
  postUrl: string;
}

const TAG_CHIP =
  "inline-flex min-h-11 items-center rounded-full border border-sand bg-paper-card px-4 font-inter text-small font-semibold text-ink transition-colors hover:border-clay hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay";

export function BlogPostContent({ post, relatedPosts, twitterShareUrl, linkedinShareUrl, postUrl }: BlogPostContentProps) {
  const meta = `${formatDay(post.date)} · ${post.author} · ${post.readingTime} min read`;
  return (
    <>
      <SlabMotion />
      <ArticleLayout
        title={post.title}
        lead={post.excerpt}
        meta={meta}
        back={{ href: "/blog", label: "Back to the blog" }}
      >
        {post.coverImage && (
          <Slab form="print" sheets={1} className="mb-3 mr-4">
            <Image
              src={post.coverImage}
              alt={post.title}
              width={1200}
              height={675}
              sizes="(min-width: 768px) 720px, 100vw"
              loading="eager"
              className="h-auto w-full"
            />
          </Slab>
        )}
        {parseBlocks(post.content).map(renderBlock)}

        {post.tags.length > 0 && (
          <ul className="flex flex-wrap gap-2 border-t border-sand pt-6" aria-label="Tags">
            {dedupeTags(post.tags).map((tag) => (
              <li key={normalizeTag(tag)}>
                <Link href={`/blog?tag=${encodeURIComponent(normalizeTag(tag))}`} className={TAG_CHIP}>
                  {tagLabel(tag)}
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="border-t border-sand pt-6">
          <h2 className={`${SUBHEAD} mb-3`}>Share this post</h2>
          <div className="flex flex-wrap gap-3">
            <a href={twitterShareUrl} target="_blank" rel="noopener noreferrer" className={BTN_OUTLINE}>
              Twitter / X
              <NewTabNote />
            </a>
            <a href={linkedinShareUrl} target="_blank" rel="noopener noreferrer" className={BTN_OUTLINE}>
              LinkedIn
              <NewTabNote />
            </a>
            <CopyLinkButton url={postUrl} />
          </div>
        </div>
      </ArticleLayout>

      {relatedPosts.length > 0 && (
        <section className={`${WRAP} pb-16`} aria-labelledby="related-posts-heading">
          <Reveal>
            <h2 id="related-posts-heading" className={`${H2} mb-2`}>
              Related posts
            </h2>
            <ul className="divide-y divide-sand border-y border-sand">
              {relatedPosts.map((relatedPost) => (
                <li key={relatedPost.slug}>
                  <PostCard post={relatedPost} />
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}
    </>
  );
}
