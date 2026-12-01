# Karibu Rebuilt PR 4 (member area) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the signed-in member area onto the PR 1 system, phone first: `/dashboard` and `/dashboard/impact-lab`, with the components they render. After this PR:
- members see the same header, bottom tabs and footer as on the public site;
- no member screen paints Terminal Noir;
- nothing is under 13px and no tap target is under 44px;
- no member screen scrolls sideways at 360.

Terminal Noir stays on admin, judge and timer only.

**Starts when:** PR 3 is merged and Peter has said yes to this plan. Cut `feat/karibu-rebuilt-pr4` from `origin/main` after that merge. The plan reaches `main` with the plans branch.

## Peter's rulings (1 Dec 2026, by tap): plan approved as the build order after PR 3; look is the warm site look; mascot is the exact SVG

1. The member area is its own PR, after PR 3, planned first and shown to him before anything is built. This narrows the 30 Nov "admin later" ruling to staff admin, judge and timer.
2. The Claude Code mascot appears in friendly spots: here, the dashboard welcome and the Impact Lab empty states. Never beside real event photos.
3. **Look:** the warm Karibu look, following the phone's light or dark setting, for both the dashboard and Impact Lab. The terminal look stays on admin, judge and timer only.
4. **Mascot source:** the exact SVG built from Claude Code's own glyphs (`Clawd` kit component from PR 2).
5. A local demo account with invented, labelled Impact Lab data is allowed (asked for 1 Dec: "create a demo account to test with one locally"). It lives in the local database only. Production is never touched.

## Already moved by PR 3 (not in this PR)

- `/account/data`, `/login`, `/signup`, `/forgot-password`, `/reset-password` and `/verify-email` (PR 3 Task 2).
- The `isLegacyChromePath` helper (PR 3 Task 1), which leaves `legacyPrefixes` as exactly `["/dashboard"]`.
- What members do on public pages:
  - attending, event Q&A, demo request and Conversations contributions are in PR 2 (the event page);
  - showcase submit, reactions and reports are in PR 3.

## What is there today (inventory and captures of 1 Dec 2026)

| Route | Files | Lines | Look |
|---|---|---|---|
| `/dashboard` | `page.tsx` 532, `ProfileEditor.tsx` 232, `VerifyEmailBanner.tsx` 75, `SignOutButton.tsx` 27 | 866 | Terminal Noir, old navbar, no footer |
| `/dashboard/impact-lab` | `page.tsx` 201, `ImpactLabClient.tsx` 770, plus 15 components (ResultsView 504, SubmitProject 517, TeamReveal 499, MatchProfileForm 465, TeamRoster 426, JoinRequestCard 256, TrackGuide 229, DeadlineCountdown 209, TrackPicker 201, JoinRequestsInbox 166, NightRail 140, JudgesPanel 136, ShowcaseToggle 101, TrackRadioGroup 71, ConversationsReportCard 58) | about 4,950 | Terminal Noir |

Screenshots: `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/member-area/` (empty account) and `.../demo-data/smoke/` (demo cohort, four stages).

What members do there, each with its API (the routes stay exactly as they are):

| Action | Component | API |
|---|---|---|
| Edit name, phone or photo | ProfileEditor | `PATCH /api/me` |
| Resend verification | VerifyEmailBanner | `POST /api/resend-verification` |
| Save match profile | MatchProfileForm | `/api/impact-lab/profile` |
| Pick a track | TrackPicker | `PUT /api/impact-lab/profile`, `POST /api/impact-lab/team/track` |
| Ask to join, or cancel | JoinRequestCard | `POST` or `DELETE /api/impact-lab/team/join-request` |
| Accept a request | JoinRequestsInbox | `POST .../join-request/[id]/accept` |
| Add or remove a teammate, set the leader | TeamRoster | `/api/impact-lab/team/roster`, `/team/leader` |
| Submit or edit the project | SubmitProject | `PUT /api/impact-lab/submission` |
| Show on the showcase | ShowcaseToggle | `POST /api/impact-lab/showcase` |
| Check in | TeamReveal | `POST /api/impact-lab/check-in` |

## Ownership and coordination

