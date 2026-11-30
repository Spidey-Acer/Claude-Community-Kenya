/**
 * Button: the one button of the rebuilt site. 52px tall, three looks, renders a
 * `Link` when given an `href` and a real `button` otherwise. `loading` keeps the
 * label and adds a spinner; a `disabled` button with a `reason` says why in
 * plain text underneath, wired up with `aria-describedby`, so nobody has to
 * guess why a control is dead.
 */

import type { ReactNode } from "react";
import { useId } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { BTN_OUTLINE, BTN_PRIMARY, BTN_QUIET } from "./tokens";

export type ButtonVariant = "primary" | "outline" | "quiet";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: BTN_PRIMARY,
  outline: BTN_OUTLINE,
  quiet: BTN_QUIET,
};

const DISABLED_CLASS = "pointer-events-none opacity-60";

interface ButtonProps {
  variant?: ButtonVariant;
  /** When set (and the button is not disabled) the button is a link. */
  href?: string;
  type?: "button" | "submit" | "reset";
  loading?: boolean;
  disabled?: boolean;
  /** Plain-text reason shown under a disabled button. */
  reason?: string;
  className?: string;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  href,
  type = "button",
  loading = false,
  disabled = false,
  reason,
  className = "",
  children,
}: ButtonProps) {
  const reasonId = useId();
  const isInert = disabled || loading;
  const classes = [VARIANT_CLASS[variant], isInert ? DISABLED_CLASS : "", className].filter(Boolean).join(" ");
  const showReason = disabled && Boolean(reason);
  const content = (
    <>
      {loading ? <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" /> : null}
      {children}
    </>
  );

  const control =
    href && !isInert ? (
      <Link href={href} className={classes}>
        {content}
      </Link>
    ) : (
      <button
        type={type}
        className={classes}
        disabled={isInert}
        aria-busy={loading || undefined}
        aria-describedby={showReason ? reasonId : undefined}
      >
        {content}
      </button>
    );

  if (!showReason) return control;
  return (
    <div>
      {control}
      <p id={reasonId} className="mt-2 font-inter text-caption text-ink-muted">
        {reason}
      </p>
    </div>
  );
}
