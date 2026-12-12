/**
 * Server-side data access for the ported redesign pages.
 *
 * Every function keeps the signature our redesign pages call, but reads Billy's real data
 * through the fork's own fetchers (`@/lib/data`, `@/lib/seasons`, reports queries). When the
 * database is not reachable (the preview has none), lists come back empty and the page shows
 * our empty state. Nothing here invents content.
 */
import type {
  City,
  Event,
  EventKind,
  FaqItem,
  GalleryAlbum,
  Guide,
  Photo,
  Post,
  Project,
  Report,
  Season,
  TeamMember,
} from "@/redesign/data/types";
import { getBlogPostBySlug, getBlogPosts } from "@/lib/blog/queries";
import { getEventBySlug, getEvents as getForkEvents } from "@/lib/events/queries";
import { getEventPhotos, getGalleryAlbums } from "@/lib/gallery/queries";
import { getProjects as getForkProjects } from "@/lib/projects/queries";
import { getPublishedGuides } from "@/lib/guides/queries";
import { getTeamMembers } from "@/lib/team/queries";
import { listPublishedConversationsReports } from "@/lib/conversations/queries";
import { listPublishedRecapCohorts } from "@/lib/impact-lab/results/public-recap-store";
import { SEASONS as forkSeasons } from "@/data/seasons";
import { buildCalendar } from "@/lib/seasons/calendar";
import { getSeasonData } from "@/lib/seasons/queries";
import { faqs as forkFaqs } from "@/data/faq";

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.error(`[redesign] ${label} unavailable:`, error instanceof Error ? error.message : error);
    return fallback;
  }
}

const CITIES: readonly City[] = ["Nairobi", "Mombasa", "Kisumu"];
function toCity(city: string | null | undefined): City {
  const hit = CITIES.find((c) => c.toLowerCase() === (city ?? "").trim().toLowerCase());
  return hit ?? ((city ?? "") as City);
}

const KIND: Record<string, EventKind> = {
  meetup: "Meetup",
  workshop: "Workshop",
  hackathon: "Hackathon",
  "career-talk": "Career talk",
  conversations: "Conversation",
};

type ForkEvent = Awaited<ReturnType<typeof getForkEvents>>[number];

function photo(id: string, src: string | null, alt: string, caption?: string | null, credit?: string | null): Photo {
  return { id, src, alt, caption: caption ?? undefined, credit: credit ?? undefined, width: 1600, height: 1067 };
}

function mapEvent(e: ForkEvent, photos: Photo[] = []): Event {
  const past = e.status === "completed" || new Date(e.date).getTime() < Date.now() - 24 * 3600 * 1000;
  return {
    id: e.id ?? e.slug,
    slug: e.slug,
    title: e.title,
    city: toCity(e.city),
    kind: KIND[e.type] ?? "Meetup",
    startsAt: e.date,
    venue: e.venue,
    summary: e.description,
    body: e.fullDescription ? e.fullDescription.split(/\n{2,}/).filter(Boolean) : [],
    status: past ? "past" : "upcoming",
    lumaUrl: e.lumaUrl ?? e.registrationUrl ?? null,
    attendees: e.attendeeCount ?? undefined,
    cover: photo(`${e.slug}-cover`, e.posterUrl ?? photos[0]?.src ?? null, e.title),
    photos,
  };
}

export async function getEvents(): Promise<Event[]> {
  const rows = await safe("events", getForkEvents, []);
  return rows.map((e) => mapEvent(e));
}

export async function getEvent(slug: string): Promise<Event | null> {
  const row = await safe("event", () => getEventBySlug(slug), null);
  if (!row) return null;
  const pics = await safe("event photos", () => getEventPhotos(slug), []);
  return mapEvent(row, pics.map((p) => photo(p.id, p.url, p.alt ?? row.title, p.caption, p.photographer)));
}

