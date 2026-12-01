# Karibu Rebuilt PR 1 (system, chrome, Home) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the shared size system, the phone chrome (header, bottom tabs, menu sheet, footer) and the rebuilt Home page, so the first screen of every public page and the whole of Home match the approved prototype at 360px.

**Architecture:** Tokens live in `globals.css` and surface as Tailwind utilities; `kit/tokens.ts` class strings are rewritten onto them so existing pages inherit the scale without edits. Chrome is split into three small components (header, bottom tabs, menu sheet) replacing the single 415-line `KaribuNav`. Home keeps its server-component shape and its `loadHomeData()` contract, extended with two fields.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Tailwind v4 (`@theme inline`), vitest (`src/**/__tests__/**/*.test.ts` only; `.tsx` tests are not collected), lucide-react, next-auth v5.

**Spec:** `docs/superpowers/specs/2026-11-30-karibu-rebuilt-phone-first-design.md`. Visual reference for every component: `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/prototype/karibu-rebuilt.html` (open it; class names there are the reference for spacing and structure, the Tailwind tokens below are the implementation).

## Global Constraints

- Work only in `C:/Projects/code/cck-revamp` on `feat/mobile-first-revamp`. Never commit to `main`, never push to `main`, never merge. Stage by path. No `--amend`, no `git stash`. `package-lock.json` is dirty from `npm install`: never stage it.
- Public pages only. Do not touch `src/app/admin`, `dashboard`, `judge`, `timer`, `src/app/api`, `src/lib/impact-lab`, `prisma/`.
- Text sizes on rebuilt files: only `text-display`, `text-title`, `text-subtitle`, `text-body`, `text-small`, `text-caption`. No `text-[Npx]`. Nothing under 13px.
- Radii: `rounded-ctl` (8px), `rounded-card` (12px), `rounded-panel` (20px); `rounded-full` for chips and avatars only.
- Buttons and fields are 52px tall; every tap target is at least 44px.
- Fonts on rebuilt files: `font-display` (Fraunces) and `font-inter`. No `font-newsreader`, no `font-mono`.
- No uppercase wide-tracked labels above headings.
- Dark panels use `bg-panel-dark` / `text-on-panel-dark`, never `bg-ink`.
- Copy: plain English, no Swahili (the word "Karibu" does not appear in rendered text), no counts or stats, no em dashes, no "official Anthropic". Home headline is exactly `Learn Claude with people near you.`
- Images: real event photos from `src/components/karibu/photos.ts` only.
- All CSS through Tailwind utilities and CSS variables; no inline `style`.
- `"use client"` only where state, effects or handlers require it.
- Check gate before every commit: `npx tsc --noEmit && npm run lint && npm run test`. `npm run build` before the PR.
- Conventional commits, scope `karibu` or `home`.

## Review Focus

1. A very long event title (90 characters, no spaces in one word) in `EventRow` and `EventTicket` at 320px: wraps or breaks inside the row, never widens the page. Pinned in Task 2 (`splitEventTitle` test) and Task 8 (overflow measurement).
2. Empty database: no next event, no past event, no featured work, no report. Home renders every section's quiet state and no "undefined". Pinned in Task 6 (`seasonProgress` and `lastFinishedEvent` with `[]`).
3. JavaScript off or slow: content is visible, tabs navigate, and the Menu tab still leads somewhere. Pinned in Task 3 (Menu tab is a real link to `#site-links`) and Task 4 (server HTML check).
4. Signed-in visitor: the sheet shows Account and Sign out, not Sign in. Pinned in Task 3 (`sheetAccountLinks` test).
5. Explicit theme choice that disagrees with the system setting (`data-theme="light"` on a dark-mode phone): header, tabs and footer follow `data-theme`. Pinned in Task 8 (four captures: system light, system dark, forced light on dark, forced dark on light).

---

### Task 1: Size, radius and paint tokens

**Files:**
- Modify: `src/app/globals.css` (`:root` block near line 45, `@theme inline` block near line 125, `body` rule near line 394, `.karibu` rule near line 836)
- Modify: `src/components/karibu/kit/tokens.ts`
- Modify: `src/app/layout.tsx:56-60` (viewport export)
- Test: `src/components/karibu/__tests__/type-scale.test.ts` (new), `kit-contrast.test.ts` (existing, must stay green)

