# Impact Lab alpha test: scenarios

Written 2026-12-12 before the UI unification is committed. Each scenario is
run by one tester against the local stack (embedded Postgres via
`npm run db:local`, the dev server on port 3000) through the real HTTP API
and, where it matters, the real pages in headless Chrome. Nothing is mocked.

Harness: `scripts/karibu/alpha/lib.mjs` (sign-in, CSRF, timed API calls,
SQL). Self-test: `node scripts/karibu/alpha/smoke.mjs`.

Reports go to `docs/alpha/reports/<scenario>.md`. A finding needs: what was
done (exact calls), what happened (status, body, timing), what should have
happened, and the file and line the tester believes is responsible.

## Shared facts

- Admin: `claudecommunitykenya@gmail.com`, password in `.env.local`
  under `SEED_ADMIN_PASSWORD`. Super admin, passes every permission check.
- Members: created through `POST /api/signup` (verification is off locally),
  password `AlphaTester-2026!`. A member only "sees" an event once an
  `ImpactLabParticipant` row with their email exists in that cohort.
- Self-registration (`POST /api/impact-lab/profile`) always targets the
  **newest LIVE event**. Because four scenarios run at once, each with its own
  LIVE event, testers register people through the admin route
  `POST /api/admin/impact-lab/participants?cohort=<slug>` instead, and pass
  `?cohort=<slug>` on every member call (all member routes accept it).
- Teams live in `ImpactLabMatchRun.result` JSON, not a table. A run becomes
  the event's teams when `isFinal` is set. `result.rosterLocked` is the
  "Finalize teams" switch. `submissionsCloseAt` on the run is the submission
  deadline (null = open; the boundary is inclusive, closed at the exact
  second).
- Rate limits are per IP and in-memory locally. All testers share
  127.0.0.1: MEMBER_ACTION 600/min, ADMIN 30/min, LOGIN 600/15min,
  SIGNUP 1000/hr. A 429 is a finding only if a real room would hit it too.
- The dev server is Turbopack in development mode. Absolute latencies are
  2 to 5 times production; report them, but judge errors, not milliseconds,
  unless something is pathological (seconds per request, timeouts, or
  latency that grows with participant count).
- Cohort slugs: lowercase letters, digits and hyphens.

## Scenario A: the room (load)

Cohort `alpha-load`, emails `alphaNNN@load.alpha.test`, 100 people.

1. Admin creates the event (two tracks) and sets it LIVE.
2. 100 member accounts sign up (20 in flight). 100 participants are added
   through the admin route (20 in flight). Record timings and any failures.
3. All 100 members sign in and fetch their profile and team concurrently
   (25 in flight). Expect 200 and "no team yet" state.
4. Admin runs matching (`POST /api/admin/impact-lab/match`), saves the run
   (`POST /api/admin/impact-lab/runs`) as final. Expect roughly 25 teams of
   4 with nobody unassigned among consenting people.
5. All 100 members fetch `/api/impact-lab/team` at once. Expect every member
   to see their team; time it.
6. One member per team (25) creates the team's submission with
   `PUT /api/impact-lab/submission`, 25 in flight. Then every other member
   (75) edits it at the same moment, 25 in flight. Expect all 200, the last
   write to win cleanly, and exactly 25 rows in `impact_lab_submissions`.
7. Admin lists submissions, participants, runs, and exports the submissions
   CSV. Record timings. Open `/admin/impact-lab` in headless Chrome signed in
   as admin and screenshot the Participants, Teams and Submissions tabs with
   100 people present.
8. 100 members hit `/api/impact-lab/team` and `/api/impact-lab/submission`
   together (200 requests, 50 in flight) to simulate the moment teams are
   revealed. Report p50, p95, max, and every non-200.

Pass: no 5xx, no duplicate rows, no lost edits, no status that lies.

## Scenario B: the night (team edits)

Cohort `alpha-teams`, emails `alphaNNN@teams.alpha.test`, 16 people, one
track, matched into teams of 4.

1. Setup as in A steps 1 to 4 with 16 people.
2. Member self-service roster (`/api/impact-lab/team/roster`):
   - A member drops a teammate (DELETE). Teammate becomes unassigned.
   - A member adds that person back (POST). They return.
   - A member adds someone who is on ANOTHER team. Expect a move, both
     teams consistent, nobody in two teams.
   - A member tries to add a 5th person to a full team (maxTeamSize 4).
     Expect refusal, not a 5-person team.
   - A dropped person calls their own team endpoint. Expect "no team", not
     a stale team.
