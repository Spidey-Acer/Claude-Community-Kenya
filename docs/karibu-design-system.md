# The Karibu Design System — a complete guide

> **Karibu** is Swahili for "welcome". It is the warm, light look of every
> public page on claudekenya.org. This guide explains what it is, how it is
> built, and how to use it correctly, from the colours up to whole pages.

---

## 1. The big picture

The site has **two visual identities**, and they never mix:

| | **Karibu** (this guide) | **Terminal Noir** |
|---|---|---|
| Feel | Warm paper, ink, clay. A printed magazine. | Black screen, neon green. A hacker terminal. |
| Where | Every public page: home, events, resources, blog, showcase, reports, about, join, FAQ, login/signup | `/admin/*`, `/dashboard/*`, `/judge`, `/timer` |
| Light/dark | Adapts to the visitor (light by default, dark when asked) | Always dark |
| Code | `src/components/karibu/` | `src/components/admin/`, legacy `layout/` |

**Who decides which identity a page gets?**
`src/components/layout/ConditionalLayout.tsx` looks at the URL:

- `/admin` and `/dashboard` → staff chrome (Terminal Noir).
- `/timer` and `/judge` → no chrome at all (they are projector displays).
- Everything else → wrapped in `<div class="karibu">` with `KaribuNav` on
  top and `KaribuFooter` underneath.

The list of "legacy chrome" paths lives in `src/lib/chrome-path.ts`.

> ⚠️ **Name clash.** "Karibu" also names an *onboarding* feature: the welcome
> modal and banner (`KaribuModal`, `KaribuBanner`, `KaribuFallbackWizard`),
> gated by the `KARIBU_ENABLED` env flag in `src/lib/karibu/feature-flag.ts`.
> That is a *feature*, not the design system. This guide is about the design
> system.

---

## 2. The three layers

Think of Karibu as three layers. Each layer only uses the one below it.

```
┌─────────────────────────────────────────────────────────┐
│ 3. PAGES & CHROME   KaribuHome, KaribuEvents, KaribuNav, │
│                     KaribuFooter, KaribuThemeToggle…     │
├─────────────────────────────────────────────────────────┤
│ 2. PAGE KIT         Masthead, Section, Button, Field,    │
│                     WorkCard, EventRow, Photo…           │
│                     (src/components/karibu/kit/)         │
├─────────────────────────────────────────────────────────┤
│ 1. TOKENS           CSS variables in globals.css         │
│                     + class strings in kit/tokens.ts     │
└─────────────────────────────────────────────────────────┘
```

**The rule:** a page should read like a list of kit parts, not hand-written
markup. If you find yourself typing `bg-[#F4EEE3]` or building your own
button, stop. A token or a kit part already exists.

---

## 3. Layer 1 — Tokens

### 3.1 Colours (CSS variables in `src/app/globals.css`)

Colours are CSS custom properties on `:root`. The `@theme inline` block
registers them as Tailwind utilities, so `--paper` becomes `bg-paper`,
`text-paper`, `border-paper` and so on.

Think of the palette as **paper, ink, clay and sand**:

#### Surfaces: the "paper"
| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#F4EEE3` | `#1a1714` | Page background |
| `--paper-card` | `#FBF7F0` | `#221d17` | Cards, raised surfaces |
| `--paper-alt` | `#EFE7D8` | `#2a231b` | Badges, alternate bands, hover fills |

#### Text: the "ink"
| Token | Light | Dark | Use |
|---|---|---|---|
| `--ink` | `#23201B` | `#F4EEE3` | Headings, main text |
| `--ink-soft` | `#5C5349` | `#C7BEB0` | Lead paragraphs, body copy |
| `--ink-muted` | `#6A6155` | `#9a9082` | Dates, metadata, captions |
| `--ink-faint` | `#756a5c` | `#8f8574` | The quietest text that still passes contrast |

#### Accent: the "clay" (terracotta)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--clay` | `#A84E2D` | `#d2704a` | Links, eyebrows, focus rings, hover borders |
| `--clay-dark` | `#8F4023` | `#A84E2D` | Link hover |
| `--clay-light` | `#E6906F` | `#E6906F` | Accent text on dark panels |

#### Lines: the "sand"
| Token | Light | Dark | Use |
|---|---|---|---|
| `--sand` | `#E4DAC8` | `#3a332a` | Card borders, dividers |
| `--sand-2` | `#DDD3C2` | `#473d31` | Input and outline-button borders |

