# Scenario C — the clock (submission window and immutability)

Run 2026-12-12 against the local stack (dev server on :3000, embedded Postgres)
through the real HTTP API and headless Chrome. Cohort `alpha-window`, 8 members
`alpha001..008@window.alpha.test`, one track (`farm` / Farming), two teams of 4.
Nothing was mocked; no other cohort was touched.

Scripts: `scripts/karibu/alpha/window/scenario-c.mjs` (full run; `START=6`
resumes from step 6) and `scripts/karibu/alpha/window/shot.mjs` (CDP
screenshot with cookie injection). Raw logs: `%TEMP%/alpha-window/`
(`console-run1.txt`, `console-run2.txt`, `log-run1.jsonl`, `log-run2.jsonl`,
`snapshot-1.json`, `snapshot-2.json`, `summary.json`, PNGs).

**Verdict in one line:** the clock holds everywhere it is checked, and the
published snapshot is byte-for-byte frozen — but a published run's deadline can
be reopened through the ordinary run PATCH, and the member submission PUT then
accepts a write on a published run (Finding 1, major).

## 1. Setup

| Item | Value |
|---|---|
| Event | `alpha-window`, "Alpha window event", status LIVE, tracks `[{key:"farm",label:"Farming"}]` (created via `POST /api/admin/impact-lab/events`, moved LIVE via PATCH) |
| Members | 8 via `POST /api/signup`, then `POST /api/admin/impact-lab/participants?cohort=alpha-window` x8 (4 in flight) |
| Match | `POST /api/admin/impact-lab/match` `{cohort, settings:{minTeamSize:4,maxTeamSize:4}}` → 2 teams, 0 unassigned |
| Final run | `POST /api/admin/impact-lab/runs` (201) then `PATCH /api/admin/impact-lab/runs/<id>` `{isFinal:true}` → **run id `cmxk8b7m400gcu0vkzcahgmcx`** |
| Teams | `team-1` "Farming 1" (alpha001, 002, 003, 005), `team-2` "Farming 2" (alpha004, 006, 007, 008) |
| Member A / A2 / B | alpha001 (team-1), alpha002 (team-1), alpha004 (team-2) |
| Submission row | `cmxk8ksa800kau0vkugb11mb5` (team-1) |
| Deadline route | **Exists**: `PATCH /api/admin/impact-lab/runs/<id>` accepts `submissionsCloseAt` (ISO 8601 with offset, or `null`). No SQL was needed to set the deadline. |

The whole scenario ran twice: run 1 executed steps 1–5 cleanly and then had
publish refused at step 6 because my request omitted `confirmPodium: true`
(the server's 409 explained exactly that — see step 6). Run 2 resumed from
step 6 on the same run id with the flag. Step-6-and-later rows below are from
run 2; the step 1–5 rows are from run 1. The run-1 step-6 rows are not used
(they ran against an unpublished run and are void).

Harness notes (not app findings): `fakeSubmission()` in `lib.mjs` sends
`videoUrl: null` / `screenshotUrl: null`, which the API refuses (see Finding
4), so the script sends `""`. `pg` returns `timestamp(3)` columns in local
time (-3 h); the script reads them as `::text`. After every headless-Chrome
session the next admin request hit `ECONNRESET` once on the dev server
(keep-alive socket closed); the script retries transport errors once. The
dev server's first render of the dashboard took >60 s (Turbopack cold
compile) and timed out the first screenshot attempt.

## 2. Step-by-step results

Times are UTC from the script's clock (DB `now()` agreed within 4 ms).

