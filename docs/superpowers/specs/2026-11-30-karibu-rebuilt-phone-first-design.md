# Karibu rebuilt: phone-first public site

Date: 30 November 2026. Branch `feat/mobile-first-revamp` (worktree `cck-revamp`), based on `449438c`.

## Why

Peter, 30 Nov 2026: the live site "is literally very vibe coded and terrible in some places
especially in phone, it's not a mobile first app". The live site is PR #224, which merged without
anyone seeing it rendered. The audit of the live site at 360 by 800 found the reasons in numbers:
home is 6,265px for about 450 words, the footer is 1,260px on every page, the bottom bar is absent
on the first screen, past events show a month but no day, and the code carries 39 text sizes with
no shared scale.

- Audit, with screenshots: https://claude.ai/artifact/QDvtY9SA3aN4pUpQU8cWEF
- Approved phone prototype: https://claude.ai/artifact/NoG2pLjkzWu8NMPHhfKXuY
- Sources, screenshots, code sweep, per-page metrics:
  `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/`

## Rulings this design rests on

All by Peter, by tap, 30 Nov 2026 unless dated otherwise.

1. Scope is the entire public site. Admin, dashboard, judge and timer are out.
2. Keep Karibu: palette, logo and serif stay. Layout, type scale, spacing, components, phone
   navigation and photo treatment are rebuilt. One direction.
3. Direction "Karibu rebuilt" is approved: "Yes, build it".
4. Three pull requests, each with phone screenshots (light and dark, real events on screen)
   before he merges.
5. Home headline: "Learn Claude with people near you." Free and volunteer-run go in the line
   under it.
6. Standing from 23 Oct 2026: five-door structure, no counts or stats in public copy, real event
   photos only, no "official Anthropic" claim, plain English (no Swahili in copy), redesign
   rather than remove.

## The direction in one paragraph

Words on paper. Photos shown clean with a caption, never under a wash with text on top. Events are
dated rows with a small cover at the right; the next event is a ticket card with the date stub.
One clay action per screen. On a phone, five fixed bottom tabs (Home, Events, Learn, Showcase,
Menu) from the first paint, and everything else in a sheet that rises from the bottom. A 56px
header that always shows the site name and one Join button. Form fields 52px tall with 16px text.

## System (PR 1 builds this; every later page uses it)

Tokens go in `src/app/globals.css` (`:root` plus the `@theme inline` block) so they exist as
utilities. No new arbitrary `text-[Npx]` in rebuilt files.

| Token | Value | Use |
|---|---|---|
| `text-display` | 34px / 1.08, Fraunces 500 | page headline on phone; 44px at `sm`, 56px at `lg` |
| `text-title` | 26px / 1.15, Fraunces 500 | section heading; 32px at `sm` |
| `text-subtitle` | 19px / 1.3, Inter 600 | card and row titles |
| `text-body` | 16px / 1.55, Inter 400 | running text, inputs |
| `text-small` | 14px / 1.45 | secondary lines |
| `text-caption` | 13px / 1.4 | captions, meta. Nothing smaller anywhere |
| `rounded-ctl` 8px, `rounded-card` 12px, `rounded-panel` 20px | | pills stay `rounded-full` and are chips only |
| spacing | 4, 8, 12, 16, 24, 32, 48 (Tailwind scale) | section gap on phone is 48px, not 90px+ |
| control height | 52px buttons and fields, 44px minimum for any tap target | |
| chrome | header 56px fixed height (no shrink), tab bar 62px plus bottom safe area | |

Fonts on public pages: Fraunces (display) and Inter (body) only. Newsreader and JetBrains Mono
stop being painted on rebuilt pages; their loaders leave `layout.tsx` in PR 3 when the last usage
is gone. Small-capital labels with wide tracking are retired; a section is introduced by its
heading alone.

Kit (`src/components/karibu/kit/`): a real `Button` component (primary, outline, quiet; 52px;
`loading` and `disabled` with a visible reason slot; pressed state via `active:`), `EventRow`,
`EventTicket`, `Photo` (image plus caption, fixed aspect ratio), `SectionHeading`, `Field` at
52px. `tokens.ts` class strings are rewritten onto the new scale and `PAIRINGS` stays the source
for the contrast test. Dark panels keep using `--panel-dark`, never `bg-ink`.

