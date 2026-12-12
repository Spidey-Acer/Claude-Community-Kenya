# Scenario D: the desk — report

Run 2026-12-12 against the local stack (dev server on :3000, embedded
Postgres) while scenarios A, B and C were running on the same server.
Cohort `alpha-desk`, 60 members `alphaNNN@desk.alpha.test`, two tracks
(`agri` 32 people, `health` 28), 15 teams of 4, 15 submissions. Nothing
outside this cohort was touched.

Scripts: `scripts/karibu/alpha/desk/` (`00-setup.mjs`, `00b-submissions.mjs`,
`01-shots.mjs`, `02-api.mjs`). Raw records: `%TEMP%/alpha-desk/shots.json`,
`%TEMP%/alpha-desk/api.json`, `state.json`, the two exported CSVs, and 67
PNGs. Every PNG referenced below was viewed.

## 1. Setup

| Step | Result |
|---|---|
| `node scripts/karibu/alpha/smoke.mjs` | passes (admin sign-in, event, participant, member GETs) |
| Event `alpha-desk` created LIVE with tracks `agri`, `health` | 201 / 200 |
| 60 member signups, 10 in flight | 60 × 200, p50 23.5 s, max 27 s (server shared with 3 other scenarios at the time) |
| 60 participants via `POST /api/admin/impact-lab/participants?cohort=alpha-desk` | 60 × 201, p50 17.9 s under the same load |
| `POST /match` with `{desiredTeamSize:4,minTeamSize:3,maxTeamSize:4}` | 200, 14 s, 15 teams of 4, 0 unassigned |
| Four runs saved from the same reviewed result (A, B, C, D), B marked final | 4 × 201 (4.7–22 s), PATCH isFinal 200 |
| 15 submissions, one per team, by the first member of each team | first attempt 15 × **400** (see finding 11), second attempt with `videoUrl:""` 15 × 200, p50 103 ms |
| `impact_lab_submissions` rows for run B | 15 (one pitch is `=SUM(A1:A9) formula pitch for the CSV test`) |

Once the other scenarios' setup traffic had finished, single calls were
60–800 ms; the setup latencies above are reported but not judged.

## 2. Tab by tab

Headless Chrome 1440 px wide, admin session cookie injected, `?tab=<key>&cohort=alpha-desk`
(the dashboard reads `?tab=` from the query, `tabUrl.ts`). Each tab was loaded
cold (10 s settle) then warm (4 s settle); the slow ones were recaptured with
15 s. "load" is navigation to `load` event; "api" is the last admin API response
seen during the settle window. Files are under `%TEMP%/alpha-desk/`.

