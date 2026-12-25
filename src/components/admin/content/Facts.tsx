import type { ReactNode } from "react"

/** Label and value pairs. An empty value is left out. */
export function Facts({ items }: { items: (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-1 gap-3 text-sm min-[360px]:grid-cols-2 lg:grid-cols-1">
      {items.map(([label, value]) =>
        value === null || value === undefined || value === "" ? null : (
          <div key={label} className="grid gap-0.5">
            <dt className="font-mono text-[13px]" data-tone="done">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ),
      )}
    </dl>
  )
}
