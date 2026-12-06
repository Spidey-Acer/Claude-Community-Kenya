"use client";

/**
 * CodeBlock: a block of code or shell commands that scrolls sideways inside
 * its own box, so a long line never widens the page on a phone. Takes one real
 * string and shows it verbatim (`whitespace-pre`, ligatures off); the Copy
 * button copies exactly that string. Client component only for the button.
 */

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

type CopyState = "idle" | "copied" | "failed";

const RESET_AFTER_MS = 2000;

interface CodeBlockProps {
  /** The exact text to show and to copy. No trailing newline needed. */
  code: string;
  /** Accessible name for the scroll area, e.g. "Install command". */
  label?: string;
  className?: string;
}

export function CodeBlock({ code, label = "Code", className = "" }: CodeBlockProps) {
  const [state, setState] = useState<CopyState>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch (error) {
      console.error("CodeBlock: clipboard write failed", error);
      setState("failed");
    }
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setState("idle"), RESET_AFTER_MS);
  }

  const buttonLabel = state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy";
  const liveMessage = state === "copied" ? "Copied to clipboard" : state === "failed" ? "Copy failed" : "";

  return (
    <div className={`min-w-0 max-w-full overflow-hidden rounded-card border border-sand bg-paper-card ${className}`}>
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        className="overflow-x-auto whitespace-pre p-4 font-mono text-small text-ink [font-variant-ligatures:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay"
      >
        <code>{code}</code>
      </pre>
      <div className="flex justify-end border-t border-sand">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-4 font-inter text-small font-semibold text-ink-soft transition-colors hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay"
        >
          {state === "copied" ? (
            <Check className="size-4 text-success" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {buttonLabel}
        </button>
        <span role="status" aria-live="polite" className="sr-only">
          {liveMessage}
        </span>
      </div>
    </div>
  );
}
