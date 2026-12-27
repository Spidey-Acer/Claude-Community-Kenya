// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { labelCells } from "../BridgeTables"

describe("labelCells", () => {
  it("names each cell after its column, and leaves DataTable alone", () => {
    document.body.innerHTML = `
      <table id="old"><thead><tr><th>Name</th><th>Status</th><th></th></tr></thead>
        <tbody><tr><td>A</td><td>Open</td><td>Edit</td></tr></tbody></table>
      <table class="adm-matrix" id="matrix"><thead><tr><th>Kind</th></tr></thead><tbody><tr><td>C</td></tr></tbody></table>
      <table class="adm-table" id="new"><thead><tr><th>Name</th></tr></thead><tbody><tr><td>B</td></tr></tbody></table>`
    labelCells(document)
    const labels = (id: string) => Array.from(document.querySelectorAll(`#${id} td`), (td) => td.getAttribute("data-label"))
    expect(labels("old")).toEqual(["Name", "Status", ""])
    expect(labels("new")).toEqual([null])
    expect(labels("matrix")).toEqual([null])
  })
})
