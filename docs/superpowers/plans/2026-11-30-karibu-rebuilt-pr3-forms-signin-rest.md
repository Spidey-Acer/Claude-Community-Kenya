# Karibu Rebuilt PR 3 (forms, sign-in, the rest) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put every remaining public page on the PR 1 system. The order follows Peter's worst spots: sign-in and forms first, then Showcase, Reports, About, Join, Questions, Code of conduct, Learn, blog and the missing page. After this PR no public page paints Terminal Noir, nothing is under 13px, no tap target is under 44px, and no page scrolls sideways at 360.

**Starts when:** PR 2 is merged and Peter has said yes to this plan. Cut `feat/karibu-rebuilt-pr3` from `origin/main` after that merge. This plan reaches `main` inside PR 2, whose first commits cherry-pick the plan branch.

## Peter's rulings and open questions (plan approved 1 Dec 2026, by tap; item 1 answered "yes, local only"; items 2 and 3 still open, asked in the PR)

1. **A throwaway local account.**
   - One account, `local-test@example.invalid`, in the local database only, plus a few labelled invented posts, a guide and a Conversations page.
   - Used to see the signed-in pages and the four pages that have no local data.
   - Deleted after the screenshots, with counts quoted.
   - This goes further than "public content only". Nothing touches production.
2. **The self-description sentence.** One sentence used in the footer, About, Join and the page description. It is proposed in the PR, and stays as today's until he says yes.
3. **Blog posts whose body sets whole paragraphs as headings.** They are fixed in the production database, by him or on his word. This PR only lists them.
4. **For his information, not a question:**
   - `/dashboard` keeps the old chrome until PR 4, the member area (approved 1 Dec 2026, later);
   - reading text stays at 16px rather than the critic's 17px, because 17px needs a shared-file token.

**Size warning:** this is the largest of the three PRs, and Peter ruled three PRs, so it stays one PR. Commit per task; each task is a reviewable unit. Run the rendered proof twice:
- after Task 5, for forms and member pages;
- in Task 12, for everything.

That way a problem in the first half is caught before the Learn work starts.

**Architecture:**
- **No API change.** Forms keep their current endpoints and payloads, because `src/app/api` belongs to the non-UI window. Only markup, validation messages and layout change.
- **Learn and blog share one article layout** (`ArticleLayout`, with `CodeBlock`), so guides and posts read the same way.
- **Pure logic gets vitest tests** under `src/**/__tests__/**/*.test.ts`:
  - the path test that decides Karibu or legacy chrome;
  - tag normalisation;
  - the blog renderer's table and heading support;
  - the model-name data file.

**Spec:** `docs/superpowers/specs/2026-11-30-karibu-rebuilt-phone-first-design.md`, section "PR 3".

**Prototype:** `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/prototype/karibu-rebuilt.html`. Screens:
- `data-screen="signin"` (lines 509-530);
- `data-screen="involved"` (lines 531-590).

Learn and Showcase were not drawn. They use the same header, rows, type scale, chips and tab bar.

**Critique input:** "Learn and blog critique" in `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/handoff/2026-11-30-cck-ui-upscale-handoff-addendum.md`. Every "Blocks or misleads" item there is a task step below.

## Decisions from PR 1 and PR 2 that override the spec

1. **Footer.** About 870px, light; there is no 480px target. Tab clearance is in the footer's bottom padding.
2. **Signed-in menu link.** It is "Dashboard" (`/dashboard`).
3. **`legacyPrefixes` does not empty yet.** After this PR the list is exactly `["/dashboard"]`. PR 4 (member area, approved 1 Dec 2026) empties it. Admin, judge and timer stay out of scope.
4. **Kit.** `Button` variants are `primary | outline | quiet | onDark | onBand`, with `external`. `INPUT` is `min-h-ctl`. `Field` wraps label, help and error.
5. **Reading text** is `text-body` (16px/1.55). The critique asked for 17px. That needs a new token in the shared `globals.css`, so it is out of scope; the gain is small.
6. **Fonts.**
   - JetBrains Mono stays loaded: Terminal Noir admin uses it.
   - Newsreader's loader leaves `layout.tsx` only if `grep -rn "font-newsreader" src` returns nothing after Task 10. On 30 Nov it had 47 public files and 0 admin files.
   - `layout.tsx` is shared: tell "CCK Backlog - non-UI" before that edit.
