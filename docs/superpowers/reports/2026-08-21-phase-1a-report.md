# Phase 1a — Correctness hotfix — implementation report

Branch: `feat/ui-revamp`. Baseline verified clean for `npx tsc --noEmit` before any
edit. Baseline `npm run lint` was **not** clean — 30 pre-existing errors / 34
warnings across files this task never touches (`SkinContext.tsx`,
`TerminalApplication.tsx`, `LoadingBar.tsx`, `TypingAnimation.tsx`,
`submission-schema.ts`). Confirmed by running lint again after all six commits:
identical 64 problems, same file list. None of the five files this task edited
appear in either run — each was also lint-checked individually and came back
clean. Flagging this because the brief stated the baseline was clean; it wasn't,
for lint (it was for tsc).

`npx prisma generate` was run before the baseline checks per the repo's known
stale-client wart.

Status per item: 5 of 6 audit claims held and were fixed. Item 6's stated
*rationale* checked out on inspection, but its *premise* (safe to delete) did
not — see below.

---

## Item 1 — 16px mobile input font-size (iOS zoom-on-focus)

**Claim verified absent** — grepped `globals.css` for `input|textarea|select`
and for `font-size` generally; the only `font-size` rule in the file is
`.skip-nav`'s `0.875rem`, unrelated. No rule of any kind set a floor on
input/textarea/select font-size.

**What almost went wrong, caught before committing:** `globals.css` has no
`@layer` blocks — everything after `@import "tailwindcss"` (line 1) is
unlayered plain CSS, and **unlayered CSS beats every Tailwind utility
regardless of specificity**, including `text-sm`. Two options were live:

- A bare, unscoped `input, textarea, select { font-size: 16px; }` would have
  overridden `text-sm` (14px) everywhere — Karibu forms, but also every
  Terminal Noir / admin input, which is explicitly out of scope for this
  phase.
- Scoping it to `@media (max-width: 767px)` fixes the zoom exactly where it
  fires (mobile Safari) and leaves desktop — including admin — untouched.

Went with the scoped version, added after the existing `body` rule in the
"Base Styles" section (`globals.css`, now ~line 375). `(pointer: coarse)`
would be the alternative if targeting touch input rather than viewport width
is preferred later.

**Commit:** `ca68910` — `fix(karibu): 16px mobile input font-size to stop iOS zoom-on-focus`

---

## Item 2 — `--ink-faint` missing in `:root[data-theme="dark"]`

**Claim verified exactly as stated.** `--ink-faint` is defined in three
places pre-fix:
- `:root` (line 53) — light-mode value `#756a5c`
- `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }`
  (line ~865, pre-fix) — dark value `#8f8574`, with a comment noting it was
  already fixed here
- `:root[data-theme="dark"]` (was lines 874–886 per the brief; the block
  itself was intact but had no `--ink-faint` line at all)

So an explicit dark-toggle user (not just system-preference dark) kept the
light-mode `#756a5c` while `--paper` flipped to `#1a1714` underneath it.

**Arithmetic (verified independently, not trusting the existing inline
comment):**
- `#756a5c` on `#1a1714` → **3.38:1** (fails 4.5:1 — this is the bug)
- `#8f8574` on `#1a1714` → **4.91:1** (passes, matches the value already
  used in the sibling media-query block)

Added `--ink-faint: #8f8574;` to the `:root[data-theme="dark"]` block,
matching the media-query block's value for consistency between the two dark
paths.

**Commit:** `d665bc3` — `fix(karibu): restore --ink-faint in explicit dark-toggle block`

---

## Item 3 — `--footer-text-faint` contrast

**Claim verified.** `--footer-bg: #23201B`, `--footer-text-faint: #8A7F6E`
(pre-fix).

**Arithmetic (WCAG relative-luminance formula, sRGB):**
- `lum(#23201B) = 0.2126·lin(0x23) + 0.7152·lin(0x20) + 0.0722·lin(0x1B)`
- Contrast(`#23201B`, `#8A7F6E`) = **4.13:1** — fails AA normal text (4.5:1)
- Contrast(`#23201B`, `#958B7C`) = **4.84:1** — passes, with margin for
  rendering/rounding variance