| Step | Time | Call | Status / body | Verdict |
|---|---|---|---|---|
| 1 | 09:52:19 | `GET /api/admin/impact-lab/events` | 200, `alpha-window: LIVE` | PASS |
| 1 | 09:52:27 | signup x8, add participants x8 | 200/409 (idempotent), max 1.9 s | PASS |
| 1 | 09:52:31 | `POST match`, final run reused | 200; 2 teams of 4, 0 unassigned | PASS |
| 2 | 09:52:36 | `GET /api/impact-lab/submission?cohort=alpha-window` (member A) | 200 `status:"open"`, `closeAt:null` | PASS |
| 2 | 09:52:37 | `PUT submission` rev0 (create) | 200 | PASS |
| 2 | 09:52:38 | `PUT` rev1 → `GET` | 200; GET `status:"open"`, `projectName:"Farming 1 project 1"` | PASS |
| 2 | 09:52:39 | `PUT` rev2 → `GET` | 200; GET reflects rev2 | PASS |
| 2 | 09:53:33 | Screenshot `01-open-state` | form visible, Save button, "Last saved by Alpha Tester 001" | PASS (console error: duplicate React key `farm` — Finding 5) |
| 3 | 09:53:36 | `PATCH runs/<id>` `{submissionsCloseAt:"2026-12-12T09:55:03.397Z"}` | 200, stored exactly | PASS |
| 3 | 09:53:36 | `PATCH runs/<id>` `{submissionsCloseAt:"2026-12-12T23:59:00"}` (no offset) | 400 "Validation failed" | PASS (refused as documented; message generic — Finding 6) |
| 3 | 09:53:36 | `GET submission` | 200 `status:"open"`, `closeAt` = stored, `serverNow` present | PASS |
| 4 | 09:53:36 (T-87 s) | `PUT` rev3 / `GET` | 200 / 200 `open` (GET took **13.3 s**, once) | PASS |
| 4 | 09:54:05 (T-58 s) | `PUT` rev4 / `GET` | 200 / 200 `open` | PASS |
| 4 | 09:54:21 (T-42 s) | `PUT` rev5 / `GET` | 200 / 200 `open` | PASS |
| 4 | 09:54:38 (T-27 s) | `PUT` rev6 / `GET` | 200 / 200 `open` | PASS |
| 4 | 09:54:53 (T-10 s) | `PUT` rev7 / `GET` | 200 / 200 `open`, serverLeft 9880 ms | PASS |
| 4 | 09:55:04.246 (T+0.85 s) | `PUT` rev99 | **403** `{"error":"Submissions are closed. Speak to an organiser if you need help.","code":"SUBMISSIONS_CLOSED"}` | PASS |
| 4 | 09:55:04.473 | `GET submission` (A) | 200 `status:"closed"`, `submission.projectName:"Farming 1 project 7"` (last accepted edit), `closeAt` unchanged | PASS |
| 4 | 09:55:04.582 | `GET submission` (B, no submission) | 200 `status:"closed"` | PASS |
| 4 | 09:55:16 | Screenshot `02-closed-state` | captured the site intro splash, not the dashboard (see §4) | NOT CAPTURED |
| 5 | 09:55:18 | `PATCH runs/<id>` `{submissionsCloseAt: +10 min}` | 200 | PASS |
| 5 | 09:55:18 | `GET submission` | 200 `status:"open"` | PASS |
| 5 | 09:55:19 | `PUT` rev10 by teammate A2 | 200, `lastEditedByName:"Alpha Tester 002"` | PASS |
| 5 | 09:55:20 | `PATCH runs/<id>` `{submissionsCloseAt:null}` → `GET` | 200 `null`; GET `open`, `closeAt:null` | PASS |
| 6 | 10:00:52 | `PATCH runs/<id>` deadline = now-60 s → `GET` | 200; GET `status:"closed"` | PASS |
| 6 | 10:00:52 | `POST /api/admin/impact-lab/judging?cohort=alpha-window` `{teamId:"team-1",scores:{impact:4,demo:4,claude:5,clarity:3,presentation:4},feedback}` (admin, default rubric, no rubric row needed) | 200 `total 76.3/100`; 1 row in `impact_lab_scores` | PASS |
| 6 | 10:00:53 | `PATCH runs/<id>` `{closeJudging:true}` | 200, `judgingClosedAt` set | PASS |
| 6 | 10:00:53 | `POST judging` again | 409 "Judging is closed — results have been published." | PASS on status; message wrong (Finding 3) |
| 6 | 10:00:53 | `POST results/publish` `{dryRun:true, announcedTeamIds:["team-1"]}` | 200 `ready:false`, issues `[UNDER_JUDGED block, ack acknowledgeUnderJudged]` | PASS |
| 6 | 10:00:53 | `POST results/publish` without `confirm` | 400 "Type PUBLISH to confirm." | PASS |
| 6 | 10:00:53 | `POST results/publish` with `confirm:"PUBLISH"`, `acknowledgeUnderJudged:true`, no `confirmPodium` | 409 "This looks like one winner per track, not an overall podium: … resend with confirmPodium: true …" | PASS (clear, actionable) |
| 6 | 10:00:54 | `POST results/publish` `{cohort, announcedTeamIds:["team-1"], confirm:"PUBLISH", confirmPodium:true, acknowledgeUnderJudged:true}` | **200** `{publishedAt:"2026-12-12T10:00:53.649Z", recipients:4, unranked:0}` | PASS |
| 6 | 10:00:54 | same POST again | 409 "Results have already been published for this run." | PASS |
| 6 | 10:00:54 | SQL read `resultsSnapshot::text` | 612 bytes (`snapshot-1.json`); `resultsPublishedAt = judgingClosedAt = 10:00:53.649`; `submissionsCloseAt = 09:59:52.382` | captured |
| 6a | 10:00:54 | `PUT submission` (deadline in past) | 403 "Submissions are closed…" | PASS |
| 6b | 10:00:54 | `PATCH runs/<id>` `{submissionsCloseAt: +10 min}` **on the published run** | **200**, deadline moved | FINDING 1 |
| 6b | 10:00:54 | `GET submission` | 200 **`status:"open"`**, `closeAt` = 10:10:54 | FINDING 1 |
| 6b | 10:00:54 | `PUT submission` rev21 (member A) | **200** — live row now `projectName:"Farming 1 project 21"`, `updatedAt 10:00:54.831` | **FAIL** (scenario: must be refused even if reopened) — FINDING 1 |
| 6c | 10:00:55 | `POST judging` (change score) | 409 "Judging is closed — results have been published." | PASS |
| 6c | 10:00:55 | `DELETE judging?runId&judgeId` | 409 same | PASS |
| 6c | 10:00:55 | `PATCH /api/admin/impact-lab/submissions/<id>` `{status:"APPROVED"}` | 200 (review status only; route never edits content) | OK (no content route exists for admins) |
| 6c | 10:00:55 | `PATCH runs/<id>` `{closeJudging:false}` | 409 "Results are already published for this run; judging cannot be reopened." | PASS |
| 6c | 10:00:55 | SQL: set the live score row to all-1s (API refuses, so this proves storage vs recompute) | — | — |
| 6c | 10:00:55 | SQL re-read `resultsSnapshot::text` → `cmp snapshot-1.json snapshot-2.json` | **byte-identical, 612 bytes**; `resultsPublishedAt`/`judgingClosedAt` unchanged | PASS |
| 6c | 10:00:55 | `GET /api/impact-lab/results?cohort=alpha-window` (member) | 200 `published:true`, served from snapshot (`projectName:"Farming 1 project 21"` — the name at publish time) | PASS |
| 6c | 10:00:55 | `GET /api/admin/impact-lab/results/publish?cohort=` / `…/results/correct?cohort=` | 200 / 200 (`correct` GET shows current snapshot; POST not exercised — it is the documented door that rewrites the snapshot) | PASS |
| 6 | 10:01:14 | Screenshot `03-published-state` | results view; **no form, 0 editable inputs** although the API said `open` and accepted a PUT 20 s earlier | UI safe, API not (Finding 1) |
| 7 | 10:01:17 | `PATCH /api/admin/impact-lab/events` `{cohort, status:"CLOSED"}` | 200 | PASS |
| 7 | 10:01:17 | `PUT profile`, `POST roster`, `DELETE roster`, `PUT submission`, `POST team/track`, `POST team/leader` (members) | all **403** "This event has closed. Your team and submission are kept as a record and can no longer be changed." | PASS |
| 7 | 10:01:18 | `GET profile`, `GET team`, `GET submission`, `GET results` | 200, 200 (`revealed`), 200 (**`status:"open"`** — Finding 2), 200 | GETs work; one status lies |
| 7 | 10:01:38 | Screenshot `04-event-closed` | results view, no form; heading falls back to "Impact Lab Hackathon"; invite banner for another tester's LIVE event | PASS |
| 8 | 10:01:40 | event → LIVE; `PATCH runs/<id>` deadline = `10:01:45.000Z` | 200 / 200 | setup |
| 8 | 10:01:43–46 | 18 sequential `PUT`s from T-1449 ms to T+1085 ms | probes completing before T: 8 × **200**; probe sent T-2 ms completing T+91 ms: **403**; every probe sent at/after T: **403** (9) | PASS — closed at the deadline instant, inclusive |
| 8 | 10:01:46 | `GET submission` | `status:"closed"`; event returned to CLOSED | PASS |

