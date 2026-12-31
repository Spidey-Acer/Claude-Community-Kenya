"use client"

import { useEffect } from "react"

/**
 * Bridge for tables not yet moved to DataTable: copies each column heading onto
 * its cells, so the phone layout can stack a row and still name every value.
 * Goes away with the bridge.
 */
export function labelCells(root: ParentNode) {
  root.querySelectorAll<HTMLTableElement>("table:not(.adm-table, .adm-matrix, .adm-sr)").forEach((table) => {
    const headings = Array.from(table.querySelectorAll("thead th"), (th) => th.textContent?.trim() ?? "")
    table.querySelectorAll("tbody tr").forEach((row) => {
      Array.from(row.children).forEach((cell, i) => {
        const label = headings[i] ?? ""
        if (cell.getAttribute("data-label") !== label) cell.setAttribute("data-label", label)
      })
    })
  })
}

export function BridgeTables() {
  useEffect(() => {
    const run = () => labelCells(document)
    run()
    const observer = new MutationObserver(run)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
  return null
}