7. **Report pages** live at `src/app/impact-lab/[cohort]`, `src/app/impact-lab/results/[slug]` and `src/app/conversations/[slug]`, not under `/reports`.

## Global constraints

Same as the PR 2 plan's "Global constraints", plus:

- **Copy.**
  - Guides name models and commands only after they are checked against the live docs (Task 7). Never from memory, and never from the existing guide text.
  - No fabricated URLs. A link goes in only if it was opened and answered.
  - One self-description sentence, held in one constant, used by the footer, About, the root metadata description and Join. The proposed text goes in the PR for Peter's yes. Until then, use the current Home lead's first sentence.
- **Auth pages** keep their current form logic, field names, `signIn` calls and fetch targets. A behaviour change there is a bug.
- **Commit scopes:** `auth`, `forms`, `showcase`, `reports`, `learn`, `blog`, `karibu`.

## Review focus

1. **Sign-in still signs in, and every form still submits.** Each form is driven end to end against the local site in Task 5: login with the throwaway user; signup; forgot password up to the "email sent" state; Get involved, all three roles; Showcase submit; a Conversations contribution. Quote the network status of each submit.
2. **Validation.** Errors show next to the field, in words, and focus moves to the first invalid field. The submit button shows `loading` and cannot be pressed twice.
3. **Mobile keyboards.** Email fields have `type="email" inputmode="email" autocomplete="email"`, and so on per the prototype. The password field has a 44px Show button with `aria-pressed`.
4. **No page scrolls sideways at 320.**
   - `/resources` was 624px wide at 360.
   - `/code-of-conduct` was 35px over at 320.
   - The four legacy auth pages were 12px over at 320.
   - Measured in Task 12.
5. **Code blocks** never wrap and never widen the page: they scroll inside their own box. Pinned in Task 8 (a 200-character line in a test post, measured).
6. **The blog renderer.** Tables render as tables, and headings carry no literal `**` or backticks. Pinned in Task 9 tests.

---

### Task 0: Local test rows (driver or artemis; no code change)

The local database (`cck-revamp-pg`, db `cck_local`) has 17 real blog posts and none of: users, showcase posts, guides, conversations pages, photos. Four routes cannot be seen without seed rows: `/showcase/[slug]`, `/resources/guides/[slug]`, `/impact-lab/results/[slug]`, `/conversations/[slug]`.

**Files (outside the repo):** `C:/Projects/Claude-Community-Kenya/design/2026-11-30-references/pr3/seed/insert.sql` and `delete.sql`.

- [ ] **Step 1. Throwaway user.**
  - Create it through the local `/signup` form, with the email `local-test@example.invalid` and a password kept only in the seed folder's `README.md`, never in git.
  - Then set its email as verified with one `UPDATE` in `insert.sql`.
  - It signs in for `/account/data` and `/showcase/submit`.
  - For signed-in screens, the persistent local demo member also works (`design/2026-11-30-references/demo-data/README.md`). The throwaway account is still the one that drives the signup form.
- [ ] **Step 2. Labelled rows**, each titled `Local test row - not a real post`:
  - three `community_submissions` (one with an image from `public/`, one with a long title, one plain);
  - one published `guides` row whose body has a heading, a list, a 200-character code line and a table;
  - one published `conversations_pages` row with two contributions.
  
  Read `prisma/schema.prisma` for the columns; do not run migrations.
- [ ] **Step 3. Impact Lab results.** Seed one only if a single `impact_lab_*` row is enough to render `/impact-lab/results/[slug]`. If it needs a whole cohort, skip it, and say in the PR that the page was not seen.
- [ ] **Step 4. Know what the form drives create.**
  - Read each API route the Task 5 drives call: `src/app/api/{signup,forgot-password,reset-password,verify-email,resend-verification,speakers,volunteer,ideas,join,showcase,community,events}`.
  - List every table each one writes to.
  - `delete.sql` removes every row above and every row the drives create, by label or by the test email, the user last.
  - Quote the counts before and after both runs, table by table.