- For reference, `--footer-text-muted: #A79E90` on the same background is
  6.13:1, so `#958B7C` stays visibly the dimmest tier below it — the
  faint/muted/soft/text hierarchy is preserved, not flattened.

Chose `#958B7C` over the minimum-clearing `#918676` (4.54:1, too close to
the 4.5 line for comfort) to leave headroom.

**Commit:** `269650e` — `fix(karibu): raise footer-text-faint to pass 4.5:1 contrast`

---

## Item 4 — `useReducedMotion` in PageTransition

**Claim verified.** `PageTransition.tsx` used `framer-motion`'s `motion.div`
unconditionally with an 8px vertical slide + fade, no reduced-motion check.

Added `useReducedMotion()` from `framer-motion` and a second variant set
(fade-only, no `y` travel) selected when the user has reduced motion enabled.
Transition duration/easing unchanged either way — only the vertical
displacement is removed.

**Commit:** `58b9447` — `fix(layout): respect prefers-reduced-motion in PageTransition`

---

## Item 5 — three broken local Field components

**Claim verified.** Read all four `Field`/`FieldError` definitions
side-by-side:

- `KaribuSubmitIdea.tsx`, `KaribuSubmitProject.tsx`, `KaribuDemoRequestForm.tsx`
  — identical local `Field({ label, error, children })`: `<label>` has no
  `htmlFor`, no `id` prop exists at all, `FieldError` renders a plain `<p>`
  with no `id` and no `role="alert"`. Every call site in these three files
  confirmed via grep to omit `id` — there was nothing to wire even if the
  component had supported it.
- `KaribuVolunteer.tsx` — `Field({ id, label, error, helper, children })`:
  `<label htmlFor={id}>`, and `FieldError({ id, msg })` renders
  `<p id={id} role="alert">`. Call sites pass `id="name"` etc. and the child
  `<input id="name" ... aria-describedby={fieldErrors.name ? "name-error" :
  undefined}>` — the accessible wiring only existed here.

**Design judgment call (flagging per instructions):** the brief says
"re-point all three at KaribuVolunteer's implementation." Two ways to read
that: (a) export `Field`/`FieldError` directly from `KaribuVolunteer.tsx` and
import them into the other three, or (b) extract them into a new shared
module and point all four forms at it, including `KaribuVolunteer.tsx`
itself. Went with (b) — new `src/components/karibu/KaribuField.tsx` — because
(a) makes three unrelated form components depend on another form component's
internals (an odd dependency direction that would drag `VOLUNTEER_ROLES` /
`KaribuSelect` into modules that don't need them, and is the kind of thing a
reviewer bounces), for the same line count. `KaribuVolunteer.tsx` now imports
`Field`/`FieldError` from `KaribuField.tsx` too, so there's one implementation,
not four (or two).

**Second judgment call:** the three broken forms' local label class was
`mb-1.5 block font-inter text-[11px] ...` (has `block`); KaribuVolunteer's
`GROUP_LABEL` constant it built `Field` from did not have `block`. Copying
`GROUP_LABEL` verbatim into the shared component would have made the label in
all four forms `inline` by default, a layout change in a fix advertised as
zero visual risk. `KaribuField.tsx`'s label class includes `block`, matching
what all three "broken" forms already rendered — `KaribuVolunteer`'s own
`GROUP_LABEL` constant is kept as-is for its other (non-`Field`) `<div>`
label usages, which are block-level regardless of the class.

**Third judgment call:** every `Field`/input pair now gets an `id` prefixed
per form (`idea-*`, `project-*`, `demo-*`) rather than the bare `name`/`id`
values (`title`, `name`, `email`...) the brief's line numbers implied.
`KaribuDemoRequestForm` mounts inside `/events/[slug]` pages; bare ids like
`name`/`email` risk colliding with another form's ids if two ever render on
the same page. Kept `KaribuVolunteer`'s existing unprefixed ids (`name`,
`email`, `phone`) untouched since they aren't broken and changing them is
outside this hotfix's scope — its route (`/volunteer`) is the only place
that form mounts.

Kept all three forms uncontrolled (`FormData`-based `handleSubmit`), matching
their existing architecture — did not convert them to controlled inputs like
`KaribuVolunteer`; that would be scope creep for a "no design decision"
phase.