**Interfaces:**
- Produces utilities: `text-display` (34px/1.08, `sm` 44px, `lg` 56px via `sm:text-display-sm lg:text-display-lg`), `text-title` (26px/1.15, `sm:text-title-sm` 32px), `text-subtitle` (19px/1.3), `text-body` (16px/1.55), `text-small` (14px/1.45), `text-caption` (13px/1.4), `rounded-ctl`, `rounded-card`, `rounded-panel`, `h-ctl` (52px), `h-header` (56px), `h-tabs` (62px), `font-display`.
- Produces from `tokens.ts` (same export names as today, new values): `WRAP` = `mx-auto max-w-[1180px] px-5 md:px-10`, `H1`, `H2`, `SUBHEAD`, `LEAD`, `META`, `LINK`, `BTN_PRIMARY`, `BTN_OUTLINE`, `INPUT`, `CARD`, `PANEL_DARK`; new `BTN_QUIET`. `EYEBROW` stays exported (other pages still import it) but is rewritten to `font-inter text-caption font-semibold text-clay` with no uppercase and no tracking.

- [ ] **Step 1: Write the failing test** `type-scale.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as tokens from "../kit/tokens";

const css = readFileSync("src/app/globals.css", "utf8");

describe("type scale", () => {
  it.each([
    ["--text-display", "34px"], ["--text-title", "26px"], ["--text-subtitle", "19px"],
    ["--text-body", "16px"], ["--text-small", "14px"], ["--text-caption", "13px"],
    ["--radius-ctl", "8px"], ["--radius-card", "12px"], ["--radius-panel", "20px"],
  ])("globals.css defines %s as %s", (name, value) => {
    expect(css).toMatch(new RegExp(`${name}:\\s*${value}`));
  });

  it("kit class strings carry no arbitrary text size, no uppercase, no newsreader", () => {
    for (const [name, value] of Object.entries(tokens)) {
      if (typeof value !== "string") continue;
      expect(value, name).not.toMatch(/text-\[\d/);
      expect(value, name).not.toMatch(/\buppercase\b|tracking-\[0\.[12]/);
      expect(value, name).not.toMatch(/font-newsreader/);
    }
  });

  it("buttons and inputs are 52px tall", () => {
    for (const name of ["BTN_PRIMARY", "BTN_OUTLINE", "BTN_QUIET", "INPUT"] as const) {
      expect(tokens[name]).toMatch(/\b(min-h|h)-ctl\b/);
    }
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/components/karibu/__tests__/type-scale.test.ts`. Expected: FAIL (tokens missing, `BTN_QUIET` undefined).
- [ ] **Step 3:** Add the tokens to the `@theme inline` block (`--text-display: 34px; --text-display--line-height: 1.08;` and so on for each size, the `-sm`/`-lg` steps, `--radius-ctl|card|panel`, `--spacing-ctl: 52px; --spacing-header: 56px; --spacing-tabs: 62px;`, `--font-display: var(--font-fraunces), Georgia, serif`). Buttons become `rounded-card` (12px), not pills.
- [ ] **Step 4:** Rewrite the `tokens.ts` strings onto the utilities. Keep every existing export name. Keep `PAIRINGS` unchanged unless a colour changes (none should).
- [ ] **Step 5:** Page paint. In `globals.css`, give `body:has(.karibu)` `background: var(--paper)`. In `layout.tsx` set `viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F4EEE3" }, { media: "(prefers-color-scheme: dark)", color: "#1a1714" }] }`.
- [ ] **Step 6:** Run `npx vitest run src/components/karibu/__tests__` and `npx tsc --noEmit`. Expected: PASS, including `kit-contrast`.
- [ ] **Step 7:** Commit: `git add src/app/globals.css src/app/layout.tsx src/components/karibu/kit/tokens.ts src/components/karibu/__tests__/type-scale.test.ts` then `git commit -m "feat(karibu): add the shared type, radius and control-size scale"`.

### Task 2: Kit components

**Files:**
- Create: `src/components/karibu/kit/Button.tsx`, `SectionHeading.tsx`, `Photo.tsx`, `EventRow.tsx`, `EventTicket.tsx`, `event-title.ts`
- Modify: `src/components/karibu/kit/index.ts` (export the new parts)
- Test: `src/components/karibu/__tests__/event-title.test.ts` (new)

