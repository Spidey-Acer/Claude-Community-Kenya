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
 * control height `min-h-ctl` = 52px). Headings use `font-display` (Inter Tight 500
 * since the UI redesign). Cards follow the redesign card standard (`.cck-card`).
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
export const META = "font-inter text-caption text-ink-muted";
export const BADGE = "rounded-full px-2.5 py-1 font-inter text-caption font-semibold";
export const BADGE_CLAY = `${BADGE} bg-paper-alt text-clay`;
export const BADGE_SAND = `${BADGE} bg-paper-alt text-ink-muted`;
const BTN_BASE =
  "inline-flex min-h-ctl items-center justify-center gap-2 rounded-full px-6 font-inter text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2";
export const BTN_PRIMARY = `${BTN_BASE} bg-band-bg text-on-band hover:bg-band-bg-hover active:translate-y-px active:bg-band-bg-hover`;
export const BTN_OUTLINE = `${BTN_BASE} border border-sand-2 bg-paper-card text-ink hover:border-ink active:bg-paper-alt`;
/** No border, no fill: for the third action on a screen. */
export const BTN_QUIET = `${BTN_BASE} text-ink hover:bg-paper-alt active:bg-paper-alt`;
/** Outline button for a `PANEL_DARK` slab: light text and border that stay readable in both themes. */
export const BTN_ON_DARK = `${BTN_BASE} border border-on-panel-dark-muted text-on-panel-dark hover:border-on-panel-dark hover:bg-on-panel-dark/10 active:bg-on-panel-dark/10 focus-visible:ring-offset-panel-dark`;
/** Paper button for the clay join band. */
export const BTN_ON_BAND = `${BTN_BASE} bg-paper text-ink hover:bg-paper-card active:bg-paper-card`;
/**
 * Text input / select / textarea. At least 52px tall (a minimum, not a fixed
 * height, so a textarea keeps the height its `rows` give it), 16px text so iOS
 * does not zoom on focus.
 */
export const INPUT =
  "min-h-ctl w-full rounded-ctl border border-sand-2 bg-paper px-3 py-3 font-inter text-body text-ink placeholder:text-ink-muted/70 transition-colors focus:border-clay focus:outline-none focus:ring-2 focus:ring-clay/20";
/** Add after INPUT: a control whose Field reports an error gets a red border (aria-invalid is set by Field). */
export const INPUT_INVALID = "aria-invalid:border-error/60";
/** Dark slab that stays dark in both themes (never `bg-ink`; see CLAUDE.md). */
export const PANEL_DARK = "rounded-panel bg-panel-dark text-on-panel-dark";
/** The redesign card: tone fill, 24px radius, same-hue edge (see `.cck-card`). Add a `tone-*` class for colour. */
export const CARD =
  "cck-card cck-card-hover cck-card-flush group h-full !gap-0 motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2";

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
  ["#A03024", "#FBF7F0"], // error on paper-card
  ["#E9E0D2", "#23201B"], // on-panel-dark on panel-dark
  ["#B4A997", "#23201B"], // on-panel-dark-muted on panel-dark
  ["#E6906F", "#23201B"], // clay-light on panel-dark
  ["#958B7C", "#23201B"], // footer-text-faint on footer-bg (fixed, both themes)
  // Dark theme (the default since the UI redesign)
  ["#faf9f5", "#262624"], // ink on paper
  ["#faf9f5", "#30302e"], // ink on paper-card
  ["#c2c0b6", "#262624"], // ink-soft on paper
  ["#c2c0b6", "#30302e"], // ink-soft on paper-card
  ["#a9a79e", "#262624"], // ink-muted on paper
  ["#a9a79e", "#30302e"], // ink-muted on paper-card
  ["#a9a79e", "#1f1e1d"], // ink-muted on paper-alt (badge)
  ["#9c9a92", "#262624"], // ink-faint on paper
  ["#d97757", "#1f1e1d"], // clay on paper-alt (badge)
  ["#e5877c", "#30302e"], // error on paper-card
  ["#E9E0D2", "#1f1e1d"], // on-panel-dark on panel-dark
  ["#B4A997", "#1f1e1d"], // on-panel-dark-muted on panel-dark
  ["#E6906F", "#1f1e1d"], // clay-light on panel-dark
];
