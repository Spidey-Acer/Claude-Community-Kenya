/**
 * WorkCard: one member submission (project, prompt, MCP server) linked to its
 * showcase page: its picture as a print, or its title as a printed card, then
 * description, needs, author and engagement. `lead` is the feed's large one.
 */

import { SiteImage } from "./SiteImage";
import { Heart, MessageCircle } from "lucide-react";
import type { ShowcasePostView } from "@/lib/showcase/queries";
import { NEED_LABELS, TYPE_LABELS } from "@/lib/showcase/constants";
import objects from "../objects/Objects.module.css";
import { Piece } from "../objects/Piece";
import { BADGE_CLAY } from "./tokens";

/** Top reactions shown on the card; the full row lives on the detail page. */
function topReactions(counts: Record<string, number>, limit = 3): Array<[string, number]> {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

interface WorkCardProps {
  submission: ShowcasePostView;
  /** The page's one large piece. Only for work that has a picture. */
  lead?: boolean;
}

export function WorkCard({ submission, lead = false }: WorkCardProps) {
  const { coverImageUrl, title } = submission;
  const type = TYPE_LABELS[submission.type];
  const byline = [
    submission.authorName && `by ${submission.authorName}`,
    submission.eventName && `From ${submission.eventName}`,
  ].filter(Boolean).join(" · ");
  return (
    <Piece
      href={`/showcase/${submission.slug}`}
      title={title}
      label={type}
      tone={submission.type === "PROMPT" ? "clay" : undefined}
      lead={lead}
      picture={coverImageUrl && (
        <SiteImage
          src={coverImageUrl}
          alt={submission.media.find((m) => m.url === coverImageUrl)?.alt || `Cover for ${title}`}
          fill
          priority={lead}
          sizes={lead ? "(min-width: 1180px) 640px, (min-width: 740px) 58vw, 92vw" : "(min-width: 1024px) 360px, (min-width: 768px) 46vw, 92vw"}
          className="object-cover object-top"
          fallback={<div className={objects.initial} aria-hidden="true">{type}</div>}
        />
      )}
    >
      <p className={`mb-3 text-ink-soft ${lead ? "line-clamp-5" : "line-clamp-3"}`}>{submission.shortDescription}</p>
      <NeedsBadges needs={submission.needs} />
      {byline && <p className="text-small text-ink-soft">{byline}</p>}
      <EngagementStrip submission={submission} />
    </Piece>
  );
}

/** Plain badges, not links: the card is already one link. */
function NeedsBadges({ needs }: { needs: ShowcasePostView["needs"] }) {
  if (needs.length === 0) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-1.5">
      {needs.map((need) => (
        <span
          key={need}
          className={BADGE_CLAY}
        >
          {NEED_LABELS[need]}
        </span>
      ))}
    </div>
  );
}

/** Reaction and comment counts. `upvoteCount` is the total reaction count for showcase posts. */
function EngagementStrip({ submission }: { submission: ShowcasePostView }) {
  const reactions = topReactions(submission.reactionCounts);
  return (
    <div className="mt-3 flex items-center justify-between border-t border-sand pt-3">
      <div className="flex items-center gap-4 font-inter text-caption tabular-nums text-ink-muted">
        <span className="flex items-center gap-1 font-medium">
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          {submission.upvoteCount}
          <span className="sr-only">{submission.upvoteCount === 1 ? "reaction" : "reactions"}</span>
        </span>
        <span className="flex items-center gap-1">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {submission.commentCount}
          <span className="sr-only">{submission.commentCount === 1 ? "comment" : "comments"}</span>
        </span>
      </div>
      {reactions.length > 0 && (
        <div className="flex items-center gap-1.5 font-inter text-caption text-ink-muted" aria-label="Top reactions">
          {reactions.map(([emoji, count]) => (
            <span key={emoji} className="tabular-nums">
              {emoji}
              {count}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
