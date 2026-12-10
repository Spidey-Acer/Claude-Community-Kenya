# Backend Architecture Audit — 2026-12-10

Full architectural checkup of the backend code against the codebase-design
principles (deep modules, clean seams, leverage and locality) and the project's
own goal: make it **stupid simple**.

**Last updated:** 2026-12-11 — status annotations added for resolved items.

**Method:** Four parallel audit agents covering core lib, API routes (~10
sampled of 134), domain modules, and the Prisma schema. Aggregate numbers
(line counts, grep-based counts) are machine-counted. Route-level depth
assessments are sampled.

**Guidelines measured against:** Matt Pocock codebase-design skill (deep
modules, seams, leverage, locality, deletion test) and the project's own
CLAUDE.md conventions.

No AGENTS.md or `docs/adr/` directory exists in this repo.

---

## 0. Stale documentation (housekeeping)

CLAUDE.md says **"24 models"** and the Database section lists **17 models**.
The actual schema has **40 models** (counted with `grep -c '^model '`) and
**22 enums**. The Architecture section's
route map, font list, and model list need a refresh. This isn't a code problem,
but it misleads anyone who reads CLAUDE.md before the code.

---

## 1. The shape of the backend

| Metric | Value |
|--------|-------|
| Total TS/TSX lines (non-test) | 101,319 |
| API route files | 134 (19,350 lines) |
| `src/lib/` files (non-test) | 114 (25,746 lines) |
| Prisma models | 40 |
| Prisma schema | 1,386 lines |
| Impact Lab subsystem (lib + API) | 26,082 lines — **26 % of the codebase** |

---

## 2. What's working well

These findings are important context — the codebase isn't broken, it has strong
bones. The goal is to identify what to consolidate, not to rewrite.

### 2a. Infrastructure modules are genuinely deep

The cross-cutting modules have small interfaces and real behavior behind them:

| Module | Interface | Depth |
|--------|-----------|-------|
| `src/lib/rbac.ts` (280 lines) | `checkApiPermission(resource, action)` | Deep — 4-role × 18-resource permission matrix, service-token least-privilege, typed discriminated union return |
| `src/lib/csrf.ts` | `withCsrfProtection(request)` | Deep — secret resolution, method filtering, service-token bypass |
| `src/lib/rate-limit.ts` (312 lines) | `rateLimit(request, preset)` | Deep — Redis/in-memory dual backend, 25+ named presets with incident-history comments |
| `src/lib/input-sanitization.ts` (218 lines) | `sanitizeString`, `zodSanitize*` | Deep — DOMPurify lazy-load, prompt-injection detection |
| `src/lib/audit-log.ts` (92 lines) | `logAudit(entry)` | Deep — Prisma write with error swallowing, metadata extraction |
| `src/lib/service-token.ts` (32 lines) | `isServiceTokenRequest(header)` | Deep — timing-safe comparison |

### 2b. Pure algorithm modules

`src/lib/matching/` (14 files, 3,226 lines) is the **architectural model**: a
barrel file (`index.ts`) exports `runMatching` and `runMatchingByTrack` — two
functions that hide a multi-stage pipeline. Zero Prisma imports. Fully
deterministic and testable.

Several single-file modules also qualify: `json-ld.ts`, `event-dates.ts`,
`safe-link.ts`, `upload-validation.ts`, `blog-markdown.ts`. Small interface,
real depth, no unnecessary coupling.

### 2c. Prisma discipline within domain modules

Inside the domain subdirectories, DB access is concentrated in dedicated files
(`event-store.ts`, `queries.ts`, `run-lock.ts`, `rubric-store.ts`) rather than
sprayed across pure logic. 14 of 58 `impact-lab/` files touch Prisma; 1 of 8
in `showcase/`; 1 of 4 in `conversations/`. This is good and must be preserved.

### 2d. Auth coverage is thorough

