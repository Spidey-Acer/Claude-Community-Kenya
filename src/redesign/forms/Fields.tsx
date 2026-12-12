"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/redesign/lib/format";
import { ClaudeThinking } from "@/redesign/ui/ClaudeThinking";

const inputCls =
  "w-full rounded-xl border-[1.5px] border-sand-2 bg-paper px-4 text-[15.5px] text-ink placeholder:text-ink-faint transition-[border-color,box-shadow,background-color] hover:border-ink-faint focus:border-clay focus:bg-paper-card focus:outline-none focus:ring-4 focus:ring-clay/15 aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/10";

interface FieldProps {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
}

function FieldShell({ label, id, error, hint, optional, className, children }: { label: string; id: string; error?: string; hint?: string; optional?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-sm font-semibold text-ink">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-ink-muted">Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm font-medium text-error">
          <svg viewBox="0 0 20 20" className="size-4 shrink-0" aria-hidden="true" fill="currentColor"><path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-.9 4h1.8v5.2H9.1Zm.9 8.6a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Z" /></svg>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextField({ label, name, error, hint, optional, className, ...rest }: FieldProps & Omit<ComponentProps<"input">, "name">) {
  const id = useId();
  return (
    <FieldShell label={label} id={id} error={error} hint={hint} optional={optional} className={className}>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(inputCls, "h-12")}
        {...rest}
      />
    </FieldShell>
  );
}

export function TextArea({ label, name, error, hint, optional, className, ...rest }: FieldProps & Omit<ComponentProps<"textarea">, "name">) {
  const id = useId();
  return (
    <FieldShell label={label} id={id} error={error} hint={hint} optional={optional} className={className}>
      <textarea
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(inputCls, "min-h-32 py-3 leading-relaxed")}
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({ label, name, error, hint, optional, className, options, ...rest }: FieldProps & Omit<ComponentProps<"select">, "name"> & { options: string[] }) {
  const id = useId();
  return (
    <FieldShell label={label} id={id} error={error} hint={hint} optional={optional} className={className}>
      <select id={id} name={name} aria-invalid={error ? true : undefined} className={cn(inputCls, "h-12 appearance-none bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22%3E%3Cpath d=%22M5 8l5 5 5-5%22 fill=%22none%22 stroke=%22%235c5349%22 stroke-width=%222%22/%3E%3C/svg%3E')] bg-[length:18px] bg-[right_14px_center] bg-no-repeat pr-10")} {...rest}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function ChoiceCards({
  legend,
  name,
  options,
  value,
  onChange,
  multiple,
  error,
  columns = 3,
}: {
  legend: string;
  name: string;
  options: { value: string; label: string; hint?: string }[];
  value: string | string[];
  onChange: (v: string | string[]) => void;
  multiple?: boolean;
  error?: string;
  columns?: 2 | 3;
}) {
  const selected = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v);
  const toggle = (v: string) => {
    if (multiple) {
      const arr = Array.isArray(value) ? value : [];
      onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
    } else onChange(v);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold text-ink">{legend}</legend>
      <div className={cn("grid gap-2.5", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "relative flex cursor-pointer gap-3 rounded-xl border-[1.5px] px-4 py-3 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-clay/25",
              selected(o.value) ? "border-clay bg-clay/[0.06]" : "border-sand-2 bg-paper hover:border-ink-faint",
            )}
          >
            <input type={multiple ? "checkbox" : "radio"} name={name} value={o.value} checked={selected(o.value)} onChange={() => toggle(o.value)} className="sr-only" />
            <span aria-hidden="true" className={cn("mt-0.5 grid size-5 shrink-0 place-items-center border-[1.5px] transition-colors", multiple ? "rounded-md" : "rounded-full", selected(o.value) ? "border-clay bg-clay text-paper-card" : "border-ink-faint")}>
              {selected(o.value) && <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M3.5 8.5l3 3 6-7" /></svg>}
            </span>
            <span>
              <span className="block text-[15px] font-semibold text-ink">{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-[13px] text-ink-muted">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="text-sm font-medium text-error">{error}</p>}
    </fieldset>
  );
}

/**
 * Always looks enabled and inviting. While sending, it shows ClaudeThinking with a progress label
 * and is disabled. The idle and pending contents share one grid cell, so the width stays steady.
 */
export function SubmitButton({ children, pending, pendingLabel = "Sending...", className }: { children: ReactNode; pending?: boolean; pendingLabel?: string; className?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={cn(
        "group inline-flex h-13 w-full items-center justify-center rounded-full bg-clay px-7 text-base font-semibold text-paper-card shadow-[0_14px_30px_-14px_rgba(168,78,45,0.9)] transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-clay-dark hover:shadow-[0_18px_36px_-14px_rgba(143,64,35,0.95)] active:translate-y-0 disabled:translate-y-0 disabled:cursor-wait disabled:bg-ink",
        className,
      )}
    >
      <span className="grid place-items-center">
        <span className={cn("col-start-1 row-start-1 inline-flex items-center gap-2.5", pending && "invisible")}>
          {children}
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h12M11 5l5 5-5 5" /></svg>
        </span>
        {pending && <ClaudeThinking label={pendingLabel} tone="inherit" className="col-start-1 row-start-1 text-paper-card" />}
      </span>
    </button>
  );
}

export function FormCard({ title, children, step }: { title: string; children: ReactNode; step?: string }) {
  return (
    <section className="cck-card tone-paper p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        {step && <span className="grid size-8 place-items-center rounded-full bg-ink font-body text-xs text-paper-card">{step}</span>}
        <h2 className="text-2xl text-ink">{title}</h2>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function SuccessPanel({ title, children, onReset }: { title: string; children: ReactNode; onReset?: () => void }) {
  return (
    <div role="status" className="animate-rise overflow-hidden rounded-[1.5rem] border border-sand-2 bg-paper-card text-center shadow-[var(--shadow-lift)]">
      <div className="kikoi h-2" />
      <div className="px-6 py-12 sm:px-12">
        <p className="font-body text-xs uppercase tracking-[0.26em] text-clay">Thank you</p>
        <h2 className="mt-3 text-4xl text-ink">{title}</h2>
        <div className="mx-auto mt-4 max-w-md text-ink-soft">{children}</div>
        {onReset && (
          <button type="button" onClick={onReset} className="mt-8 font-semibold text-clay underline underline-offset-4">
            Send another
          </button>
        )}
      </div>
    </div>
  );
}