- `src/lib/impact-lab/**`, `src/app/api/**` and `prisma/` belong to "CCK Backlog - non-UI". This PR changes markup and styles only. Every component keeps its props, fetch targets, payloads and state logic. A change that seems to need one goes to that window as a request.
- On 1 Dec that window confirmed:
  - it has no open work on `src/app/dashboard/**` or `src/app/account/**`;
  - PRs #187, #230 and #231 touch neither path.
- Possible later features, not started and with no owner until Peter picks them. They would land in this area after this PR, not during it:
  - check-in for a member with no team;
  - "start a team" and "leave team";
  - team search that matches the linked account name.
- **`stash@{0}` in the main repo folder** holds a teammate's 48 added lines on `TeamRoster.tsx` ("wip:not-mine:TeamRoster, belongs to another teammate, do not lose"). This PR restyles that file, so the stash will conflict when it is applied. Peter decides whether it is applied first, rebased later, or dropped. Nobody touches it without his word.
- **Live-event timing.** The Impact Lab screens are used live at events (Health Impact Lab, 28 Nov). Do not merge this PR within 3 days before a scheduled Impact Lab, and run the Task 7 drives on the merge candidate.

## Decisions

1. **Chrome.** `/dashboard` leaves `legacyPrefixes`. The list empties, so the legacy `Navbar` and `Footer` branch in `ConditionalLayout` and its components are deleted. Members get `KaribuNav`, the bottom tabs and `KaribuFooter`.
2. **Look.** Karibu, following the phone's light or dark setting (or the member's menu choice), like every public page. Gone:
   - every `bg-bg-primary`, `text-green-primary` and `font-mono` heading;
   - `$ whoami`, `$ cat`, `// ./profile` and `cd ../dashboard`;
   - the blinking `loading impact-lab_` line.
   
   Numbers that must line up (scores, countdown) use `tabular-nums`, not a mono font.
3. **Kit.** `Button`, `Field`, `INPUT`, `SectionHeading`, `EventTicket` (next event) and `Photo`, as in PRs 1 to 3. No new colours. A status chip (registered, on a team, submitted, results out) is one new kit piece, with its own test.
4. **Mascot.** The component built in PR 2 is reused here:
   - in the dashboard welcome, small, beside "Hi, <first name>.";
   - in the Impact Lab "not on a team yet" and "no event right now" states.
   
   It is decorative (`aria-hidden`), and the words carry the meaning.
5. **Impact Lab order on a phone** (one column). The stage chip and next step come first, then the team or the form for this stage, then everything else.

   | Stage | Next step |
   |---|---|
   | Registered | finish your profile |
   | Team revealed | check in at the desk |
   | Submitting | deadline and the submit form |
   | Results | your placing |

   The night rail and judges panel move below. Today the page is about 6,400px at the `team` stage, eight phone screens, with the project form below the team, the join requests and the track guide.

## Global constraints

Same as the PR 2 plan's "Global constraints", plus:
- **No behaviour change.** Every form submits the same fields to the same route; every button calls the same handler. Task 7 drives each action against the local site and quotes its network status.
- **Commit scopes:** `dashboard`, `impact-lab-ui`, `karibu`.

## Tasks

### Task 0: Demo data and "before" shots (driver dispatches; no code change)

- [ ] The local demo tool (`C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/demo-data/`, see its README) sets the demo cohort to `registered`, `team`, `submitted` and `results`.
- [ ] At each stage, take "before" shots of `/dashboard` and `/dashboard/impact-lab` at 360, light and dark, plus 1440 light.

### Task 1: Chrome

- [ ] Remove `/dashboard` from `legacyPrefixes`. Update the `isLegacyChromePath` tests: nothing is legacy now.
- [ ] Delete the legacy `Navbar` and `Footer` branch, and those components if nothing else imports them (check with `grep -rn`).
- [ ] The menu sheet's "Dashboard" link shows as current on `/dashboard/**`.
- [ ] Update the repo `CLAUDE.md` "Design systems" section: Terminal Noir covers `/admin/*`, `/judge` and `/timer` only.
- [ ] Gate, then commit: `refactor(karibu): member area gets the public chrome`.