- [ ] **Step 5. Local services.**
  - Leave `RESEND_API_KEY` unset. Email then prints to the dev server's console instead of sending (`src/lib/email.ts:77-81`), and the reset and verify links come from that console. That is also how `/reset-password` and `/verify-email` get rendered with a real token.
  - Upstash is unset. Read `src/lib/rate-limit.ts:14-40` and confirm it falls back to an in-memory limiter, before the first drive.
  - Run the dev server with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 SUPABASE_SERVICE_ROLE_KEY=local-placeholder`, or `/resources` and every Learn page that imports `src/lib/supabase.ts` returns 500.

### Task 1: Chrome switch and auth shell

**Files:**
- Create: `src/lib/chrome-path.ts` (`isLegacyChromePath(pathname): boolean`)
- Create: `src/lib/__tests__/chrome-path.test.ts`
- Modify: `src/components/layout/ConditionalLayout.tsx:50-57` (use the helper)
- Create: `src/components/karibu/AuthShell.tsx` (heading, lead, children, footer line; 24px top padding; one column at most 420px wide, centred from `sm`)

- [ ] **Step 1.** Write tests:
  - `/dashboard` and `/dashboard/x` are legacy;
  - `/account/data`, `/forgot-password`, `/reset-password`, `/verify-email`, `/login` and `/` are not;
  - `/dashboards-foo` is not legacy. The current `startsWith` wrongly matches it; match on whole path segments instead.
- [ ] **Step 2.** Implement, wire it into `ConditionalLayout`, run the gate, then commit: `refactor(karibu): decide legacy chrome by whole path segment`.

### Task 2: Sign-in pages

**Files:**
- `src/app/login/page.tsx` (140 lines)
- `src/app/signup/page.tsx` (203)
- `src/app/forgot-password/page.tsx` (283)
- `src/app/reset-password/page.tsx` (361)
- `src/app/verify-email/page.tsx` (225)
- `src/app/account/data/*`
- the `layout.tsx` beside each (add `alternates.canonical`)

- [ ] **Step 1.** Login matches the prototype sign-in screen:
  - `h1` "Sign in", lead "Welcome back.";
  - an Email field and a Password field with a Show toggle;
  - a "Forgot password?" link, a primary block `Button` "Sign in", and "New here? Create an account".
- [ ] **Step 1b. Mascot on sign-in:** `AuthShell` takes an optional `mascot` prop. `/login` and `/signup` show `Clawd` (`sm`) above the heading; the password and email pages do not.
- [ ] **Step 2.** Signup, forgot, reset and verify-email use `AuthShell`, `Field`, `INPUT` and `Button`. Remove from them:
  - every `bg-bg-primary`, `text-green-primary` and `font-mono`;
  - every `$ ./...` heading;
  - every hex colour and `style={{` (the inventory lists them at `forgot-password/page.tsx:59,63,75,83,84,91,103,130,156,188,192,210,243`, `reset-password/page.tsx:67,71,83,91,92,99,118,149,172,200,223,227,288,311` and `verify-email/page.tsx:71,75,86,87,94,100,113,120,156,160`);
  - `signup/page.tsx:154` `text-xs`.
- [ ] **Step 3.** `/account/data` moves onto `AuthShell` or `WRAP`, using kit buttons.
- [ ] **Step 4.** Gate, then commit: `feat(auth): move sign-in, sign-up and password pages onto the Karibu system`.

### Task 3: Get involved

**Files:**
- `src/components/karibu/KaribuGetInvolved.tsx` (58 lines)
- `src/components/karibu/get-involved/{Speak,Volunteer,Idea}Panel.tsx`
- `src/app/get-involved/page.tsx`

- [ ] **Step 1.** Follow the prototype's involved screen:
  - `h1` and lead;
  - a fieldset of three radio cards (Speak, Volunteer, Pitch an idea), each at least 64px, with a visible checked state, keeping `parseRole` and the `?role=` link;
  - one form per role;
  - the optional links (LinkedIn, GitHub, website) behind a `details` "Add your links (optional)";
  - help text under each textarea that states the minimum length;
  - a primary block `Button` "Send application".
- [ ] **Step 2.** Field names, lengths and endpoints stay exactly as the panels send them today. Read each panel's submit handler first, and quote the payload keys before and after in the commit body.
- [ ] **Step 3.** Gate, then commit: `feat(forms): rebuild Get involved as one short form per role`.

### Task 4: Showcase

**Files:**
- `src/components/karibu/showcase/ShowcaseFeed.tsx`
- `ShowcaseDetail.tsx`
- `ShowcaseComposer.tsx`
- `src/app/showcase/**`
- the kit `WorkCard`

- [ ] **Step 1. Feed:**
  - `h1`, lead, and one primary `Button` "Share your work";
  - filter chips in one sticky scrolling row, as on `/events`;
  - `WorkCard` in one column at 360 and three at `lg`;
  - the empty state as on Home, with `Clawd` (`sm`) (mascot ruling, PR 2 plan item 4).
- [ ] **Step 2. Detail:**
  - back link, title, author line, image (`Photo`), body at a reading measure, links as outline `Button`s, then comments;
  - comment fields use `INPUT`.
- [ ] **Step 3. Composer:** fields already use `Field` and `INPUT`. Check spacing and the submit `Button`, and give the image picker a 44px target.
- [ ] **Step 4.** `/projects`:
  - Add a permanent redirect to `/showcase` in `src/lib/redirects.ts`, with a case in `src/lib/__tests__/redirects.test.ts`.
  - Delete `src/app/projects/` and `KaribuProjectsPage.tsx`, once `grep -rn "KaribuProjectsPage" src` shows no other importer.
- [ ] **Step 5.** Gate, then commit: `feat(showcase): move the showcase feed, post and composer onto the system`.

### Task 5: First rendered checkpoint (artemis, sonnet)

- [ ] **Step 1.** Run Task 0's insert. Then capture and measure, as in PR 2 Task 6, at 360 in four theme states plus 1440:
  - `/login`, `/signup`, `/forgot-password`, `/reset-password` (with and without a token), `/verify-email`, `/account/data` signed in;
  - `/get-involved` in each role;
  - `/showcase`, a seeded `/showcase/[slug]`, `/showcase/submit` signed in.
- [ ] **Step 2.** Drive every form once against the local site (Review focus 1). Quote each response status.
- [ ] **Step 3.** The driver reviews the screenshots against the prototype before Task 6 starts. Anything that fails is fixed here, not in Task 12.

### Task 6: Reports, Impact Lab recap, results card, Conversations

**Files:**
- `src/app/reports/page.tsx`
- `src/app/impact-lab/[cohort]/page.tsx`
- `src/app/impact-lab/results/[slug]/ResultCardView.tsx`
- `src/app/conversations/[slug]/page.tsx`
- `src/components/karibu/conversations/*` (`ContributionForm.tsx:117,148` and `EventQaBlock.tsx:125,144` move to `INPUT`)

- [ ] **Step 1.** Reports index: one list of rows (kind, title with `splitTitleCity`, city and date) instead of a card grid, with the latest as a `PANEL_DARK` panel as on Home.
- [ ] **Step 2.** Recap and Conversations pages: `h1`, a meta line, then sections on `SectionHeading` at a reading measure. Keep `Reveal` only below the fold.
- [ ] **Step 3.** Gate, then commit: `feat(reports): move reports, recaps and conversations onto the system`.

### Task 7: Content check for Learn and FAQ (driver reviews; hermes on sonnet fetches)

- [ ] **Step 1.** Dispatch hermes on sonnet to fetch the Claude models overview and pricing pages from `docs.claude.com`, and the Claude Code CLI reference. It returns:
  - the current model names and API ids;
  - whether `claude --plan` exists, and if not, the real way to start in plan mode;
  - each with its URL.
- [ ] **Step 2.** Create `src/data/claude-models.ts`: names, ids and an `asOf` date, from Step 1 only. Leave out prices unless the guides need them; if they do, include them with the same `asOf` and a link to the pricing page.
  - Test (`src/data/__tests__/claude-models.test.ts`): every id is non-empty and unique, and `asOf` parses.
- [ ] **Step 3.** Replace every hard-coded model name in `src/app/resources/**` and `src/data/faq*` with the data file, and fix the `claude --plan` lines to what the docs say.
- [ ] **Step 4.** Getting started:
  - Replace the invented `setup.sh` block (`$ select --plan`, `$ claude chat --start`, `$ join --community`, `[OK] Step complete`) with plain numbered steps that link to real pages.
  - Remove the production guide's "Case Study" jump chip, which has no section.
  - Rename "Resources" to "Learn" in page labels and back links ("Back to Learn"). Keep the routes.
- [ ] **Step 5.** FAQ: check every answer against current facts:
  - three cities, Nairobi, Mombasa and Kisumu;
  - no counts;
  - no "official";
  - the self-description constant.
- [ ] **Step 6.** Gate, then commit: `fix(learn): correct model names, commands and invented setup steps`.

### Task 8: Article layout and code blocks

**Files:**
- Create: `src/components/karibu/ArticleLayout.tsx` (server)
  - Back link, `h1`, meta line, optional jump links.
  - One unboxed reading column, `max-w-prose`, `text-body`, 24px between blocks.
  - No fake filename tab, `# Heading`, `[OK]` or `TIP:` decoration. A tip is a plain `aside` with a clay left rule.
- Create: `src/components/karibu/CodeBlock.tsx` (client only for the copy button)
  - `overflow-x-auto`, `whitespace-pre`, `[font-variant-ligatures:none]`, `rounded-card`, `text-small` mono.
  - A 44px "Copy" button with an `aria-live` "Copied".
- Modify: `src/components/karibu/GuideBlock.tsx`, every page under `src/app/resources/*/page.tsx`, `src/app/resources/guides/[slug]/page.tsx`

- [ ] **Step 1.** Jump links: one sticky row that scrolls sideways, chips at least 44px, and only for sections that exist.
- [ ] **Step 2.** Claude Code "Key commands": stack the command and the comment on two lines.
- [ ] **Step 3.** Courses: plain titles, no clay typewriter; `> VIEW_ALL_ON_GITHUB` becomes an outline `Button` "All courses on GitHub" (`external`).
- [ ] **Step 4.** Text under 13px goes: `courses/page.tsx:194`, `api-guide/page.tsx:67`. Mono stays only inside code.
- [ ] **Step 5.** Gate, then commit: `feat(learn): one reading layout for guides with code that scrolls in its own box`.

### Task 9: Learn hub

**Files:** `src/components/karibu/KaribuLearn.tsx`, `GuideCard.tsx`, `ResourceLinks.tsx`, `src/app/resources/page.tsx`

- [ ] **Step 1.** Order:
  1. `h1` "Learn" and the lead;
  2. "Suggested path" first, as numbered rows;
  3. the six guides as rows (title, one line), all fitting in one screen at 360;
  4. the link groups, each showing three links plus a `details` "Show all", with no raw URLs printed.
- [ ] **Step 2.** Fix the 264px overflow: `min-w-0` on grid items, and titles that wrap to two lines. Measure at 360 and 320 before committing.
- [ ] **Step 3.** Gate, then commit: `feat(learn): put the suggested path first and fit the guides on one screen`.

### Task 10: Blog

**Files:**
- `src/lib/blog-markdown.ts`; Create: `src/lib/__tests__/blog-markdown.test.ts` (none exists on 30 Nov)
- `src/app/blog/[slug]/BlogPostContent.tsx`
- `src/components/karibu/KaribuBlog.tsx`
- kit `PostCard`
- Create: `src/lib/blog-tags.ts` (+ test)

- [ ] **Step 1. Failing tests first:**
  - A pipe table with a header row parses into a table block, alignment ignored.
  - A heading containing `**bold**` or `` `code` `` tokenises inline, not literally.
  - A paragraph wrongly marked as `###` stays a heading. The content is fixed in the data, not by guessing in the parser; see Step 4.
  - `normalizeTag("Claude Code") === normalizeTag("claude-code")`, and display labels come from one map.
