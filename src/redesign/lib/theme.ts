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
  d.classList.remove(t === "dark" ? "light" : "dark");
  d.classList.add(t);
  d.style.colorScheme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode: the choice lasts this visit */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "dark" ? "#262624" : "#a84e2d");
  window.dispatchEvent(new CustomEvent("cck:theme", { detail: t }));
}
