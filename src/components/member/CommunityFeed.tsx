/** Newest projects, an open question and the newest story, mixed. Reactions work here. */
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { ReactionRow } from "@/components/karibu/showcase/ReactionRow";
import { BADGE_SAND, BTN_OUTLINE, LINK, META, SUBHEAD } from "@/components/karibu/kit/tokens";
import type { CommunityItem } from "@/lib/member/community";
import { PANEL } from "./HomeSection";
import { dayLabel } from "./dates";

const TITLE = `flex min-h-11 items-center break-words hover:text-clay ${SUBHEAD}`;
// Five reactions on one line at any width: the shared row wraps one onto its own line on a phone.
const ONE_LINE = "w-full max-w-sm [&_[role=group]]:grid [&_[role=group]]:grid-cols-5 [&_[role=group]]:gap-1.5 [&_button]:justify-center [&_button]:gap-1 [&_button]:px-0";
const when = (at: string) => (at ? dayLabel(new Date(at.length === 10 ? `${at}T12:00:00+03:00` : at)) : "");
const PICTURE = /\.(avif|webp|png|jpe?g|gif)(\?|$)/i;

function Item({ item }: { item: CommunityItem }) {
  if (item.kind === "question") {
    return (
      <article className={`${PANEL} !border-clay`}>
        <p className="mb-2 line-clamp-2 font-inter text-caption font-semibold text-clay">Open question, {item.title}</p>
        <p className="break-words font-display text-title font-medium leading-tight text-ink">{item.question}</p>
        <Link href={`/conversations/${item.slug}`} className={`mt-4 w-full sm:w-auto ${BTN_OUTLINE}`}>Answer</Link>
      </article>
    );
  }
  if (item.kind === "story") {
    return (
      <article className={PANEL}>
        <p className="mb-2 flex flex-wrap items-center gap-2"><span className={BADGE_SAND}>Story</span><span className={META}>{when(item.at)}</span></p>
        <Link href={`/blog/${item.slug}`} className={TITLE}>{item.title}</Link>
        <p className="mt-1 line-clamp-3 font-inter text-small text-ink-soft">{item.summary}</p>
        <Link href={`/blog/${item.slug}`} className={`${LINK} !text-small`}>Read it</Link>
      </article>
    );
  }
  const page = `/showcase/${item.slug}`;
  return (
    <article className={PANEL}>
      <p className={`mb-2 ${META}`}>{[item.by, when(item.at)].filter(Boolean).join(", ")}</p>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <Link href={page} className={TITLE}>{item.title}</Link>
          <p className="mt-1 line-clamp-2 font-inter text-small text-ink-soft">{item.summary}</p>
        </div>
        {item.cover && PICTURE.test(item.cover) && (
          // eslint-disable-next-line @next/next/no-img-element -- member uploads come from storage hosts next/image is not set up for
          <img src={item.cover} alt="" loading="lazy" className="size-20 shrink-0 rounded-ctl border border-sand object-cover sm:size-28" />
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className={ONE_LINE}><ReactionRow slug={item.slug} initialCounts={item.counts} initialMine={item.mine} signedIn /></div>
        <Link href={page} className={`gap-1.5 ${LINK} !text-small`}>
          <MessageCircle aria-hidden="true" className="size-4" />
          {item.comments === 0 ? "Comment" : `${item.comments} ${item.comments === 1 ? "comment" : "comments"}`}
        </Link>
      </div>
    </article>
  );
}

const SEE_ALL = [
  { href: "/showcase", label: "All projects" },
  { href: "/reports", label: "All conversations" },
  { href: "/blog", label: "All stories" },
];

export function CommunityFeed({ items }: { items: CommunityItem[] }) {
  return (
    <>
      {items.length === 0 ? (
        <p className={`${PANEL} font-inter text-body text-ink-soft`}>Nothing new yet. Yours could be the first project here.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => <li key={`${item.kind}-${item.slug}`}><Item item={item} /></li>)}
        </ul>
      )}
      <p className="mt-2 flex flex-wrap gap-x-5">
        {SEE_ALL.map((s) => <Link key={s.href} href={s.href} className={`${LINK} !text-small`}>{s.label}</Link>)}
      </p>
    </>
  );
}
