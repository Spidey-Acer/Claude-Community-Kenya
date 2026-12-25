// @vitest-environment jsdom
import { act, createElement as h, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SEASON_FINALE_COHORT } from "@/lib/impact-lab/event-format"
import { JudgeScoringScreen } from "@/app/admin/impact-lab/judge/JudgeScoringScreen"
import { CloseJudgingToggle } from "../CloseJudgingToggle"
import { ParticipantsTab } from "../ParticipantsTab"
import { RunsTab } from "../RunsTab"

const api = vi.hoisted(() => ({ get: vi.fn(), send: vi.fn() }))
vi.mock("@/components/admin/impact-lab/api", () => ({ apiGet: api.get, apiSend: api.send, ApiError: Error }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock("@/components/karibu/kit/Clawd", () => ({ Clawd: () => null }))
vi.mock("../TeamLookup", () => ({ TeamLookup: () => null }))
vi.mock("../PlaceUnassignedPanel", () => ({ PlaceUnassignedPanel: () => null }))
vi.mock("../RunDetail", () => ({ RunDetail: () => null }))

let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  root = createRoot(document.body.appendChild(document.createElement("div")))
  api.get.mockReset()
  api.send.mockReset().mockResolvedValue({})
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ""
})

const render = (el: ReactElement) => act(async () => root.render(el))
const text = () => document.body.textContent ?? ""
const buttons = () => Array.from(document.querySelectorAll("button"))
const press = async (label: string) => {
  const button = buttons().find((b) => b.textContent?.trim() === label)
  expect(button, label).toBeDefined()
  await act(async () => void button!.dispatchEvent(new MouseEvent("click", { bubbles: true })))
}

describe("judge scoring", () => {
  it("lists every team, so the next unscored one is there beyond the first 25", async () => {
    const teams = Array.from({ length: 30 }, (_, i) => ({ teamId: `t${i}`, teamName: `Team number ${i}.`, memberCount: 1, submission: null }))
    api.get.mockResolvedValue({ finalRunId: "r", teams, mine: {}, standings: [], rubric: { criteria: [], version: "1" } })
    await render(h(JudgeScoringScreen, { cohort: "c" }))
    expect(text()).toContain("Team number 29.")
  })
})

const person = { id: "p1", cohort: "c", fullName: "Sample Person", email: "p@example.test", interests: [], technicalSkills: [], availability: [], secondaryRoles: [], preferredTeammates: [], blockedTeammates: [], primaryRole: "dev", experienceLevel: "BEGINNER", consentToMatch: true, consentToShareContact: true, checkedInAt: null }
const people = (rows: Promise<unknown>) => api.get.mockImplementation((url: string) => (url.includes("participants") ? rows : Promise.resolve({ events: [] })))

async function importCsv(emails: string[]) {
  const box = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  if (!box.checked) await act(async () => void box.click())
  const csv = ["fullName,email,primaryRole", ...emails.map((e) => `A,${e},dev`)].join("\n")
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, "files", { configurable: true, value: [{ name: "a.csv", text: async () => csv }] })
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })))
}

describe("an import that removes people", () => {
  it("is refused until the people list has loaded", async () => {
    people(new Promise(() => {}))
    await render(h(ParticipantsTab, { cohort: "c" }))
    await importCsv(["someone@example.test"])
    expect(api.send).not.toHaveBeenCalled()
    expect(text()).toContain("has not loaded")
  })
  it("asks first even when nobody would go", async () => {
    people(Promise.resolve([person]))
    await render(h(ParticipantsTab, { cohort: "c" }))
    await importCsv([person.email])
    expect(api.send).not.toHaveBeenCalled()
    expect(text()).toContain("Confirm import and remove 0")
  })
})

describe("signup instructions", () => {
  it("cannot be sent for a solo event", async () => {
    people(Promise.resolve([person]))
    await render(h(ParticipantsTab, { cohort: SEASON_FINALE_COHORT }))
    expect(text()).toContain("Solo event: guests need no account. Entries go in on /enter on the night.")
    expect(text()).not.toContain("Email signup instructions")
  })
  it("can still be sent for a team event", async () => {
    people(Promise.resolve([person]))
    await render(h(ParticipantsTab, { cohort: "c" }))
    expect(text()).toContain("Email signup instructions")
  })
})

describe("judging and runs ask first", () => {
  it("reopening judging", async () => {
    api.get.mockResolvedValue({ judgingClosedAt: "2026-12-25T00:00:00Z" })
    await render(h(CloseJudgingToggle, { runId: "r" }))
    await press("Reopen judging")
    expect(api.send).not.toHaveBeenCalled()
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain("Reopen judging?")
  })
  it("deleting a run", async () => {
    api.get.mockResolvedValue([{ id: "r1", name: "Run one", isFinal: false, teamCount: 1, averageScore: 1, unassignedCount: 0, notes: null }])
    await render(h(RunsTab, { cohort: "c", refreshKey: 0 }))
    await press("Delete")
    expect(api.send).not.toHaveBeenCalled()
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain("Delete this run?")
    await press("Delete run")
    expect(api.send).toHaveBeenCalledWith("/api/admin/impact-lab/runs/r1", "DELETE")
  })
})