**Interfaces:**
- Consumes: Task 1 utilities and `tokens.ts`; `Event` from `@/lib/types`; `event-format.ts` helpers already in the kit.
- Produces:
  - `splitEventTitle(title: string, city: string): string` in `event-title.ts`.
  - `eventDayMonth(date: string): { day: string; month: string }` ("24", "Oct") in `event-title.ts`, parsing `YYYY-MM-DD` without a timezone shift.
  - `<Button variant="primary" | "outline" | "quiet" href? type? loading? disabled? reason? className?>`; renders `Link` when `href` is set, otherwise `button`. When `disabled` and `reason` are both set, the reason is rendered as `text-caption` text under the button and linked with `aria-describedby`.
  - `<SectionHeading title id? action?: { label: string; href: string }>`: `h2` in `text-title font-display`, optional link at the right.
  - `<Photo src alt caption ratio?: "4/3" | "3/2" | "1/1" priority? sizes>`: `figure`, `next/image`, `rounded-card`, caption in `text-caption text-ink-muted`.
  - `<EventRow event href>`: grid `44px | 1fr | 56px`; day over month at left, title (`text-subtitle`, through `splitEventTitle`) and "City · Type" (`text-small`), 56px square cover at right (omitted when the event has no cover, never a placeholder).
  - `<EventTicket event href actionLabel>`: date stub at left with a dashed divider, title, "Day, time · Venue, City", one primary `Button`.

- [ ] **Step 1: Write the failing test** `event-title.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { eventDayMonth, splitEventTitle } from "../kit/event-title";

describe("splitEventTitle", () => {
  it.each([
    ["Nairobi | Claude Meetup", "Nairobi", "Claude Meetup"],
    ["Nairobi | Claude Meetup Part 2", "Nairobi", "Claude Meetup Part 2"],
    ["Claude For Everyone | Mombasa", "Mombasa", "Claude For Everyone"],
    ["Nairobi | Fable 5.1 Build Day", "nairobi", "Fable 5.1 Build Day"],
    ["Impact Lab: AI Mashinani 02", "Nairobi", "Impact Lab: AI Mashinani 02"],
    ["Mombasa", "Mombasa", "Mombasa"],
    ["", "Nairobi", ""],
  ])("%s in %s becomes %s", (title, city, expected) => {
    expect(splitEventTitle(title, city)).toBe(expected);
  });
});

describe("eventDayMonth", () => {
  it("reads the calendar day without a timezone shift", () => {
    expect(eventDayMonth("2026-10-24")).toEqual({ day: "24", month: "Oct" });
    expect(eventDayMonth("2026-01-01")).toEqual({ day: "1", month: "Jan" });
  });
  it("returns empty parts for a bad date", () => {
    expect(eventDayMonth("not-a-date")).toEqual({ day: "", month: "" });
  });
});
```

- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `event-title.ts`. `splitEventTitle` removes a leading `"<city> | "` or trailing `" | <city>"` (case-insensitive) and returns the title unchanged if that would leave it empty.
- [ ] **Step 4:** Implement the five components. Titles get `break-words` and `min-w-0` so a long word cannot widen the row. Pressed state: `active:translate-y-px active:bg-band-bg-hover` on primary, `active:bg-paper-alt` on outline and quiet.
- [ ] **Step 5:** Run `npx vitest run src/components/karibu/__tests__/event-title.test.ts && npx tsc --noEmit && npm run lint`. Expected: PASS.
- [ ] **Step 6:** Commit the six new files, the test and `kit/index.ts`: `feat(karibu): add Button, SectionHeading, Photo, EventRow and EventTicket to the kit`.

### Task 3: Header, bottom tabs, menu sheet

**Files:**
- Modify: `src/components/karibu/nav-links.ts`
- Create: `src/components/karibu/KaribuHeader.tsx`, `KaribuTabs.tsx`, `KaribuMenuSheet.tsx`
- Modify: `src/components/karibu/KaribuNav.tsx` (becomes a thin client wrapper that owns `menuOpen` and renders the three parts; all scroll listeners are deleted)
- Modify: `src/components/karibu/KaribuThemeToggle.tsx` (add a three-way `variant="segmented"`: Light, Dark, System; writes `cck-theme` to `localStorage` and removes it for System)
- Test: `src/components/karibu/__tests__/nav-links.test.ts` (extend)

**Interfaces:**
- Produces from `nav-links.ts`:
  - `TAB_NAV: readonly NavItem[]` = Home `/`, Events `/events`, Learn `/resources`, Showcase `/showcase` (the Menu tab is not a `NavItem`; it is a button).
  - `SHEET_NAV: readonly NavItem[]` = Reports `/reports` (alsoActiveOn `/impact-lab`, `/conversations`), About `/about`, Get involved `/get-involved`, Questions `/faq`, Code of conduct `/code-of-conduct`.
  - `sheetAccountLinks(isAuthed: boolean): Array<{ label: string; href?: string; action?: "signOut" }>`: signed out gives `[{ label: "Sign in", href: "/login" }]`; signed in gives `[{ label: "Account", href: "/account" }, { label: "Sign out", action: "signOut" }]`.
  - `PRIMARY_NAV`, `JOIN_NAV`, `isNavActive` keep their current shape (desktop header and tests use them). `BOTTOM_BAR_NAV` is removed.