**Files touched:** new `src/components/karibu/KaribuField.tsx`; edited
`KaribuVolunteer.tsx`, `KaribuSubmitIdea.tsx`, `KaribuSubmitProject.tsx`,
`KaribuDemoRequestForm.tsx`.

**Commit:** `addca38` — `fix(karibu): consolidate four broken local Field components into one`

---

## Item 6 — StickyMobileCTA — NOT deleted, reporting per instructions

**The audit's rationale checked out; its premise (safe standalone deletion)
did not.**

Grep for every reference to `StickyMobileCTA` across `src/`:

```
src/components/layout/ConditionalLayout.tsx:19:import { StickyMobileCTA } from "@/components/layout/StickyMobileCTA";
src/components/layout/ConditionalLayout.tsx:86:            {!isDashboard && !isKaribu && <StickyMobileCTA />}
src/components/layout/StickyMobileCTA.tsx:21:export function StickyMobileCTA() {
```

This is a live importer with a live conditional render, not a type-only or
dead reference. Per the explicit instruction — "If it has ANY live importer,
stop and report rather than deleting" — this is not being deleted.

**Verifying the audit's underlying claim (that `hero-email` can't exist on
any page it mounts on), because it's the reason deletion was proposed at
all:**

- `StickyMobileCTA` calls `document.getElementById("hero-email")` and falls
  back to `window.scrollTo({ top: 0 })` if the element is absent.
- It renders only when `!isDashboard && !isKaribu` in `ConditionalLayout.tsx`.
  `isKaribu = !legacyPrefixes.some(p => pathname.startsWith(p))`, where
  `legacyPrefixes` = `/account`, `/chat`, `/code-of-conduct`,
  `/forgot-password`, `/login`, `/merch`, `/reset-password`, `/signup`,
  `/verify-email`, `/dashboard`, `/resources/`, `/blog/`, `/community/`. So
  it only mounts on these legacy (non-Karibu) routes.
- The `id="hero-email"` element only exists in `HeroEmailCapture.tsx`, which
  is rendered from `HeroPro.tsx` (via `PersonalizedHero.tsx`, used on the
  homepage `/`), `ProJoinContent.tsx` (`/join`), `newsletter/[slug]/page.tsx`,
  and `KaribuNewsletter.tsx`. None of `/`, `/join`, or `/newsletter/*` are in
  `legacyPrefixes` — they're all `isKaribu === true` routes, which is exactly
  where `StickyMobileCTA` does **not** mount.

So the audit's claim is correct: on every route where `StickyMobileCTA`
actually renders, `getElementById("hero-email")` returns `null`, every time,
and the button's tap handler always falls through to
`window.scrollTo({ top: 0 })` instead of focusing an email field. It's not a
crash — there's a fallback — but the CTA's stated purpose (scroll to and
focus the email capture) never fires on any page it's live on. It's
**live-but-degraded**, not dead code.

**Not my call to make, so not making it — two live options, unpicked:**

1. **Remove the import and the render line** in `ConditionalLayout.tsx` (and
   then delete `StickyMobileCTA.tsx`) — a user-facing behavior change:
   the sticky "Get event invites" bar disappears entirely from
   `/login`, `/signup`, `/account`, `/chat`, `/code-of-conduct`, `/merch`,
   `/forgot-password`, `/reset-password`, `/verify-email`, `/resources/*`,
   `/blog/*`, `/community/*` on mobile in Pro skin.
2. **Repoint the CTA's scroll target** to something that exists on those
   legacy pages (or to the fallback-to-top behavior deliberately, dropping
   the `getElementById` branch), keeping the sticky bar live but making its
   tap action actually do something purposeful on the pages it mounts on.

Recommend the team lead decide which, since it changes what visitors on
those routes see/can do — out of scope for a "no design decision, no visual
regression risk" correctness hotfix.

