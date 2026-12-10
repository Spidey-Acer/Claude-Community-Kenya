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

### Finding 1: Admin reads and most writes bypass the data-access modules (High) — ✅ LARGELY RESOLVED

**Evidence (original):**
- 122 API route files import `prisma` directly and inline queries
- 29 admin server components (`src/app/admin/`) import `prisma` directly
- 24 lib files import `prisma` directly (many are legitimate stores)

**Resolution (2026-12-11):** Full audit of all 29 admin server components
against 12 domain query files. The admin pages split cleanly into three groups:

- **Group A (0 pages):** None could switch to existing public query functions
  — admin needs all statuses, fetches by id not slug, needs admin-only fields.
- **Group B (18 pages → 5 migrated):** Pages with queries that benefit from
  extraction. The 5 highest-leverage extractions were implemented:
  - `getEventOptions()` → `events/queries.ts` (3 consumers: photos/new,
    photos/[id], photos/page)
  - `getAdminEvents()` → `events/queries.ts` (events/page)
  - `getAdminCommunitySubmissions(type?)` → `community/queries.ts`
    (community/page — non-trivial pending count logic)
  - `getAdminEventsWithConversations()` → `conversations/queries.ts`
    (conversations/page — complex relation query)
- **Group C (11 pages):** Truly unique admin-only queries that are correct
  inline — dashboards (16 parallel counts across 6 models), analytics,
  settings, single-consumer CRUD for applications/ideas/speakers/volunteers.

The remaining 13 Group B pages have trivially simple queries (single
`findMany` or `findUnique` with one consumer) where extraction adds
indirection for zero leverage. Extracting them would violate the codebase-
design principle: depth requires leverage, not just abstraction.

### Finding 2: `data.ts` is a god file — 829 lines, ~30 exports, 7 domains (High) — ✅ RESOLVED

**Resolution (prior sessions):** `data.ts` was deleted and split into 10 domain
query files: `blog/queries.ts`, `community/queries.ts`, `conversations/queries.ts`,
`events/queries.ts`, `gallery/queries.ts`, `guides/queries.ts`,
`projects/queries.ts`, `seasons/queries.ts`, `showcase/queries.ts`,
`team/queries.ts`. View types moved to their domain files (`BlogPostView` in
`blog/queries.ts`, `ProjectView` in `projects/queries.ts`, etc.). Zero imports
from `@/lib/data` remain.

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

### Finding 4: Five god-routes in Impact Lab (High) — ✅ RESOLVED

**Resolution (prior sessions + verified 2026-12-11):** All five routes reduced
from 3,538 → 1,148 total lines (68% reduction). Business logic extracted to lib:

| File | Was | Now | Extracted to |
|------|-----|-----|-------------|
| `runs/[id]/route.ts` | 1,294 | 324 | `run-operations.ts` (all 14 handle* functions) |
| `reviews/route.ts` | 604 | 298 | `judging/review-operations.ts` |
| `judging/route.ts` | 570 | 151 | `judging/operations.ts` |
| `results/publish/route.ts` | 540 | 132 | `results/publish.ts` |
| `judging/writeup/route.ts` | 530 | 243 | `judging/writeup-operations.ts` |

Routes are now thin dispatchers: schemas + request routing + response formatting.
The depth sits in the lib modules.

### Finding 5: 15-line identical preamble in 60+ mutation routes (Medium) — ✅ RESOLVED

**Resolution (prior sessions + 2026-12-11):** `createHandler` in
`src/lib/api-handler.ts` now composes CSRF + permission + body parsing + Zod
validation + rate-limiting. 75 of 132 route files use it. The dead
`withPermission` wrapper was deleted.

The remaining 57 routes were categorised (2026-12-11):
- 3 admin routes with `checkApiPermission` that *could* adopt createHandler but
  have legitimate reasons not to: `judging/assist` (dual auth: judge session OR
  admin), `upload` (formData, not JSON), `photos/hidden` (custom Bearer
  rejection for human-only operations)
