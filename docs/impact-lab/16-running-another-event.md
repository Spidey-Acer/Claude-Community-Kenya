# 16 — Running another event on this system

The Impact Lab surfaces are not tied to one hackathon. Every event is a row in
the `Event` table (`src/lib/impact-lab/event-store.ts`), and the admin
dashboard is where you create, launch, close and archive one. Running a
second event is a dashboard flow plus a seed — not a fork, not a second
deployment, and not an env-var change.

This document is the runbook. It was written while standing up the **Afretec
Makerthon 2026** (C4DLab, University of Nairobi) alongside the July Impact Lab,
and it describes what actually had to happen.

## The one thing to understand first

There is no single "active cohort" any more. Each event carries its own
lifecycle status — `DRAFT`, `LIVE`, `CLOSED`, `ARCHIVED` — set from **Admin →
Impact Lab → Events tab**:

| Action | Effect |
|---|---|
| **Create** | Adds a new event in `DRAFT`. Not yet visible to members, no writes accepted. |
| **Launch** | Moves the event to `LIVE`. Member-facing writes for that cohort open (`guardClosedCohort` reads the event's own status). |
| **Close** | Moves the event to `CLOSED`. Writes stop; reads stay open as a historical record. |
| **Archive** | Moves the event to `ARCHIVED`. Drops out of the admin default-cohort picker. |

Several events can be `LIVE` at the same time — closing one no longer takes
any other event offline. Each member's dashboard shows every event they have
a participant row in; each admin/judge screen defaults to the newest
non-archived event, preferring whichever is `LIVE`.

`DEFAULT_COHORT` (`src/lib/impact-lab/constants.ts`) still exists, but only as
the degrade target for an environment whose tenancy migration has not run —
never edit it to switch events, and it plays no role once the migration and
seed are in place.

### What launching costs the previous cohort

Nothing. Because status lives per-event in the database instead of a single
global pointer, launching a new event does not change what any other event's
participants can read or how their team, results and reviews resolve. Closing
an event is a decision about that event alone.

## Two kinds of event

**Teams are formed at the event** (the July Impact Lab). Participants register,
fill a matching profile, and the engine builds teams. Everything in docs 02–10
applies. Nothing extra is needed.

**Teams are already formed** (the Afretec hackathon). Startups registered as
teams weeks earlier. No matching runs at all — but everything downstream of
matching (team reveal, submissions, judging, results) still works, because those
read teams out of `ImpactLabMatchRun.result` JSON and do not care how the teams
got there. You seed one final run whose `result` is the roster you already have.

`scripts/seed-hackathon-cohort.ts` is the worked example. `Team.score` is zeroed
and the run carries a warning saying so, because a team nobody matched has no
meaningful match score and the admin dashboard should not imply otherwise.

## Runbook

1. **Choose a cohort slug.** Must match `/^[a-z0-9][a-z0-9-]{0,59}$/`; date-suffix
   it (`afretec-makerthon-2026-08`). It appears in export filenames.

2. **Create the event.** Admin → Impact Lab → Events tab → New event. Fill in
   the organisation, title, dates, location and format note — this is what
   member-facing surfaces and exports display, so it replaces what used to be
   `IMPACT_LAB_COHORT_LABEL`. The event starts in `DRAFT`; it is not visible to
   members and accepts no writes until you Launch it.

3. **Get the participants in.** Either the admin import for a matching event, or
   a seed script for pre-formed teams. Two rules learned the hard way:
   - **Validate against the original registration export, not a derived file.**
     The Afretec seed was first built from a reconstructed PDF directory; diffing
     it against the source spreadsheet found a whole team missing (registered
     after the directory was compiled), one team double-registered under two
     names, and three duplicate submissions.
   - **Keep participant data out of this repo.** It is public. Registration
     exports live outside the working tree; `scripts/output/` is gitignored.

4. **Seed the run.** Dry-run first and read the report. `isFinal: true` is what
   makes teams visible — a partial unique index allows only one final run per
   cohort, so re-seeding updates in place rather than creating a second.

5. **Launch the event.** Admin → Impact Lab → Events tab → Launch. This is the
   only step that opens member-facing writes for the cohort — no Vercel change,
   no redeploy. Other events are unaffected, whatever their status.

6. **Rotate operational secrets.** These still live in Vercel, unlike the event
   itself:
   - `JUDGE_ACCESS_CODE=<fresh code>` — **rotate this every event.** It has no
     default: unset, judge sign-in answers 500 "not configured". Anyone who
     learned the last event's code can otherwise submit scores under any name
     they type.
   - `REQUIRE_EMAIL_VERIFICATION` — leave unset for a same-room event, where
     verification is friction at the door and the room is the identity check.
     Set it to `true` when people register remotely, since without it someone
     can sign up as another registrant and read that person's team.

7. **Define tracks, if the event has them.** Admin → Impact Lab → Events tab →
   the "Tracks" button on the event's row. A track is a problem lane
   (`key`, `label`, optional `description`, and `aliases` — the free-text
   registration answers that mean this track, e.g. an alias of
   `work-and-jobs` maps a Luma answer of "Work and Jobs" onto a track keyed
   `jobs`). Skip this step entirely for an event with no tracks; matching
   then runs exactly as before tracks existed.

   With tracks defined, the member profile form (and the admin participant
   edit form) replace the free-text "Interests" field with a track picker —
   "Any track" or one of the declared tracks. On the Matching tab, "Group by
   track" (on by default once tracks exist) partitions the pool before
   matching so no team spans two tracks; team names get prefixed with the
   track label ("Kazi 1", "Kazi 2", …) and each team card shows its track.
   A participant who picks "Any" is placed wherever the matcher needs
   another person, balanced across tracks. See
   `src/lib/impact-lab/tracks.ts` and `src/lib/matching/index.ts`
   (`runMatchingByTrack`) for the resolution and partitioning rules.

8. **Set the judging rubric.** Rubrics are per-event — see
   `src/lib/impact-lab/judging-rubrics.ts` and doc 17 for the admin builder. Do
   not assume the Impact Lab rubric transfers: the Afretec panel supplied eight
   criteria with uneven maxima totalling 50 and points-based arithmetic, where
   Impact Lab has five criteria scored 1–5 and normalises. `rubricForCohort()`
   resolves it, and a cohort absent from that map silently gets the Impact Lab
   rubric — so a new event without a rubric entry will be scored on the wrong
   criteria rather than erroring.

9. **Check the event-specific copy.** The submission form carries the
   assumptions of the event it was built for. For Afretec, the Claude-specific
   submission question was relabelled to ask about AI generally. Note that the
   *stored keys* stayed (`claudeUsage`, `scores.claude`) — only labels changed,
   because renaming keys orphans stored scores and breaks the export pipeline.

10. **Smoke-test one real account end to end** before telling anyone to sign up:
    log in as a seeded leader, see the team, save a submission, then score that
    submission from `/judge` with the new code and confirm the score lands on
    **this** cohort's leaderboard. That last check is the one that catches a
    cohort-resolution mistake, and it is invisible from the participant side.

11. **Confirm the previous cohort is unaffected.** It should be, automatically:
    its own status is whatever you last set it to (typically `CLOSED`), and
    launching the new event does not touch it.

## What participants have to do

Only the team leader strictly needs an account — one submission per team, and
the leader is who organisers chase. Members can self-register from the dashboard
and are then added to their team by the leader via teammate search.

Everyone must sign up with **the same email they used on the registration form**.
That address is the join key between the account and the seeded participant row;
a different address produces "No hackathon registration found" with no way to
reconcile it except by hand.

## When the event ends

Admin → Impact Lab → Events tab → Close. Rotate `JUDGE_ACCESS_CODE`. The cohort
becomes a read-only record and the next event repeats this list — no redeploy,
and no effect on any other event that happens to still be `LIVE`.

## A solo night with typed entries

For a night where people build alone, judges read a short typed entry from
everyone, and only a shortlist pitches. What differs from a team hackathon is
one row in `src/lib/impact-lab/event-format.ts` (questions, shortlist size,
pitch length, judges' brief) and one in `submission-requirements.ts`, both
keyed by cohort. The Season Finale is the worked example. There is no migration.

**Before the night** (Finals tab, event still DRAFT)

1. Press **Set up judging**. It creates the empty final run.
2. Set the closing time (Submissions tab) and add the judges (Runs tab), then
   switch judge sign-in to picking from the list.
3. Preview the form from **Open the entry form**. Only staff can see it.
4. Close any other LIVE event. Two at once make judges choose between them.
5. Launch the event. `/enter/<cohort>` opens and stays out of search and menus.

**On the night**

1. Put the QR code for `/enter/<cohort>` and the event code (Finals tab) on
   the room's screen. The code stops strangers with the link from entering.
2. When entries close, every judge scores every entry at `/judge`. Allow about
   a minute each. The Finals tab warns about entries some judges have not read.
3. **Make the shortlist**. People level on the last place all go through, so
   it can be longer than the target; untick to trim. The order is drawn at
   random, and swapping someone later keeps everyone else's place.
4. Open **Stage screen** on the projector laptop, signed in. **Next** puts the
   next person on it and on each judge's phone; **Start** runs the clock.
5. Judges change their scores if the demo changed their mind. A tie at the top
   is flagged in the Finals tab for the room to settle.

**If the internet drops.** Entries stay on each phone until they send. Print
**Printable score sheet** (one per judge) as soon as entries close: it lists
everyone, with spare rows. Type the scores in at `/judge` later. The stage
clock keeps running offline once started.

**Lost edit code.** Finals tab, under that person's row.

**Privacy.** Builders are told only judges and organisers read their answers.
These entries never reach a public page or an AI model, and the stage shows
names and build names only. Announcing in the room needs nothing more.
Pressing **Publish** on the Results tab also puts up a public recap naming the
winning build and queues an email to every builder, so leave it unless you
want both.

## When the builders choose the winner

For a night with typed entries where no panel scored, the builders can vote on
each other's builds at `/vote/<cohort>`. It needs `peerVote` in the cohort's
format (`src/lib/impact-lab/event-format.ts`); the points there set how many
picks a ballot has.

1. **Submissions tab:** set when entries close. A later time than now reopens
   them, for people with the event code and for everyone who already sent one.
2. **Finals → Builders' vote:** set when voting closes, and save. Until then the
   page is a 404. Voting opens by itself when entries close, never before, so
   every voter judges the same list. If entries are already closed, it opens at
   once.
3. **Emails to the builders**, same tab. "Add to your entry" while entries are
   open, "What is still missing" at least three hours later, "Voting is open"
   once they close, "Reminder" for those who have not voted. Someone who enters
   after the first one went needs only "What is still missing", and only if
   something is. Who gets each is worked out at the press, not before, so a
   builder who has acted in the meantime gets nothing. Read each one and send
   yourself a test first. Each goes out only when you press, and nobody is ever
   sent the same one twice.
4. The same tab shows totals, who has not voted, ties at the top, who has no
   video or link, names that look like one person entered twice, when each entry
   was first sent, and links that often open only for their maker. Leave an
   entry off the vote there.
5. After it closes, the organisers make the final call and announce it through
   the Results tab. The vote publishes nothing by itself.

An entry is in the vote when it has every answer and at least one video or link
(that second part is a switch on the tab). One ballot for each, never for their
own build, changeable until voting closes.

Builders sent their entries on the promise that only judges and organisers read
them, so answers and links stay hidden until each builder agrees. They are
asked, with neither answer chosen for them, inside a first entry, at the top of
a saved one, and on the voting page before they can vote. A no is an answer and
nobody is asked again.

Everything lives under `vote` in the final run's `result` JSON and in link
columns every submission already has, so there is no table and no migration. To
undo a vote, remove that key; nothing else reads it.
