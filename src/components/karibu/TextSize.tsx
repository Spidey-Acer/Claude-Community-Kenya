"use client";

/**
 * TextSize: the reader's own text size. It sets `data-text` on <html>, which
 * scales the root size in globals.css; every text step is in rem and follows.
 * The choice is kept on the device and set again before paint (layout.tsx).
 *
 * Two looks, like the theme switch: a group of three for the phone menu, and
 * one button for the desktop bar that steps through the sizes.
 */

import { useEffect, useState } from "react";
import { ALargeSmall } from "lucide-react";

const STORAGE_KEY = "cck-text";

const SIZES = [
  { value: "small", label: "Smaller" },
  { value: "standard", label: "Standard" },
  { value: "large", label: "Larger" },
] as const;

type Size = (typeof SIZES)[number]["value"];

function readSize(): Size {
  const set = document.documentElement.getAttribute("data-text");
  return set === "small" || set === "large" ? set : "standard";
}

function applySize(size: Size): void {
  if (size === "standard") document.documentElement.removeAttribute("data-text");
  else document.documentElement.setAttribute("data-text", size);
  try {
    if (size === "standard") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, size);
  } catch {
    // Storage refused (private mode): the size still holds for this page load.
  }
}

export function TextSize({ variant = "icon" }: { variant?: "icon" | "segmented" }) {
  const [size, setSize] = useState<Size>("standard");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the kept size is only knowable in the browser
    setSize(readSize());
  }, []);

  const select = (next: Size) => {
    applySize(next);
    setSize(next);
  };

  if (variant === "icon") {
    const index = SIZES.findIndex((s) => s.value === size);
    const next = SIZES[(index + 1) % SIZES.length];
    return (
      <button
        type="button"
        onClick={() => select(next.value)}
        aria-label={`Text size: ${SIZES[index].label}. Change to ${next.label}`}
        className="flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-clay"
      >
        <ALargeSmall size={20} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div role="group" aria-label="Text size" className="grid grid-cols-3 gap-1 rounded-card bg-paper-alt p-1">
      {SIZES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={size === value}
          onClick={() => select(value)}
          className={`min-h-11 rounded-ctl font-inter text-small font-semibold transition-colors ${
            size === value ? "bg-paper-card text-ink shadow-sm" : "text-ink-muted hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