- `KaribuHeader({ onOpenMenu })`: `sticky top-0 z-50 h-header bg-paper border-b border-sand`, no blur, no height change. Logo, the text "Claude Community Kenya" (`text-small font-semibold`, truncates), one `Button` "Join" to `/join`. From `lg`: `PRIMARY_NAV` links and a sign-in or account link.
- `KaribuTabs({ menuOpen, onOpenMenu })`: `nav aria-label="Primary"`, `fixed inset-x-0 bottom-0 z-40 lg:hidden bg-paper border-t border-sand`, `grid-cols-5`, each cell `min-h-[var(--spacing-tabs)]`, bottom padding `pb-[env(safe-area-inset-bottom)]`, labels `text-caption`. Rendered unconditionally (no `pastHero`). The fifth cell is `<a href="#site-links">` with `role="button"`, `aria-haspopup="dialog"`, `aria-expanded`; its click handler calls `preventDefault()` and `onOpenMenu()`, so without JavaScript it jumps to the footer links.
- `KaribuMenuSheet({ open, onClose })`: `role="dialog" aria-modal="true" aria-label="Menu"`, slides up from the bottom, `max-h-[85dvh]`, `rounded-t-panel`, focus moves to the sheet on open and back to the Menu tab on close, Escape and backdrop close it, body scroll is locked while open. Content order: `SHEET_NAV`; Appearance (segmented toggle); WhatsApp and Discord (from `useSocialLinks()`); account links from `sheetAccountLinks`, where `signOut` calls `signOut({ callbackUrl: "/" })` from `next-auth/react`.

- [ ] **Step 1: Extend the failing test** `nav-links.test.ts`:

```ts
it("gives phones four tabs and five sheet links, with no route in both", () => {
  expect(TAB_NAV.map((i) => i.label)).toEqual(["Home", "Events", "Learn", "Showcase"]);
  expect(SHEET_NAV.map((i) => i.label)).toEqual([
    "Reports", "About", "Get involved", "Questions", "Code of conduct",
  ]);
  const tabs = new Set(TAB_NAV.map((i) => i.href));
  expect(SHEET_NAV.some((i) => tabs.has(i.href))).toBe(false);
});

it("offers sign out only to a signed-in visitor", () => {
  expect(sheetAccountLinks(false)).toEqual([{ label: "Sign in", href: "/login" }]);
  expect(sheetAccountLinks(true)).toEqual([
    { label: "Account", href: "/account" },
    { label: "Sign out", action: "signOut" },
  ]);
});
```

Remove or rewrite any existing assertion on `BOTTOM_BAR_NAV`.

- [ ] **Step 2:** Run `npx vitest run src/components/karibu/__tests__/nav-links.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `nav-links.ts`, then the three components and the wrapper. Reuse the existing focus-trap logic (`__tests__/focus-trap.test.ts` must stay green; if the trap lives inline in `KaribuNav.tsx`, move it with the sheet).
- [ ] **Step 4:** Run `npx vitest run src/components/karibu/__tests__ && npx tsc --noEmit && npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit the listed files: `feat(karibu): rebuild phone navigation as fixed tabs and a bottom sheet`.

### Task 4: Layout shell

**Files:**
- Modify: `src/components/layout/ConditionalLayout.tsx:70-90`
- Modify: `src/components/layout/PageTransition.tsx`
- Modify: `src/components/karibu/Marquee.tsx` (root element gains `hidden lg:block`)

**Interfaces:**
- Consumes: `KaribuNav` from Task 3.
- Produces: on Karibu routes `main#main-content` carries `pb-[calc(var(--spacing-tabs)+env(safe-area-inset-bottom))] lg:pb-0` so the fixed tabs never cover content.

