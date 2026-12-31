"use client"

import { isValidElement, type MouseEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { EmptyState } from "./EmptyState"

export interface Column {
  header: string
  numeric?: boolean
  /** Keeps a short value such as a date on one line. */
  nowrap?: boolean
  /** Left out of the stacked row on a phone. */
  hideOnPhone?: boolean
}
export interface Row {
  id: string
  /** The row opens this. The first cell should hold a real link to it too. */
  href?: string
  cells: ReactNode[]
}

interface Props {
  label: string
  columns: Column[]
  rows: Row[]
  emptyMessage: string
  emptyAction?: ReactNode
  /** Set when a search or filter is applied and nothing is left. */
  filtered?: boolean
  error?: string
  onRetry?: () => void
}

/** A dash stands for "no value": it lines a column up, and says nothing in a stacked row. */
const isDash = (cell: ReactNode) => (isValidElement<{ children?: ReactNode }>(cell) ? cell.props.children : cell) === "\u2014"

export function DataTable({ label, columns, rows, emptyMessage, emptyAction, filtered, error, onRetry }: Props) {
  const router = useRouter()
  if (error) return <EmptyState kind="failed" message={error} onRetry={onRetry} />
  if (rows.length === 0) {
    return filtered ? (
      <EmptyState kind="nomatch" message="Nothing matches. Clear the filters to see everything." />
    ) : (
      <EmptyState message={emptyMessage} action={emptyAction} />
    )
  }

  function open(e: MouseEvent, href: string) {
    if ((e.target as HTMLElement).closest("a,button,input,select,label")) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    router.push(href)
  }

  return (
    <table className="adm-table" aria-label={label}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.header} scope="col" className={c.numeric ? "adm-num" : undefined}>{c.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} data-href={row.href} onClick={row.href ? (e) => open(e, row.href!) : undefined}>
            {row.cells.map((cell, i) => (
              <td
                key={columns[i].header}
                className={columns[i].numeric ? "adm-num" : columns[i].nowrap ? "adm-nowrap" : undefined}
                data-empty={isDash(cell) ? "" : undefined}
                data-phone={columns[i].hideOnPhone ? "hide" : undefined}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
