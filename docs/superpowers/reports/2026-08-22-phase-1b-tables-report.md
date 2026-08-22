# Phase 1b — Admin table accessibility pass

Branch `feat/ui-revamp`. Database unreachable for this task, so verification is
code-reading + grep + `tsc` + `lint` only, no browser click-through.

## Scope reconciliation

The brief said "14 files" with zero `overflow-x-auto` and cited "99 `<th`
occurrences". Actual counts across `src/app/admin` + `src/components/admin`:

- **19 files contain a `<table`** (11 under `app/admin`, 8 under
  `components/admin`), not 14.
- Of those 19, **5 already had a correct `overflow-hidden` (outer) +
  `overflow-x-auto` (inner) wrapper**: `EventsTab.tsx`, `JudgesTab.tsx` (both
  its tables), `LeaderboardTab.tsx`, `ParticipantsTab.tsx`, `ResultsTab.tsx`.
  These were left untouched for task 1 — confirmed by reading each, not
  assumed.
- The remaining **14 files had the broken pattern** (outer `overflow-hidden`,
  table directly inside, no scroll container) — this is where "14 files"
  came from; the brief's number was correct for task 1's actual edit set,
  just described the total table count inaccurately.
- **`<th` total is 79, not 99** — confirmed with a literal count
  (`grep -o '<th\b'`), including files generating headers via
  `.map((h) => <th key={h}>)`. No row headers (`<th>` inside a `tbody` row)
  exist anywhere in scope; all 79 are column headers.

## Task 1 — overflow-x-auto wrapper (commit `86f8032`)

Files fixed (all had `overflow-hidden` clipping, zero `overflow-x-auto`):

- `src/app/admin/volunteers/page.tsx`
- `src/app/admin/team/page.tsx`
- `src/app/admin/speakers/page.tsx`
- `src/app/admin/photos/page.tsx`
- `src/app/admin/karibu/page.tsx`
- `src/app/admin/ideas/page.tsx`
- `src/app/admin/events/page.tsx`
- `src/app/admin/demos/page.tsx`
- `src/app/admin/community/page.tsx`
- `src/app/admin/blog/page.tsx`
- `src/app/admin/applications/page.tsx`
- `src/components/admin/impact-lab/RunsTab.tsx`
- `src/components/admin/impact-lab/SubmissionsTab.tsx`
- `src/components/admin/AdminUserManager.tsx`

Fix: kept the outer `bg/border/rounded-lg/overflow-hidden` div (preserves
rounded corners + border), added an inner `<div className="overflow-x-auto">`
wrapping only the `<table>`, matching the pattern already used correctly in
`EventsTab.tsx`. For the 11 `app/admin` pages and `RunsTab`/`SubmissionsTab`,
the table sits inside a `{cond ? emptyState : (<table>...)}` ternary — the
wrapper div goes inside the ternary's else-branch, around the table only, not
around the empty-state branch. `AdminUserManager.tsx` has no ternary (table
always renders) — wrapper inserted directly.

Confirmed per-file, after edit, that the `<table>` is actually nested inside
the new wrapper (read back two full files, grepped line order on all 14).

Skipped, already correct: `EventsTab.tsx`, `JudgesTab.tsx`,
`LeaderboardTab.tsx`, `ParticipantsTab.tsx`, `ResultsTab.tsx`.

## Task 2 — scope="col" (commit `2e00f06`)

Added `scope="col"` to all 79 `<th>` elements across the 19 in-scope files
(the 5 already-correctly-wrapped files were still in scope for this task,
since scope 2/3 apply to every table, not just the 14 with the wrapper bug).
All 79 are inside `<thead>` rows — no `scope="row"` cases found after
checking every `<th>` context; none sit in a `<tbody>` row.

Handled two source shapes:
- Static `<th className="...">Label</th>` → `<th scope="col" className="...">`
- Dynamic `.map((h) => <th key={h} className="...">{h}</th>)` (used in
  `RunsTab.tsx`, `ParticipantsTab.tsx`, and multi-line in `EventsTab.tsx`,
  `LeaderboardTab.tsx`, `JudgesTab.tsx` ×2, `ResultsTab.tsx`,
  `SubmissionsTab.tsx`) → `scope="col"` inserted after `key={h}`.

Final count: `grep 'scope="col"'` = 79, matching the `<th` total exactly.

## Task 3 — header text contrast (commit `aeedc53`)

Replaced `text-[#555]` → `text-text-dim` **only where the line is a `<th>`
element or its className** (thead headers). Left every other `#555` usage
(labels, body `<td>` cells, icons, borders) untouched — that's explicitly a
separate hex-sweep phase per the brief.

- 63 single-line `<th ... text-[#555] ...>` occurrences fixed across 13
  files.
- 6 multi-line `<th>\n key={h}\n className="...text-[#555]..."` occurrences
  fixed (`EventsTab`, `LeaderboardTab`, `JudgesTab` ×2, `ResultsTab`,
  `SubmissionsTab`), verified by grep afterward that only the `className`
  line inside each `<th>` block changed, no sibling `<td>`/`<span>` lines
  were touched.
- **Total: 69 replacements**, confirmed by `git diff --stat` (69
  insertions / 69 deletions, 18 files — one file, `karibu/page.tsx`, has no
  `#555` headers so isn't in this list).

**Left alone, flagged:** `src/app/admin/karibu/page.tsx`'s table headers use
`text-[#444]`, not `#555` (`#444444` on `#0a0a0a` is even lower contrast than
`#555`, so it likely fails AA too, but the brief scoped this pass to the
literal `#555` hex with a specific computed ratio — didn't touch it without
that being asked for). Flagging for the later hex-sweep phase or a follow-up
decision from the team lead.

## Verification (all three commits)

- `npx tsc --noEmit`: clean before and after every commit.
- `npm run lint`: **64 problems (30 errors, 34 warnings)** before and after
  every commit — matches the stated baseline exactly, no regression.
- No `npm run dev` / browser check per the task's DB-unreachable constraint.

## Final counts

| Change | Count |
|---|---|
| Tables wrapped in `overflow-x-auto` (this pass) | 14 |
| Tables already correctly wrapped (skipped) | 5 |
| `scope="col"` added | 79 |
| `scope="row"` added | 0 (none found) |
| Header text color fixed (`#555` → `text-text-dim`) | 69 |
| `#555` left untouched (non-header) | remainder of 443 total, out of scope |
