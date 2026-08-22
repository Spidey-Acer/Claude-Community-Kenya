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

## Task 4 — karibu.tsx header contrast, #444 (commit `<see below>`)

Follow-up requested by team lead after reviewing task 3: `src/app/admin/karibu/page.tsx`
uses `#444` rather than `#555` for its Recent Completions table headers — a
distinct hex the literal task-3 scope ("#555 only") didn't cover, but which
fails AA worse than what task 3 fixed:

- `#444444` on `--bg-primary` (`#0a0a0a`) = **2.03:1**
- `#444444` on `--bg-secondary` (`#111111`) = **1.94:1**
- `#444444` on `--bg-card` (`#161616`) = **1.86:1**

All three are further from the 4.5:1 AA floor than `#555555`'s 2.66:1 was —
the worst header contrast in the admin surface, so this is treated as in
scope for the intent of the pass (per team lead's explicit extension), not a
literal-#555 loophole.

Fix: the 5 `<th>` elements at `src/app/admin/karibu/page.tsx:282-286`
(`When`, `Audience`, `Intent`, `City`, `Linked?`) — `text-[#444]` →
`text-text-dim`.

**Left alone, same file:** three other `#444` occurrences that are NOT
`<th>` elements — lines 246-247 are `<span>` column labels ("Date" /
"Started") on a hand-rolled `<div>` grid (the 7-Day Trend widget), not a
real `<table>`; line 275 is empty-state body text; line 312 is a `<span>`
inside a table body row (`—` placeholder), not a header. None of these are
`<th>`, so they're outside "table header context" even under the extended
intent — flagging the 246-247 div-grid pattern separately since it visually
reads as a header row but isn't semantic table markup, so it wasn't
in-scope for `scope="col"` in task 2 either.

### Enumeration: are any other hex values used as `<th>` text color anywhere in admin?

Parsed every `<th>` element (79 total, single- and multi-line) across all 19
in-scope files and extracted its text-color utility:

| Color class on `<th>` | Count |
|---|---|
| `text-text-dim` (after this commit) | 74 |
| No text-color class (empty spacer `<th>`, e.g. `w-8` action column) | 5 |
| Any other hex (`#555`, `#444`, or otherwise) | **0** |

The 5 "no color" cases are all identical empty spacer cells
(`<th scope="col" className="px-4 py-3 w-8" />`) in `applications`, `demos`,
`ideas`, `speakers`, `volunteers` — no text, nothing to contrast-check.

**Conclusion: after this commit, every `<th>` in the admin tree that renders
text uses `text-text-dim` (5.74:1 on `#0a0a0a`, 4.8:1 on the lightest admin
surface — passes AA everywhere). This pass is complete for real `<table>`
headers.** The one open item is the non-table "header row" `<span>` pattern
in karibu's 7-Day Trend widget (lines 246-247, still `#444`) — not a `<th>`,
so not fixed here, but worth a follow-up decision since it's visually the
same affordance.

## Verification (all four commits)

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
| Header text color fixed, `#555` → `text-text-dim` | 69 |
| Header text color fixed, `#444` → `text-text-dim` (karibu) | 5 |
| `<th>` elements with any remaining non-`text-text-dim` color | 0 |
| `#555` / `#444` left untouched (non-header, out of scope) | remainder of 443 `#555` + 3 non-`<th>` `#444` in karibu |

---

## Controller addendum — 2026-08-22

### karibu/page.tsx #444 fix (commit a1350a8)

The implementer correctly flagged this and correctly left it alone: the brief said `#555`
literally. Scope extended by the controller, because the brief's INTENT was "table headers
pass AA" and this was the worst offender in the admin surface.

`#444444` measured against the admin backgrounds:

| Background | Ratio | AA (4.5:1) |
|---|---|---|
| `--bg-primary` #0a0a0a | 2.03:1 | fail |
| `--bg-secondary` #111111 | 1.94:1 | fail |
| `--bg-card` #161616 | 1.86:1 | fail |

All four occurrences in the file were replaced with `text-text-dim` (#8a8a8a, 5.73:1 on
#0a0a0a), not just the two column headers. Lines 246-247 were the headers ("Date",
"Started"); line 275 was the empty state "No completions yet" and line 312 a "—" cell
placeholder. Leaving body text unreadable at 2.03:1 because it is not technically a header
would have defeated the point.

### The full remaining text-contrast picture

Answering the enumeration question: the problem is far larger than headers, and it is worth
having the real numbers before Phase 4 scopes the hex sweep. Every `text-[#hex]` literal in
src/app/admin and src/components/admin, counted and measured against `--bg-primary` #0a0a0a
(the most forgiving admin background — ratios are worse on #111111 and #161616):

| Colour | Uses | vs #0a0a0a | AA |
|---|---|---|---|
| `#555` | 374 | 2.66:1 | **FAIL** |
| `#333` | 78 | 1.57:1 | **FAIL** |
| `#666` | 64 | 3.45:1 | **FAIL** |
| `#444` | 64 | 2.03:1 | **FAIL** |
| `#888` | 156 | 5.58:1 | pass |
| `#00ff41` | 152 | 14.50:1 | pass |
| `#e0e0e0` | 130 | 15.00:1 | pass |
| `#ff3333` | 104 | 5.44:1 | pass |
| `#00d4ff` | 60 | 11.18:1 | pass |
| `#ccc` | 54 | 12.33:1 | pass |
| `#ffb000` | 42 | 10.81:1 | pass |
| `#aaa` | 25 | 8.52:1 | pass |

**580 failing text-colour usages remain** across four grey values. For scale: `#333` at
1.57:1 is effectively invisible — worse than the 1.59:1 footer bug that the repo's own
CLAUDE.md documents as its cautionary tale, and it appears 78 times in the admin surface.

This is Phase 4 work (the token sweep), not Phase 1b, and it is deliberately NOT being done
here. But the sweep should now be scoped as an ACCESSIBILITY fix with these numbers attached,
not as a tidiness exercise — the gray ladder is not merely undocumented, it is unreadable.
Mapping all four failing greys onto `--text-dim` is both the token fix and the AA fix in one
pass, which is what makes it worth doing.