Despite being applied manually, auth coverage is comprehensive (counted by
`grep -l`, not lines):
- 91 admin routes use `checkApiPermission`
- 27 routes use `checkMemberAccess`, `rejectUnlessCron`, or `getSessionUserId`
- 21 routes use none of the above — all are intentionally public endpoints
  (read-only GETs, auth flows, public form submissions). Every public POST
  route has CSRF protection and rate limiting (*sampled, 8 of 21 verified*).
- The RBAC permission matrix is explicit and well-commented

### 2e. Input validation is consistent

73/134 routes use Zod schemas with DOMPurify-based sanitization transforms on
every string field. Schema constraints are thorough (min/max on every field,
email/URL/phone validators). This is significantly better than most codebases.

---

## 3. Findings — things that make it not "stupid simple"

### Finding 1: Admin reads and most writes bypass the data-access modules (High)

**Evidence (counted):**
- 122 API route files import `prisma` directly and inline queries
- 33 admin server components (`src/app/admin/`) import `prisma` directly
- 24 lib files import `prisma` directly (many are legitimate stores)

The public read layer (`src/lib/data.ts` and the domain `queries.ts`/`*-store.ts`
files) works well. The gap is **admin reads** (33 server components do their own
queries) and **writes** (nearly all create/update/delete operations live inline
in route handlers). Some domain invariants *are* properly extracted — e.g.
`placeParticipant` in `lib/impact-lab/roster.ts` enforces team-size limits and
is well-tested without HTTP.

**What this costs:**
- A Prisma schema migration (rename a field, change a relation) requires
  grep-and-fix across 150+ files.
- Duplicated query patterns: the same `where: { status: "PENDING" }` filter
  appears independently in admin routes and admin server components.
- `getDashboardStats` is independently defined in both `data.ts:637` (zero
  importers) and `admin/page.tsx:10`.

**What "stupid simple" looks like:**
Expand the existing `queries.ts` / `*-store.ts` pattern to cover the
duplicated admin reads and the highest-traffic write paths. Don't wrap every
Prisma call — only extract where the same query or invariant appears in
multiple places.

### Finding 2: `data.ts` is a god file — 829 lines, ~30 exports, 7 domains (High)

**Path:** `src/lib/data.ts`

This file contains queries and view-type mappings for events, blog posts,
gallery photos, team members, community submissions, newsletters, guides, and
dashboard stats. Every public page imports from it.

**Problems:**
1. Merge-conflict hotspot — any two people working on different features
   may touch the same file.
2. View types (`BlogPostView`, `ProjectView`, `TeamMemberView`, `PhotoView`)
   are defined here, so components that only need a type must import from the
   data layer.
3. Gallery logic (~150 lines) belongs in `src/lib/gallery/`.
4. `getDashboardStats` is an admin concern mixed with public queries — **and
   it's duplicated**: an independent `getDashboardStats` also exists at
   `src/app/admin/page.tsx:10` (16 parallel Prisma calls).

**What "stupid simple" looks like:**
Split by domain. Each domain module already has its own directory; `data.ts`'s
events queries move to `lib/events/queries.ts`, gallery to `lib/gallery/queries.ts`,
etc. View types move to their respective directories or to `lib/types.ts`.

### Finding 3: Impact Lab is 26,082 lines with no module boundary (High) — ✅ RESOLVED

**Path:** `src/lib/impact-lab/` (58 files, 14,394 lines) + `src/app/api/*impact-lab*`
(11,688 lines across ~30 routes)

This is not one module; it's a **mini-application** containing at least four
distinct sub-concerns:

| Sub-concern | Files | Character |
|-------------|-------|-----------|
| Judging engine (scoring, rubrics, standings) | ~8 | Pure algorithms |
| Results system (snapshots, placings, cards) | ~11 | Mixed pure + rendering |
| Export pipeline (Excel, PDF, charts, analysis) | ~8 | Side-effectful |
| Event tenancy (event-store, lifecycle, cohort-guard) | ~5 | DB-backed |
| Team management (roster, team-names, member, preformed) | ~6 | Mixed |