export async function getUpcomingEvents(): Promise<Event[]> {
  return (await getEvents()).filter((e) => e.status === "upcoming").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function mapPost(p: Awaited<ReturnType<typeof getBlogPosts>>[number]): Post {
  return {
    id: p.slug,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    publishedAt: p.date,
    readingMinutes: p.readingTime,
    tags: p.tags,
    author: { id: p.author, name: p.author, role: "" },
    featured: p.featured,
    body: [],
  };
}

export async function getPosts(): Promise<Post[]> {
  return (await safe("blog", getBlogPosts, [])).map(mapPost);
}

/** The full article is markdown in their CMS; the post page renders it with their markdown renderer. */
export async function getPost(slug: string): Promise<(Post & { markdown: string }) | null> {
  const p = await safe("blog post", () => getBlogPostBySlug(slug), null);
  return p ? { ...mapPost(p), markdown: p.content } : null;
}

export async function getTeam(): Promise<TeamMember[]> {
  const rows = await safe("team", getTeamMembers, []);
  return rows
    .filter((t) => t.active)
    .map((t, i) => ({
      id: t.slug ?? `team-${i}`,
      name: t.name,
      role: t.role,
      city: toCity(t.location),
      bio: t.bio,
      photo: photo(`${t.slug ?? i}-photo`, t.avatar ?? null, t.name),
      links: [
        t.linkedIn && { label: "LinkedIn", href: t.linkedIn },
        t.github && { label: "GitHub", href: t.github },
        t.twitter && { label: "X", href: t.twitter },
        t.website && { label: "Website", href: t.website },
      ].filter((l): l is { label: string; href: string } => Boolean(l)),
    }));
}

export async function getProjects(): Promise<Project[]> {
  const rows = await safe("projects", getForkProjects, []);
  return rows.map((p) => ({
    id: p.id,
    slug: p.id,
    name: p.name,
    owner: p.builder,
    status: /live/i.test(p.status) ? "Live" : "In Development",
    description: p.description,
    stack: p.stack,
    demoUrl: p.demoUrl,
    codeUrl: p.repoUrl,
  }));
}

export async function getReports(): Promise<Report[]> {
  const [recaps, conversations] = await Promise.all([
    safe("recaps", listPublishedRecapCohorts, []),
    safe("conversations reports", listPublishedConversationsReports, []),
  ]);
  const items: Report[] = [
    ...recaps.map((r) => ({
      id: `recap-${r.cohort}`,
      slug: r.cohort,
      title: r.eventName,
      kind: "Impact Lab" as const,
      date: r.publishedAt,
      summary: "",
      href: `/impact-lab/${r.cohort}`,
    })),
    ...conversations.map((c) => ({
      id: `conversation-${c.eventSlug}`,
      slug: c.eventSlug,
      title: c.eventTitle,
      kind: "Conversations" as const,
      date: c.eventDate,
      summary: "",
      href: c.reportUrl,
      external: /^https?:\/\//.test(c.reportUrl),
    })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getGuides(): Promise<Guide[]> {
  const rows = await safe("guides", getPublishedGuides, []);
  return rows.map((g, i) => ({
    slug: g.slug,
    number: String(i + 1).padStart(2, "0"),
    title: g.title,
    summary: g.summary,
    minutes: 0,
    sections: [],
  }));
}

export async function getGuide(slug: string): Promise<(Guide & { markdown?: string }) | null> {
  return (await getGuides()).find((g) => g.slug === slug) ?? null;
}

export async function getFaqs(): Promise<FaqItem[]> {
  return forkFaqs.map((f, i) => ({
    id: `faq-${i}`,
    category: ({ general: "General", events: "Events", technical: "Technical" } as const)[f.category],
    question: f.question,
    answer: f.answer,
  }));
}

export async function getAlbums(): Promise<GalleryAlbum[]> {
  const rows = await safe("albums", getGalleryAlbums, []);
  return rows.map((a) => ({
    id: a.slug,
    slug: a.slug,
    title: a.title,
    city: toCity(a.city),
    date: a.date.toISOString().slice(0, 10),
    eventSlug: a.slug,
    photos: a.coverUrl ? [photo(`${a.slug}-cover`, a.coverUrl, a.title)] : [],
  }));
}

export async function getSeasons(): Promise<Season[]> {
  return Promise.all(forkSeasons.map((s) => loadSeason(s.slug))).then((list) => list.filter((s): s is Season => s !== null));
}

async function loadSeason(slug: string): Promise<Season | null> {
  const def = forkSeasons.find((s) => s.slug === slug);
  if (!def) return null;
  const data = await safe("season", () => getSeasonData(def), null);
  const rows = data ? buildCalendar(data.events, new Date()) : [];
  return {
    slug: def.slug,
    title: def.name,
    region: def.cities.join(", ") || "Kenya",
    summary: def.intro,
    calendar: rows.map((r) => ({
      date: r.event.date,
      city: toCity(r.event.city),
      title: r.event.title,
      status: r.past ? "Completed" : "Upcoming",
      eventSlug: r.event.slug,
    })),
  };
}

export async function getSeason(slug: string): Promise<Season | null> {
  return loadSeason(slug);
}

import { getShowcasePosts } from "@/lib/showcase/queries";
import type { ShowcaseCategory, ShowcasePost } from "@/redesign/data/types";

const SHOWCASE_CATEGORY: Record<string, ShowcaseCategory> = {
  MCP: "MCP servers",
  PROMPT: "Prompts",
  WORKFLOW: "Workflows",
  TOOL: "Tools",
  SHOWCASE: "Demos",
  PROJECT: "Projects",
};

export async function getShowcase(): Promise<ShowcasePost[]> {
  const { items } = await safe("showcase", () => getShowcasePosts({ limit: 60 }), { items: [], total: 0 });
  return items.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    author: { name: p.authorName ?? "" },
    category: SHOWCASE_CATEGORY[p.type] ?? "Projects",
    summary: p.shortDescription,
    tags: p.tags,
    reactions: p.upvoteCount,
    comments: p.commentCount,
    createdAt: p.createdAt,
  }));
}