Latency notes (dev server, Turbopack): typical member calls 70–700 ms. Outliers:
one `GET submission` at 13.3 s and one admin submission PATCH at 8.5 s, both
immediately after a headless-Chrome page load (dev compile), and the cold
first `add participants` at 22.9 s max in run 1. Nothing grew with load.

## 3. Findings

### Finding 1 — major: a published run's deadline can be reopened and the member PUT then writes to a published submission

Reproduction (admin = seeded super-admin, member A on team-1, run published):

1. `PATCH /api/admin/impact-lab/runs/cmxk8b7m400gcu0vkzcahgmcx` body
   `{"submissionsCloseAt":"2026-12-12T10:10:54.467Z"}` → **200** (run has
   `resultsPublishedAt` set).
2. `GET /api/impact-lab/submission?cohort=alpha-window` as member A → 200
   `{"status":"open", "closeAt":"2026-12-12T10:10:54.467Z", …}`.
3. `PUT /api/impact-lab/submission?cohort=alpha-window` as member A with a
   valid body (`projectName:"Farming 1 project 21"`) → **200**; the
   `impact_lab_submissions` row changed (`updatedAt 10:00:54.831`,
   `lastEditedByEmail alpha001@…`).

Observed: 200 / open / 200. Expected (scenario step 6, and the schema's own
comment on `resultsPublishedAt`: "Non-null means the result is immutable"):
the PATCH should refuse to move `submissionsCloseAt` on a published run, or
the PUT should refuse regardless of the deadline — ideally both.

