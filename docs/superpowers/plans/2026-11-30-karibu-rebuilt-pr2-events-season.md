# Karibu Rebuilt PR 2 (Events, event page, season) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/events`, `/events/[slug]` (and its `attending` sub-route) and `/season/[slug]` on the PR 1 system, so that at 360px they match the approved prototype's Events and Event screens. Events become dated rows. The event page puts date, time, place and cost first. The season page reads as one list of what happened.

**Starts when:** PR 1 (#233) is merged and Peter has said yes to this plan.
- Cut `feat/karibu-rebuilt-pr2` from `origin/main` after that merge, in the `cck-revamp` worktree.
- Make its first commits the plan commits from branch `docs/karibu-rebuilt-pr2-pr3-plans`: `git cherry-pick 1b6d5a6..origin/docs/karibu-rebuilt-pr2-pr3-plans`. `1b6d5a6` is PR 1's head, so the range holds only the plan commits, whether PR 1 was merged or squashed. That is how the plans reach `main`.
- Do not start on top of an unmerged PR 1.

## Peter's rulings (1 Dec 2026, by tap): plan approved; items 1 to 3 below answered "yes" as written

1. **The event page drops the "Seats: 150 total" line.** Public copy carries no counts. Say if capacity should stay.
2. **`/events` does not build the approved prototype's "Showing 8 events from 2026" line.** For the same reason, a filter shows a plain line only when nothing matches.
3. **Labelled invented rows in the local database:**
   - two upcoming events and four photos, named "Local test row - not a real event";
   - deleted after the screenshots, with counts quoted;
   - PR 1 did this once for Home.
   
   This stretches "public content only" for the local database. Nothing touches production.
4. **Mascot (1 Dec 2026, later, by tap).** Clawd, the Claude Code mascot, appears in friendly spots from this PR on, never beside real event photos.
   - **Source:** Anthropic publishes no downloadable file. Peter approved an exact SVG built from the glyphs and colour (`#D77757`) that Claude Code itself draws in the terminal. Nothing is redrawn.
   - **Files:** `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/clawd/clawd-default.svg`; how it was made is in `claude-code-clawd-source-excerpt.txt` beside it.
   - If the Community team sends an official file, it replaces this one.
   - Peter: "we are allowed to use as ambassadors".

**Architecture:** Keep each page's data loading as it is (`getEvents`, `getEventBySlug`, `getSeasonData`). Move the decisions into small pure functions with vitest tests:
- grouping by month;
- filtering by city and type;
- the event's action state.

The components then only lay out what those functions return. `KaribuEvents` stays a client component, because the filters are client state. `KaribuEventDetail` stays a client component; converting it to a server component is out of scope. `KaribuSeason` stays a server component.

**Tech stack:** Next.js 16 App Router, TypeScript strict, Tailwind v4 (`@theme inline`), vitest (`src/**/__tests__/**/*.test.ts` only), lucide-react.

**Spec:** `docs/superpowers/specs/2026-11-30-karibu-rebuilt-phone-first-design.md`, section "PR 2".

**Prototype:** `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/prototype/karibu-rebuilt.html`, screens `data-screen="events"` (lines 415-464) and `data-screen="event"` (lines 465-508). Use the reviewer switch on the event screen to see both the ended and the registration-open state.

## Decisions from PR 1 that override the spec

The spec was written before PR 1 was built. Where the two disagree, these win:

1. **Footer.** The footer is about 870px tall at 360 and light (`bg-paper-alt`). The spec's 480px target is retired; the approved prototype measured about 820px.
2. **Tab-bar clearance.** This lives in the footer's bottom padding, not in `main`. A page that adds its own fixed bar adds its own spacer (Task 4).
3. **Signed-in menu link.** The menu shows "Dashboard" (`/dashboard`) for signed-in members. There is no `/account` page.
4. **Home event strip.** There is no separate event strip on Home. The next event is the `EventTicket` inside the hero.
5. **Kit `Button`.** Variants are `primary | outline | quiet | onDark | onBand`. `external` renders a new-tab anchor with `NewTabNote`.
6. **`INPUT`.** It is `min-h-ctl`, so textareas keep their rows.
7. **No JavaScript at all.** Every page that streams through a `loading.tsx` shows the skeleton. This is a known limit and not in this plan (see "Not in this plan").
8. **`/events` route mode.** It is dynamic (`ƒ` in the build output), so it also streams.

## Global constraints

- **Where to work.**
  - Work only in `C:/Projects/code/cck-revamp` on `feat/karibu-rebuilt-pr2`.
  - Never commit to `main`, push to `main` or merge.
  - Stage by path. No `--amend`, no `git stash`.
  - Never stage `package-lock.json`.
- **Public pages only.**
  - Do not touch `src/app/admin`, `dashboard`, `judge`, `timer`, `src/app/api`, `src/lib/impact-lab`, `prisma/`.
  - `globals.css`, `layout.tsx`, `next.config.ts` and `package.json` are shared with the window "CCK Backlog - non-UI". This plan does not need them; if a task seems to, stop and ask.
- **Type and size.**
  - Text: `text-display`, `text-title`, `text-subtitle`, `text-body`, `text-small`, `text-caption` only. No `text-[Npx]`, no `text-xs`. Nothing under 13px.
  - Radii: `rounded-ctl`, `rounded-card`, `rounded-panel`. `rounded-full` is for filter chips and avatars only, never a button.
  - Buttons and fields are 52px tall (`Button`, `INPUT`). Every tap target is at least 44px.
  - Fonts: `font-display` and `font-inter`. No `font-newsreader`, no `font-mono` outside code.
- **Copy.**
  - Plain English, no Swahili.
  - No counts or stats in public copy. That includes "Showing 8 events"; the prototype's count line is not built.
  - No em dashes in rendered text. "Register — free" becomes "Register for free".
  - No "official Anthropic".
- **Images.** Real photos only. An event with no cover gets no placeholder in a row (`EventRow` already does this). On the event page, use the existing `EventCoverPlaceholder`.
- **CSS.** No inline `style`. `"use client"` only where state, effects or handlers need it.
- **Commits.**
  - Check gate before every commit: `npx tsc --noEmit && npm run lint && npm run test`.
  - `npm run build` before the PR. Locally it needs `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 SUPABASE_SERVICE_ROLE_KEY=local-placeholder` in the shell.
- Run the dev server on 3100 with the same two placeholder variables. Without them, any page that imports `src/lib/supabase.ts` (for example `/resources`) returns 500.
  - Conventional commits, scope `events`, `season` or `karibu`.

## Review focus

1. **Long titles.** A 100-character event title at 320px must not widen the page, in a row, the ticket, the event `h1` or the action bar. Pinned in Task 6 (overflow measurement with an injected title, as PR 1 did).
2. **The action state is decided by date, not by the hand-set status.** An event whose status says "registration open" but whose date has passed is ended (`isEventPast`). Pinned in Task 1 (`eventAction` tests).
3. **No upcoming event.** `/events` shows the empty state with the WhatsApp button, and the past list still renders. Pinned in Task 1 (`splitEvents` with only past events) and Task 6 (captured with no seed rows).
4. **Filters.** A filter that matches nothing says so in a plain line. The chip row scrolls sideways and never wraps. Every chip is at least 44px. Pinned in Task 2 and Task 6 (measured).
5. **The fixed action bar never covers content.** At 360, the last element of the event page is fully visible above the bar and the tab bar. Pinned in Task 4 (footer clearance) and Task 6 (screenshot of the page bottom).
6. **Layout shift on `/events`.** The audit measured a CLS of 0.87. Target under 0.1, measured in Task 6.

---

### Task 0: Local test rows (driver or artemis; no code change)

The local database (container `cck-revamp-pg`, db `cck_local`) holds the 9 real public events. None is upcoming, 3 have no cover, and there are no photos. Without seed rows the open-registration state, the action bar and season photos cannot be seen.

**Files (outside the repo):** `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/pr2/seed/insert.sql` and `delete.sql`.

- [ ] **Step 1.** Write `insert.sql`. Every row is labelled in its title or caption: `Local test row - not a real event`.
  - Event A: `REGISTRATION_OPEN`, dated 12 December 2026, Nairobi, workshop, with a venue and time. `lumaUrl` is the real Nairobi Luma page `https://luma.com/sbsa789m`. Give it a cover from an existing local poster path.
  - Event B: `SOLD_OUT`, dated 19 December 2026, Mombasa, meetup, no cover.
  - Photos: four `meetup_photos` rows for one real past event in the live season.
    - Set `storageKey` to NULL, so the reader uses `url` as-is (`src/lib/data.ts:424-426`).
    - Each `url` is a path to an image already in `public/` and listed in `src/components/karibu/photos.ts`.
    - Each caption is labelled.
    - Open one in the browser before capturing, to confirm it renders.
- [ ] **Step 2.** Write `delete.sql`. It removes exactly those rows by their label.
- [ ] **Step 3.** Run both through `docker exec -i cck-revamp-pg psql -U postgres -d cck_local -v ON_ERROR_STOP=1` and quote the row counts before and after.
  - Insert at the start of Task 6.
  - Capture with the rows, delete them, then capture the empty states.
  - Never run either file against any other database.

### Task 1: Event list and action logic (pure, tested)

**Files:**
- Create: `src/lib/events/event-list.ts`
- Create: `src/lib/events/__tests__/event-list.test.ts`

- [ ] **Step 1. Write failing tests for these functions:**
  - `splitEvents(events)` returns `{ upcoming, past }`.
    - `upcoming` is sorted soonest first; `past` newest first.
    - Past is decided by `isEventPast(event.date, now)` or status `completed`, never by status alone.
  - `groupByMonth(past)` returns `{ key: "2026-10", label: "October 2026", events }[]` in order. Dates are formatted in `Africa/Nairobi`.
  - `filterEvents(events, { city, type })`. `"all"` matches everything. City is compared case-insensitively against `event.city`.
  - `eventAction(event)` returns `"register" | "sold-out" | "ended" | "none"`:
    - `"ended"` when the event is past;
    - `"sold-out"` when it is not past and the status is `sold-out`;
    - `"register"` when it is not past, the status is upcoming or registration-open, and it has `registrationUrl` or `lumaUrl`;
    - otherwise `"none"`.
  - `isEventPast(date)` (`src/lib/event-dates.ts:46`) takes no `now` and reads today in EAT. So these helpers take no `now` either, and tests pin the clock with `vi.useFakeTimers()` and `vi.setSystemTime(...)`, restoring it in `afterEach`.
  - Cases to cover:
    - an empty list;
    - only past events;
    - an event today (date equals now, in Nairobi);
    - status `registration-open` with a past date gives `"ended"`;
    - an invalid date keeps the event in `past` and does not throw.
- [ ] **Step 2.** Run `npx vitest run src/lib/events/__tests__/event-list.test.ts` and watch it fail.
- [ ] **Step 3.** Implement. Reuse `isEventPast` from `src/lib/event-dates.ts` and the type labels the current `KaribuEvents.tsx` uses. Read `src/components/karibu/event-filter.ts` first, keep `resolveInitialFilter` working, and extend it rather than duplicating it.
- [ ] **Step 4.** Run the test until it passes, then the gate, then commit: `feat(events): add tested event list, grouping, filter and action helpers`.

### Task 2: `/events` page

**Files:**
- Create: `public/brand/clawd.svg` (copy of `clawd-default.svg`, unchanged) and `src/components/karibu/kit/Clawd.tsx`, exported from the kit index:
  - `next/image` with `unoptimized`, `alt=""` and `aria-hidden`; the words beside it carry the meaning;
  - sizes `sm` (48px wide) and `md` (72px wide);
  - no hex colours in TSX, because the colour lives in the SVG file.
- Modify: `src/components/karibu/KaribuEvents.tsx` (251 lines)
- Modify: `src/app/events/page.tsx` only if the props change
- Check: `src/app/events/loading.tsx` (its skeleton must match the new layout, so the swap does not jump)

Order at 360, following the prototype:
1. `h1` "Events" and one lead line. Use the prototype's text, which names the three cities.
2. **Filter bar.**
   - Sticky under the 56px header (`top-header`), opaque paper.
   - One row that scrolls sideways: city chips ("All cities", then each city present in the data, in a fixed order Nairobi, Mombasa, Kisumu, then any other) plus a type `select` styled as a chip.
   - Chips are `rounded-full`, `min-h-11`, `aria-pressed`.
   - State lives in the URL search params, as `resolveInitialFilter` does today, so a filtered view can be shared.
3. **"Coming up."** One `EventTicket` per upcoming event. When there is none, the empty state from the prototype: `Clawd` (`md`) above a bold line, a soft line, and a primary `Button` "Get a heads-up on WhatsApp" (`external`, to the WhatsApp link from `useSocialLinks`).
4. **"Past events."**
   - Grouped by month. Each month has a `text-small font-semibold text-ink-muted` label and an `EventRow` list with `divide-y divide-sand border-y border-sand`, as on Home.
   - Titles go through `splitTitleCity`/`splitEventTitle`, as `EventRow` already does.
   - Show the first 8 past events, then an outline `Button` "Show earlier events" that reveals the rest in place. This is client state; there is no pagination route.
   - A filter that matches nothing shows "No past events match these filters." in an `aria-live="polite"` region. No count anywhere.
5. `CtaBand` stays at the end, if it renders on the new tokens. Check its buttons measure 52px; if they do not, move them to `Button`.

- [ ] **Step 0. Find the layout shift before changing anything.**
  - On the current `/events` at 360, record every `layout-shift` entry with its `sources`, using a `PerformanceObserver` with `buffered: true`. Do this during load, then after one filter tap.
  - Quote the top three sources by value.
  - The candidates are the `loading.tsx` skeleton swap, `framer-motion`/`AnimatePresence`, and images without fixed dimensions. Fix what the evidence names, and measure again after Task 2.
- [ ] **Step 1.** Drop `framer-motion` and `AnimatePresence` from this component, unless Step 0 shows they are not involved. Filtering then re-renders the list with no animation.
- [ ] **Step 2.** Build the order above with `Button`, `EventTicket`, `EventRow` and `SectionHeading` from the kit.
- [ ] **Step 3.** Update `src/app/events/loading.tsx` so it is the same shape: an `h1` bar, a chip row, four 64px row placeholders.
- [ ] **Step 4.**
  - If `EventCard` (`src/components/karibu/kit/EventCard.tsx`) has no importer left after Tasks 2 and 3, delete it and its export from `kit/index.ts`.
  - Check with `grep -rn "EventCard" src` before and after, and quote both.
- [ ] **Step 5.** Gate, then commit: `feat(events): rebuild the events page as dated rows with sticky filters`.

### Task 3: Event page

**Files:**
- Modify: `src/components/karibu/KaribuEventDetail.tsx` (551 lines)
- Modify: `src/components/karibu/KaribuDemoRequestForm.tsx` (fields move from its `inputCls()` to `INPUT` and `Field`)
- Check only: `EventBodyTabs.tsx`, `KaribuWinnersSection.tsx`, `KaribuProjectsSection.tsx`, `conversations/EventQaBlock.tsx`. Fix text under 13px and targets under 44px only where Task 6 measures them; do not restyle what cannot be seen locally.

Order at 360, following the prototype:
1. A back link "All events" to `/events`: 44px tall, with a left chevron.
2. **Status chip.**
   - "Registration open" (clay) when `eventAction` is `register`.
   - "Sold out" when `sold-out`.
   - "This event has ended" when `ended`.
   - Then the city and type chips (`BADGE_*` from the kit).
3. **`h1` and lead.**
   - The `h1` is the title with the city stripped by `splitTitleCity`; the city stays in the chips and the facts.
   - The lead is `event.description`.
4. **Facts list.**
   - A `dl` with an icon per row (`Clock`, `MapPin`, `Tag` from lucide-react, `aria-hidden`):
     - When: full date, and the time on a second line;
     - Where: venue, and the city on a second line, plus a "Map" link if the event has a map URL field; otherwise no link;
     - Cost: "Free", with the type on a second line.
   - Seats stay out. The `capacity` row is dropped, since public copy carries no counts.
5. **Action.**
   - `register`: primary `Button` "Register for free" (`external`, to `registrationUrl || lumaUrl`), then outline `Button` "Ask a question" (`external`, WhatsApp).
   - `sold-out`: outline `Button` "Sold out. Get told about the next one" (`external`, WhatsApp).
   - `ended`: outline `Button` "Read the recap" when `recapHref` exists; otherwise nothing.
   - `none`: nothing.
6. **Cover.** The square poster, `object-contain`, below the facts. On desktop it stays in the right rail with the facts card, as today.
7. **Body.** `EventBodyTabs` with About, Winners, Projects and Judges, unchanged in logic. Inside About, the sections keep their current order. Section headings use `SectionHeading`, body text `text-body`, prose at a 65-character measure.
8. **"More events."** An `EventRow` list (not `EventCard`).

- [ ] **Step 1.** Replace the header block, rail card and action markup with the order above, using `eventAction` from Task 1. Keep `Reveal` only around below-the-fold body content.
- [ ] **Step 2.** Remove every `rounded-full` button, every `text-[15px]`/`text-sm` action, and every em dash in strings.
- [ ] **Step 3.** Move `KaribuDemoRequestForm` to `Field` and `INPUT`, with `Button` for submit (including `loading`).
- [ ] **Step 4.** Gate, then commit: `feat(events): put date, place and cost first on the event page`.

### Task 4: Fixed action bar while registration is open

**Files:**
- Create: `src/components/karibu/EventActionBar.tsx`. A plain component with no hooks. It is rendered from the client `KaribuEventDetail`, so it runs as a client component; that is fine.
- Modify: `KaribuEventDetail.tsx`
- Modify: `src/components/karibu/KaribuFooter.tsx:40` (bottom padding)

- [ ] **Step 1.** Render the bar only when `eventAction === "register"`. Hide it at `lg` and up, where the rail is visible.
  - Position: `fixed inset-x-0`, sitting directly above the bottom tabs: `bottom-[calc(var(--spacing-tabs)+env(safe-area-inset-bottom))]`. This is the same expression the footer uses for its bottom padding (`KaribuFooter.tsx:40`). `--spacing-tabs` is 62px, at `globals.css:229`. Add nothing to `globals.css`.
  - Look: opaque `bg-paper` with a top `border-sand`.
  - Content: the short date ("Sat 12 Dec") and the primary `Button` "Register for free" (`external`).
  - Height: 52px button plus 12px padding.
- [ ] **Step 2. Clearance.**
  - The footer follows `main`, so at the end of the scroll the bar would cover the footer's last lines. The clearance belongs in the footer, not in `main`.
  - Mark the bar `data-action-bar`.
  - In `KaribuFooter.tsx`, add an arbitrary variant that raises the bottom padding by the bar's height while the bar is on the page, for example `[body:has([data-action-bar])_&]:pb-[calc(2rem+var(--spacing-tabs)+76px+env(safe-area-inset-bottom))]`, with `lg:pb-8` unchanged.
  - Nothing goes in `globals.css`.
  - Prove it with a screenshot of the bottom of the event page at 360: the footer's last line sits above the bar.
- [ ] **Step 3.** Gate, then commit: `feat(events): keep the register button in reach while registration is open`.

### Task 5: Season page

**Files:**
- Modify: `src/components/karibu/KaribuSeason.tsx` (148 lines, server)

Order at 360:
1. `h1` with the season name, then one lead line with the season's date range.
2. **"Coming up"** and **"So far"**: `EventRow` lists, as on Home.
3. **Recaps and reports.** One row per item: title, kind, date. A `Button`-sized row link, not a card grid.
4. **Photos.** A two-column grid of `Photo` (4/3), each with its caption, at most six, with "See all photos" only if a gallery route exists. Check with `ls src/app`; do not invent a route.
5. **Posts.** Rows: date, title, one-line summary.
6. Every section is hidden when it is empty, except "So far". When nothing has happened, it says "Nothing has happened yet this season.", with `Clawd` (`sm`) beside it.

- [ ] **Step 1.** Build it on `SectionHeading`, `EventRow`, `Photo` and `Button`.
- [ ] **Step 2.** Gate, then commit: `feat(season): rebuild the season page as one list of what happened`.

### Task 6: Rendered proof, gate, pull request

Reuse the PR 1 scripts in `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/pr1/scripts/` (`proof/common.py`, `capture.py`, `measure.py`, `sheets.py`, `proofpage/`). Copy them to `.../pr2/scripts/` and change `PAGES`, `OUT` and the page list. Do not edit the PR 1 copies.

- [ ] **Step 1.** Run Task 0's insert and quote the counts.
- [ ] **Step 2. Capture at 360x800 in the four theme states:**
  - `/events`, unfiltered and filtered to Kisumu;
  - a filter with no match;
  - Event A (registration open: top, middle, bottom with the bar);
  - Event B (sold out);
  - one real ended event with a recap, and one without;
  - `/events/<A>/attending`;
  - `/season/<live season>` with photos.
  
  Also capture `/events` and Event A at 768 and 1440.
- [ ] **Step 3. Measure at 360 on every page above:**
  - `scrollWidth` (also at 320, with a 100-character title injected into the `h1` and a row);
  - text under 13px;
  - tap targets under 44px;
  - page height against the audit's number in `.../audit-data/metrics/`;
  - CLS on `/events`, using a `PerformanceObserver` for `layout-shift` during load plus one filter tap;
  - console errors.
- [ ] **Step 4.** Run Task 0's delete and quote the counts. Capture `/events` again with no upcoming event, light and dark.
- [ ] **Step 5.** Gate, `npm run build` (with the placeholder Supabase variables), `/code-review`.
- [ ] **Step 6.** Publish the proof page (before beside after, four theme states, measurements) as a new private artifact.
- [ ] **Step 7.** Push `feat/karibu-rebuilt-pr2`, then `gh pr create`. In the body:
  - the artifact link;
  - the numbers;
  - any check that did not pass;
  - the sub-sections not restyled because they could not be seen locally.
  
  Peter merges.

## Not in this plan

- **The no-JavaScript skeleton.** Pages that stream through `app/loading.tsx` or `events/loading.tsx` show the skeleton with JavaScript off. Deleting those files trades the instant skeleton for visible content. That is Peter's call, raised separately.
- **Winners, projects, judges and the Q&A block.** These inherit the kit, but are restyled only if a local seed shows them. Impact Lab data stays out of the local database.
- **Turning `KaribuEventDetail` into a server component.**
- **The other public pages** (PR 3).
