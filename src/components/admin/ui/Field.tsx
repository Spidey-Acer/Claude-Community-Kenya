"use client"

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react"

interface Shell {
  label: string
  help?: string
  error?: string
}
type Aria = { id: string; "aria-invalid"?: true; "aria-describedby"?: string }

function FieldShell({ label, help, error, children }: Shell & { children: (aria: Aria) => ReactNode }) {
  const id = useId()
  const note = error ?? help
  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <small id={`${id}-note`} role={error ? "alert" : undefined}>{note}</small>}
    </div>
  )
}

export function Field({ label, help, error, ...input }: Shell & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {(aria) => <input {...input} {...aria} className="adm-input" />}
    </FieldShell>
  )
}

export function TextArea({ label, help, error, ...area }: Shell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {(aria) => <textarea {...area} {...aria} className="adm-input" />}
    </FieldShell>
  )
}

export function DateField(props: Shell & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return <Field {...props} type="date" />
}

export function Select({ label, help, error, options, ...select }: Shell & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {(aria) => (
        <select {...select} {...aria} className="adm-input">
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </FieldShell>
  )
}

export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} className="adm-toggle" onClick={() => onChange(!checked)}>
      <i aria-hidden="true" />
      {label}
    </button>
  )
}