Impact: the `resultsSnapshot` did not move (good), but the live submission
row did. Everything that reads live rows after publish now disagrees with the
announced result: the admin Submissions tab and CSV export, the
`results/correct` route (its `buildResultsInputFromRun` reads live
submissions, so a later correction would carry the post-publish edit into a
new snapshot), and the public showcase/event pages that render submission
content. A team can also rewrite its project description after judging — the
exact "edited a full day after being judged" case the publish route's
docstring cites.

Believed responsible:
- `src/app/api/impact-lab/submission/route.ts:197-221` — PUT checks
  `guardClosedCohort` and `submissionWindow(closeAt)` only; the run is loaded
  with `select: { id, result, submissionsCloseAt }` (line 61-65) and
  `resultsPublishedAt` is never consulted.
- `src/app/api/admin/impact-lab/runs/[id]/route.ts:1183-1188` and
  `1246-1256` — the generic name/notes/`submissionsCloseAt` branch has no
  published guard, while sibling branches do (`move`/`addTeam` pass
  `existing.resultsPublishedAt !== null`, `closeJudging` refuses at 743-749).
- Contrast: `src/app/api/admin/impact-lab/results/correct/route.ts:420-434`
  deliberately never touches `submissionsCloseAt`, which suggests the
  intended invariant is "published ⇒ deadline fixed".

### Finding 2 — minor: `GET /api/impact-lab/submission` reports `status:"open"` when every write is refused

