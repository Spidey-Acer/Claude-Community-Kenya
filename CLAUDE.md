# Claude Community Kenya
Kenya's independent, volunteer-run Claude developer community. Live at **claudekenya.org**.

## Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 16, App Router, TypeScript strict |
| Styling | Tailwind CSS v4 (`@theme` blocks) + CSS variables |
| Motion | Framer Motion |
| Database | PostgreSQL via Prisma 7 (40 models) |
| Auth | NextAuth v5 (credentials) |
| Storage | Supabase Storage (uploads, avatars) |
| Rate Limiting | Upstash Redis |
| Email | Resend |
| Icons | Lucide React |
| Fonts | Claude's serif-over-grotesk pairing in open faces: Source Serif 4 (headings, `font-display` / `font-serif`) + Archivo (body, `font-body` / `font-sans`), Archivo Expanded for the home hero only; JetBrains Mono on the staff surfaces — all self-hosted via `next/font/local` |
| Deploy | Vercel |

## Design systems — one look, two token sets

Since 2026-12-12 every surface, from `/login` and `/admin/login` through the
member dashboard to the admin panel, reads as one warm Claude design: Source
Serif 4 headings, Archivo body, clay accent on warm dark or paper surfaces.
What differs is which token set a file uses. Getting this wrong is the most
common way to write code that looks wrong in review.

### Karibu (warm light) — the public site

Every public page. Components live in `src/components/karibu/`. Tokens are CSS
custom properties in `src/app/globals.css`, registered in the `@theme inline`
block as Tailwind utilities (`bg-paper`, `text-ink`, `border-sand`, …).