- [ ] **Step 1:** `PageTransition`: render `<motion.div initial={false} ...>` so the server HTML has no `opacity:0`; keep the reduced-motion branch. The fade on client navigation is dropped rather than re-keyed (YAGNI).
- [ ] **Step 2:** `ConditionalLayout`: apply the `main` padding on Karibu routes only. `Marquee`: add `hidden lg:block` to its root; `Marquee.test.ts` must stay green.
- [ ] **Step 3: Verify.** With the dev server on port 3100: `curl -s http://localhost:3100/ | grep -c 'opacity:0'` prints `0`, and `curl -s http://localhost:3100/ | grep -c 'aria-label="Primary"'` prints at least `1` (tabs are in the server HTML).
- [ ] **Step 4:** `npx tsc --noEmit && npm run lint && npm run test`. Expected: PASS.
- [ ] **Step 5:** Commit the three files: `fix(karibu): send pages visible and keep the tab bar clear of content`.

### Task 5: Footer

**Files:**
- Modify: `src/components/karibu/KaribuFooter.tsx`
- Test: `src/components/karibu/__tests__/footer-links.test.ts` (extend)

**Interfaces:**
- Consumes: `FOOTER_EXPLORE`, `FOOTER_GET_INVOLVED` from `footer-links.ts` (unchanged), `KaribuNewsletterForm`.
- Produces: the link block carries `id="site-links"` (target of the Menu tab without JavaScript).

- [ ] **Step 1: Add the failing test:**

```ts
it("footer copy is plain English and anchors the no-JS menu target", () => {
  const src = readFileSync("src/components/karibu/KaribuFooter.tsx", "utf8");
  expect(src).not.toMatch(/Karibu\./);
  expect(src).toMatch(/id="site-links"/);
});
```

- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Rebuild the footer as one block: logo and name with the line "An independent, volunteer-run community for people in Kenya learning and building with Claude."; the three link groups in a two-column grid with 44px rows and `text-small`; the email form on one row (field plus button, both `h-ctl`); small print in `text-caption`. Vertical padding 32px. Target height at 360px: 480px or less (measured in Task 8). Keep `bg-footer-bg` tokens and the existing disclaimer wording.
- [ ] **Step 4:** Run the test, `tsc`, lint. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(karibu): compact the footer to one phone screen or less`.

### Task 6: Home data

**Files:**
- Modify: `src/lib/home/home-data.ts`
- Test: `src/lib/home/__tests__/home-data.test.ts` (extend)

**Interfaces:**
- Produces:
  - `seasonProgress(events: Event[], today: string): { held: Event[]; ahead: Event[] }`: `held` is events dated before `today`, newest first; `ahead` is `today` or later, soonest first.
  - `lastFinishedEvent(events: Event[], today: string): Event | null`.
  - `HomeData` gains `seasonHeld: Event[]` (at most 3), and `lastEvent: Event | null`. `seasonDates` stays and is filled from `ahead`.

- [ ] **Step 1: Write the failing tests** (use the file's existing event factory if it has one):

```ts
describe("seasonProgress", () => {
  const ev = (date: string) => ({ ...baseEvent, slug: date, date });
  it("splits a live season into held and ahead around today", () => {
    const r = seasonProgress([ev("2026-10-16"), ev("2026-12-05"), ev("2026-10-24"), ev("2026-11-30")], "2026-11-30");
    expect(r.held.map((e) => e.date)).toEqual(["2026-10-24", "2026-10-16"]);
    expect(r.ahead.map((e) => e.date)).toEqual(["2026-11-30", "2026-12-05"]);
  });
  it("returns two empty lists for no events", () => {
    expect(seasonProgress([], "2026-11-30")).toEqual({ held: [], ahead: [] });
  });
});

