/** The member's own posts and applications. Matched by user id, or by the confirmed address. */
import { prisma } from "@/lib/prisma";
import { decodeHtmlEntities } from "@/lib/input-sanitization";
import { confirmedEmail, type Account } from "./account";

const MAX = 8;

export type Plain = "We are reading it" | "Accepted" | "Not this time" | "Published";

export function applicationStatus(status: string): Plain {
  if (status === "APPROVED") return "Accepted";
  if (status === "REJECTED") return "Not this time";
  return "We are reading it";
}

export interface MyProject {
  slug: string;
  title: string;
  status: Plain;
  reactions: number;
  comments: number;
  createdAt: string;
}

export interface MyApplication {
  id: string;
  kind: "Join" | "Talk" | "Demo" | "Idea" | "Volunteer";
  title: string;
  status: Plain;
  createdAt: string;
}

export async function loadProjects(account: Account): Promise<MyProject[]> {
  const rows = await prisma.communitySubmission.findMany({
    where: { userId: account.id },
    orderBy: { createdAt: "desc" },
    take: MAX,
    select: {
      slug: true, title: true, status: true, upvoteCount: true, createdAt: true,
      _count: { select: { comments: { where: { status: "APPROVED" } } } },
    },
  });
  return rows.map((r) => ({
    slug: r.slug,
    title: decodeHtmlEntities(r.title),
    status: r.status === "APPROVED" ? "Published" : applicationStatus(r.status),
    reactions: r.upvoteCount,
    comments: r._count.comments,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function loadApplications(account: Account): Promise<MyApplication[]> {
  const email = confirmedEmail(account);
  const owned = (field: "email" | "contactEmail") => ({
    OR: [{ userId: account.id }, ...(email ? [{ userId: null, [field]: { equals: email, mode: "insensitive" as const } }] : [])],
  });
  const page = { orderBy: { createdAt: "desc" as const }, take: MAX };
  const base = { id: true, status: true, createdAt: true } as const;
  const [joins, talks, demos, ideas, volunteers] = await Promise.all([
    prisma.joinApplication.findMany({ where: owned("email"), ...page, select: base }),
    prisma.speakerApplication.findMany({ where: owned("email"), ...page, select: { ...base, topic: true } }),
    prisma.demoRequest.findMany({ where: owned("email"), ...page, select: { ...base, projectTitle: true } }),
    prisma.ideaSubmission.findMany({ where: owned("contactEmail"), ...page, select: { ...base, title: true } }),
    prisma.volunteerApplication.findMany({ where: owned("email"), ...page, select: { ...base, role: true } }),
  ]);
  const row = (kind: MyApplication["kind"], r: { id: string; status: string; createdAt: Date }, title: string): MyApplication => ({
    id: r.id, kind, title: decodeHtmlEntities(title), status: applicationStatus(r.status), createdAt: r.createdAt.toISOString(),
  });
  const words = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ");
  return [
    ...joins.map((r) => row("Join", r, "Joining the community")),
    ...talks.map((r) => row("Talk", r, r.topic)),
    ...demos.map((r) => row("Demo", r, r.projectTitle)),
    ...ideas.map((r) => row("Idea", r, r.title)),
    ...volunteers.map((r) => row("Volunteer", r, `Volunteer: ${words(r.role)}`)),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX);
}