#### Fixed colours: the same in both themes
Some surfaces must look the same whether the site is light or dark:

| Token | Value | Use |
|---|---|---|
| `--panel-dark` | `#23201B` | Dark slabs: the footer, feature cards, the home hero |
| `--on-panel-dark` | `#E9E0D2` | Text on a dark slab |
| `--on-panel-dark-muted` | `#B4A997` | Quieter text on a dark slab |
| `--band-bg` | `#A84E2D` | The clay "join" band and the primary button |
| `--band-bg-hover` | `#8F4023` | Hover state for the above |
| `--on-band` | `#FBF7F0` | Text on the clay band or primary button |
| `--on-band-soft`, `--on-band-light` | `#F1E6D8`, `#E6906F` | Secondary text on the band |

> 🔴 **The most important rule in Karibu:**
> **Never build a dark panel with `bg-ink`.** In dark mode `--ink` flips to
> light cream (`#F4EEE3`), so your "dark" panel turns pale and its light text
> disappears. This bug once made the footer 1.59:1 contrast, which is
> unreadable. Use `bg-panel-dark text-on-panel-dark` (or the `PANEL_DARK`
> class string) instead.

### 3.2 Typography

Two fonts, both loaded with `next/font` in `src/app/layout.tsx`:

- **Fraunces** (`font-display`): every heading. A soft, characterful serif.
- **Inter** (`font-inter`): body text, buttons, labels and metadata.

Type sizes are a fixed scale registered in `@theme inline`. They are
phone-first: the base size is for phones, and `sm:` or `lg:` variants enlarge it.

| Utility | Size / line-height | Use |
|---|---|---|
| `text-display` → `sm:text-display-sm` → `lg:text-display-lg` | 34 → 44 → 56px, ~1.05 | The page's single `<h1>` |
| `text-title` → `sm:text-title-sm` | 26 → 32px, ~1.13 | Section `<h2>` |
| `text-subtitle` | 19px / 1.3 | Sub-headings |
| `text-body` | 16px / 1.55 | Body text (16px also stops iOS zooming into inputs) |
| `text-small` | 14px / 1.45 | Secondary text |
| `text-caption` | 13px / 1.4 | Dates, badges, metadata |

A test (`src/components/karibu/__tests__/type-scale.test.ts`) guards this scale.

> ⚠️ **Known wart:** `<html>` carries the class `persona-pro`, which forces
> `h1/h2/h3` to Fraunces. That rule beats the `font-newsreader` utility, so
> putting `font-newsreader` on a heading does nothing. See *Known Issues* in
> `CLAUDE.md`.

### 3.3 Shape, size and motion tokens

| Token | Value | Utility | Use |
|---|---|---|---|
| `--radius-ctl` | 8px | `rounded-ctl` | Inputs |
| `--radius-card` | 12px | `rounded-card` | Cards and buttons |
| `--radius-panel` | 20px | `rounded-panel` | Large dark slabs |
| `--spacing-ctl` | 52px | `min-h-ctl` | Minimum height of every button and input, for a comfortable thumb target |
| `--ease-entrance` | `cubic-bezier(0.16,1,0.3,1)` | | Things arriving |
| `--ease-reversible` | `cubic-bezier(0.4,0,0.2,1)` | | Hovers and toggles |
| `--dur-micro` | 150ms | | Hover and press |
| `--dur-reveal` | 320ms | | Scroll reveals |
| `--dur-hero` | 500ms | | Large hero moves |
| `--reveal-shift` | 18px | | How far content slides up on reveal |

### 3.4 Class-string tokens (`src/components/karibu/kit/tokens.ts`)

CSS variables give you colours. `tokens.ts` gives you **finished recipes**:
named strings of Tailwind classes, so every heading or button on the site is
built the same way. Import them from `@/components/karibu/kit`.

| Constant | What it is |
|---|---|
| `WRAP` | Page-width container: max 1180px, centred, 20px side padding (40px on desktop) |
| `H1`, `H1_ON_DARK` | The page title, on paper or on a dark slab |
| `H2`, `H2_ON_DARK` | Section title |
| `SUBHEAD`, `LEAD`, `META` | Sub-heading, lead paragraph, quiet metadata |
| `EYEBROW` | Small clay label above a heading. Legacy: the rebuilt pages leave it out |
| `LINK` | Standalone text link, 44px tap target, clay colour |
| `BADGE`, `BADGE_CLAY`, `BADGE_SAND` | Small pill labels |
| `BTN_PRIMARY` / `BTN_OUTLINE` / `BTN_QUIET` / `BTN_ON_DARK` / `BTN_ON_BAND` | Raw button looks (normally use `<Button>` instead) |
| `INPUT`, `INPUT_INVALID` | Text input / select / textarea, plus the red-border error state |
| `PANEL_DARK` | `rounded-panel bg-panel-dark text-on-panel-dark`, the safe dark slab |
| `CARD` | Bordered paper card that lifts 4px and turns its border clay on hover (no lift under reduced motion) |

