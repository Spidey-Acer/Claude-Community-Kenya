"use client";

/**
 * KaribuThemeToggle — light/dark switch for the warm-light "Karibu" identity.
 *
 * Only touches the Karibu paper/ink/sand/clay tokens (via the `data-theme`
 * attribute on <html>, read by the CSS in globals.css). Does not affect the
 * Terminal Noir `.persona-pro` theme, which stays permanently dark.
 *
 * Precedence: with no stored choice, the system `prefers-color-scheme` media
 * query drives the palette. Once a visitor clicks this toggle, the explicit
 * choice is written to `data-theme` and persisted to localStorage, and wins
 * over the system preference from then on (see the layout.tsx init script
 * and the `:root[data-theme="..."]` rules in globals.css).
 *
 * Two looks: the default icon button (desktop header) and
 * `variant="segmented"`, a Light / Dark / System group for the phone menu
 * sheet. System removes the stored choice and the attribute so the media
 * query drives the palette again.
 */

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

const STORAGE_KEY = "cck-theme";

type Theme = "light" | "dark";

function getEffectiveTheme(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

type Choice = Theme | "system";

const CHOICES: ReadonlyArray<{ value: Choice; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

function readStoredChoice(): Choice {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

/** Apply a choice to <html> and storage. System clears both so the OS setting wins. */
function applyChoice(choice: Choice): void {
  if (choice === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", choice);
  }
  try {
    if (choice === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // localStorage unavailable (private mode): the attribute still applies for this page load.
  }
}

/** Light / Dark / System group for the menu sheet. */
function SegmentedThemeToggle() {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored choice is only knowable in the browser
    setChoice(readStoredChoice());
  }, []);

  const select = (next: Choice) => {
    applyChoice(next);
    setChoice(next);
  };

  return (
    <div role="group" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-card bg-paper-alt p-1">
      {CHOICES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === value}
          onClick={() => select(value)}
          className={`min-h-11 rounded-ctl font-inter text-small font-semibold transition-colors ${
            choice === value ? "bg-paper-card text-ink shadow-sm" : "text-ink-muted hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function KaribuThemeToggle({ variant = "icon" }: { variant?: "icon" | "segmented" }) {
  if (variant === "segmented") return <SegmentedThemeToggle />;
  return <IconThemeToggle />;
}

function IconThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- theme is only knowable in the browser
    setTheme(getEffectiveTheme());
    setMounted(true);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // localStorage unavailable (private mode, etc.) — theme still applies
      // for this page load via the attribute set above.
    }
    setTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mounted && theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-clay"
    >
      {mounted && theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
