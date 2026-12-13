/**
 * Tiny event bus between the splash and the hero (after the Dalmas intro.ts pattern).
 * The splash calls startIntro() as the curtain begins to lift, or at once when no splash plays.
 * Anything that wants to animate in under the lifting veil listens with onIntroStart().
 * startIntro() also adds `cck-hero-go` to <html>, which runs the CSS hero entrance in globals.css.
 * The hero's hidden starting state only applies under html[data-intro="play"], so returning
 * visitors and visitors without JavaScript see the page at once.
 */
const EVENT = "cck:intro-start";
let started = false;

export function startIntro() {
  if (typeof window === "undefined" || started) return;
  started = true;
  document.documentElement.classList.add("cck-hero-go");
  window.dispatchEvent(new Event(EVENT));
}

export function hasIntroStarted() {
  return started;
}

/** Subscribe. Runs at once if the intro already started. Returns an unsubscribe function. */
export function onIntroStart(cb: () => void) {
  if (started) {
    cb();
    return () => {};
  }
  window.addEventListener(EVENT, cb, { once: true });
  return () => window.removeEventListener(EVENT, cb);
}