- **Surfaces:** `--paper` (#F4EEE3), `--paper-card` (#FBF7F0), `--paper-alt`
- **Text:** `--ink` (#23201B), `--ink-soft`, `--ink-muted`, `--ink-faint`
- **Accent:** `--clay` (#A84E2D), `--clay-dark`, `--clay-light`
- **Lines:** `--sand` (#E4DAC8), `--sand-2`

**Adaptive dark mode** re-defines the paper/ink/clay/sand tokens (system
preference, overridable by an explicit `data-theme` on `<html>`). Anything that
must stay dark in *both* themes uses the non-inverting `--panel-dark` /
`--on-panel-dark` / `--on-panel-dark-muted` trio instead of `--ink` — the
footer and the feature cards do. Reaching for `bg-ink` to build a dark panel is
the bug that made the footer 1.59:1.

### Member shell — `/dashboard/*`

`/dashboard`, `/dashboard/impact-lab`, `/dashboard/submit` all render inside
`MemberShell` (`src/redesign/member/`) with Karibu text/accent tokens plus the
`--dash-stage` / `--dash-canvas` / `--dash-surface` / `--dash-line` /
`--dash-hover` quartet for chrome (light and dark variants in
`redesign-css/ours.css`). Member flows stay in the shell: the showcase
composer is reached at `/dashboard/submit` (same form and API as the public
`/showcase/submit`, with `inShell` set so it keeps the member in the
dashboard afterwards). Nothing under `/dashboard` uses the legacy chrome any
more; `LEGACY_CHROME_PREFIXES` in `src/lib/chrome-path.ts` is empty.

### Staff tokens (ex "Terminal Noir") — admin, judge, timer

`/admin/*`, `/judge`, `/timer`. `/admin/login` is the exception: it reuses the
member `AuthShell` so staff see the same front door as members.

The token *names* are the old terminal ones, but `.persona-pro` on `<html>`
remaps every value to the warm palette, so `green-primary` renders clay
(#d97757), `bg-primary` is #141413, and so on. Use the utilities, never hex:

- **Backgrounds:** `bg-bg-primary`, `bg-bg-secondary`, `bg-bg-card`, `bg-bg-elevated`
- **Accent:** `green-primary` (clay), `amber`, `red`, `cyan`
- **Lines:** `border-border-default`, `border-border-hover`
- **Text:** `text-text-primary`, `text-text-secondary`, `text-text-dim`, `text-text-faint`
- **Type:** `font-body` for UI text; `font-mono` only on `<code>`/`<pre>`
  and pre-wrapped user content.

Hardcoded hex classes (`text-[#00ff41]`, `bg-[#0d0d0d]`, …) were what made
the admin look like a different product; they were swept to tokens and must
not come back.

`<html>` carries `persona-pro` globally (`layout.tsx`), which sets
`h1/h2/h3` to `--font-display` (Source Serif 4). That rule outranks any
`font-*` utility on a heading — a known wart, see Known Issues.

## Architecture

Public site: 23 routes (the revamp map). Staff surfaces (admin, dashboard, judge,
timer) and the API sit beside them.

```
src/
├── app/
│   ├── page.tsx                  # Home (KaribuHome)
│   ├── season/[slug]/            # Season hub; /season redirects to the current season
│   ├── events/                   # Listing + [slug] detail
│   ├── resources/                # Learn door: getting-started, claude-code, api-guide,
│   │                             #   production-guide, workflows, courses, guides/[slug] (DB)
│   ├── blog/                     # Listing + [slug] detail (DB-backed)
│   ├── showcase/                 # One surface for every submission type; [slug], submit (public composer)
│   ├── reports/                  # Reports index; /impact-lab/[cohort], /impact-lab/results/[slug],
│   │                             #   /conversations/[slug] hang off it
│   ├── about/  join/  get-involved/  faq/  code-of-conduct/
│   ├── account/  login/  signup/ # Auth pages (unlisted from nav)
│   ├── admin/                    # Staff panel (staff tokens); admin/login wears the member AuthShell
│   ├── dashboard/                # Member shell: home, impact-lab, submit (in-shell composer)
│   ├── judge/  timer/            # Build Day displays (staff tokens, no site chrome)
│   ├── api/                      # Admin + public API routes
│   ├── sitemap.ts  robots.ts  opengraph-image.tsx  not-found.tsx
│
├── components/
│   ├── karibu/                   # Every public page's components (nav, footer, motion/Reveal, GuideBlock, ...)
│   ├── layout/                   # ConditionalLayout (chrome switch), legacy Navbar/Footer
│   ├── sections/                 # Shared cards (ProjectCard, BlogPostCard, TeamMemberCard, ...)
│   ├── community/  admin/  schema/  ui/
│
├── data/                         # Static TypeScript data (events, blog, resources, faq)
└── lib/
    ├── blog/queries.ts           # Blog post queries
    ├── community/queries.ts      # Community submission queries
    ├── conversations/queries.ts  # Conversations page queries
    ├── events/queries.ts         # Event queries + newsletter + site config
    ├── gallery/                   # R2 storage, photo queries, derivatives
    ├── guides/queries.ts         # Guide queries
    ├── impact-lab/               # Impact Lab subsystem (see below)
    ├── matching/                  # Team matching engine
    ├── projects/queries.ts       # Project/showcase queries
    ├── seasons/queries.ts        # Season queries
    ├── showcase/                  # Showcase queries + utilities
    ├── team/queries.ts           # Team member queries
    ├── api-handler.ts            # createHandler — route boilerplate wrapper
    ├── rbac.ts                   # Role-based access control + checkApiPermission
    ├── csrf.ts                   # CSRF protection
    ├── rate-limit.ts             # Rate limiting (Upstash Redis)
    ├── audit-log.ts              # Audit logging
    ├── email.ts                  # Resend email
    └── prisma.ts                 # Prisma client
```

Cut paths are permanent redirects, defined in `src/lib/redirects.ts` and wired in
`next.config.ts`. A redirect is added only when its destination page exists.

Tests: `src/**/__tests__/**/*.test.ts` (vitest; `.tsx` tests are not collected).

## Database (40 Prisma models)

User, Event, EventGuest, HiddenPhoto, MeetupPhoto, BlogPost, Guide, Project, TeamMember, SiteSettings, ContactMessage, AuditLog, JoinApplication, SpeakerApplication, VolunteerApplication, DemoRequest, IdeaSubmission, CommunitySubmission, CommunityComment, CommunityUpvote, ShowcaseReaction, ContentReport, OnboardingSession, NewsletterSubscriber, NewsletterIssue, ImpactLabParticipant, ImpactLabMatchRun, ImpactLabSubmission, ImpactLabScore, ImpactLabTeamReview, ImpactLabRubric, ImpactLabPitchTimer, ImpactLabResultsEmail, ImpactLabEvent, Organisation, OrganisationMember, EventQuestionSession, EventQuestion, EventContribution, ConversationsPage

## Impact Lab

The Impact Lab is a hackathon/build-day platform (~26% of the codebase). It lives
under `src/lib/impact-lab/` with sub-modules:

- **events/** — Event tenancy: event-store, lifecycle, access control, branding, cohort guard
- **teams/** — Participant schema, Luma import, roster, member profiles, team names, match settings
- **judging/** — Rubric builder, scoring, standings, judge access, track routing
- **results/** — Results publishing, snapshot building, corrections, notifications
- **exports/** — PDF/CSV export formatting
- **matching/** — Team matching engine (`src/lib/matching/`)

Admin API routes: `src/app/api/admin/impact-lab/` (runs, judging, participants,
results, reviews, rubric, rematch, notify, submissions).
Participant API routes: `src/app/api/impact-lab/` (profile, submission, check-in,
team management, showcase).

## Commands

```bash
npm run dev              # Dev server (Turbopack)
npm run build            # prisma generate + next build — must pass clean
npx tsc --noEmit         # Type check — must pass clean
npm run db:migrate       # Prisma migrations
npm run db:studio        # Prisma Studio GUI
npm run db:seed          # Seed database
```

## Conventions

- `"use client"` only when needed (state, effects, event handlers)
- Import paths use `@/` alias → `./src/`
- Conventional commits: `type(scope): description`
- All CSS via Tailwind utilities + CSS variables — no inline styles
- Accessibility: ARIA labels, keyboard nav, semantic HTML, `prefers-reduced-motion`
- Admin mutation routes use `createHandler()` from `@/lib/api-handler` (composes CSRF + permission + body parse + Zod validate). Routes with custom auth, rate limiting, or formData stay inline.
- Verify with `npm run build && npx tsc --noEmit` before committing

## Content Rules

- Do NOT fabricate URLs — only real, publicly accessible links
- Do NOT inflate stats — keep numbers accurate
- Do NOT include personal information about individuals

## Critical Links

| Purpose | URL |
|---------|-----|
| Website | https://www.claudekenya.org |
| Discord | https://discord.gg/CkD9QWjsHm |
| WhatsApp | https://chat.whatsapp.com/HSNkqvKklyZBvI3zcpEMhX |
| Nairobi Events (Luma) | https://luma.com/sbsa789m |
| Mombasa Events (Luma) | https://luma.com/vsf5re14 |
| Global Claude Community | https://luma.com/claudecommunity |

## Key Facts

- First meetup: **January 24, 2026** — iHiT Events Space, Westlands, Nairobi
- Attendees at first meetup: **30+**
- First meetup: Community gathering + networking, Peter Kibet demoed Claude Code workflow
- Events hosted: growing count across Nairobi, Mombasa and Kisumu — the live
  figure comes from `SiteSettings.eventsHeld` in the DB, not this file
- Cities: Nairobi, Mombasa and Kisumu (each has hosted at least one event; the footer list is the source of truth)

## Known Issues

- Team avatars reference `/images/team/*.jpg` — files may not exist
- **Heading utility is a no-op:** `.persona-pro h1,h2,h3` (specificity 0,1,1)
  beats the `font-serif` utility (0,1,0) on headings. Harmless now that both
  resolve to Source Serif 4, but the rule still wins over any other `font-*`
  utility on a heading. Either drop `persona-pro` from Karibu routes or
  re-layer the rule before giving a heading a different face.
- **Metadata gaps:** 11 public pages export no `metadata` and fall back to the
  root title; `/code-of-conduct` and `/resources/links` have no
  `alternates.canonical` so they self-report as the homepage.
- **Prisma client goes stale after a GitHub Desktop pull** (no postinstall
  hook), producing dozens of phantom "property does not exist on PrismaClient"
  type errors. `npx prisma generate` fixes it — do not chase them as real.