- [ ] **Step 2.** Implement the renderer support, then render the post through `ArticleLayout` and `CodeBlock`. Render "Further reading" as a list.
- [ ] **Step 3. Index:**
  - rows of date, title, a two-line summary (`line-clamp-2`) and at most two tags;
  - one tag chip row as a filter;
  - no counts.
- [ ] **Step 4.** List any post whose body sets whole paragraphs as headings, by slug, for Peter. Blog content lives in the production database, so fixing it there is his step. Do not edit it.
- [ ] **Step 5.** Gate, then commit: `feat(blog): render tables and inline marks, and list posts as rows`.

### Task 11: About, Join, Questions, Code of conduct, missing page

**Files:**
- `KaribuAbout.tsx`, `KaribuJoin.tsx`, `KaribuFaq.tsx` (`:71` raw search input becomes `INPUT`)
- `src/app/code-of-conduct/CodeOfConductContent.tsx` (`:126` `text-xs`; 35px overflow at 320)
- `src/app/not-found.tsx`
- `src/lib/constants.ts` (the self-description constant)

- [ ] **Step 1.**
  - Drop `EYEBROW` labels above headings, since sections open with their heading alone.
  - Put every button on `Button`.
  - Use `SectionHeading` for sections.
- [ ] **Step 2. Missing page:**
  - plain English: `Clawd` (`md`), `h1` "This page is not here", a lead line, and three 52px outline `Button`s (Home, Events, Learn);
  - "Pole sana" goes.
