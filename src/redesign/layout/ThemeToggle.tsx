"use client";

/** Sun and moon toggle. Dark is the default; the choice is remembered in localStorage. */
import { useEffect, useState } from "react";
import { cn } from "@/redesign/lib/format";
import { currentTheme, setTheme, type Theme } from "@/redesign/lib/theme";

export function ThemeToggle({ className, withLabel, bare }: { className?: string; withLabel?: boolean; bare?: boolean }) {
  const [theme, set] = useState<Theme>("dark");
  useEffect(() => {
    // Read the class the prepaint script set; React state starts at the server default.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    set(currentTheme());
    const on = (e: Event) => set((e as CustomEvent<Theme>).detail);
    window.addEventListener("cck:theme", on);
    return () => window.removeEventListener("cck:theme", on);
  }, []);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
      aria-pressed={theme === "dark"}
      className={cn(
        bare
          ? "grid size-9 place-items-center rounded-full text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
          : "inline-flex h-10 items-center gap-2 rounded-full border border-sand-2 bg-paper-card px-3 text-sm text-ink-soft transition-colors hover:border-ink-faint hover:text-ink",
        !bare && !withLabel && "w-10 justify-center px-0",
        className,
      )}
    >
      <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        {theme === "dark" ? (
          <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" />
        ) : (
          <><circle cx="10" cy="10" r="3.6" /><path d="M10 1.8v1.9M10 16.3v1.9M1.8 10h1.9M16.3 10h1.9M4.2 4.2l1.3 1.3M14.5 14.5l1.3 1.3M4.2 15.8l1.3-1.3M14.5 5.5l1.3-1.3" /></>
        )}
      </svg>
      {withLabel && <span>{theme === "dark" ? "Dark mode" : "Light mode"}</span>}
    </button>
  );
}