| Tab | cold load / api (ms) | warm load / api (ms) | console | visual verdict | screenshot |
|---|---|---|---|---|---|
| Events | 4568 / 5510 | 2084 / 2761 | none | Renders 5 events. **LIVE badge is terminal green `#00ff41`** (10 computed-style hits). Nothing clipped. Banner above the tabs says alpha-desk is "not the live event" while the table says LIVE (finding 7). | `tab-events-warm.png` |
| Participants | 3476 / 4796 | 2585 / 3807 | none | 60 rows, "60 participants · 60 consenting", readable at 4166 px tall. **ADVANCED level pill is `#00ff41`** (20 hits); INTERMEDIATE is terminal cyan `#00d4ff`, track pill amber `#ffb000` (hardcoded). | `tab-participants-warm.png` |
| Matching | 2005 / 2489 | 2264 / 3337 | none | Settings form (5/3/5 defaults), Generate button. Clean. | `tab-matching-warm.png` |
| Runs | 4132 / 5155 | 1389 / 2616 | none | 4 runs, FINAL pill, trash icon on the final run (finding 1). Clean. | `tab-runs-warm.png` |
| Teams | 1434 / 2136 | 1764 / 4096 | **hydration exception** (warm) | 15 team cards, 60 assigned, 0 unassigned, nothing overlaps. Dev "1 Issue" badge bottom-left. | `tab-teams-warm.png`, `hyd-teams-cold.png` |
| Submissions | 1602 / 3103 | 7151 / – (still spinner at 4 s); recapture 1669 / 3213 | hydration exception (recapture warm) | 15/15 submitted, links, status selects, Download CSV. TRACK column empty because the submitter left it blank (not a bug). The `=SUM` pitch shows literally. | `tab-submissions-cold.png`, `tab2-submissions-warm.png` |
| Check-in | 6850 / 13190 | 2331 / 2913 | hydration exception (cold) | 0/60 checked in, 60 rows with "Not here" buttons, search box. Readable. | `tab-checkin-warm.png` |
| Rubric | 7620 / 9954 | 2314 / 3171 | none | Built-in rubric, 5 criteria, anchors, Save. Clean. | `tab-rubric-warm.png` |
| Leaderboard | 886 / 7354 | 4585 / 4934 | none | "0 / 15 teams have at least one score", not-yet-scored list. Clean. | `tab-leaderboard-warm.png` |
| Judges | 9710 / 11649 | 5100 / 6258; recapture 2161 / 5574 | hydration exception (recapture cold) | On-stage panel, Close judging, then **"No final run published yet — mark a run final"** although run B is final (finding 6). | `tab-judges-warm.png`, `tab2-judges-cold.png` |
| Results | 3054 / – | 8946 / 8363; recapture 1937 / 8823 | hydration exception (recapture warm) | At 4 s: six spinners and the Event selector still loading. At 15 s: 13,715 px page, every one of 15 teams expanded with a full scoring form (finding 12). Readable, nothing overlaps. | `tab-results-warm.png`, `results2-top-cold.png`, `results2-mid-cold.png`, `results2-bottom-cold.png` |
| Cards | 20747 / 22308 | 4402 / 6621; recapture 17013 / 28001 | hydration exception (both recaptures) | At 4 s: spinner. At 15 s cold: 15 card frames all blank; warm: 10 of 15 PNGs rendered (finding 13). Layout fine. | `tab2-cards-warm.png`, `tab2-cards-cold.png` |
| (tab bar) | | | | **The 12th tab, Cards, is off-screen at 1440 px** — the bar ends at "Results" with no affordance (finding 8). | any admin shot |
| `/admin` (step 5) | 1618 / 2131 | 1418 / 1709 | none | Dashboard renders; "4 Events / 3 Blog Posts". | `admin-home3-warm.png` |
| `/dashboard` as alpha001 | 1385 / 2060 | 1964 / 2630 | hydration exception (warm) | "Team ready · Agriculture 1 · 4 members · 80.7/100" matches the API. | `member-dashboard3-warm.png` |
| `/dashboard/impact-lab` as alpha001 | 1656 / 6097 | 980 / 2485 | **React duplicate key `agri`** on every load | Team card, teammates, "You're checked in", submission form, track picker. (Captured after step 4 had wiped submissions, so the form is empty — expected.) | `member-impact-lab-cold.png` |

Hydration exception text (full capture in `shots.json`, `hyd-runs warm`):
`+ <Suspense name="/" fallback>` expected, `- <meta charset="utf-8">` found,
inside `LoadingBoundary name="/"` under `ConditionalLayout`. It fired on 10 of
62 captures, admin and member pages alike.

No admin API call returned 4xx/5xx during any page load. Hardcoded
`rgb(0,255,65)` was found only on Events (LIVE) and Participants (ADVANCED).

## 3. API steps

All as the super-admin with CSRF header; cohort passed explicitly.

