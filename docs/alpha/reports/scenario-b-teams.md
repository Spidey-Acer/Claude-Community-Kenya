# Scenario B — the night (team edits): alpha report

Run 2026-12-12 against the local stack (dev server on :3000, embedded
Postgres), through the real HTTP API and headless Chrome. Cohort
`alpha-teams`, 16 matched people + 2 late registrants, one track, matching
settings min 4 / max 4. Nothing mocked. Other scenario cohorts (`alpha-load`
100 people, `alpha-window`, `alpha-desk`) were active on the same dev server
during the run — relevant to finding 1.

Scripts: `scripts/karibu/alpha/teams/` — `common.mjs` (logging + the three-angle
`verifyTruth`), `01-setup.mjs`, `02-night.mjs` (steps 2–6), `02b-checked-in.mjs`
(6f re-run), `03-after-submission.mjs` (step 7), `shot.mjs` + `04-shots.mjs`
(step 8), `db-peek.mjs` (read-only context). Per-call logs with full bodies:
`%TEMP%\alpha-teams\log-*.json`; screenshots `%TEMP%\alpha-teams\*.png`.

**Headline:** the roster invariants held on every one of ~35 three-angle
checks across 124 logged calls — nobody was ever in two teams, no member action
ever produced a team over max, `unassignedIds` never disagreed with `teams`,
and the member API never showed a team the run JSON disagreed with. Two
findings are rated major: one intermittent 500 (no message, no state change)
on the admin "Finalize teams" call while the server was under another
scenario's load, and a policy gap where a checked-in person cannot be dropped
by a teammate but can be pulled away by any other team. The rest is minor.

## 1. Setup

| Item | Result |
|---|---|
| Event | `alpha-teams`, "Alpha teams event", LIVE, tracks `[farm]` (a second track `health` was added at step 4b — see deviations) |
| Accounts | 16 signups via `POST /api/signup` (8 in flight): 16/16 ok. +2 late (017, 018) after the match |
| Participants | 18 rows via `POST /api/admin/impact-lab/participants?cohort=alpha-teams` (8 in flight): 18 × 201 |
| Match | `POST /api/admin/impact-lab/match` `{settings:{desiredTeamSize:4,minTeamSize:4,maxTeamSize:4}}` → 4 teams × 4, 0 unassigned, no warnings (19.2 s, first compile) |
| Run | `POST /api/admin/impact-lab/runs` (reviewed `result` frozen) → 201 `cmxk8aarf00fnu0vkg5wz7ja2`; `PATCH …/runs/<id> {isFinal:true}` → 200 (38.4 s, first compile). Saved settings carry min/max 4 |
| Teams | team-1 "Farming 1" [002 A, 003 B, 010 C, 012 D]; team-2 "Farming 2" [006 E, 008 F, 001 G, 011 H]; team-3; team-4. 017 = P17, 018 = P18 on no team |
| Baseline truth | all 18 members' `GET /api/impact-lab/team` agree with the run JSON (16 revealed, 2 unassigned) |

Deviations from the brief, all deliberate and recorded in the logs:
- Step 4 needs a destination track; the cohort is one-track by spec, so at 4b the
  admin added `health` through `PATCH /api/admin/impact-lab/events`. The run's
  own `settings.tracks` still lists only `farm`.
- Two late registrants (017, 018) were added after the match so that step 5
  (`addTeam`) and step 6 (join request) had real "person on no team" cases.
- 6f first ran with the wrong check-in verb (405, my script error). B was
  re-added and 6f was re-run correctly in `02b-checked-in.mjs`.
- Step 7 first ran with the harness's `fakeSubmission` body, which the API
  refuses (finding 5). Re-run with `videoUrl: ""`, `screenshotUrl: ""`.