### 3.5 The contrast guard (`PAIRINGS`)

At the bottom of `tokens.ts` is `PAIRINGS`: **every text-on-background
colour pair the kit paints**, written as hex, once for the light theme and
once for the dark theme.

`src/components/karibu/__tests__/kit-contrast.test.ts` then checks two things:

1. Every pair reaches **WCAG AA (4.5:1)**.
2. Every hex in the list still appears in `globals.css`.

So if someone changes `--ink-muted` in `globals.css` without updating
`PAIRINGS`, the test fails. That stops the hex list drifting away from the
real colours. **If you add a new colour combination, add it to `PAIRINGS`.**

---

## 4. Adaptive dark mode

Karibu follows the visitor's system setting by default, and lets them override it.

**How the CSS decides** (`globals.css`):

```css
/* 1. System says dark, and the user has NOT forced light → dark palette */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --paper: #1a1714; --ink: #F4EEE3; … }
}
/* 2. User explicitly chose dark → dark palette, whatever the system says */
:root[data-theme="dark"] { --paper: #1a1714; --ink: #F4EEE3; … }
```

Only the paper, ink, clay and sand tokens are redefined. The `panel-dark`
and `band` colours deliberately stay fixed.

**How the toggle works** (`src/components/karibu/KaribuThemeToggle.tsx`):

- It has three choices: **Light**, **Dark** and **System**.
- Choosing Light or Dark sets `data-theme` on `<html>` and saves it to
  `localStorage` under the key `cck-theme`.
- Choosing System removes both, so the OS setting takes over again.
- An init script in `layout.tsx` reads `cck-theme` before the first paint, so
  the page never flashes the wrong theme.
- It comes in two looks: a sun/moon icon button in the desktop header, and a
  segmented Light / Dark / System control (`variant="segmented"`) in the
  phone menu sheet.

The toggle **never** affects Terminal Noir, which is always dark.

Because components only use token utilities (`bg-paper`, `text-ink`…),
**they get dark mode for free.** You never write `dark:` variants in Karibu.

---

## 5. Motion: "degrade-safe" reveal

Karibu's animation has one rule: **content must be visible even if
JavaScript fails, and must not move at all for people who ask for reduced
motion.**

### 5.1 `<Reveal>`: fade in on scroll
`src/components/karibu/motion/Reveal.tsx` and `motion/observer.ts`

```tsx
<Reveal index={0}>…</Reveal>
<Reveal index={1}>…</Reveal>   {/* arrives 60ms later */}
```

How it works, step by step:

1. `Reveal` renders a plain `<div data-reveal>`. With no CSS help, it is
   **fully visible**.
2. Before first paint, `layout.tsx` adds a `js` class to `<html>`. Only then
   does the CSS rule `.js [data-reveal]` hide the element
   (`opacity: 0; translateY(18px)`). So if JavaScript never runs, nothing
   gets hidden.
3. **One** shared `IntersectionObserver` (not one per element) watches all
   reveals. When an element scrolls into view, the observer adds `.in-view`
   and stops watching it, so each reveal fires exactly once.
4. `.in-view` animates it to `opacity: 1` over 320ms with the entrance ease.
5. `index` sets a stagger delay of `index × 60ms`, capped at 6 steps.
6. Under `prefers-reduced-motion: reduce`, everything is instantly visible
   with no transition.

Only `opacity` and `transform` animate, because both are cheap for the browser.

### 5.2 `data-hero-rise`: above-the-fold entrance
Do **not** use `Reveal` for the hero. It waits for JavaScript, and it once
delayed the largest heading on the page (LCP) to 8.5 seconds on slow phones.
Above the fold, put the `data-hero-rise` attribute on the element instead.
It is a pure CSS animation that starts at first paint, with the same
degrade rules (visible without `.js`, still under reduced motion).

**Rule of thumb:** `data-hero-rise` above the fold, `<Reveal>` below it.

---

## 6. Layer 2 — The page kit (`src/components/karibu/kit/`)

