import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Enough of Prisma's `where` to prove whose rows come back. */
function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === "OR") return (want as Where[]).some((w) => matches(row, w));
    if (want && typeof want === "object") {
      const w = want as { in?: unknown[]; equals?: string };
      if (w.in) return w.in.includes(row[key]);
      if (w.equals) return String(row[key]).toLowerCase() === w.equals.toLowerCase();
    }
    return row[key] === want;
  });
}

const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, broken: new Set<string>() }));
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, {
    get: (_, name: string) => ({
      findMany: async ({ where }: { where?: Where }) => {
        if (db.broken.has(name)) throw new Error("down");
        return (db.tables[name] ?? []).filter((r) => matches(r, where));
      },
    }),
  }),
}));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/email-verification", () => ({ get REQUIRE_EMAIL_VERIFICATION() { return flag.on; } }));
const events = vi.hoisted(() => ({ byEmail: {} as Record<string, Row[]> }));
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveMemberEvents: async (email: string) => events.byEmail[email] ?? [] }));
vi.mock("@/lib/data", () => ({ getBlogPosts: async () => [{ slug: "s", title: "Story", excerpt: "e", date: "2026-12-01" }] }));
vi.mock("@/lib/showcase/queries", () => ({ getShowcasePosts: async () => { throw new Error("down"); } }));

import type { Account } from "../account";
import { loadCommunity } from "../community";
import { loadLabs } from "../labs";
import { section } from "../section";
import { loadApplications, loadProjects } from "../yours";

const account = (id: string): Account => ({
  id, firstName: id, lastName: "X", email: `${id}@example.test`, phone: null, imageUrl: null,
  emailVerified: true, emailConfirmedAt: new Date(), createdAt: new Date(), role: "MEMBER",
});
const when = new Date("2026-12-01");
const app = (id: string, userId: string | null, email: string) => ({
  id, userId, email, contactEmail: email, status: "PENDING", createdAt: when, topic: id, projectTitle: id, title: id, role: "MENTOR", reviewNotes: "secret",
});

beforeEach(() => {
  flag.on = true;
  db.broken.clear();
  db.tables = {
    speakerApplication: [app("a-own", "a", "a@example.test"), app("a-anon", null, "A@example.test"), app("b-own", "b", "b@example.test"), app("b-typed-a", "b", "a@example.test")],
    communitySubmission: ["a", "b"].map((u) => ({ slug: `post-${u}`, userId: u, title: u, status: "PENDING", upvoteCount: 0, createdAt: when, _count: { comments: 0 } })),
    impactLabParticipant: [{ id: "pa", consentToMatch: true, checkedInAt: null }, { id: "pb", consentToMatch: true, checkedInAt: null }],
    impactLabMatchRun: [{ id: "r", cohort: "c", isFinal: true, submissionsCloseAt: null, resultsPublishedAt: null, resultsSnapshot: null,
      result: { teams: [{ id: "t1", name: "Ndovu", memberIds: ["pa"] }, { id: "t2", name: "Chui", memberIds: ["pb"] }] } }],
    impactLabSubmission: [{ runId: "r", teamId: "t1", projectName: "A project" }, { runId: "r", teamId: "t2", projectName: "B project" }],
  };
  events.byEmail = Object.fromEntries(["a", "b"].map((u) => [`${u}@example.test`, [{ participantId: `p${u}`, cohort: "c", name: "Lab", status: "LIVE", publicEventId: null }]]));
});

describe("member A never gets member B's rows", () => {
  it("applications: by user id only, whatever address was typed", async () => {
    const rows = await loadApplications(account("a"));
    expect(rows.map((r) => r.id)).toEqual(["a-own"]);
    expect(rows[0].status).toBe("We are reading it");
    expect(JSON.stringify(rows)).not.toMatch(/secret|example\.test|PENDING/);
  });
  it("projects and labs", async () => {
    expect((await loadProjects(account("a"))).map((p) => p.slug)).toEqual(["post-a"]);
    const [lab] = await loadLabs(account("a"));
    expect([lab.teamName, lab.projectName]).toEqual(["Ndovu", "A project"]);
    expect(JSON.stringify(lab)).not.toMatch(/Chui|B project|memberIds/);
  });
  it("marks a lab over three days after its event ends, whatever its status", async () => {
    db.tables.event = [{ id: "e", slug: "c", date: new Date("2026-01-10T00:00:00+03:00"), time: "" }];
    expect((await loadLabs(account("a")))[0].over).toBe(true);
    db.tables.event = [{ id: "e", slug: "c", date: new Date(Date.now() - 86_400_000), time: "" }];
    expect((await loadLabs(account("a")))[0].over).toBe(false);
  });
  it("shows the second team its own lab only", async () => {
    const [lab] = await loadLabs(account("b"));
    expect([lab.teamName, lab.projectName]).toEqual(["Chui", "B project"]);
    expect(JSON.stringify(lab)).not.toMatch(/Ndovu|A project/);
  });
  it("shows no lab to an unconfirmed address", async () => {
    expect(await loadLabs({ ...account("a"), emailVerified: false })).toEqual([]);
  });
});

describe("a failing section leaves the rest standing", () => {
  it("one section", async () => {
    db.broken.add("speakerApplication");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const [applications, projects] = await Promise.all([
      section("applications", () => loadApplications(account("a"))),
      section("projects", () => loadProjects(account("a"))),
    ]);
    expect(applications).toEqual({ ok: false });
    expect(projects.ok).toBe(true);
  });
  it("one community source", async () => {
    expect((await loadCommunity("a")).map((i) => i.kind)).toEqual(["story"]);
  });
});
