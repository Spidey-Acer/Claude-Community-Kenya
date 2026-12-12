# Session notes: hero rebuild and navbar lockup (10 December 2026)

Branch: `ui-redesign` (fork of `BillyMwangiDev/Claude-Community-Kenya`).
These notes record what was decided, built and left open in the Claude Code
session on 10 December 2026, so the work can be picked up later.

## 1. Context at the start

- `docs/karibu-design-system.md` was written as a complete guide to Karibu, the
  warm light design system of the public site. It describes upstream's Karibu
  (light default, dark on request). On `ui-redesign` the stylesheet has since
  diverged: dark is the default, light is the opt-in, and the dark palette uses
  Claude's warm charcoal host tokens rather than the brown set in the doc.
- Peter (upstream reviewer) had accepted UI Stacks for the public site's dark
  mode only. Karibu stays the base and is to be **upscaled, not replaced**.

## 2. Peter's constraints (relayed from his review)

- Keep the real community photos in the hero. People asked for them.
- The photo-removal link `/photos/remove` must stay visible on any page that
  shows photos.
- Photo paths stay in `src/components/karibu/photos.ts` so individual photos
  can be hidden from `/admin/photos/hidden`.
- No splash screen, no stock video hero.
- No new UI libraries (HeroUI, GSAP, Lenis). Stay on Framer Motion.
- Keep the "Claude Community Kenya" lockup; no Anthropic logo or font files.

## 3. What was found on the branch

- The live home route rendered the "Summit" redesign: a KE video mark hero,
  the Claude splash intro, Lenis smooth scroll, GSAP scroll triggers, and five
  HeroUI packages added on this branch. `KaribuHome` and `KaribuSeason` were
  unused on the branch (on `main` they are the live pages).
- `src/redesign/` holds 93 files. The branch is 177 files / +11.8k lines
  against `main`.
- `@heroui/navbar`, `@heroui/system` and `@heroui/theme` were already on
  `main`; the branch added `@heroui/button`, `calendar`, `checkbox`, `input`,
  `link`, plus `gsap` and `lenis`.
- Node modules were half-installed (no binaries); `npm ci` fixed that.

## 4. Reference sites compared (hero only)

- **meetyourlegend.com**: full-height near-black cover (`#150000`), cream text
  (`#FDFABB`), orange accent (`#FF8F0C` / `#FF9820`). Right two thirds: three
  vertical columns of portrait cards, aspect about 1:1.49, drifting endlessly at
  different speeds, each with an orange gradient wash in hard-light blend.
  Bottom left: a stacked three-line headline in DrukWide (paid font), a short
  orange tagline, body copy, one button, "Scroll" cue. Phones: horizontal
  snap-scroll row of the same cards. Site is built on Lenis + GSAP.
- **valiocon.com/2025**: conference page; hero is copy plus one real photo plus
  dates and place. Simpler and closer to Karibu's existing masthead.
- Decision: the user chose the **Meet Your Legend hero** as the model, with our
  own photos cut to one uniform size and arranged in that scenario, using
  Karibu tokens and Framer Motion. Valio Con was for the comparison only.

## 5. Commits made this session

1. `fe2d6e2` feat(home): restore the Karibu hero and add the season line
   — pointed `/` back at `KaribuHome` and added a live-season line above the
   headline. **Pushed, then reverted** at the user's request (`e1131b0`,
   also pushed): it was not the direction wanted.
2. `23d012d` feat(home): portrait-column hero from real photos, and the CCK
   lockup back in the navbar — **local only, not pushed.**

### What `23d012d` contains

- `src/components/karibu/PortraitHero.tsx` (new, client component):
  - Full-height dark band (`bg-panel-dark`, `text-on-panel-dark`), clay glow.
  - Desktop: three columns of same-size 2:3 portrait cards dealt round-robin
    from the 48 flag photos; each column drifts on a Framer Motion
    `useAnimationFrame` loop (middle column reversed), cards shown twice for a
    seamless loop, clay wash (`from-clay/35 to-clay-dark/25 mix-blend-hard-light`),
    charcoal gradient rising over the bottom so the words stay readable.
  - Phones: one snap-scroll row of 12 cards, removal link under it.
  - Words bottom left: stacked uppercase headline ("Learn Claude" small,
    "with people / near you." large), clay tagline, body copy, Join on
    WhatsApp (primary) and See events (onDark), Pause/Play + removal link,
    "Scroll" cue. Headline uses the degrade-safe `data-hero-rise` entrance.
  - Reduced motion: columns start still, button offers Play.
  - Photos arrive via `loadPublicPhotos().flag`, so hidden photos never render.
  - `heroColumns()` exported and unit-tested
    (`src/components/karibu/__tests__/PortraitHero.test.ts`).
- `src/app/page.tsx`: `KeHero` replaced by `PortraitHero`; loads public
  photos alongside events. County maps and the rest of the page unchanged.
- Navbar: `KeNavMark` replaced by the round logo + "Claude Community Kenya"
  `Wordmark` in `SiteHeader.tsx` and `SiteMobileMenu.tsx`; `AuthShell.tsx` uses
  `Wordmark`; `MemberShell.tsx` uses `LogoMark`. The home-only
  hide-until-the-mark-lands logic was removed. `KeHero.tsx`, its geometry and
  the hero video stay on disk, unused.
- Checks: `tsc` clean, eslint clean, 227 Karibu/photo tests green.
- Font note: their headline is DrukWide (paid). Not added. The stack renders in
  the branch's display face (Inter Tight 500). May need more weight or tighter
  tracking once seen in the browser.

## 6. Local dev environment

- No `.env` existed. A git-ignored `.env.local` was created with generated
  `AUTH_SECRET` and `CSRF_SECRET`, and `NEXT_PUBLIC_SITE_URL` /
  `NEXTAUTH_URL` set to `http://localhost:3000`. This fixes the
  `[auth][error] MissingSecret` errors.
- No PostgreSQL, Docker or psql on the machine, so every Prisma read fails
  (`ECONNREFUSED`). Consequence: `loadPublicPhotos` fails closed and the hero
  shows **no photos** locally until `DATABASE_URL` and `DIRECT_URL` are set.
- The user will supply a `.env`. Drop it in the project root; `.env.local`
  wins on shared keys, so the localhost URLs stay in force.
- `npm run build` compiles and passes TypeScript, then stops collecting page
  data on `/api/admin/guides/[id]` because `NEXT_PUBLIC_SUPABASE_URL` is
  unset locally. Environmental, pre-existing.

## 7. Open items / next steps

1. Get `.env` in place, run `npm run dev`, look at the hero on `/` (desktop
   and phone widths). Adjust headline weight/tracking if it reads light.
2. Push `23d012d` once approved.
3. Separate PR: remove the splash, Lenis and GSAP from the root layout and
   `ConditionalLayout` (Peter's ban); decide what to do with the five HeroUI
   packages added on this branch.
4. Separate PR: map UI Stacks' dark values onto the Karibu dark-token block
   (`:root:not([data-theme="light"])` in `globals.css`). Watch the `--border`
   collision with Terminal Noir (defined at lines 26 and 247).
5. Update `docs/karibu-design-system.md` section 4 to describe the branch's
   dark-first behaviour (and the `dark`/`light` class set alongside
   `data-theme`).
6. `KaribuSeason` shows a photo grid with no `/photos/remove` link; add one if
   that page goes live again.