Reproduction: event `alpha-window` CLOSED (step 7), run deadline in the
future. `GET /api/impact-lab/submission?cohort=alpha-window` → 200
`{"status":"open"}`; `PUT` same path → 403 "This event has closed…". The same
mismatch appears on a published run with a reopened deadline (Finding 1b:
`open` while the record is supposedly frozen).

Expected: the status field is what the countdown and `SubmitProject` key
their read-only state on (`DeadlineCountdown.tsx:103`,
`SubmitProject.tsx:283`); it should say `closed` whenever a PUT would be
refused for a non-validation reason. Today the UI happens to hide the form
on CLOSED/published events through a different path (`cohortActive` /
results view), so the screens were right while the API lied.

Believed responsible: `src/app/api/impact-lab/submission/route.ts:149-162`
— `status: submissionWindow(context.closeAt, new Date())` ignores event
status and `resultsPublishedAt`.

### Finding 3 — minor: judging refusal says "results have been published" when they have not

Reproduction: unpublished run; `PATCH runs/<id>` `{closeJudging:true}` → 200;
then `POST /api/admin/impact-lab/judging?cohort=alpha-window` with a valid
score → 409 `{"error":"Judging is closed — results have been published.",
"code":"JUDGING_CLOSED"}`. Results were not published (`resultsPublishedAt`
null at 10:00:53.1; publish happened at 10:00:53.649).

Expected: "Judging is closed." (the schema comment for `judgingClosedAt`
says it is set by mark-final, but `closeJudging` is an independent switch
and the UI exposes it, so the message is wrong whenever an organiser closes
judging before publishing — which is the normal order).

Believed responsible: `src/app/api/admin/impact-lab/judging/route.ts:404-411`
and `519-526` (DELETE).

### Finding 4 — minor: optional link fields refuse JSON `null`

Reproduction: `PUT /api/impact-lab/submission?cohort=alpha-window` with the
harness's "plausible" body (`videoUrl: null, screenshotUrl: null`, every
other field valid) → 400 `{"error":"Video link: Invalid input: expected
string, received null","field":"videoUrl"}`.

Observed vs expected: the field is optional and the web form sends `""`, so
the browser never hits this; but any other client (CSV import tooling, a
mobile client, the alpha harness) that encodes "no video" as `null` is
refused. The error message is at least specific. Either accept `null` as
"not provided" or document the string-only contract where `fakeSubmission`
lives (`scripts/karibu/alpha/lib.mjs:243-258` sends `null`).

Believed responsible: `src/lib/impact-lab/submission-schema.ts:148` —
`buildSubmissionSchema` builds optional link fields from a string sanitiser
with no `.nullable()`.

### Finding 5 — minor: React duplicate-key console error on the member dashboard

Reproduction: open `/dashboard/impact-lab?cohort=alpha-window` as member A in
the open state (screenshot 01) or published state (03). Console:
`Encountered two children with the same key, "farm". Keys should be unique…`.
The event row has exactly one track (`[{key:"farm",…}]`, verified in SQL), so
a component renders two children keyed `farm`. Candidates that key children
on `track.key`: `src/app/dashboard/impact-lab/TrackRadioGroup.tsx:36`,
`TrackGuide.tsx:89`, `SubmitProject.tsx:371`. I did not pin the exact site
(the one-track event makes `tracks` itself innocent; the duplicate must be
in a list that merges tracks with something else). Harmless today; React
documents the behaviour as unsupported.

### Finding 6 — minor: deadline validation error is not human-readable

Reproduction: `PATCH /api/admin/impact-lab/runs/<id>`
`{"submissionsCloseAt":"2026-12-12T23:59:00"}` (what a bare
`<input type="datetime-local">` produces) → 400 `{"error":"Validation failed",
"details":[…zod issues…]}`. The refusal is correct and well-commented in code
(`runs/[id]/route.ts:1006-1013`), but an organiser who hand-types a deadline
gets "Validation failed" with no hint that the timezone offset is missing.

