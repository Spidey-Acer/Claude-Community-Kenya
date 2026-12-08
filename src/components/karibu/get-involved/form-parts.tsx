/**
 * Shared pieces of the three Get involved forms: client-side checks (the forms
 * use `noValidate`, so the browser's own pop-ups never show and errors always
 * appear next to their field in words), the "Add your links" disclosure, a
 * fieldset for checkbox/radio choices, and the success card.
 *
 * The checks only mirror rules the API already enforces; the server stays the
 * authority and its field errors are shown the same way.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { CheckCircle, ChevronRight } from "lucide-react";
import { Button } from "@/components/karibu/kit";
import { looksLikeEmail } from "@/components/karibu/auth-form";

export type FieldErrors = Record<string, string>;

/** Field names that live inside the links disclosure (any of them failing must open it). */
export const LINK_FIELD_NAMES = ["linkedIn", "github", "twitter", "portfolio", "website"] as const;

/** One text rule: `message` is shown when the value is blank, or shorter than `min`. */
export interface TextRule {
  key: string;
  value: string;
  message: string;
  min?: number;
}

/** Runs the text rules; returns one error per failing key. */
export function checkText(rules: TextRule[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const { key, value, message, min } of rules) {
    if (!value.trim() || (min !== undefined && value.length < min)) errors[key] = message;
  }
  return errors;
}

/** Email rule: blank or not `name@host` gives a plain-words message. */
export function checkEmail(key: string, value: string): FieldErrors {
  return looksLikeEmail(value.trim()) ? {} : { [key]: "Enter an email address like you@example.com." };
}

/** True when an optional link is empty or parses as a URL (what `type="url"` used to require). */
export function isEmptyOrUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    new URL(value.trim());
    return true;
  } catch {
    return false;
  }
}

/** Optional link rules: an error per link that is filled in but is not a web address. */
export function checkLinks(links: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [key, value] of Object.entries(links)) {
    if (!isEmptyOrUrl(value)) errors[key] = "Enter a full web address, starting with https://";
  }
  return errors;
}

/** True when any of the link fields has an error, so the disclosure must be open. */
export function hasLinkError(errors: FieldErrors): boolean {
  return LINK_FIELD_NAMES.some((name) => Boolean(errors[name]));
}

/**
 * A closed-by-default disclosure for optional fields. Controlled, so a failed
 * submit can force it open and the error is never hidden.
 */
export function Disclosure({
  summary,
  open,
  onOpenChange,
  children,
}: {
  summary: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      className="group rounded-card border border-sand bg-paper-card px-4"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-inter text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
      </summary>
      <div className="space-y-4 pb-4 pt-2">{children}</div>
    </details>
  );
}

/**
 * A fieldset of checkboxes or radios with a legend, an optional hint and an error.
 * The first control inside should carry `aria-invalid` when `error` is set so a
 * failed submit can move focus to it.
 */
export function ChoiceGroup({
  legend,
  hint,
  error,
  children,
}: {
  legend: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const baseId = legend.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const describedBy = [hint ? `${baseId}-hint` : null, error ? `${baseId}-error` : null].filter(Boolean).join(" ");
  return (
    <fieldset aria-describedby={describedBy || undefined} className="min-w-0">
      <legend className="mb-1.5 font-inter text-small font-semibold text-ink-soft">{legend}</legend>
      {hint && (
        <p id={`${baseId}-hint`} className="mb-2 font-inter text-small text-ink-muted">
          {hint}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
      {error && (
        <p id={`${baseId}-error`} role="alert" className="mt-1 font-inter text-small text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** One checkbox row in a ChoiceGroup: 44px tall, native box (so "checked" is a tick, not just a colour). */
export function CheckOption({
  label,
  checked,
  invalid,
  onChange,
}: {
  label: string;
  checked: boolean;
  invalid?: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-ctl border border-sand-2 bg-paper px-3 py-2 font-inter text-body text-ink transition-colors has-[:checked]:border-clay has-[:checked]:bg-clay/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-clay motion-reduce:transition-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-invalid={invalid ? true : undefined}
        className="size-5 shrink-0 accent-[var(--clay)]"
      />
      {label}
    </label>
  );
}

/** The card shown after a successful send. Takes focus so a screen reader hears it. */
export function SuccessCard({
  title,
  message,
  actions,
}: {
  title: string;
  message: string;
  actions: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <section aria-label="Application sent" className="px-5 pb-16 pt-6 md:px-10">
      <div className="mx-auto max-w-xl rounded-card border border-sand bg-paper-card px-5 py-10 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-clay/10 text-clay">
          <CheckCircle aria-hidden="true" className="size-7" />
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mb-2 font-display text-title font-medium text-ink outline-none">
          {title}
        </h2>
        <p className="mx-auto mb-6 max-w-md font-inter text-body text-ink-soft">{message}</p>
        <div className="mx-auto flex max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">{actions}</div>
      </div>
    </section>
  );
}

/** Convenience: the "Back to home" outline button every success card ends with. */
export function HomeButton() {
  return (
    <Button href="/" variant="outline">
      Back to home
    </Button>
  );
}
