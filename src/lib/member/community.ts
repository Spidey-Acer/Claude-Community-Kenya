/** What others are doing: public rows only, plus which reactions are the member's own. */
import { prisma } from "@/lib/prisma";
import { getBlogPosts } from "@/lib/data";
import { isEventPast } from "@/lib/event-dates";
import { getShowcasePosts } from "@/lib/showcase/queries";

const PROJECTS = 3;

export type CommunityItem =
  | { kind: "project"; at: string; slug: string; title: string; summary: string; by: string | null; cover: string | null; counts: Record<string, number>; mine: string[]; comments: number }
  | { kind: "question"; at: string; slug: string; title: string; question: string }
  | { kind: "story"; at: string; slug: string; title: string; summary: string };

async function projects(userId: string): Promise<CommunityItem[]> {
  const { items } = await getShowcasePosts({ sort: "recent", limit: PROJECTS });
  if (items.length === 0) return [];
  const reactions = await prisma.showcaseReaction.findMany({
    where: { userId, submissionId: { in: items.map((p) => p.id) } },
    select: { submissionId: true, emoji: true },
  });
  return items.map((p) => ({
    kind: "project",
    at: p.createdAt,
    slug: p.slug,
    title: p.title,
    summary: p.shortDescription,
    by: p.authorName,
    cover: p.coverImageUrl,
    counts: p.reactionCounts,
    mine: reactions.filter((r) => r.submissionId === p.id).map((r) => r.emoji),
    comments: p.commentCount,
  }));
}

async function questions(): Promise<CommunityItem[]> {
  const pages = await prisma.conversationsPage.findMany({
    where: { contributionsOpen: true },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { createdAt: true, tableQuestions: true, event: { select: { slug: true, title: true, date: true, time: true } } },
  });
  const open = pages.find((p) => !isEventPast(p.event.date, p.event.time));
  if (!open) return [];
  const first = Array.isArray(open.tableQuestions) ? (open.tableQuestions[0] as { label?: unknown } | undefined) : undefined;
  if (typeof first?.label !== "string") return [];
  return [{ kind: "question", at: open.createdAt.toISOString(), slug: open.event.slug, title: open.event.title, question: first.label }];
}

async function story(): Promise<CommunityItem[]> {
  const [post] = await getBlogPosts({ limit: 1 });
  if (!post) return [];
  return [{ kind: "story", at: new Date(post.publishedAt ?? 0).toISOString(), slug: post.slug, title: post.title, summary: post.excerpt }];
}

/** Newest first. One kind failing leaves the others; only all of them failing is a failure. */
export async function loadCommunity(userId: string): Promise<CommunityItem[]> {
  const results = await Promise.allSettled([projects(userId), questions(), story()]);
  if (results.every((r) => r.status === "rejected")) throw new Error("No community source could be read");
  return results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => b.at.localeCompare(a.at));
}
