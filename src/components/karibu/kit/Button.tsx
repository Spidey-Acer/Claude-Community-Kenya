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
import { NewTabNote } from "./NewTabNote";
import { BTN_ON_BAND, BTN_ON_DARK, BTN_OUTLINE, BTN_PRIMARY, BTN_QUIET } from "./tokens";

/**
 * `onDark` is the outline look for a button sitting on a `PANEL_DARK` slab;
 * `onBand` is the paper button for the clay join band.
 */
export type ButtonVariant = "primary" | "outline" | "quiet" | "onDark" | "onBand";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: BTN_PRIMARY,
  outline: BTN_OUTLINE,
  quiet: BTN_QUIET,
  onDark: BTN_ON_DARK,
  onBand: BTN_ON_BAND,
};

const DISABLED_CLASS = "pointer-events-none opacity-60";

interface ButtonProps {
  variant?: ButtonVariant;
  /** When set (and the button is not disabled) the button is a link. */
  href?: string;
  /** With `href`: open in a new tab (plain `a`, `rel="noopener noreferrer"`, screen-reader note). */
  external?: boolean;
  type?: "button" | "submit" | "reset";
  /** Click handler for the button form. Ignored when `href` makes it a link. */
  onClick?: () => void;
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
  external = false,
  type = "button",
  onClick,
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
    href && !isInert && external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {content}
        <NewTabNote />
      </a>
    ) : href && !isInert ? (
      <Link href={href} className={classes}>
        {content}
      </Link>
    ) : (
      <button
        type={type}
        onClick={onClick}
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