describe("lastFinishedEvent", () => {
  it("is the newest event before today, or null", () => {
    expect(lastFinishedEvent([ev("2026-10-16"), ev("2026-10-24")], "2026-11-30")?.date).toBe("2026-10-24");
    expect(lastFinishedEvent([ev("2026-12-05")], "2026-11-30")).toBeNull();
    expect(lastFinishedEvent([], "2026-11-30")).toBeNull();
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/home/__tests__/home-data.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement both functions and extend `loadHomeData()`; `lastEvent` comes from the same event read the season uses, falling back to the latest past event overall through the existing data-access function for past events, wrapped in `softRead`.
- [ ] **Step 4:** Run the test and `tsc`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(home): report what a live season has held and the last finished event`.

### Task 7: Home page

**Files:**
- Modify: `src/components/karibu/KaribuHome.tsx` (rewritten; local `WRAP`/`KICKER`/`H2`/`LEAD` constants deleted in favour of the kit)
- Modify: `src/components/karibu/HeroMedia.tsx` only if it is still used; otherwise leave it for other pages
- Modify: `src/app/page.tsx` (metadata description only if the headline line is quoted there; the title stays)

**Interfaces:**
- Consumes: `HomeData` (Task 6), kit parts (Task 2), `FaqAccordion`, `WorkCard`, `photos.ts`.

Sections, in order, each a `section` with 48px between them on a phone (`py-6` inside a `space-y-12` stack or equivalent), all inside `WRAP`:

- [ ] **Step 1: Hero.** `h1` "Learn Claude with people near you." in `text-display font-display`. One paragraph: "A free, volunteer-run community for people in Kenya learning and building with Claude. Beginners are welcome." Primary `Button` "Join on WhatsApp" (the WhatsApp link from social links, new tab, with `NewTabNote`), outline `Button` "See events" to `/events`. No photo behind the text.
- [ ] **Step 2: Photo.** One `Photo` (ratio 4/3, `priority`) using `HERO_PHOTO`, caption from `HERO_PHOTO_CREDIT` or the photo's entry in `photos.ts`.
- [ ] **Step 3: Event strip.** `nextEvent` present: `SectionHeading title="Next event"` and `EventTicket` with `actionLabel="See details"`. Absent and `lastEvent` present: `SectionHeading title="Last event"` and `EventRow`, followed by a `LINK` "See what happened". Both absent: one line, "Dates are announced in the WhatsApp group first."
- [ ] **Step 4: Season.** Live season: `SectionHeading title={season.name} action={{ label: "See the season", href: `/season/${season.slug}` }}`, then `seasonDates` as rows under "Coming up" when non-empty and `seasonHeld` as rows under "So far" when non-empty. Not live: the single existing "next season is being planned" sentence.
- [ ] **Step 5: What we do.** `SectionHeading title="What we do"`, then four rows in one bordered list (`divide-y divide-sand`), each a `text-subtitle` name and a one-sentence `text-small` line, reusing the four existing sentences. No cards, no numerals.
- [ ] **Step 6: Built by members.** With `featured.length > 0`: heading with action "See all work" and up to three `WorkCard`s. Empty: one line "Members post what they build in the Showcase." with a `LINK` to `/showcase`. No empty card.
- [ ] **Step 7: Latest report.** Present: one `PANEL_DARK` block, `rounded-panel`, title, date, one `Button variant="outline"` styled for the dark panel. Absent: section not rendered.
- [ ] **Step 8: How to join.** One `bg-band-bg text-on-band rounded-panel` band, heading "Three steps to join", an ordered list of the three existing steps as plain numbered lines, one button "Join on WhatsApp".
- [ ] **Step 9: Questions.** `SectionHeading title="Questions" action={{ label: "All questions", href: "/faq" }}` and `FaqAccordion items={faqItems}`.
- [ ] **Step 10:** `npx tsc --noEmit && npm run lint && npm run test`. Expected: PASS.
- [ ] **Step 11:** Commit: `feat(home): rebuild the home page phone first on the shared scale`.

### Task 8: Rendered proof, gate, pull request

**Files:**
- Create (outside the repo): screenshots under `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/pr1/`

- [ ] **Step 1:** With the local site on port 3100 and the local database holding real public events, capture with the gstack browse binary (`viewport 360x800 --scale 2`, scroll the page once first, then per-fold `screenshot --viewport`): `/`, `/events`, `/login`, `/this-page-does-not-exist`, and the menu sheet open, each in four theme states (system light, system dark, forced light on a dark system, forced dark on a light system). Then `/` at 768x1024 and 1440x900 in light.
- [ ] **Step 2: Measure** on `/` at 360px with a page script and record the numbers: `document.documentElement.scrollWidth === 360`; no element with text has computed `font-size` under 13px; no `a`, `button` or `input` is under 44px in its smaller dimension; total page height (audit baseline 6,265px, target 4,000px or less); footer height (baseline 1,260px, target 480px or less). Repeat the overflow check at 320px with a 90-character event title injected into the first `EventRow` title node.
- [ ] **Step 3:** Fix anything the captures or numbers show, re-capture, commit fixes as `fix(karibu): ...`.
- [ ] **Step 4:** `npm run build`. Expected: completes with no type or lint errors.
- [ ] **Step 5:** `/code-review` on the branch diff; fix confirmed findings.
- [ ] **Step 6:** `git push -u origin feat/mobile-first-revamp`, then `gh pr create` with: what changed, the before and after screenshots (audit capture beside the new capture for Home and the menu), the measured numbers, the band-on-desktop-only note for Peter, and what PR 2 and PR 3 will cover. Do not merge.
