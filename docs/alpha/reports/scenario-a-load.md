# Scenario A: the room (load) — report

Run 2026-12-12 against the local stack. Cohort `alpha-load`, 100 members
`alpha001..alpha100@load.alpha.test`, two tracks (`farm`, `health`).

## 1. Setup and environment

- App: Next.js dev server (Turbopack) on `http://localhost:3000`, local
  embedded Postgres. Nothing mocked; every call went through the HTTP API with
  the real session cookie and CSRF header.
- Scripts: `scripts/karibu/alpha/load/run.mjs` (steps 1–8, selectable by
  number; persists sessions and results under `%TEMP%\alpha-load\`),
  `scripts/karibu/alpha/load/baseline.mjs` (sequential latencies on an idle
  server), `scripts/karibu/alpha/load/shot.mjs` (headless Chrome, CDP, admin
  cookie injected, port 9341).
- Harness self-test `node scripts/karibu/alpha/smoke.mjs` passed before the run.
- Other testers were working against the same dev server and DB at the same
  time (cohorts `alpha-smoke`, `alpha-desk` existed before I started); their
  traffic inflates my absolute latencies by an unknown amount. Status codes
  and row counts are unaffected.
- Matching settings used: `desiredTeamSize 4, minTeamSize 3, maxTeamSize 4,
  partitionByTrack true, allowUnassignedParticipants true`. Every participant
  was given one interest equal to a track key so the room split 50/50.
- Password hashing is bcryptjs cost 12 (`src/app/api/signup/route.ts:68`,
  `src/auth.ts:61`); this matters for the sign-in timings below.
- Idle-server baseline (1 in flight, after the run): team GET p50 267 ms,
  submission GET p50 170 ms, profile GET p50 85 ms, sign-in p50 1,387 ms.
- Artefacts: `%TEMP%\alpha-load\results.json` (attempt 2),
  `results-attempt1.json`, `steps5-8-attempt1.log`, `steps6-8-attempt2.log`,
  `baseline.json`, `teamOf.json`, `shots.json`, three PNGs.

## 2. Step-by-step results

| Step | Calls | Statuses | p50 / p95 / max (ms) | Verdict |
|---|---|---|---|---|
| 1 Event | `ensureEvent` → POST `/api/admin/impact-lab/events` (org + event) + PATCH `status: LIVE`; GET events | 201, 200, 200 | ensureEvent 32,988 total (cold Turbopack compile); events GET 1,210 | Pass. `alpha-load` LIVE, tracks `farm,health`. |
| 2a Signups | POST `/api/signup` ×100, 20 in flight | 200 ×100 | 13,822 / 19,377 / 21,047 | Pass functionally; latency is finding 2. 100 `users` rows. |
| 2b Participants | POST `/api/admin/impact-lab/participants?cohort=alpha-load` ×100, 20 in flight | 201 ×100 | 5,961 / 8,911 / 9,159 | Pass. No 429 (route has no rate limit; see observation A). DB: 100 rows, 100 distinct emails. |
| 3a Sign-in | POST `/api/auth/callback/credentials` ×100, 25 in flight | 100 sessions, 0 failures | 18,452 / 19,907 / 22,408 | Pass functionally; latency is finding 2. |
| 3b Profile + team | GET `/api/impact-lab/profile` and `/team` per member, both at once, 25 members in flight | 200 ×100 / 200 ×100 | profile 4,129 / 4,666 / 4,936; team 4,132 / 4,647 / 4,689 | Pass. 100 × `registered: true`, 100 × `status: "pending"`. |
| 4 Match + save + final | POST `/match`; POST `/runs` with the returned `result`; PATCH `/runs/:id {isFinal:true}` | 200, 201, 200 | 1,481; 2,048; 1,854 | Pass with finding 4. 26 teams (22×4, 4×3), 13 per track, 0 unassigned, 0 warnings, avg 70.69. 100 consenting, 100 assigned. DB: 1 run, 1 final. Match result carried `table` 1..26; frozen run has 0 teams with `table`. |
| 5 Reveal | GET `/api/impact-lab/team` ×100, all 100 in flight; then ×25 at 5 in flight for comparison | 200 ×100; 200 ×25 | 5,575 / 5,674 / 5,683; at 5 in flight 392 / 1,622 / 1,656 | Pass. 100 × `revealed`, 26 distinct teams seen, every member's `table` is `null` (finding 4). Latency vs concurrency is finding 3. |
| 6 Submissions, attempt 1 | PUT `/api/impact-lab/submission` ×26 (creators, 25 in flight) then ×74 (editors, 25 in flight) with `fakeSubmission()` verbatim (`videoUrl: null, screenshotUrl: null`) | 400 ×26; 400 ×74 | 1,470 / 1,695 / 1,696; 2,747 / 3,356 / 3,489 | Fail: 0 rows written. Body: `Video link: Invalid input: expected string, received null`. Finding 1. |
| 6 Submissions, attempt 2 | Same, with null fields omitted (what the dashboard form does) | 200 ×26; 200 ×74 | create 3,732 / 4,075 / 4,085; edit 5,736 / 8,223 / 9,834 | Pass. DB: 26 rows, 26 distinct `(runId, teamId)`. For every team the stored revision belongs to a request that got 200, and `lastEditedByEmail` is the author of that revision (0 inconsistent, 0 lost). GET per team ×26: 200, p50 1,216, 0 GET/DB mismatches. |
| 7 Admin lists + export | GET `/submissions`, `/participants`, `/runs`, `/submissions/export` ×3 each; SSR of `/admin/impact-lab?tab=…` ×3 | 200 everywhere | submissions 162 / 179; participants 65 / 73; runs 50 / 56; export 66 / 81. Pages: participants 789, teams 650, submissions 786 (cold first load of participants: 6,713) | Pass. 26 submissions, `missing: 0`, `staleRunIds: 0`; 100 participants; 1 run (final); CSV 27 lines = header + 26, `text/csv`. |
| 8 Reveal burst | GET `/team` and `/submission` for all 100, shuffled, 200 requests at 50 in flight | 200 ×200 | all 3,057 / 3,836 / 4,013; team 2,911 / 3,736 / 3,891; submission 3,102 / 3,847 / 4,013; wall 12.5 s | Pass. 100 × `team: revealed`, 100 × `submission: open`. No non-200. |
| DB truth (end) | `impact_lab_participants`, `impact_lab_match_runs`, `impact_lab_submissions` for the cohort | — | — | 100 / 100 distinct emails; 1 run, 1 final; 26 / 26 distinct keys. No duplicates. |

5xx seen: none in 1,160 API calls. 429 seen: none.

## 3. Findings

### Finding 1 — minor (major for any non-browser client): the submission PUT refuses the shape its own GET returns

- Reproduction: as any team member,
  `PUT /api/impact-lab/submission?cohort=alpha-load` with the body from
  `fakeSubmission()` (`scripts/karibu/alpha/lib.mjs:243-258`), i.e. including
  `"videoUrl": null, "screenshotUrl": null`.
- Observed: `400 {"success":false,"error":"Video link: Invalid input: expected string, received null","field":"videoUrl"}` for 100 of 100 requests (26 creates, 74 edits). Zero rows written.
- Expected: 200. `GET /api/impact-lab/submission` returns `videoUrl: null` /
  `screenshotUrl: null` / `demoUrl: null` / `slidesUrl: null` for empty links
  (`src/app/api/impact-lab/submission/route.ts:109-126`), and the exported
  request type `SubmissionInput` declares those fields `string | null`
  (`src/lib/impact-lab/submission-schema.ts:184-197`). A client that loads the
  submission and PUTs it back unchanged is rejected.
- Responsible: `src/lib/impact-lab/submission-schema.ts:49-55` (`optionalUrl` is
  `z.string().max(1000).optional()` — accepts `undefined`, not `null`) and the
  same for `optionalUrlAsEmpty` at `:130-137`. The type at `:184-197` promises
  `null` is valid input; the schema disagrees.
- Why it is not a blocker for Saturday: the dashboard form coerces `null` to
  `""` before sending (`src/app/dashboard/impact-lab/SubmitProject.tsx:85-88`),
  so browser users never hit it. The 400 is honest, so it is not a "status that
  lies". It does mean the scenario harness cannot run unmodified, and any script
  or future client that round-trips the GET will fail every save.
- Attempt 2 (nulls omitted) passed cleanly: last write wins, author and content
  agree, 26 rows.

### Finding 2 — major (on this server; likely minor on Vercel): sign-in and signup are CPU-bound and queue for ~20 s under room load

- Reproduction: step 2a (100 × `POST /api/signup`, 20 in flight) and step 3a
  (100 × `POST /api/auth/callback/credentials`, 25 in flight).
- Observed: signup p50 13.8 s, p95 19.4 s, max 21.0 s; sign-in p50 18.5 s,
  p95 19.9 s, max 22.4 s. All succeeded. Sequential sign-in on the idle server
  is 1.39 s (n=3), sequential profile GET is 85 ms, so the cost is the
  password check, not the DB.
- Expected: a sign-in that completes before the user reloads the page.
  Browsers and people retry at 10–20 s; on a single-process server each retry
  adds another bcrypt to the same queue.
- Responsible: bcryptjs (pure JS, runs on the Node event loop) at cost 12 —
  `src/auth.ts:61` (`bcrypt.compare`) and `src/app/api/signup/route.ts:68`
  (`bcrypt.hash(password, 12)`). ~1 s of CPU per attempt serialises 25 in-flight
  sign-ins into a ~20 s wait and starves every other request on the same
  process (the step-3b GETs ran after sign-in completed, so they are not
  included in that figure).
- Caveat: Vercel runs each invocation in its own function, so in production
  the 1.4 s per sign-in stays but the queueing largely disappears. On any
  single-box deployment (or this dev server used for a demo) it is a real
  room-day risk.

### Finding 3 — minor: latency grows linearly with in-flight requests (not with participant count)

- Reproduction: step 5 (`GET /api/impact-lab/team`, 100 in flight) vs the
  same call at 5 in flight vs `baseline.mjs` at 1 in flight.
- Observed: p50 267 ms (1 in flight) → 392 ms (5) → 4,132 ms (25, step 3b)
  → 5,575 ms (100). Profile GET: 85 ms → 4,129 ms at 25. The dev server
  sustains roughly 18–25 requests/s regardless of route; everything returned
  200 and nothing timed out.
- Participant-count check: with 100 people, a final run of 26 teams and 26
  submissions in place, step 8 (50 in flight, 200 requests) had p50 3.1 s and
  the pre-match step 3b (25 in flight) had p50 4.1 s. The DB-side queries
  (`findFirst` on the run, `findMany` on ≤4 live rows, snapshot parse in
  `src/app/api/impact-lab/team/route.ts:81-145`) do not show growth at this
  size. I did not test 500.
- Responsible: no single line — this is the single-process Turbopack dev
  server, plus finding 2's CPU usage when sign-ins overlap. Report it, judge
  errors (none), and re-measure on the production host.

### Finding 4 — minor: table numbers the engine assigns are silently dropped when the run is saved

- Reproduction: `POST /api/admin/impact-lab/match` → every team in
  `data.result.teams` has `table: 1..26`. `POST /api/admin/impact-lab/runs`
  with `{ cohort, name, settings, result }` (the same payload the Matching tab
  sends, `src/components/admin/impact-lab/MatchingTab.tsx:209`) → 201. Then
  `select count(*) from jsonb_array_elements(result->'teams') t where t ? 'table'`
  on `impact_lab_match_runs` → 0. Every member's `GET /api/impact-lab/team`
  returns `team.table: null` (100/100 in `teamOf.json`); the Teams tab shows
  no table numbers.
- Expected: the frozen run keeps `table` (the engine sets it at
  `src/lib/matching/index.ts:62-63` precisely so the venue has table numbers).
- Responsible: `src/app/api/admin/impact-lab/runs/route.ts:38-47` —
  `teamSchema` lists `id, name, memberIds, locked, score, trackKey` only; Zod
  strips unknown keys, so `table` (and any `leaderId`) never reach
  `result = validation.data.result` at `:208`. Workaround exists: the Run
  detail "Number tables" button (`src/components/admin/impact-lab/RunDetail.tsx:146`,
  `runs/[id]/route.ts:427`) re-numbers after the fact, but an organiser who
  trusts the Matching tab's numbers will announce tables that members cannot
  see.

### Finding 5 — minor: a LIVE event is labelled "not the live event" whenever a newer LIVE event exists

- Reproduction: with `alpha-load` LIVE and another LIVE event created later
  (`alpha-desk`, by another tester), open
  `/admin/impact-lab?tab=participants&cohort=alpha-load`.
- Observed (all three screenshots): red banner "Viewing alpha-load — not the
  live event. Admin actions here still write to this cohort; participants
  aren't interacting with it anymore." and the event selector reads
  "alpha-load — 100 participants · archive · 1 run · final". The event's status
  is LIVE and 100 participants were interacting with it at that moment.
- Expected: no archive warning for a LIVE event; the banner should key on
  `status`, not on "is this the admin default".
- Responsible: `src/app/api/admin/impact-lab/cohorts/route.ts:64`
  (`isActive: cohort === activeCohort`, where `activeCohort` is
  `defaultAdminCohort()` = the first LIVE event in newest-first order,
  `src/lib/impact-lab/event-store.ts:226-231`) and
  `src/components/admin/impact-lab/ImpactLabDashboard.tsx:148` which renders
  the banner from `!selectedSummary.isActive`. The shared facts say several
  LIVE events will coexist (Nairobi/Mombasa, or four alpha cohorts), so this
  will show on real event days.

### Finding 6 — minor (low confidence on cause): hydration error on the Submissions tab

- Reproduction: headless Chrome, admin cookie,
  `GET /admin/impact-lab?tab=submissions&cohort=alpha-load`. Reproduced 2 of 2
  loads on this tab; 0 of 2 on the Participants and Teams tabs.
- Observed: `Runtime.exceptionThrown` "Hydration failed because the server
  rendered HTML didn't match the client", diff at the root layout's
  `<LoadingBoundary name="/">`: client expected `<Suspense name="/">`, server
  emitted `<meta charset="utf-8">`. The Next dev overlay shows "1 Issue". React
  regenerates the tree so the tab still renders correctly (26/26 teams
  submitted, every row present).
- Expected: no hydration error.
- Responsible: the mismatch is at the root layout boundary
  (`src/app/layout.tsx` / `src/app/admin/layout.tsx`), not inside the tab; it
  is probably the streaming/`<meta charset>` hoisting dev-mode quirk rather
  than Impact Lab code, but I could not pin a line. Worth a check in a
  production build before calling it noise.

### Observations (not findings)

- A. The admin participant POST route has no rate limit
  (`src/app/api/admin/impact-lab/participants/route.ts:24-81`); the 30/min
  ADMIN preset is applied only on `/match` (`match/route.ts:26`). 100 adds at
  20 in flight returned 100 × 201 and no 429, so the import question in the
  brief did not arise. The CSV import route
  (`participants/import/route.ts:127-141`, its own 6/min per-user limit, one
  transaction) is clearly the intended bulk path.
- B. Cold-start costs on the dev server: step 1 took 33 s end to end and the
  first Participants page SSR took 6.7 s; warm, the same page is 0.8 s and the
  admin JSON lists are 50–180 ms with 100 people and 26 submissions.
- C. The Submissions tab's Track column is empty because the default
  requirements profile does not require `track` and the harness sends `""`.
  Correct behaviour, just visible in the screenshot.
- D. Signup response for an existing account is 200 with an "already" message
  (harness relies on it); not exercised here since all 100 were new.

## 4. Screenshots (`C:\Users\surfice\AppData\Local\Temp\alpha-load\`)

- `admin-participants.png` — Participants tab with 100 rows (capped at
  6,000 px tall; the list continues below), "100 participants · 100
  consenting", the misleading "not the live event" banner (finding 5).
- `admin-teams.png` — Teams tab: "26 teams · 100 assigned · 0 unassigned",
  13 Farming + 13 Health cards, sizes 4/4 and 3/4, "Nobody is unassigned", no
  table numbers anywhere (finding 4), same banner.
- `admin-submissions.png` — Submissions tab: "26 / 26 teams submitted", every
  row with repo/demo/slides links, last editor email and timestamp, empty
  deadline field, Next dev overlay "1 Issue" from the hydration error
  (finding 6), same banner.

## 5. Verdict

Would I let 100 real people use this on a Saturday? Yes, on the production
host, with two things done first.

What held: 1,160 API calls, zero 5xx, zero 429, zero duplicate rows (100/100
participants, 1/1 final run, 26/26 submissions), zero lost edits under 74
concurrent edits to 26 rows, every status code matched what the route's code
promises, and the admin lists stay fast (50–180 ms) with a full room. The
matching produced 26 valid teams with nobody left out. The one hard failure
(finding 1) was an honest 400 that the real form never triggers.

What worries me: on a single-process server the sign-in burst (finding 2) is
the thing that would actually hurt — 20-second logins at the door, with people
retrying into the same queue. On Vercel that queueing mostly goes away, but
nobody has measured it there yet, and the 1.4 s per bcrypt is real either way.
Before the day: (1) confirm sign-in p95 under 25 concurrent on the production
URL, or stagger check-in; (2) tell the organiser to press "Number tables" after
finalising, because the Matching tab's table numbers do not survive the save
(finding 4); and (3) expect the red "not the live event" banner on any cohort
that is not the newest LIVE one (finding 5) so nobody panics. Findings 1 and 6
can wait for the next release.