### Task 2: Dashboard

Files: `src/app/dashboard/page.tsx`, `ProfileEditor.tsx`, `VerifyEmailBanner.tsx` and `SignOutButton.tsx`.

- [ ] Welcome: mascot, "Hi, <first name>.", and the member's email in body size. Sign out becomes a quiet button at the end of the page.
- [ ] The verify-email banner becomes a kit notice with a 44px "Send the link again" button.
- [ ] Next event: the kit `EventTicket` (as on Home), or nothing when there is none.
- [ ] The Impact Lab card shows the status chip and one action.
- [ ] Profile: `Field` and `INPUT` (52px). The photo control is a 44px target. Save shows `loading`.
- [ ] Quick links become rows with 44px targets.
- [ ] 17 small-text uses become 0.
- [ ] First checkpoint: shots at the `team` stage, light and dark. Driver review.
- [ ] Gate, then commit: `feat(dashboard): rebuild the member dashboard phone first`.

### Task 3: Impact Lab shell and empty states

Files: `src/app/dashboard/impact-lab/page.tsx` and `ImpactLabClient.tsx`.

- [ ] Page heading, stage chip, and the order from Decision 5.
- [ ] Loading becomes a skeleton in the page's own shape, never a blinking line.
  - If the demo tool found the stuck "loading impact-lab" state, fix it here only if the cause is in this component.
  - If the cause is an API answer, hand it to the non-UI window with path:line.
- [ ] Empty states in plain words, with the mascot:
  - "You're not on a team yet": keep today's meaning, that organisers place people at the desk after check-in;
  - no event right now.
- [ ] Gate, then commit.

### Task 4: Team stage

Files: TeamReveal, TeamRoster, JoinRequestsInbox, JoinRequestCard, TrackPicker, TrackRadioGroup, TrackGuide and MatchProfileForm.

- [ ] Kit fields and buttons throughout. Radios and checkboxes get 44px labels.
- [ ] The roster becomes rows: name, role and a leader mark.
- [ ] Fix the duplicate React key warning ("Encountered two children with the same key") seen at the `team` and `submitted` stages: find the list and key it on a stable id.
- [ ] Destructive actions (remove a teammate, cancel a request) are quiet buttons with a confirm step that is already there or is added in markup only.
- [ ] Gate, then commit.

### Task 5: Submit and live night

Files: SubmitProject, DeadlineCountdown, NightRail, ShowcaseToggle and JudgesPanel.

- [ ] Kit fields throughout. The countdown uses `tabular-nums`. The showcase switch is a 44px control with a visible label.
- [ ] Gate, then commit.

### Task 6: Results

Files: ResultsView and ConversationsReportCard.

- [ ] Placing first, then scores, as rows. Nothing under 13px.
- [ ] Card images (`ResultsView.tsx:139`, `:182`) sit in a fixed aspect-ratio box with a paper-alt fill, so they never show as empty boxes. The card route renders each PNG in 0.7 to 2.3s, as measured on 1 Dec.
- [ ] The results heading says "Impact Lab Hackathon" while the other stages show the event's name. Trace where it is set. If the source is outside the dashboard files, hand it to the non-UI window.
- [ ] Gate, then commit.

### Task 7: Rendered proof, drives, gate and pull request (artemis, sonnet)

- [ ] At every demo stage, take `/dashboard` and `/dashboard/impact-lab` at 360 (light and dark) and 1440 (light), before beside after.
- [ ] Measure: sideways scroll, text under 13px, targets under 44px and console errors. All four must be 0.
- [ ] Drive every action in the table above against the local site, signed in as the demo member, and quote each network status.
- [ ] Run `demo-data down --account`, then `stage team` again, and quote the counts.
- [ ] Gate: `npx tsc --noEmit`, `npm run lint`, `npm run test` and `npm run build`, with the placeholder Supabase variables.
- [ ] Run `/code-review`, then write the PR body with the proof-page link. Name the stash and the live-event timing in the PR's "Please look at these" section.

## Not in this plan

- Admin, judge and timer: they stay Terminal Noir.
- Any new member feature, API or data change.
- The legacy `viewport` note from PR 1 (admin only).