| # | Call | Status / ms | Database truth |
|---|---|---|---|
| 1 | `POST /participants/import` — 60 rows: 53 existing people with a phone added, level downgraded to BEGINNER and consentToMatch:false; rows 54–55 bad emails (`not-an-email`, `alpha055@@desk.alpha.test`); rows 56–60 duplicates of people 1–5 with a different name and phone | 200 / 2134 | `{created:0, updated:53, unchanged:0, failed:2, errors:[{row:54,"Invalid email address"},{row:55,…}], dropped:0, finalRunExists:true}`. Still 60 participants; no name, level or consent changed; phones filled on 1–53; people 54–60 untouched. **Report sums to 55 of 60 rows** — the 5 duplicates are silently merged (last wins: alpha001's phone is the duplicate row's `+254711111001`). |
| 2a | `PATCH /participants/<id>/check-in {checkedIn:true}` × 40 (people 1–40), 5 in flight | 40 × 200, p50 501, max 729 | 40 rows with `checkedInAt`. |
| 2b | `POST /rematch {cohort}` (dry run) | 200 / 836 | Run unchanged (verified byte-equal). Preview: 10 teams, 8 frozen, 7 collapsed, 2 new, 20 no-shows dropped, 8 moves, 0 unassigned. |
| 2c | `POST /rematch {cohort, write:true}` | 200 / 122 | Final run now 10 teams of 4; the 20 absent people are on no team; nobody on two teams; all 40 present people seated; none over 4 or under 3. **7 submissions (Health 1–7) now point at teamIds that no longer exist** (finding 4). |
| 3a | `GET /participants/export` | 200 / 639, `text/csv`, attachment | 61 lines = header + 60 rows; blockedTeammates absent as documented. |
| 3b | `GET /submissions/export` | 200 / 89, `text/csv` | 16 lines = header + 15; the pitch cell is `'=SUM(A1:A9) formula pitch…` (quote-prefixed); a quote-aware parse found **0 cells starting with `= + - @`**. Pass. |
| 4a | `DELETE /runs/<A>` (draft) | 200 / 135 | Gone. Expected. |
| 4b | `DELETE /runs/<B>` (**FINAL**, 10 teams, 15 submissions) | **200 / 166** "Run deleted" | **Run gone and `impact_lab_submissions` went 15 → 0** (cascade). Expected a refusal. |
| 4c | `PATCH /runs/<C> {isFinal:true}` (no final existed after 4b) | 200 / 189 | C final. |
| 4d | `PATCH /runs/<D> {isFinal:true}` while C is final | **200 / 145**, `isFinal:true` | D final, **C silently demoted**. Expected a refusal. |
| 5 | `GET /admin`, `/admin/impact-lab`, `/dashboard` (member), `/dashboard/impact-lab` (member), 3 hits each | all 200: 1230/1125/2230, 431/441/427, 3056/729/784, 509/518/487 ms | Cold `/dashboard` 3.1 s (compile), everything else under 2.3 s. |

Final state: runs C (draft) and D (final, 15 teams), 40 checked in, 15
submissions re-created against D afterwards so the Results tab could be
captured with a full room.

## 4. Findings

### F1 — blocker: the final run can be deleted, and deleting it destroys every submission

