/**
 * Page kit tokens: the shared class strings every kit component uses, and
 * `PAIRINGS`, the foreground/background colour pairs the kit paints, as hex.
 *
 * Why hex here when the kit only ever writes Karibu utilities: the contrast
 * test (`__tests__/kit-contrast.test.ts`) needs real colours to measure. It
 * also checks each hex still appears in `globals.css`, so a token change that
 * is not mirrored here fails the test instead of drifting silently.
 *
 * Sizes come from the shared scale in `globals.css` (`text-display`, `text-title`,
 * `text-subtitle`, `text-body`, `text-small`, `text-caption`; radii `rounded-ctl|card|panel`;
 * control height `min-h-ctl` = 52px). Headings use `font-display` (Space Grotesk), text `font-inter` (Monaspace Neon).
 */

export const WRAP = "mx-auto max-w-[1180px] px-5 md:px-10";
/** Kept for pages not yet rebuilt. Plain caption-size clay text: no uppercase, no tracking. */
export const EYEBROW = "font-inter text-caption font-semibold text-clay";
export const H1 =
  "break-words font-display text-display font-medium tracking-tight text-ink sm:text-display-sm lg:text-display-lg";
/** H1 for a `PANEL_DARK` band (the home hero): same type, light text. */
export const H1_ON_DARK =
  "break-words font-display text-display font-medium tracking-tight text-on-panel-dark sm:text-display-sm lg:text-display-lg";
export const H2 = "font-display text-title font-medium tracking-tight text-ink sm:text-title-sm";
/** H2 for a `PANEL_DARK` slab: same type, light text (a second text colour class on H2 would fight `text-ink`). */
export const H2_ON_DARK = "font-display text-title font-medium tracking-tight text-on-panel-dark sm:text-title-sm";
/** Standalone text link: 44px tall tap target, no underline, colour change on hover. */
export const LINK =
  "inline-flex min-h-11 items-center font-inter text-body font-semibold text-clay transition-colors hover:text-clay-dark";
/** Title inside an EmptyState card: sized here so the card adds no override. */
export const EMPTY_TITLE = "font-display text-title font-medium tracking-tight text-ink";
export const SUBHEAD = "font-inter text-subtitle font-semibold text-ink";
export const LEAD = "font-inter text-body text-ink-soft";
export const META = "font-inter text-caption tabular-nums text-ink-muted";
export const BADGE = "rounded-full px-2.5 py-1 font-inter text-caption font-semibold";
export const BADGE_CLAY = `${BADGE} bg-paper-alt text-clay`;
export const BADGE_SAND = `${BADGE} bg-paper-alt text-ink-muted`;
const BTN_BASE =
  "inline-flex min-h-ctl items-center justify-center gap-2 rounded-card px-5 font-inter text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2";
export const BTN_PRIMARY = `${BTN_BASE} bg-band-bg text-on-band hover:bg-band-bg-hover active:translate-y-px active:bg-band-bg-hover`;
export const BTN_OUTLINE = `${BTN_BASE} border border-sand-2 bg-paper-card text-ink hover:border-ink active:bg-paper-alt`;
/** No border, no fill: for the third action on a screen. */
export const BTN_QUIET = `${BTN_BASE} text-ink hover:bg-paper-alt active:bg-paper-alt`;
/** Outline button for a `PANEL_DARK` slab: light text and border that stay readable in both themes. */
export const BTN_ON_DARK = `${BTN_BASE} border border-on-panel-dark-muted text-on-panel-dark hover:border-on-panel-dark hover:bg-on-panel-dark/10 active:bg-on-panel-dark/10 focus-visible:ring-offset-panel-dark`;
/**
 * Wraps two or more buttons that belong together. Every row is filled edge to
 * edge, however many buttons the phone has room for, so none sits short or
 * alone at half width. From `sm` up the group is only as wide as its buttons,
 * so they stay their natural size on one line.
 */
export const BTN_GROUP = "flex w-full flex-wrap gap-2 *:flex-auto sm:w-fit";
/** Paper button for the clay join band. */
export const BTN_ON_BAND = `${BTN_BASE} bg-paper text-ink hover:bg-paper-card active:bg-paper-card`;
/**
 * Text input / select / textarea. At least 52px tall (a minimum, not a fixed
 * height, so a textarea keeps the height its `rows` give it), 16px text so iOS
 * does not zoom on focus.
 */