Three-angle check after every roster change ("truth"): (a) the acting
member's `GET /api/impact-lab/team?cohort=alpha-teams`, (b) every affected
person's own GET, (c) `select result from impact_lab_match_runs where
cohort='alpha-teams' and "isFinal"` — asserting no id in two `memberIds`, no
team over `settings.maxTeamSize`, `unassignedIds ∩ members = ∅`, no
`leaderId` outside its team, no duplicate team names, and that each person's
API team/members/name/track/leader/`rosterLocked` equal the JSON.

## 2. Step-by-step results

| Step | What | Calls (status) | Truth | Verdict |
|---|---|---|---|---|
| 2a | A drops D | `DELETE /team/roster {D}` 200 | D in `unassignedIds`; D's GET = `unassigned`; team-1:3 | pass |
| 2b | A adds D back | `POST /team/roster {D}` 200 | D out of `unassignedIds`; team-1:4 | pass |
| 2c | A (full) adds E from team-2 | `POST {E}` **400** "That team is already full." | E still on team-2; no 5-person team | pass |
| 2d | A drops D, adds E (on team-2) | DELETE 200, POST 200 | E moved: team-1 [A,B,C,E], team-2 [F,G,H]; 8 people's GETs agree | pass |
| 2e | Dropped D reads own team / submission | `GET /team` 200 `unassigned`; `GET /submission` `no_team` | no stale team | pass |
| 2f | Edge: D (no team) adds → 403 NO_TEAM; A removes self → 400 CANNOT_REMOVE_SELF; unknown id → 404; re-add own member → 200 idempotent; `{}` → 400 | all readable | — | pass |
| 2g | F (team-2, 3) adds unassigned D | POST 200 | team-2 [F,G,H,D] | pass |
| 2h | Race: A and F both add C at the same instant (both teams at 3) | both **200** | C on exactly one team; consistent | pass (note 11) |
| 3a | A claims; B claims; B "hands to self" | 200 leaderId=A; 409 LEADER_EXISTS ×2 | DB `leaderId` = A; API `isLeader` agrees | pass |
| 3b | A hands to non-member F; A hands to B; old leader A hands to C / re-claims / switches track | 400 NOT_ON_TEAM; 200 leaderId=B; 409; 409; **403 NOT_LEADER** | — | pass |
| 3c | Leader B is dropped → `leaderId` cleared; C claims; B re-added; C hands to A | 200; (DB leaderId undefined); 200; 200; 200 | agrees | pass |
| 4a | Non-leader B switch → 403; leaderless team-2 → 409 NO_LEADER; unknown track → 400 UNKNOWN_TRACK | all readable | — | pass |
| 4b | Admin adds track `health` to the event | `PATCH /admin/impact-lab/events` 200 | — | pass (deviation) |
| 4c | Leader A moves team-1 to `health` | 200 `{team:{name:"Health 1",trackKey:"health",table:null}}` | all 4 members' GETs show `health` / "Health 1"; A's interests → `["health"]`, B's untouched | pass |
| 4d | Back to `farm` | 200 → "Farming 1"; names unique | agrees | pass |
| 5a | Admin moves D onto full team-1 | `PATCH /runs/<id> {move}` **200**, warning "Teams over five are not eligible to win" | team-1 became **5** (> max 4, admin override by design); D's and F's GETs reflect it; moved back 200 | pass (finding 6) |
| 5b | Admin unassigns E; move to unknown team; move unknown participant | 200; 400; 404 | E `unassigned`; team-1:3 | pass |
| 5c | `addTeam` "Late arrivals" [E, P18]; with A (placed) → 409; duplicate name → 409; no trackKey → 400 | 200 → `added-07294a43` | E and P18 see the new team; E out of `unassignedIds` | pass |
| 6a | `{lockRoster:true}`; member add / drop | 200; **423** ×2 "Teams are locked. See the desk…"; A's GET `rosterLocked:true` | track switch still allowed while locked (documented); leader claim unaffected | pass (note 12) |
| 6b | P17 (no team) raises join request; A (on team) tries → 409; inboxes | 200 `teamsReached:2`; team-1 (3) sees it; full team-2 sees `[]` | — | pass |
| 6c | B (non-leader) accepts while locked; second accept by team-5 | 200; 409 ALREADY_PLACED | P17 on team-1; request gone from other inbox; P17's GET says `onTeam` | pass |
| 6d | Full team accepts P18's request → 400 TEAM_FULL; team-5 accepts → 200; withdraw with nothing open → 200 | — | agrees | pass |
| 6e | `{lockRoster:false}`; drop / add | 200; 200; 200 | agrees | pass |
| 6f | Admin checks B in; A drops B → **403 CHECKED_IN**; E (other team) adds B → **200** (moved); admin moves B back | — | agrees after each | pass as scripted; **finding 2** |
| 7a | A creates team-1 submission; B edits | PUT 200; PUT 200 | all 4 read rev 2; 1 row `(run, team-1)` | pass |
| 7b | A drops P17 → P17 `GET` `no_team`, `PUT` **403 NO_TEAM**; row untouched; re-add → P17 PUT 200, A reads rev 3; still 1 row | — | agrees | pass |
| 7c | C moved team-1 → team-2: C sees team-2 (no submission); C's PUT creates team-2's row; team-1 row unchanged; C back → sees team-1 again; D back → sees team-2's row | all 200 / expected | 2 rows, correct teamIds | pass |
| 7d | A → B leader; B switches to `health`; C reads + edits (200); switch back; hand back | all 200 | submission row `teamName` stays "Farming 1" while live name is "Health 1"; admin list shows the stale name | **FAIL → finding 3** |
| 7e | Admin moves checked-in B → team-5: B sees team-5 (empty), writes its row; team-1 row untouched; back → reads team-1 rev 4; E keeps B's row | all 200 | 3 rows | pass |
| 7f | Drop P17, lock, P17 PUT → 403, join request 200, accept 200, P17 PUT 200, unlock | first attempt: lock → **500** (finding 1); re-run clean | agrees | pass on re-run |
| 7g | Rows keyed only on live team ids; 3 rows; no duplicate `(runId, teamId)` | — | agrees | pass |
| 8 | Screenshots as 002 (team-1 leader), 018 and 006 (Late arrivals) | page 7.6 s each | team name, every member, leader, lock state and submission on the page match the API and the DB; no other team's name leaks | pass (findings 8–10) |

Latency (dev, Turbopack; other scenarios running): first hit per route 1–38 s
(compile), warm member calls p50 ≈ 100–300 ms, admin run PATCH p50 138 ms /
p95 7.2 s. No 429s. Only one 5xx in the whole run (finding 1).

## 3. Findings

### F1 — major: intermittent 500 on `PATCH /api/admin/impact-lab/runs/<id> {lockRoster:true}`, empty body
- **Repro (as observed, once):** step 7f, admin `PATCH /api/admin/impact-lab/runs/cmxk8aarf00fnu0vkg5wz7ja2` body `{"lockRoster":true}` immediately after a member `DELETE /team/roster`. Response **500**, 12,661 ms, empty body (no JSON, no `error`). The run's `rosterLocked` stayed `false` (truth check right after) and no `audit_logs` row was written, so nothing was corrupted. The identical call succeeded in 6a and in four isolated retries afterwards (1.3 s, 0.5 s, 2.9 s, 7.2 s).
- **Expected:** 200, or a JSON `{success:false,error}` with a retry hint.
- **Why I think it happened:** the other three scenarios were loading the same single-process dev server (alpha-load: 100 members, 26 submissions). `withRunLock` (`src/lib/impact-lab/run-lock.ts:29-32`) opens `prisma.$transaction` with the default `maxWait`/`timeout`; a stall of a few seconds while waiting for the `SELECT … FOR UPDATE` (or just the event loop) makes Prisma throw, and `handleLockRoster` (`src/app/api/admin/impact-lab/runs/[id]/route.ts:526-557`) has no try/catch, so Next returns a bare 500. On the night this is the "Finalize teams" button failing silently; the organiser cannot tell whether it took.
- **Suggested check:** wrap the lock handlers, return a readable 503/409 "try again", and consider a longer `maxWait` for run-lock transactions.

### F2 — major: a checked-in person cannot be dropped by a teammate, but can be pulled away by any other team
- **Repro:** admin `PATCH /api/admin/impact-lab/participants/<B>/check-in {"checkedIn":true}` → 200. Teammate A `DELETE /api/impact-lab/team/roster {participantId:B}` → **403** `CHECKED_IN` "They have checked in, so only an organizer can remove them." Then E, on another team with room, `POST /api/impact-lab/team/roster {participantId:B}` → **200** "Alpha Tester 003 is now on your team." B is now on E's team; A's team lost its checked-in member with no say.
- **Expected:** one policy. Either a checked-in person can be moved by members (then the 403 on drop is theatre), or moving them off a team also needs an organiser.
- **Code:** `src/app/api/impact-lab/team/roster/route.ts:127-133` (`dropFromTeam` checks `checkedInAt`) vs `:216-248` (`addToTeam` never looks at the target's `checkedInAt` or at the team they are leaving). `placeParticipant` (`src/lib/impact-lab/roster.ts:151-194`) removes from all teams unconditionally.

### F3 — minor: submission `teamName` goes stale when the team is renamed by a track switch
- **Repro:** team-1 has a submission. Leader `POST /api/impact-lab/team/track {trackKey:"health"}` → 200, team renamed "Farming 1" → "Health 1". `select "teamName" from impact_lab_submissions where "teamId"='team-1'` → still "Farming 1", even after a further member `PUT` (rev 4). `GET /api/admin/impact-lab/submissions?cohort=alpha-teams` → `teamName:"Farming 1"`. Member GET shows the live name (it reads the run), so members and the desk disagree about which team a submission belongs to. The submission's own `track` field also stayed `"farm"` (that one is the team's declared answer, not derived).
- **Code:** `src/app/api/impact-lab/submission/route.ts:256-271` — `update` branch omits `teamName`; `src/app/api/impact-lab/team/track/route.ts:191-194` rewrites the team but not its submission; `src/app/api/admin/impact-lab/submissions/route.ts:59` renders the stored column. Same staleness will hit `renameTeamsByTable`.

### F4 — minor: table numbers are dropped when the reviewed run is saved
- **Repro:** `POST /api/admin/impact-lab/match` returned `table: 1..4` on every team. `POST /api/admin/impact-lab/runs` with that `result` → 201, but the stored `result.teams[*]` have no `table`; `POST /team/track` then answers `table: null` and the member card shows no table. Admin must run `numberTables` afterwards.
- **Code:** `src/app/api/admin/impact-lab/runs/route.ts:38-47` — `teamSchema` is a plain `z.object` without `table`, so zod strips it; the validated object is what gets frozen (`:208`).

### F5 — minor: `PUT /api/impact-lab/submission` refuses `null` for optional links, while `GET` returns them as `null`
- **Repro:** PUT with `"videoUrl": null` (the harness's own `fakeSubmission`) → **400** `"Video link: Invalid input: expected string, received null"`, field `videoUrl`. The error is readable, but a client that round-trips the GET view (`videoUrl: string | null`) is refused. The real form sends `""` (`src/app/dashboard/impact-lab/SubmitProject.tsx:86-88`), so the UI is unaffected; Scenario A step 6 using `fakeSubmission` as shipped will see the same 400s.
- **Code:** `src/lib/impact-lab/submission-schema.ts:49-55` — `optionalUrl = z.string()…optional()` with no `.nullable()`. Harness: `scripts/karibu/alpha/lib.mjs` `fakeSubmission` (`videoUrl: null`, `screenshotUrl: null`).

### F6 — minor: admin move past the event's max says "over five" when max is 4
- **Repro:** `PATCH /runs/<id> {move:{participantId:D,toTeamId:"team-1"}}` onto a 4/4 team → 200, team-1 becomes 5, `warning: "Teams over five are not eligible to win"`. The override itself is documented (organisers may exceed max up to the hard cap 8), but the copy names the default, not this event's limit, and the member API then shows a 5-person team with no warning of its own.
- **Code:** `src/lib/impact-lab/roster.ts:50` (`TEAM_TOO_LARGE_WARNING` deliberately literal), used at `:192`.

### F7 — minor: on a leaderless team, "hand over to X" silently makes the caller the leader
- **Repro:** team-1 has no leader (its leader was moved out and back by admin, which clears `leaderId` by design). B `POST /api/impact-lab/team/leader {participantId:<A>}` → **200** `leaderId: <B>`, "Alpha Tester 003 is now the team leader." B asked for A and got themselves.
- **Expected:** either make A the leader or refuse with "claim first". The message is honest, but a 200 to a request that did something else is the kind of thing that confuses a table at 10 pm.
- **Code:** `src/app/api/impact-lab/team/leader/route.ts:136-138` — `newLeaderId = iAmLeader && handoverTo ? handoverTo : me`.

### F8 — minor: dashboard copy "You chose not chosen; your team is in Farming."
- **Repro:** sign in as 018 or 006 (no `interests`), open `/dashboard/impact-lab?cohort=alpha-teams`. The team card's mismatch line reads "You chose not chosen; your team is in Farming. If the whole team agreed to switch, change your track above." (screenshots 2 and 3).
- **Code:** `src/app/dashboard/impact-lab/TeamReveal.tsx:69` (`?? "not chosen"`) interpolated at `:250`.

### F9 — minor: React duplicate-key console error on every dashboard load
- **Repro:** every screenshot logged `Encountered two children with the same key, "farm"` and the dev overlay shows "1 issue".
- **Code:** `src/app/dashboard/impact-lab/ImpactLabClient.tsx:366` and `:400` key the sibling `<TeamReveal>` and `<TrackGuide>` on the same `team.trackKey`.

### F10 — minor: "Why this team" ignores people added after the run was saved
- **Repro:** hand-added team "Late arrivals" [006, 018] shows "Late arrivals scored 0/100 with 1 member(s): 1 beginner." (screenshots 2, 3). 018 registered after the run was saved and is not in `participantsSnapshot`, so the explanation counts one member; names still render (live rows).
- **Code:** `src/app/api/impact-lab/team/route.ts:137-141` filters `memberIds` through `normalizedById` from the snapshot; `addTeam`/`move` never extend the snapshot (solo placement does, `src/lib/impact-lab/solo-team.ts:163-175`).

### Observations (not defects)
- **N11 — race (2h):** two teams adding the same unassigned person at once both get 200 "X is now on your team"; the second is a move, so the first team's success message is stale a moment later. Final state was consistent; the run lock works.
- **N12 — lock scope:** while `rosterLocked`, the leader can still switch track (documented in `track/route.ts:31-33`) and claim/hand over leadership. Fine, but "Finalize teams" does not freeze the team's name/track.
- **N13 — latency:** first request per route 1–38 s (Turbopack), warm p50 100–300 ms. Not pathological; no growth with team count visible at this size.

## 4. Screenshots (`%TEMP%\alpha-teams\`)

- `dashboard-1-alpha002.png` — 002 (leader) on "Farming 1": 4 members, "You" + "Team lead" pill, 003 shown "HERE" (checked in), roster "Edit team", hand-over control, submission rev 5 in the form, change-track picker with Farming/Health. Matches API and DB exactly. "1 issue" dev badge (F9).
- `dashboard-2-alpha018.png` — 018 on "Late arrivals": 2 members, "Nobody yet" leader with "I'll be team leader", join-request inbox, T5 submission; "You chose not chosen…" copy (F8); "1 member(s)" explanation (F10).
- `dashboard-3-alpha006.png` — 006 on "Late arrivals": same card from the other member's seat; consistent with 018's view and the API.

## 5. Verdict

**Yes — a room of teams can reshuffle themselves safely on the night.** Across
124 calls and ~35 three-angle checks, every member-driven change kept the run
JSON, the actor's view and the affected person's view in agreement; the
5th-person add, the non-leader track switch, the second leader claim and the
add/drop-while-locked were all refused with readable errors and correct
codes; a dropped person immediately lost their team (and their submission), a
moved-in person immediately gained the new team's submission, and no
submission row was ever duplicated or re-keyed. The run lock held under a
deliberate race.

The caveats: (1) the one 500 — on "Finalize teams", under another scenario's
load, with no message and no state change — is exactly the moment an organiser
needs certainty, and the route gives none; (2) the checked-in guard only
covers drops, so a team can lose a seated member to another table with no
organiser involved; (3) a track switch leaves the desk's submission list
showing the old team name. None of these corrupt the roster, which is why the
answer is yes rather than no.