## Chrome (PR 1)

- **Header**: 56px, sticky, opaque paper. Logo, "Claude Community Kenya" in text at every width,
  one Join button. From `lg` up it also shows the five doors as links and the bottom tabs are not
  rendered. The appearance switch moves into the menu sheet.
- **Bottom tabs** (below `lg`): Home, Events, Learn, Showcase, Menu. Rendered on the server, on
  every Karibu page, from the first paint. Opaque. 13px labels. Padding for
  `env(safe-area-inset-bottom)`; the viewport export gains `viewportFit: "cover"`.
- **Menu sheet**: Reports, About, Get involved, Questions, Code of conduct; Appearance (Light,
  Dark, System); Discord and WhatsApp; Sign in, or Account and Sign out when signed in. Focus is
  trapped, Escape and backdrop close it, focus returns to the Menu tab.
- **Announcement band**: not shown below `lg`. Its live sentence (next event, or last event's
  result) appears on Home as the event strip, which is where it matters on a phone. It stays above
  the header from `lg` up. This narrows Peter's 5 Sep 2026 "band on every page" note to desktop;
  called out in the PR for his eye.
- **Footer**: one compact block, at most about 480px tall on a phone: name and one line, the three
  link groups in two columns, email signup, small print. The word "Karibu" leaves the copy.
- **Page paint**: `themeColor` follows the theme (paper light, paper dark) and `body` takes the
  paper colour on Karibu routes, so overscroll is not black.
- **PageTransition**: the server no longer sends `opacity: 0`. Content is visible without
  JavaScript; the fade runs only on client navigation, and not at all under reduced motion.

## Pages

### PR 1: system, chrome, Home

Home at 360px, in order, target at most five screens including the footer:

1. Headline "Learn Claude with people near you.", one line saying it is free and volunteer-run,
   primary "Join on WhatsApp", secondary "See events".
2. One real photo, clean, with a caption naming the event.
3. Event strip: the next event as a ticket; when none is scheduled, the last event as a row with
   "See what happened".
4. Season: while a season is live it shows what has happened and what is left, from real events.
   The "next season is being planned" line appears only when no season is live.
5. What we do: four plain rows, not four cards.
6. Built by members: up to three works; when none are featured the section is a single line
   linking to Showcase.
7. Latest report: one dark panel.
8. How to join: three steps in one band.
9. Questions: three, as an accordion.

No counts. No stock or generated images.

### PR 2: Events, event page, season

Past events as rows (day and month at left, title, city and type, 56px cover at right), grouped by
month, city prefix stripped from titles. City and type as two single-row chip scrollers that stay
reachable. Event page: date, time, place and cost above the fold as a facts list; the cover below
them; a fixed action bar while registration is open; an ended event says so in a plain line and
links to its recap. Season page lists its events with links to recaps and photos.

### PR 3: forms, sign-in, the rest

Sign in, sign up, forgot and reset password, verify email, account data move to Karibu (the
`legacyPrefixes` list empties). Sign-out in the menu. Get involved becomes one short form per role
with optional fields behind "Add links". Showcase, Reports, About, Join, Questions, Code of
conduct, Learn guides, blog, 404 move onto the system. `/projects` redirects to `/showcase`. Stale
facts in guides and FAQ are corrected. The self-description is one sentence used everywhere.

## Verification gate (each PR)

1. `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` pass.
2. Local site against a local database holding the real public events and posts. Screenshots at
   360 by 800, light and dark, every changed page, before and after, plus 768 and 1440 so wider
   layouts are seen and not assumed.
3. Measured at 360px on every changed page: no horizontal overflow, no text under 13px, no tap
   target under 44px, page height recorded against the audit's number.
4. `/code-review`, then push the branch and open the PR with the screenshots. Peter merges.

## Not in this design

- Tablet and desktop were not drawn in the prototype. They follow from the same components with
  wider grids and are shown in each PR's screenshots.
- The Showcase outage on production (two unapplied migrations) is a database step for Peter, owned
  by the non-UI window.
- `globals.css`, `layout.tsx`, `next.config.ts` and `package.json` are shared with the non-UI
  window; it is told before each change to them.