**Resolution (2026-12-11):** All six sub-modules now have their own directories
with barrel files (`index.ts`): `judging/`, `results/`, `exports/`, `events/`,
`teams/`. 13 files remain at the top level (cards, submissions, og-fonts, etc.)
— these are cross-cutting and deliberately not grouped. Callers import via deep
paths (e.g. `@/lib/impact-lab/events/event-store`) following the existing
convention (`judging/judging` ×21, `results/results` ×12). All 144 import sites
updated; type-check and build pass clean.

### Finding 4: Five god-routes in Impact Lab (High)

| File | Lines | Handler functions |
|------|-------|-------------------|
| `api/admin/impact-lab/runs/[id]/route.ts` | 1,294 | 14 `handle*` functions behind a single PATCH dispatcher + metadata fallthrough |
| `api/admin/impact-lab/reviews/route.ts` | 604 | |
| `api/admin/impact-lab/judging/route.ts` | 570 | |
| `api/admin/impact-lab/results/publish/route.ts` | 540 | |
| `api/admin/impact-lab/judging/writeup/route.ts` | 530 | |

The largest route (`runs/[id]`) multiplexes 14 operations through a single
PATCH endpoint (line 1078), dispatching on which field is present in the JSON
body: `move`, `addTeam`, `table`, `setTeamTracks`, `numberTables`,
`renameTeamsByTable`, `lockRoster`, `judges`, `judgeSignIn`, `onStage`,
`closeJudging`, `commendations`, `showcase`, `checkedInRecorded` — plus a
plain metadata update fallthrough.

**Credit:** the core roster logic (`placeParticipant`, `addTeam`,
`readLockedRun`, `withRunLock`) is already extracted to `lib/impact-lab/roster.ts`
and `run-lock.ts`. The route is long because it handles 14 distinct operations,
not because each one is poorly written.

**What "stupid simple" looks like:**
Split the PATCH into separate endpoints (`/runs/[id]/move`,
`/runs/[id]/lock-roster`, etc.) OR extract the remaining inline `handle*`
functions into lib so the route is a thin dispatcher table.

### Finding 5: 15-line identical preamble in 60+ mutation routes (Medium) — ✅ LARGELY RESOLVED

**Resolution (prior sessions):** `createHandler` in `src/lib/api-handler.ts`
now composes CSRF + permission + body parsing + Zod validation + rate-limiting.
75 of 132 route files use it. The dead `withPermission` wrapper was deleted.
Remaining routes either have custom auth, rate limiting, or formData handling
that doesn't fit the wrapper. The gap identified in the architecture review
(createHandler lacks GET support, cohort resolution, and audit-logging
composition) is documented as a deepening candidate.

### Finding 6: Dual storage backends — Supabase and R2 coexist (needs your decision)

**Supabase:** `src/lib/supabase.ts` — used by `admin/upload/route.ts`,
`admin/photos/[id]/route.ts`, `admin/guides/[id]/route.ts`

**R2:** `src/lib/gallery/r2.ts` — used by photo presign, showcase media,
gallery bundles

The July 2026 migration audit (`docs/2026-07-18-…`) found the Supabase project
returning NXDOMAIN, meaning these three admin routes are **likely broken in
production today** (admin upload, photo delete, guide image delete). R2 is the
replacement. This isn't a small delete — it involves stored URLs in the database
and potentially lost assets. **Moving to Phase 1 only if the Supabase project
is confirmed dead; otherwise leave it for a dedicated storage migration.**

### Finding 7: `getDashboardStats` is duplicated (Medium) — ✅ RESOLVED

**Resolution (prior sessions):** The dead `getDashboardStats` in `data.ts` was
already deleted. Only the `admin/page.tsx` copy remains and is the sole
consumer. No duplication.

### Finding 8: Duplicate HTML decode functions (Low) — ✅ RESOLVED

**Resolution (2026-12-11):** Consolidated to a single `decodeHtmlEntities` in
`src/lib/input-sanitization.ts` (general regex-based decode: hex entities,
decimal entities, named entities with safe clamping for code points > U+10FFFF).
`utils.ts` now imports it; the private `decodeEntities` was deleted. All 8
`toSlug` tests pass.