Believed responsible: `src/app/api/admin/impact-lab/runs/[id]/route.ts`
PATCH validation response (~line 1100: `error: "Validation failed", details`).

### Observations (not findings)

- No 5xx anywhere across 2 runs (~130 calls); no 429s.
- Scenario "finding one" (no route for the deadline) does **not** apply:
  the run PATCH exposes `submissionsCloseAt`, validates offsets, accepts
  `null`, and audits the change.
- Publish refusals are exemplary: dry run returns the readiness report with
  the acknowledgement key per block; PUBLISH confirmation; the
  podium-vs-track-winner 409 names the team and both ways out.
- Published-state cards (`03`): the "YOUR TEAM" and podium `<img>` cards
  were blank rectangles at capture time (`ResultsView.tsx:139,178` load
  them from an image URL; dev render had not completed). Not confirmed as a
  bug; worth a look in Scenario D's desk pass.
- `04`: with the event CLOSED the heading falls back to "Impact Lab
  Hackathon" instead of the event name, and the invite banner advertises
  another tester's LIVE event (`alpha-teams`) — expected cross-cohort
  behaviour locally, but on production that banner is what a member of a
  closed event sees first.
- Boundary semantics: `src/lib/impact-lab/submission-state.ts:37` uses
  `now >= closeAt`, matching the documented inclusive boundary; the probe
  confirmed 200 for every request that completed before T and 403 for the
  first request whose server-side instant fell at/after T (sent T-2 ms,
  answered T+91 ms).

## 4. Screenshots (`%TEMP%\alpha-window\`)

- `01-open-state.png` — member A, deadline unset: full submission form with
  rev-2 content, enabled inputs, "Save submission" button, "Last saved by
  Alpha Tester 001"; sidebar shows the rubric ("Judged on"). Console: one
  duplicate-key error (Finding 5).
- `02-closed-state.png` — **not a valid capture**: the page loaded the site
  intro splash ("Claude Community Kenya" map) instead of the dashboard;
  `?intro=off` was added to the helper afterwards. By the time the helper
  was fixed, `alpha-window` had been published (its dashboard now renders
  the results view, not the closed form), and an attempt to capture the
  pure deadline-closed UI on a sibling cohort was not permitted in this
  session. The API side of this state is fully evidenced in step 4
  (403 + `status:"closed"` + saved content returned); the UI's closed
  rendering is read-only inputs, "Submissions are closed." and no Save
  button per `SubmitProject.tsx:283,329,339,364,393,499` — unverified by
  screenshot here.
- `03-published-state.png` — member A after publish (deadline reopened by
  the admin 20 s earlier, API `status:"open"`): results view, "1st of 1
  overall", scores, judge's note; **no submission form and 0 editable
  inputs** (probe), so the UI did not offer the edit the API accepted.
- `04-event-closed.png` — member A with the event CLOSED: results view,
  no form, generic heading, invite banner for `alpha-teams`.

## 5. Verdict

**Does the clock hold?** Yes, for the deadline itself: `submissionsCloseAt`
is set through a real route with offset validation; edits succeed up to the
last poll at T-10 s, the first write at/after T is refused with a clear 403
and `code:"SUBMISSIONS_CLOSED"`; the GET flips to `closed` and still returns
the last saved content; reopening (future or `null`) restores edits for any
teammate; the boundary is inclusive in code and in practice. Event CLOSED
refuses every member write (profile, roster add/drop, submission, track,
leader) with one clear message and leaves every GET working.

**Is a published result truly frozen?** The snapshot is: after a member
edit, an admin status change and a direct score mutation, `resultsSnapshot`
was byte-identical (612 bytes) and `resultsPublishedAt`/`judgingClosedAt`
did not move; scoring, score deletion, judging reopen and re-publish are all
refused. The *record around it* is not: an organiser can move the deadline
on a published run (200) and a member can then overwrite the live
submission (200). That contradicts the scenario's "refused even if the
deadline were reopened" and the schema's "Non-null means the result is
immutable", so this is **not a clean pass** — one major finding (1), plus
five minor ones (2–6).