**Note on a mid-edit stash/pop in this worktree:** while this item was being
applied, `ConditionalLayout.tsx` reverted to its pre-edit state twice. Cause,
per the team lead: they ran `git stash` in this same shared worktree to
measure a true lint baseline against the clean tree, then `git stash pop` —
the stash and pop are what reverted the file out from under a live edit here,
and the pop then collided with the reapplied edit. Resolved: working-tree
content was verified against the ruling, committed as `fc0b737`, and
`stash@{0}` was diffed against `HEAD` to confirm no loss before being
dropped. Nothing was lost; not a repo problem. Two unrelated stash entries
(`wip:not-mine:TeamRoster`, an impact-lab WIP) were present throughout and
were never touched. Operational lesson for Phase 1b: do not run
`git stash`/`checkout`/other tree-rewriting commands in a worktree an
implementer is actively editing — measure a lint baseline from a separate
clone, from git history, or before dispatch instead.

**Update — team lead ruling received and applied.** Team lead independently
verified the same chain (hero-email → HeroEmailCapture → HeroPro →
PersonalizedHero, which the audit separately found to be a 0-reference
component; neither `/join` nor `/newsletter` is in `legacyPrefixes`) and
ruled: remove the import and render slot from `ConditionalLayout.tsx`, leave
`StickyMobileCTA.tsx` itself on disk untouched. Rationale: repointing the
scroll target is net-new product design (deciding what a newsletter CTA
should do on a login page) out of scope for a correctness hotfix, and Phase 3
retiring the remaining Terminal Noir routes empties `legacyPrefixes` entirely,
at which point the component becomes genuinely dead and can be deleted
outright — keeping the file preserves that option and its history.

Applied: removed the `StickyMobileCTA` import (was line 19) and the
conditional render (was line 86) from `ConditionalLayout.tsx`, replaced the
render line with a comment explaining why the slot is empty and when to
finish the deletion. `StickyMobileCTA.tsx` was not modified.

`npx tsc --noEmit`: clean. `npx eslint` on `ConditionalLayout.tsx` alone:
clean — no unused-import warning (ESLint's `no-unused-vars` only fires on
declarations, not imports removed alongside their only usage, so removing
both together produced no residual lint issue). Full-repo `npm run lint`:
still 64 problems (30 errors / 34 warnings), identical to the pre-existing
baseline (see correction below) and to the count after the first five
commits — unchanged by this one.

**Commit:** `fc0b737` — `fix(layout): stop rendering StickyMobileCTA on routes where its target cannot exist`

**Correction to the record on the lint baseline:** the team lead ran
`npx tsc --noEmit` on this worktree before handoff (clean, still clean) but
did not run `npm run lint`. The "baseline is currently clean" framing in the
original brief referred to tsc; lint was never claimed clean by anyone before
this report. Exact baseline, measured before any of this session's edits:
**64 problems — 30 errors, 34 warnings**, all in five pre-existing files this
task never touched (`SkinContext.tsx`, `TerminalApplication.tsx`,
`LoadingBar.tsx`, `TypingAnimation.tsx`, `submission-schema.ts`). After all
six commits in this session: **still 64 problems — 30 errors, 34 warnings**,
identical file list. Confirmed unchanged twice (after the first five commits,
and again after this sixth one).

---

## Summary

| # | Claim | Held? | Action | Commit |
|---|---|---|---|---|
| 1 | 16px input rule absent | Yes | Added, scoped to mobile viewport | `ca68910` |
| 2 | `--ink-faint` missing in dark-toggle block | Yes, exact lines | Added `#8f8574` | `d665bc3` |
| 3 | `--footer-text-faint` fails 4.5:1 | Yes (4.13:1) | Raised to `#958B7C` (4.84:1) | `269650e` |
| 4 | No `useReducedMotion` in PageTransition | Yes | Added, fade-only reduced variant | `58b9447` |
| 5 | 3 local Field components broken | Yes | Consolidated onto new `KaribuField.tsx` | `addca38` |
| 6 | StickyMobileCTA safe to delete | No — live importer | Not deleted; team lead ruled: parked (import + render removed from ConditionalLayout, file kept on disk) | `fc0b737` |

`npx tsc --noEmit`: clean before and after all six commits.
`npm run lint`: baseline (before this session) was **64 problems — 30 errors,
34 warnings**, not clean as originally stated — that claim covered tsc only.
Identical 64/30/34 after all six commits, same file list throughout; none of
the six files this task touched appear in it, each also lint-checked
standalone and clean.