Repro: `DELETE /api/admin/impact-lab/runs/<finalRunId>` (or click the trash icon
on the FINAL row of the Runs tab — no confirm dialog).
Observed: 200 `{"success":true,"message":"Run deleted"}`; 15 submissions gone;
every member's `/api/impact-lab/team` and `/submission` now says "no team";
the leaderboard, judges and results tabs lose their run.
Expected: 409 with a message ("This run is live on participant dashboards —
un-final it first"), and never a cascade of submissions from one click.
Where: `src/app/api/admin/impact-lab/runs/[id]/route.ts:1266-1294` (DELETE checks
only existence, not `isFinal` or `judgingClosedAt`); `prisma/schema.prisma`
`ImpactLabSubmission.run … onDelete: Cascade` (line ~1030);
`src/components/admin/impact-lab/RunsTab.tsx:231` (trash button rendered for
final runs, `remove()` at :77-86 has no confirm).

### F2 — major: marking a second run final silently swaps the live teams

Repro: with run C final, `PATCH /runs/<D> {isFinal:true}` (or the check icon on
any draft row).
Observed: 200, D is final, C is demoted in the same transaction. Every
submission keyed to C becomes `isStale`; members see D's teams. No warning,
no confirm.
Expected per scenario: refusal while another run is final (or at least a
409 unless `force`/an explicit un-final first, plus a UI confirm naming the
number of submissions that will detach).
Where: `src/app/api/admin/impact-lab/runs/[id]/route.ts:1201-1232`
(`updateMany … isFinal:false` on the others); `RunsTab.tsx:228` (`markFinal`
with no confirm).

### F3 — major: hydration mismatch exception on roughly one load in six, site-wide

Repro: load any admin tab or `/dashboard` repeatedly; 10 of 62 captures threw
`Hydration failed because the server rendered HTML didn't match the client`.
Observed: `+ <Suspense name="/" fallback>` vs `- <meta charset="utf-8">`
directly under `LoadingBoundary name="/"` in `ConditionalLayout`; React
regenerates the whole tree on the client (the dev "1 Issue" badge). Not data
dependent; occurred on teams, check-in, submissions, judges, results, cards,
runs and the member dashboard.
Expected: no hydration errors.
Where (believed): the root `src/app/loading.tsx` Suspense boundary vs. a
`<meta charset>` that Next streams into the body when the root segment
suspends — look at `src/app/layout.tsx` / `ConditionalLayout` and whether the
root loading boundary should exist at all for `/admin` and `/dashboard`
(both have their own `loading.tsx`).

### F4 — major: rematch dissolves teams and strands their submissions without saying so

Repro: 15 teams with submissions; check in 40 of 60 so the 7 Health teams fall
below `minTeamSize`; `POST /rematch {write:true}`.
Observed: 7 teams dissolved, 2 new ones formed, 8 people moved — correct —
but the 7 submissions written by those teams keep their old `teamId` and are
now reachable by nobody; the response warnings say only "7 team(s) fell
below the minimum size of 3 and were dissolved". The route's docstring says
the in-place update exists so submissions stay attached.
Expected: either carry a dissolved team's submission to the team its members
land on, or refuse/flag in the response and the UI ("7 submissions will be
detached") so the organiser can decide.
Where: `src/app/api/admin/impact-lab/rematch/route.ts:150-230` (no
`impactLabSubmission` lookup before writing); `src/lib/matching/rematch.ts`
collapse rule. On a real morning the rematch usually precedes submissions, which
is why this is major rather than blocker.

### F5 — minor: hardcoded terminal green (and cyan/amber) survive the clay conversion

Observed: Events tab LIVE badge and Participants ADVANCED pill render
`rgb(0,255,65)` (bright `#00ff41`) on a warm-clay admin.
Where: `src/components/admin/impact-lab/EventsTab.tsx:108` (`LIVE: "#00ff41"`,
also `#ffb000`, `#ff3333` at :110-111 used via inline `style` at :549);
`src/components/admin/impact-lab/ParticipantsTab.tsx:18-24` (`ADVANCED:
"#00ff41"`, `INTERMEDIATE: "#00d4ff"`, `TRACK_COLOR "#ffb000"`,
`TEAMMATES_COLOR "#00d4ff"`, inline at :630-642). Should use the `--green-primary`
/ `--amber` / `--cyan` tokens that `persona-pro` remaps.

### F6 — minor: Judges tab says "No final run published yet" when there is one

Repro: a final run with no scores yet; open Judges.
Observed: "No final run published yet — mark a run final to see judge
activity." The audit route returned `finalRunId` and `judges: []`.
Expected: "No judge has scored yet."
Where: `src/components/admin/impact-lab/JudgesTab.tsx:207-211` branches on
`data.judges.length === 0` instead of `data.finalRunId == null`.

### F7 — minor: "not the live event… participants aren't interacting with it anymore" on a LIVE event

Observed: the amber banner appears for `alpha-desk` on every tab, directly
above an Events table that shows it LIVE. `isActive` is "is this the default
admin cohort" (newest LIVE), so any second LIVE event (Nairobi plus Mombasa)
is described as dead.
Where: `src/app/api/admin/impact-lab/cohorts/route.ts:64`
(`isActive: cohort === activeCohort`); `ImpactLabDashboard.tsx:124-125,143-150`.
Base the banner on `status !== "LIVE"`.

### F8 — minor: the Cards tab is not visible at 1440 px

Observed: 12 tabs in an `overflow-x-auto` row; at 1440 px the row ends at
"Results" and Cards is only reachable by horizontal scroll. (Capture used
`--hide-scrollbars`; a real browser shows a thin bar, but there is no visual
hint that more tabs exist.)
Where: `src/components/admin/impact-lab/ImpactLabDashboard.tsx:154-168`
(`px-4` per tab, `whitespace-nowrap`). Tighter padding or a wrapping row.

### F9 — minor: duplicate React key on the member Impact Lab page

Observed: `Encountered two children with the same key, agri` on every load of
`/dashboard/impact-lab`.
Where: `src/app/dashboard/impact-lab/ImpactLabClient.tsx:366` and `:400` —
`<TeamReveal key={team.trackKey ?? ""}>` and `<TrackGuide key={team.trackKey ?? ""}>`
are siblings with the same key; prefix them.

### F10 — minor: the import report hides duplicate rows

Observed: 60 rows in, report `created 0 + updated 53 + unchanged 0 + failed 2 = 55`.
The 5 duplicate rows are deduped "last occurrence wins" with no count, and the
later row's phone overwrote the earlier row's for people 1–5 (the merge only
fills blanks against the DB, not within the file).
Where: `src/app/api/admin/impact-lab/participants/import/route.ts:175-185`.
Add a `duplicates` count and ideally report the row numbers.

### F11 — minor: member submission PUT rejects `null` for optional links

Observed: `PUT /api/impact-lab/submission` with `videoUrl: null` → 400 "Video
link: Invalid input: expected string, received null", while the GET for the
same row returns `videoUrl: null`. The form maps null to "" so the UI is fine;
the API contract is asymmetric and the harness's `fakeSubmission()` trips it.
Where: `src/lib/impact-lab/submission-schema.ts` `optionalUrl` (`z.string().optional()`
without `.nullable()`); `scripts/karibu/alpha/lib.mjs:254-256`.

### F12 — minor: Results tab opens with every team's scoring form expanded

Observed: with 15 submissions the page is 13,715 px; "Teams awaiting a score"
renders 15 full forms (six text boxes, Draft with Claude, five inputs, Save)
before "Publish results". Last API response at 8.3–12.2 s in dev.
Where: `src/components/admin/impact-lab/ResultsTab.tsx` awaiting-a-score
section (~:80 onward). Collapse by default or paginate.

### F13 — minor (dev latency): the Cards tab renders 15 PNGs on open

Observed: cold 15 s with all 15 cards blank; warm 10 of 15 drawn; last
response at 28 s on one capture. Each card is a server-rendered image.
Where: `src/components/admin/impact-lab/CardsTab.tsx:139-152`,
`src/app/api/admin/impact-lab/results/card/route.tsx`. Lazy-load below the
fold or render on demand.

### Not findings

- Check-in, rematch arithmetic, both CSV exports (row counts, formula
  escaping, no leak of blockedTeammates), deleting a draft run, and the
  member dashboard matching the API all behaved.
- Pages over 3 s warm in dev (Judges 5.1 s, Leaderboard 4.6 s, Results 8.9 s,
  Cards 4.4 s) were measured while three other scenarios loaded the same
  server; direct GETs of the same pages in step 5 were 0.4–2.3 s. Reported,
  not judged.

## 5. Verdict

**Not yet.** The desk reads well: 60 people, 15 teams and 15 submissions are
all legible, nothing overlaps, the imports and exports are honest about bad
rows and escape formulas, and the rematch does the right thing with 20
no-shows. But an organiser at this desk is one unguarded click from the
worst outcome of the day: the trash icon on the FINAL row deletes the live
teams and every submission with a 200 and no confirm (F1), and the check
icon on any draft silently replaces the live teams (F2). Until those two are
refused server-side and confirmed in the UI, a 60-person day cannot be run
from here safely. F3 (hydration exception on ~16 % of loads), F4 (submissions
stranded by a rematch) and F6/F7 (two screens that lie about the final run
and the live event) should follow; the rest is polish.
