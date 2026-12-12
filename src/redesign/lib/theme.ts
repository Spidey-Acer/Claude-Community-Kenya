/**
 * Theme: Claude-style dark is the default. Light mode is opt-in through the theme toggle and the
 * choice is stored in localStorage under "cck-theme". The prepaint script runs in <head> before
 * the first paint, so light mode never flashes first (and dark never flashes for light users).
 */
export const THEME_KEY = "cck-theme";
export type Theme = "dark" | "light";

export const THEME_PREPAINT_SCRIPT = `(function(){var d=document.documentElement;var t="dark";try{if(localStorage.getItem("${THEME_KEY}")==="light")t="light";}catch(e){}d.classList.remove(t==="dark"?"light":"dark");d.classList.add(t);d.style.colorScheme=t;})();`;

export function currentTheme(): Theme {
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

export function setTheme(t: Theme) {
  const d = document.documentElement;
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode: the choice lasts this visit */ }
  // Turn off every CSS transition for the switch, so no element fades between the two palettes.
  const freeze = document.createElement("style");
  freeze.appendChild(document.createTextNode("*,*::before,*::after{transition:none!important}"));
  document.head.appendChild(freeze);
  d.classList.remove(t === "dark" ? "light" : "dark");
  d.classList.add(t);
  // The fork's own tokens (Karibu dark mode) read data-theme, the redesign reads the class. Keep both in step.
  d.setAttribute("data-theme", t);
  d.style.colorScheme = t;
  void window.getComputedStyle(document.body).backgroundColor;
  requestAnimationFrame(() => requestAnimationFrame(() => freeze.remove()));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "dark" ? "#262624" : "#a84e2d");
  window.dispatchEvent(new CustomEvent("cck:theme", { detail: t }));
}