export const INPUT =
  "min-h-ctl w-full rounded-ctl border border-ink-faint bg-paper px-3 py-3 font-inter text-body text-ink placeholder:text-ink-muted transition-colors focus:border-clay focus:outline-none focus:ring-2 focus:ring-clay/20";
/** Add after INPUT: a control whose Field reports an error gets a red border (aria-invalid is set by Field). */
export const INPUT_INVALID = "aria-invalid:border-error";
/** Dark slab that stays dark in both themes (never `bg-ink`; see CLAUDE.md). */
export const PANEL_DARK = "rounded-panel bg-panel-dark text-on-panel-dark";
export const CARD =
  "group flex h-full flex-col overflow-hidden rounded-card border border-sand bg-paper-card transition-[transform,border-color] duration-150 ease-[var(--ease-reversible)] hover:-translate-y-1 hover:border-clay motion-reduce:transform-none motion-reduce:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2";

/**
 * Every text pair the kit paints, hex, listed for the light theme and again
 * for the dark theme. Text pairs must reach WCAG AA (4.5:1).
 */
export const PAIRINGS: Array<[fg: string, bg: string]> = [
  // Light theme
  ["#23201B", "#F4EEE3"], // ink on paper
  ["#23201B", "#FBF7F0"], // ink on paper-card
  ["#5C5349", "#F4EEE3"], // ink-soft on paper
  ["#5C5349", "#FBF7F0"], // ink-soft on paper-card
  ["#6A6155", "#F4EEE3"], // ink-muted on paper
  ["#6A6155", "#FBF7F0"], // ink-muted on paper-card
  ["#6A6155", "#EFE7D8"], // ink-muted on paper-alt (badge)
  ["#756a5c", "#F4EEE3"], // ink-faint on paper
  ["#756a5c", "#FBF7F0"], // ink-faint on paper-card
  ["#A84E2D", "#F4EEE3"], // clay on paper (eyebrow, links)
  ["#A84E2D", "#FBF7F0"], // clay on paper-card
  ["#A84E2D", "#EFE7D8"], // clay on paper-alt (badge)
  ["#FBF7F0", "#A84E2D"], // on-band on band-bg (primary button, both themes)
  ["#FBF7F0", "#8F4023"], // on-band on band-bg-hover (button hover, both themes)
  ["#8F4023", "#F4EEE3"], // hovered links
  ["#8F4023", "#FBF7F0"],
  ["#A03024", "#FBF7F0"], // error on paper-card
  ["#E9E0D2", "#23201B"], // on-panel-dark on panel-dark
  ["#B4A997", "#23201B"], // on-panel-dark-muted on panel-dark
  ["#E6906F", "#23201B"], // clay-light on panel-dark
  ["#958B7C", "#23201B"], // footer-text-faint on footer-bg (fixed, both themes)
  // Dark theme
  ["#F4EEE3", "#1a1714"], // ink on paper
  ["#F4EEE3", "#221d17"], // ink on paper-card
  ["#C7BEB0", "#1a1714"], // ink-soft on paper
  ["#C7BEB0", "#221d17"], // ink-soft on paper-card
  ["#9a9082", "#1a1714"], // ink-muted on paper
  ["#9a9082", "#221d17"], // ink-muted on paper-card
  ["#9a9082", "#2a231b"], // ink-muted on paper-alt (badge)
  ["#8f8574", "#1a1714"], // ink-faint on paper
  ["#8f8574", "#221d17"], // ink-faint on paper-card
  ["#d2704a", "#1a1714"], // clay on paper
  ["#d2704a", "#221d17"], // clay on paper-card
  ["#d2704a", "#2a231b"], // clay on paper-alt (badge)
  ["#E6906F", "#1a1714"], // hovered links
  ["#E6906F", "#221d17"],
  ["#E28170", "#221d17"], // error on paper-card
  ["#E9E0D2", "#23201B"], // on-panel-dark on panel-dark (fixed, both themes)
  ["#B4A997", "#23201B"], // on-panel-dark-muted on panel-dark
  ["#E6906F", "#23201B"], // clay-light on panel-dark
];