3. Leader: first member claims (`POST /api/impact-lab/team/leader`); a
   second member's claim is refused; leader hands over to a named teammate;
   the old leader can no longer act as leader.
4. Track switch (`POST /api/impact-lab/team/track`): non-leader refused;
   leader moves the whole team; every member sees the new track and team
   name; a submission that already exists keeps working.
5. Admin moves a participant between teams from the desk
   (`PATCH /api/admin/impact-lab/runs/<id>` with `move`), adds a team, and
   the members involved see the change on their next GET.
6. Admin "Finalize teams" (`lockRoster: true`). Member add/drop now returns
   423. A late person raises a join request; a team accepts; they are in.
   Admin unlocks; add/drop works again.
7. Everything above, repeated once AFTER the team has submitted a project:
   does the submission follow the team, stay editable by the moved-in
   person, and stop being editable by the moved-out person?
8. Screenshot `/dashboard/impact-lab` as two of the members at the end and
   check the team card matches the API.

Pass: no participant in two teams, no team over max, no 5xx, every refusal
carries a human-readable error, and the UI never shows a team the API
disagrees with.

## Scenario C: the clock (submission window)

Cohort `alpha-window`, emails `alphaNNN@window.alpha.test`, 8 people, two
teams of 4.

1. Setup as in A steps 1 to 4 with 8 people. Note the run id.
2. With no deadline set, a member creates the submission, edits it twice;
   each GET reflects the last edit. `status` in the GET is "open".
3. Admin sets `submissionsCloseAt` to 90 seconds from now (find the field
   the run PATCH or the runs route exposes; if no route sets it, that is
   finding one, and set it with SQL to continue).
4. Edits keep working until the deadline. Poll the GET every 15 seconds and
   log `status`. At the deadline:
   - A PUT returns 403 with the "Submissions are closed" message.
   - The GET says "closed" and still returns the saved content.
   - `/dashboard/impact-lab` in headless Chrome shows the closed state and no
     editable form.
5. Admin moves the deadline back to the future (reopen). Edits work again.
6. Admin sets the deadline to the past again, then closes judging and
   publishes results (`/api/admin/impact-lab/results/publish`, after at least
   one score exists; use the judging route). After publish:
   - A member PUT is refused even if the deadline were reopened.
   - The published `resultsSnapshot` does not change when an admin edits a
     score or a submission afterwards.
7. Admin moves the event to CLOSED. Every member write (profile, roster,
   submission, track) returns 403 with a clear message; GETs still work.
8. Edge: a PUT sent at the exact deadline second. Boundary is documented as
   inclusive; confirm the code agrees.

Pass: the window is enforced server-side everywhere, reopening is possible,
published results are immutable, and the UI mirrors the API.

## Scenario D: the desk (admin UI with a full room)

Cohort `alpha-desk`, emails `alphaNNN@desk.alpha.test`, 60 people, two
tracks, 15 teams, 15 submissions.

Headless Chrome signed in as admin (cookie injection; see
`.pg/shot.mjs` for the CDP recipe, or write your own with
`Network.setCookie`). Capture every tab of `/admin/impact-lab` for this
cohort: Events, Participants, Matching, Runs, Teams, Submissions, Check-in,
Rubric, Leaderboard, Judges, Results. For each tab record load time,
console errors, and whether anything is clipped, overlapping, unreadable, or
still styled in the old terminal green (hardcoded colours).

Then through the API:

1. Participant import via CSV (`/api/admin/impact-lab/participants/import`)
   with 60 rows, including 5 duplicates and 2 bad emails. Expect a clear
   per-row report, no partial corruption.
2. Check in 40 of 60 (`participants/<id>/check-in`), then rematch no-shows
   (`/api/admin/impact-lab/rematch`). Expect the 20 absent people removed
   from teams and the teams still valid.
3. Export participants and submissions CSV; confirm row counts and that a
   pitch starting with `=` is escaped.
4. Delete a run that is NOT final; try to delete the final run; try to
   mark a second run final. Expect 200, refusal, refusal.
5. Admin dashboard `/admin` and `/dashboard` as a member with 15 teams
   present: no 5xx, under 3 seconds in dev.

Pass: no console errors, no 5xx, no unreadable screen, and every
destructive action that should be refused is refused.
