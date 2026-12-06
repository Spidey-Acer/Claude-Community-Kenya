"use client";

/**
 * PasswordInput: a password field with a Show/Hide toggle, for the sign-in
 * family of pages. Spread the `Field` control props onto it. The toggle only
 * flips the input `type`, so an uncontrolled field keeps its value (and
 * `FormData` still reads it by `name`). The toggle is 44px tall and its name is
 * what it will do ("Show password" / "Hide password"), so the visible word is
 * always in the accessible name (WCAG 2.5.3). No `aria-pressed`: a changing
 * name plus a pressed state would announce the state twice.
 */

import { useState, type InputHTMLAttributes } from "react";
import { INPUT, INPUT_INVALID } from "@/components/karibu/kit";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className">;

export function PasswordInput(props: PasswordInputProps) {
  const [shown, setShown] = useState(false);
  const action = shown ? "Hide" : "Show";
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} className={`${INPUT} ${INPUT_INVALID} pr-20!`} />
      <button
        type="button"
        onClick={() => setShown((current) => !current)}
        aria-label={`${action} password`}
        className="absolute right-1 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-ctl px-3 font-inter text-small font-semibold text-clay transition-colors hover:text-clay-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
      >
        {action}
      </button>
    </div>
  );
}