- [ ] **Step 3. Fonts:**
  - `grep -rn "font-newsreader" src`. If it is empty, remove the Newsreader loader from `layout.tsx`, after telling the non-UI window.
  - If it is not empty, list the files in the PR and leave the loader.
- [ ] **Step 4.** Gate, then commit: `feat(karibu): move About, Join, Questions, Code of conduct and the missing page onto the system`.

### Task 12: Rendered proof, gate, pull request

- [ ] **Step 1.** Run Task 0's insert. Sweep every public route at 360 in the four theme states, 320 for overflow, and 768 and 1440 for `/resources`, a guide, `/blog`, a post and `/showcase`. Measure as in PR 2 Task 6. Compare every route with `.../audit-data/metrics/<name>__p360__light.json`.
- [ ] **Step 2.** Run Task 0's delete and quote the counts. Capture the empty states (showcase, guides).
- [ ] **Step 3.** Gate, `npm run build` (placeholder Supabase variables), `/code-review`.
- [ ] **Step 4.** Publish the proof page as a new private artifact, then push `feat/karibu-rebuilt-pr3` and run `gh pr create`. The body carries:
  - the self-description sentence, for Peter's yes;
  - the blog posts whose content needs fixing in production;
  - any page not seen locally.
  
  Peter merges.

## Not in this plan

- **The no-JavaScript skeleton** from `loading.tsx` (raised separately, as in PR 2).
- **The admin, dashboard, judge and timer surfaces**, and the admin `themeColor` noted in PR 1.
- **Editing blog posts in the production database.**
- **A 17px reading token** (see decision 5).

## Route coverage (from `find src/app -name page.tsx`, 30 Nov, staff and API routes removed)

- **PR 1:** `/`.
- **PR 2:** `/events`, `/events/[slug]`, `/events/[slug]/attending`, `/season`, `/season/[slug]`.
- **PR 3:**
  - sign-in and account: `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/account/data`;
  - forms and info pages: `/get-involved`, `/join`, `/about`, `/faq`, `/code-of-conduct`;
  - Showcase: `/showcase`, `/showcase/[slug]`, `/showcase/submit`, plus `/projects`, which becomes a redirect;
  - reports: `/reports`, `/impact-lab/[cohort]`, `/impact-lab/results/[slug]`, `/conversations/[slug]`;
  - Learn: `/resources` and its seven sub-pages, including `/resources/guides/[slug]`;
  - blog: `/blog`, `/blog/[slug]`;
  - the missing page (`not-found.tsx`).