### Finding 9: `chat/` and `karibu/` split one concern (Low) — ✅ RESOLVED

**Resolution (prior sessions):** `src/lib/chat/` was deleted and its content
merged into `src/lib/karibu/`.

### Finding 10: View types defined inside the data layer (Low)

`BlogPostView`, `ProjectView`, `TeamMemberView`, `PhotoView` etc. are defined
in `src/lib/data.ts`. Components that only need the type shape (for props) must
import from the data module, coupling the component layer to the data layer.
`src/lib/types.ts` exists but only holds `Event`.

---

## 4. Needs your decision (not in the plan)

These are architectural bets, not bugs. They're documented here for awareness.

### 4a. Four application models share ~80% identical fields

`SpeakerApplication`, `JoinApplication`, `VolunteerApplication`,
`IdeaSubmission` each have: name, email, status, reviewedBy, reviewNotes,
reviewedAt, userId, createdAt, updatedAt. They could be a single `Application`
model with a `type` discriminator. This would simplify the admin dashboard
(which runs 16 parallel counts). But each has legitimately different domain
fields, and a migration is work. **Your call.**

### 4b. Teams-as-JSON in ImpactLabMatchRun

Teams have no database table. They exist as JSON inside
`ImpactLabMatchRun.result`. No FK from scores or submissions to a team row.
This trades referential integrity for flexibility. It works at current scale
(dozens of teams per event) but would fight back at 500+. **Your call on
whether to table this or accept the tradeoff.**

### 4c. CommunitySubmission single-table inheritance

Six `CommunityResourceType` values share one table. Showcase-specific fields
(7 of them) are nullable and meaningless for the other 5 types. A split would
mean a migration. **Your call.**

---

## 5. How this connects to "jumbled and too complicated"

The user experience feels jumbled because the backend has **no consistent
seam between HTTP and business logic**. Each route is a self-contained
program that re-invents its own auth check, validation, error formatting,
and Prisma queries. The result:

- Adding a feature means copying 15 lines of boilerplate and hoping you
  don't forget one.
- Understanding what happens when a user submits a form means reading
  an entire route handler, not calling a named function.
- Changing a schema field means grepping 150+ files instead of one store.
- Impact Lab is 26% of the codebase with no visible boundary — finding
  anything requires knowing 58 filenames.

The plan below attacks these in order: delete dead weight first, then
consolidate scattered concerns, then add the missing seams.

---

## 6. Proposed plan — delete, merge, deepen

Ordered from safest/cheapest to most invasive. Each step gates on
`npm run build && npx tsc --noEmit` plus the vitest suite.

### Phase 1: Delete and merge (low risk, immediate simplification)

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 1.0 | Scan for dead exports and unused API routes (`tsc --noUnusedLocals` or grep for zero-importer exports) and delete them | Varies | Small |
| 1.1 | ~~Merge `src/lib/chat/` into `src/lib/karibu/`~~ | ~~3 files move~~ | ✅ Done |
| 1.2 | ~~Delete the dead `getDashboardStats` in `data.ts:637`~~ | ~~1 file~~ | ✅ Done |
| 1.3 | ~~Consolidate `decodeEntities` / `decodeHtmlEntities` into one function~~ | ~~2 files~~ | ✅ Done |
| 1.4 | Complete Supabase → R2 migration for the 3 remaining routes | 3 route files, delete `supabase.ts` | Small-medium |

### Phase 2: Split the god file (medium risk, big clarity win)

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 2.1 | Move gallery queries from `data.ts` to `lib/gallery/queries.ts` | ~150 lines move | Small |
| 2.2 | Move community submission queries to `lib/showcase/queries.ts` | ~100 lines move | Small |
| 2.3 | Move blog queries to new `lib/blog/queries.ts` | ~120 lines move | Small |
| 2.4 | Move team member queries to new `lib/team/queries.ts` | ~80 lines move | Small |
| 2.5 | Move view types to their domain dirs or `lib/types.ts` | ~15 type exports | Small |
| 2.6 | What remains in `data.ts`: events + newsletter + site config (~300 lines) — rename to `lib/events/queries.ts` or keep as the events data module | 1 file | Tiny |