Import everything from one place:

```ts
import { Masthead, Section, Button, Field, INPUT, WRAP } from "@/components/karibu/kit";
```

### Page structure

**`Masthead`**: the opening block of an inner page. It holds the page's single
`<h1>`, an optional lead paragraph, and an optional photo beside them on
wide screens.
Props: `title`, `lead?`, `media?`, `eyebrow?` (rebuilt pages leave it out),
`flush?` (drop the padding when already inside a padded section), `children?`.

**`Section`**: a titled section of a page. It is an `<h2>` heading, an
optional lead, then the content, all revealed on scroll. `aria-labelledby`
links the region to its heading, so screen readers announce the section's name.
Props: `title`, `lead?`, `id?`, `children`.

**`SectionHeading`**: just the `<h2>`, with an optional link on the right
(`action={{ label: "All events", href: "/events" }}`).

**`EmptyState`**: the designed "nothing here yet" card, so an empty list never
looks broken. Props: `title`, `body`, `action?`.

### Actions and forms

**`Button`**: *the* button of the public site. Always 52px tall.

| `variant` | Looks like | Use on |
|---|---|---|
| `primary` (default) | Solid clay, cream text | The one main action on a screen |
| `outline` | Paper with a sand border | A secondary action |
| `quiet` | No border or fill | A third, minor action |
| `onDark` | Light outline | On a `PANEL_DARK` slab |
| `onBand` | Paper button | On the clay join band |

Clever bits:
- Give it `href` and it renders a Next.js `Link`. Without `href` it renders a real `<button>`.
- `external` opens a new tab safely (`rel="noopener noreferrer"`) and adds a
  screen-reader "(opens in a new tab)" note.
- `loading` keeps the label and adds a spinner.
- `disabled` plus `reason="…"` shows *why* the button is disabled, in plain
  text underneath, linked with `aria-describedby`. Nobody has to guess.

**`Field`**: a labelled form field with an optional hint and error. Its child
is a **render function** that receives the correct `id` and `aria-*`
attributes, so the label and the input can never come apart:

```tsx
<Field label="Email" hint="We never share it" error={errors.email}>
  {(control) => (
    <input {...control} type="email" className={`${INPUT} ${INPUT_INVALID}`} />
  )}
</Field>
```

**`NewTabNote`**: the hidden "(opens in a new tab)" text. Put it as the
last child of every `target="_blank"` link.

### Content cards and rows

Each of these makes the **whole card one link**, so there are never
links nested inside links.

| Part | Shows | Notes |
|---|---|---|
| `WorkCard` | A showcase submission (project, prompt, MCP server) | `compact` (home) hides counts, badges and placeholder art |
| `PostCard` | A blog post as a quiet row | Long-form date ("15 March 2026"), at most 2 tags, no cover, no counts. `tile` gives a grid card on desktop |
| `EventRow` | An event as a dated row | Day over month, "City · Type", 56px cover. `tile` gives a square-poster card on desktop |
| `EventTicket` | The *next* event as a ticket | Date stub with a dashed divider. The button is the only link |
| `ReportCard` | An Impact Lab recap or Conversations report | `kind` sets the label |

### Pictures

**`Photo`**: a real photo with its caption **underneath**. Never put text
on top of a photo. It has a fixed aspect ratio (`4/3`, `3/2` or `1/1`) so
the page does not jump while the image loads. You must pass `sizes` so the
browser fetches an image of the right size. (The only exception is the home
desktop hero, which is built separately.)

**`Clawd`**: the small pixel-art Claude Code mascot (`sm` 48px, `md` 72px).
It is decoration only, so it is hidden from screen readers.

### Helpers
`event-format.ts` and `event-title.ts` format event dates and titles the same
way everywhere.

---

## 7. Layer 3 — Chrome and pages

### Site chrome: on every public page
| File | Role |
|---|---|
| `KaribuNav.tsx` / `KaribuHeader.tsx` | Slim top bar: logo, main links, theme switch, Join button |
| `KaribuMenuSheet.tsx` | The phone menu (with the segmented theme control) |
| `nav-links.ts` | The single list of navigation links (tested) |
| `KaribuFooter.tsx` | Compact footer: link lists, socials, email sign-up. **Uses `panel-dark`, so it stays dark in both themes** |
| `footer-links.ts` | Footer link data (tested) |
| `CtaBand.tsx` + `band-copy.ts` | The clay "join us" band |
| `focus-trap.ts` | Keeps Tab inside open dialogs and menus |

