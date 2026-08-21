"use client";

/**
 * KaribuField — shared label + error wrapper for Karibu form inputs.
 *
 * Wires `htmlFor`/`id` between the label and its control, and `aria-describedby`
 * / `role="alert"` between the control and its error message, so every Karibu
 * form gets the same accessible field pattern instead of each form defining
 * its own (three of which never wired the `id` through at all — see
 * PHASE-1A-REPORT.md item 5). Callers must give the child input/textarea/select
 * a matching `id` and, when it has an error, `aria-describedby={`${id}-error`}`.
 */

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  helper?: string;
  children: React.ReactNode;
}

export function Field({ id, label, error, helper, children }: FieldProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-inter text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted"
      >
        {label}
      </label>
      {helper && <p className="mb-1.5 font-inter text-[12px] text-ink-soft">{helper}</p>}
      {children}
      {error && <FieldError id={`${id}-error`} msg={error} />}
    </div>
  );
}

export function FieldError({ id, msg }: { id?: string; msg: string }) {
  return (
    <p id={id} role="alert" className="mt-1 font-inter text-[11px] text-red-600">
      {msg}
    </p>
  );
}