### Phase 3: Add barrel files to domain modules (low risk)

**Caveat:** barrel files must not re-export Prisma-importing files alongside
client-safe files, or Next.js bundle splitting breaks (the Prisma client ends
up in the browser bundle). Each barrel should re-export only the pure/client-safe
surface; server-only stores stay as direct imports.

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 3.1 | ~~Add `index.ts` to `impact-lab/judging/`~~ | ~~Group ~8 judging files~~ | ✅ Done (prior) |
| 3.2 | ~~Add `index.ts` to `impact-lab/results/`~~ | ~~Group ~11 results files~~ | ✅ Done (prior) |
| 3.3 | ~~Add `index.ts` to `impact-lab/exports/`~~ | ~~Group ~8 export files~~ | ✅ Done (prior) |
| 3.4 | ~~Add `index.ts` to `impact-lab/events/`~~ | ~~Group ~7 event files~~ | ✅ Done |
| 3.5 | ~~Add `index.ts` to `impact-lab/teams/`~~ | ~~Group ~9 team files~~ | ✅ Done |
| 3.6 | Add `index.ts` to `showcase/` | Group 8 files | Small |
| 3.7 | ~~Update all callers to import from deep paths~~ | ~~144 files~~ | ✅ Done |

### Phase 4: Extract route boilerplate (medium risk, biggest DX win)

**Note:** `withPermission` in `rbac.ts:253` exists but is used by zero routes.
It also **drops `params`** from the handler signature, so it cannot wrap any
`[id]` route. Decision: either fix `withPermission` to pass `params` through
and adopt it, or delete it and build the new `createHandler` as the single
pattern. Don't ship both.

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 4.1 | ~~Create `lib/api-handler.ts` with `createHandler`; delete dead `withPermission`~~ | ~~1 file~~ | ✅ Done |
| 4.2 | ~~Adopt `createHandler` in admin mutation routes~~ | ~~75 of 132 routes~~ | ✅ Done |
| 4.3 | Migrate remaining routes in batches (custom auth, rate-limit, formData routes) | ~57 files | Incremental |

### Phase 5: Extract business logic from god-routes (higher risk)

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 5.1 | Extract `runs/[id]` handle* functions into `lib/impact-lab/run-operations.ts` — the route becomes a thin dispatcher | 1 large file → 2 | Large |
| 5.2 | Same for `judging/route.ts`, `results/publish/route.ts` | 2 files | Large |
| 5.3 | Extract only the write operations that are **duplicated or encode domain invariants** (e.g. submission state transitions, scoring finalization) into the existing `*-store.ts` files — not blanket `mutations.ts` wrappers | Per domain | Medium-Large |

### Phase 6: Update CLAUDE.md (housekeeping)

| # | Action | Effort |
|---|--------|--------|
| 6.1 | Update model count (40, not 17/24) | Tiny |
| 6.2 | Update architecture section to reflect current route map | Small |
| 6.3 | Add `impact-lab` as a named subsystem with its own section | Small |

---

## 7. Verification gate for each phase

```bash
npm run build && npx tsc --noEmit    # Type safety
npx vitest run                        # Test suite
```

No phase should be merged if either gate fails.

---

## 8. What NOT to do

- **Don't wrap every Prisma call in a repository class.** The existing
  `queries.ts` / `*-store.ts` pattern is the right level — function exports
  behind a module, not an OO repository. Extend the existing pattern.
- **Don't add barrel files for modules with 2–3 files** (gallery, conversations,
  seasons). The file names ARE the interface at that size.
- **Don't refactor the schema** (application model merge, teams-as-JSON) as
  part of this work. Those are separate decisions with migration risk.
- **Don't add structured logging, Sentry, or monitoring** as part of this audit.
  Those are infrastructure decisions, not architecture simplification.