### Whole pages
Every public route's page file is thin. It fetches data and hands it to one
Karibu page component, for example `KaribuHome`, `KaribuEvents`,
`KaribuEventDetail`, `KaribuLearn`, `KaribuBlog`, `KaribuAbout`,
`KaribuJoin`, `KaribuGetInvolved`, `KaribuFaq` or `KaribuSeason`.
Sub-folders (`showcase/`, `get-involved/`, `conversations/`, `attending/`)
hold parts used by only one area.

Other shared pieces: `CodeBlock` (scrolls sideways so long lines never widen
a phone screen), `FaqAccordion`, `KaribuTabs`, `KaribuSelect`,
`PasswordInput`, `HeroMedia`, `PhotoGrid`, `SupporterWall` and `Marquee`.

---

## 8. Putting it together: an example page

```tsx
import { Masthead, Section, Button, EventRow, EmptyState, WRAP } from "@/components/karibu/kit";

export function KaribuExample({ events }: { events: Event[] }) {
  return (
    <main className={WRAP}>
      <Masthead
        title="Meetups across Kenya"
        lead="Nairobi, Mombasa and Kisumu. Come build with Claude."
      />

      <Section title="Coming up" lead="Free to attend. Bring a laptop.">
        {events.length === 0 ? (
          <EmptyState
            title="Nothing scheduled yet"
            body="New dates land here first."
            action={<Button href="/join" variant="outline">Get notified</Button>}
          />
        ) : (
          events.map((e) => <EventRow key={e.id} event={e} href={`/events/${e.slug}`} />)
        )}
      </Section>
    </main>
  );
}
```

Notice what is **not** in this example: no hex colours, no inline styles, no
`dark:` variants, no hand-rolled buttons, no animation code. The kit
handles all of it.

---

## 9. The design principles behind it

These come from the specs in `docs/superpowers/specs/` (the latest is
`2026-11-30-karibu-rebuilt-phone-first-design.md`):

1. **Phone first.** Base styles are for a phone. `sm:` and `lg:` add to them.
   Tap targets are at least 44px (52px for controls). Nothing may widen
   the page sideways.
2. **Quiet and honest.** No fake counts, no placeholder art on compact
   cards, no text over photos, and real dates in words.
3. **One of each.** One button component, one `<h1>` per page, one link per
   card, one observer for all animations.
4. **Accessible by construction.** AA contrast is enforced by a test, labels
   are wired automatically, disabled buttons explain themselves, new-tab
   links say so, and motion respects reduced-motion.
5. **Degrade safely.** Pages are fully readable with no JavaScript.
   Animation is an extra, never a requirement.
6. **Tokens only.** All colour comes from CSS variables. That single choice
   is what makes dark mode work everywhere at once.

---

## 10. Cheat sheet: do / don't

| ✅ Do | ❌ Don't |
|---|---|
| `bg-paper`, `text-ink`, `border-sand` | `bg-[#F4EEE3]`, `style={{ color: … }}` |
| `PANEL_DARK` / `bg-panel-dark` for dark slabs | `bg-ink` for a dark slab (it breaks in dark mode) |
| `<Button variant="outline">` | Your own `<button className="…">` |
| `<Field>{(c) => <input {...c} />}</Field>` | A label and input with hand-matched ids |
| `<Reveal>` below the fold | `<Reveal>` on the hero (use `data-hero-rise`) |
| `<Photo caption="…">` | Text over a photo |
| Add new colour pairs to `PAIRINGS` | Ship a colour combination nobody has contrast-checked |
| Terminal Noir tokens (`--bg-primary`, `--green-primary`) only in admin, dashboard, judge and timer | Terminal Noir tokens on a public page |

---

## 11. Where to look

| Want to… | Open |
|---|---|
| See or change a colour | `src/app/globals.css` (`:root`, then the dark-mode block) |
| See the class recipes | `src/components/karibu/kit/tokens.ts` |
| See every kit part | `src/components/karibu/kit/index.ts` |
| Understand motion | `src/components/karibu/motion/` + the `[data-reveal]` section of `globals.css` |
| Understand the theme switch | `src/components/karibu/KaribuThemeToggle.tsx` |
| See which routes get Karibu | `src/components/layout/ConditionalLayout.tsx`, `src/lib/chrome-path.ts` |
| Read the design reasoning | `docs/superpowers/specs/*karibu*` |
| Run the guard tests | `npx vitest run src/components/karibu/__tests__` |