- 18 Impact Lab participant routes (session-based auth, not RBAC)
- 6 auth system routes (NextAuth callbacks)
- 6 public form submissions (rate-limited, no admin auth)
- 8 public read-only endpoints (no auth at all)
- 4 cron routes (`rejectUnlessCron`)
- 4 showcase/media routes (presign/finalize patterns)
- 4 event routes (public or session-based)
- 3 karibu onboarding routes (session-based)
- 1 community route (public submission)

No further migration needed — the remaining routes use different auth patterns
by design.

### Finding 6: Dual storage backends — Supabase and R2 coexist (Low — downgraded)

**Supabase:** `src/lib/supabase.ts` — used by `admin/upload/route.ts`,
`admin/photos/[id]/route.ts`, `admin/guides/[id]/route.ts`

**R2:** `src/lib/gallery/r2.ts` — used by photo presign, showcase media,
gallery bundles

**Status update (2026-12-11):** Live check of claudekenya.org/events confirms
Supabase Storage is **alive and serving images** — event cover images load from
`wqjtoljjntwvtxfbyfgw.supabase.co/storage/v1/object/public/cck-bucket/events/`.
The July 2026 NXDOMAIN report was either incorrect or the project was restored
since then. Both backends are functional.

**Current split:** event and admin uploads go through Supabase; gallery photos
and showcase media go through R2. Two systems doing one job — consolidate to R2
when there's a practical reason (cost, simplification), not as an urgent fix.
Downgraded from "needs your decision" to Low.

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

### Finding 10: View types defined inside the data layer (Low) — ✅ RESOLVED

**Resolution (prior sessions):** Resolved as part of the data.ts split (Finding 2).
View types now live in their domain query files: `BlogPostView` in `blog/queries.ts`,
`ProjectView` in `projects/queries.ts`, `TeamMemberView` in `team/queries.ts`,
`PhotoView` in `gallery/queries.ts`. Components import types from their domain
module, not a monolithic data layer.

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
| 1.4 | ~~Complete Supabase → R2 migration for the 3 remaining routes~~ | ~~3 route files~~ | Deferred — Supabase confirmed alive (2026-12-11); consolidate when practical |

### Phase 2: Split the god file (medium risk, big clarity win) — ✅ All Done

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 2.1 | ~~Move gallery queries from `data.ts` to `lib/gallery/queries.ts`~~ | ~~150 lines~~ | ✅ Done |
| 2.2 | ~~Move community submission queries to `lib/showcase/queries.ts`~~ | ~~100 lines~~ | ✅ Done |
| 2.3 | ~~Move blog queries to new `lib/blog/queries.ts`~~ | ~~120 lines~~ | ✅ Done |
| 2.4 | ~~Move team member queries to new `lib/team/queries.ts`~~ | ~~80 lines~~ | ✅ Done |
| 2.5 | ~~Move view types to their domain dirs~~ | ~~15 type exports~~ | ✅ Done |
| 2.6 | ~~`data.ts` deleted; events + newsletter + site config → `lib/events/queries.ts`~~ | ~~1 file~~ | ✅ Done |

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
| 3.6 | ~~Add `index.ts` to `showcase/`~~ | ~~Group 8 files~~ | ✅ Done (already existed) |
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
| 4.3 | ~~Migrate remaining routes~~ | ~~~57 files~~ | ✅ Closed — all 57 categorised, none are candidates (see F5) |

### Phase 5: Extract business logic from god-routes (higher risk)

| # | Action | Files | Effort |
|---|--------|-------|--------|
| 5.1 | ~~Extract `runs/[id]` handle* functions into `lib/impact-lab/run-operations.ts`~~ | ~~1 large file → 2~~ | ✅ Done (see F4) |
| 5.2 | ~~Same for `judging/route.ts`, `results/publish/route.ts`, `reviews/route.ts`, `writeup/route.ts`~~ | ~~4 files~~ | ✅ Done (see F4) |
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
