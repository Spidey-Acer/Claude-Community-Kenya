import Link from "next/link"
import { ArrowLeft, ExternalLink, Github } from "lucide-react"
import { getMyReactions, type ShowcasePostView } from "@/lib/showcase/queries"
import type { CommunityCommentView } from "@/lib/data"
import { getSessionUserId } from "@/lib/auth-helpers"
import { MediaGallery } from "@/components/karibu/showcase/MediaGallery"
import { BuiltWithPanel } from "@/components/karibu/showcase/BuiltWithPanel"
import { NeedsChips } from "@/components/karibu/showcase/NeedsChips"
import { ReactionRow } from "@/components/karibu/showcase/ReactionRow"
import { ReportButton } from "@/components/karibu/showcase/ReportButton"
import { CodeBlock } from "@/components/karibu/CodeBlock"
import { TYPE_LABELS } from "@/lib/showcase/constants"
import { withArrows } from "@/components/karibu/kit/arrows"
import { formatDay } from "@/lib/dates"
import { BADGE_CLAY, BADGE_SAND, Button, EMPTY_TITLE, H1, LEAD, LINK, META, SectionHeading } from "@/components/karibu/kit"
import { CommentForm } from "@/components/community/CommentForm"
import { CommentList } from "@/components/community/CommentList"
import { titleStep } from "@/components/karibu/kit/title-step"
import { opensWith } from "@/lib/showcase/lead"

interface ShowcaseDetailProps {
  post: ShowcasePostView
  comments: CommunityCommentView[]
  commentsFailed?: boolean
}

/**
 * The full showcase post: header, media, description, needs, built-with,
 * reactions, links out, and comments.
 *
 * An async server component, not `"use client"` — the pinned `page.tsx`
 * fetches only the post and its comments, and `ReactionRow`'s contract takes
 * `signedIn` as a prop rather than resolving it itself. Reading the session
 * here, with `getSessionUserId()`, is the only place left to produce that
 * value. That read touches cookies, which makes this route effectively
 * dynamic — the `revalidate = 300` the page file declares no longer serves a
 * cached response. Accepted for Phase 1 given the pinned contracts; a
 * follow-up could move the session check into a small client island if the
 * ISR loss matters later.
 *
 * Since the session is already being read here, the member's own prior
 * reactions are fetched alongside it — otherwise a returning reactor would see
 * their own emoji un-highlighted and be invited to react a second time, which
 * the toggle would read as taking it back.
 */
export async function ShowcaseDetail({ post, comments, commentsFailed }: ShowcaseDetailProps) {
  const userId = await getSessionUserId()
  const signedIn = Boolean(userId)
  const mine = await getMyReactions(post.id, userId)

  return (
    <div className="mx-auto max-w-[820px] px-5 pb-16 pt-4 md:px-10">
      <Link href="/showcase" className={`${LINK} gap-2`}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Showcase
      </Link>

      <header className="mt-2 flex flex-col items-start gap-3">
        <span className={BADGE_CLAY}>{TYPE_LABELS[post.type]}</span>
        <h1 data-title={titleStep(post.title)} className={`${H1} min-w-0 max-w-full wrap-anywhere`}>{withArrows(post.title)}</h1>
        {!opensWith(post.fullDescription, post.shortDescription) && (
          <p className={`${LEAD} min-w-0 max-w-full wrap-anywhere`}>{post.shortDescription}</p>
        )}
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${META}`}>
          {post.authorName && <span className="min-w-0 wrap-anywhere">by {post.authorName}</span>}
          <span>{formatDay(post.createdAt)}</span>
          {post.eventName &&
            (post.eventSlug ? (
              <Link
                href={`/events/${post.eventSlug}`}
                className="inline-flex min-h-11 items-center font-semibold text-clay transition-colors hover:text-clay-dark"
              >
                From {post.eventName}
              </Link>
            ) : (
              <span className="font-semibold text-clay">From {post.eventName}</span>
            ))}
        </div>
      </header>

      <div className="mt-6">
        <MediaGallery type={post.type} media={post.media} title={post.title} cover={post.coverImageUrl} />
      </div>

      {(post.url || post.repoUrl) && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {post.url && (
            <Button href={post.url} external variant="outline">
              <ExternalLink className="size-4" aria-hidden="true" />
              Visit project
            </Button>
          )}
          {post.repoUrl && (
            <Button href={post.repoUrl} external variant="outline">
              <Github className="size-4" aria-hidden="true" />
              View source
            </Button>
          )}
        </div>
      )}

      <div className="mt-8 max-w-[65ch] space-y-4 font-inter text-body text-ink-soft">
        {post.fullDescription.split(/\n{2,}/).map((paragraph, i) => (
          <p key={i} className="whitespace-pre-wrap wrap-anywhere">
            {paragraph}
          </p>
        ))}
      </div>

      {post.installInstructions && (
        <section className="mt-10">
          <SectionHeading title="Installation" />
          <CodeBlock code={post.installInstructions} label="Install instructions" />
        </section>
      )}

      {post.tags.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span key={tag} className={`${BADGE_SAND} max-w-full wrap-anywhere`}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {post.needs.length > 0 && (
        <div className="mt-8 rounded-card border border-sand bg-paper-card p-5">
          <h2 className={`${EMPTY_TITLE} mb-3`}>Looking for</h2>
          <NeedsChips needs={post.needs} />
        </div>
      )}

      <div className="mt-8">
        <BuiltWithPanel builtWith={post.builtWith} />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-sand py-5">
        <ReactionRow
          slug={post.slug}
          initialCounts={post.reactionCounts}
          initialMine={mine}
          signedIn={signedIn}
        />
        <ReportButton targetId={post.id} />
      </div>

      <section className="mt-10" aria-labelledby="showcase-comments">
        <SectionHeading id="showcase-comments" title="Comments" />
        <div className="mb-8">
          <CommentForm slug={post.slug} />
        </div>
        {commentsFailed ? (
          <p className="font-inter text-body text-ink-soft">
            Comments couldn&apos;t be loaded right now. Refresh to try again.
          </p>
        ) : (
          <CommentList comments={comments} />
        )}
      </section>
    </div>
  )
}
