// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { ShortEntryForm } from "../ShortEntryForm"

vi.mock("@/lib/csrf-client", () => ({ csrfHeaders: async () => ({}) }))

const COHORT = "season-finale-2026-12"
const DRAFT = `cck.entry.${COHORT}`
const questions = [
  { key: "story", label: "Story", hint: "", maxLength: 300 },
  { key: "fix", label: "Fix", hint: "", maxLength: 300 },
] as unknown as NonNullable<ReturnType<typeof formatForCohort>["shortEntry"]>["questions"]
const proofs = formatForCohort("impact-lab-season-finale-2026-12").shortEntry!.proofs

const OPEN_AT = "2026-12-31T14:00:00.000Z"
const CLOSE_AT = "2026-12-31T17:30:00.000Z"
const at = (iso: string, seconds = 0) => new Date(Date.parse(iso) + seconds * 1000).toISOString()

type Body = Record<string, unknown>
let server: Body
let serverStart: number
let offline: boolean
let gets: number
let posts: Body[]
let patches: boolean[]
let written: Body | null
let held: ((value: Response) => void) | null
let holdPost: boolean
let root: Root
let box: HTMLDivElement

const json = (body: Body) => ({ json: async () => body }) as Response

const entry = (over: Body = {}) => ({
  name: "Amani Test",
  email: "amani@example.com",
  editCode: "ABC123",
  entry: { projectName: "Tracker", story: "A", fix: "B", workflow: "", works: "", link: null, updatedAt: at(OPEN_AT, 600), ...over },
})

/** The server's clock, which the phone's need not agree with. */
function serve(now: string, extra: Body = {}) {
  serverStart = Date.parse(now) - performance.now()
  server = { success: true, openAt: OPEN_AT, closeAt: CLOSE_AT, winner: null, mine: null, ...extra }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"] })
  // A phone whose clock is three hours fast.
  vi.setSystemTime(new Date("2026-12-31T17:05:00.000Z"))
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.spyOn(Math, "random").mockReturnValue(0.5)
  Element.prototype.scrollIntoView = vi.fn()
  window.localStorage.clear()
  offline = false
  gets = 0
  posts = []
  patches = []
  written = null
  held = null
  holdPost = false
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    if (offline) throw new Error("offline")
    if (!init?.method) {
      gets += 1
      return json({ ...server, now: new Date(serverStart + performance.now()).toISOString() })
    }
    if (init.method === "POST") {
      const sent = JSON.parse(String(init.body)) as Body
      posts.push(sent)
      written = entry({ ...sent, updatedAt: new Date(serverStart + performance.now()).toISOString() })
      const reply = json({ success: true, mine: written })
      if (!holdPost) return reply
      return new Promise<Response>((resolve) => { held = () => resolve(reply) })
    }
    if (init.method === "PATCH") {
      const { share } = JSON.parse(String(init.body)) as { share: boolean }
      patches.push(share)
      return json({ success: true, shared: share })
    }
    return json({ success: true, mine: init.method === "PUT" ? { ...entry(), entry: null } : entry() })
  }))
  box = document.body.appendChild(document.createElement("div"))
  root = createRoot(box)
})

afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

async function show(more: { voted?: boolean; voteOver?: boolean } = {}) {
  await act(async () => { root.render(createElement(ShortEntryForm, { cohort: COHORT, questions, proofs, ...more })) })
  await wait(50)
}

const text = () => box.textContent ?? ""

function field(label: string) {
  const found = [...box.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))
  return found ? (document.getElementById(found.htmlFor) as HTMLInputElement | HTMLTextAreaElement) : null
}

async function type(label: string, value: string) {
  const input = field(label)!
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

const button = (name: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === name)

async function press(name: string) {
  await act(async () => { button(name)!.click() })
  await wait(50)
}

describe("a slow save", () => {
  async function sendSlowly() {
    serve(at(OPEN_AT, 3600), { state: "open", mine: entry() })
    holdPost = true
    await show()
    await type("Story", "sent")
    await press("Save changes")
  }

  it("keeps what was typed while it ran, and says to send again", async () => {
    await sendSlowly()
    await type("Story", "typed after")
    await act(async () => held!(null as never))
    await wait(50)
    expect(field("Story")!.value).toBe("typed after")
    expect(JSON.parse(window.localStorage.getItem(DRAFT)!).story).toBe("typed after")
    expect(text()).toContain("Saved. You changed something since: send again.")
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  })

  it("clears the draft when what is there is what was sent", async () => {
    await sendSlowly()
    await act(async () => held!(null as never))
    await wait(50)
    expect(field("Story")!.value).toBe("sent")
    expect(window.localStorage.getItem(DRAFT)).toBeNull()
    expect(text()).not.toContain("send again")
  })
})

describe("after closing", () => {
  const draft = (savedAt: string) =>
    window.localStorage.setItem(DRAFT, JSON.stringify({ email: "amani@example.com", story: "never sent", savedAt: String(Date.parse(savedAt)) }))

  it("shows what was sent, and an unsent draft apart with a copy button", async () => {
    serve(at(CLOSE_AT, 60), { state: "closed", mine: entry() })
    draft(at(OPEN_AT, 900))
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    await show()
    expect(field("Story")!.value).toBe("A")
    expect(field("Story")!.readOnly).toBe(true)
    expect(text()).toContain("Not sent: this stayed on your phone")
    expect(text()).toContain("never sent")
    expect(text()).toContain("Speak to an organiser")
    await press("Copy what was not sent")
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("never sent"))
    expect(posts).toHaveLength(0)
    expect(window.localStorage.getItem(DRAFT)).toContain("never sent")
  })

  it("says nothing of a draft older than what was sent", async () => {
    serve(at(CLOSE_AT, 60), { state: "closed", mine: entry() })
    draft(at(OPEN_AT, 60))
    await show()
    expect(field("Story")!.value).toBe("A")
    expect(text()).not.toContain("Not sent")
  })

  it("shows what was typed right after a save, when the first answer came slowly", async () => {
    serve(at(CLOSE_AT, -30), { state: "open", mine: entry() })
    await show()
    // The first answer took three seconds, so the page's idea of the server's time is that much behind.
    serverStart += 3000
    await type("Story", "sent")
    await press("Save changes")
    await wait(1000)
    await type("Story", "typed after the save")
    server = { ...server, state: "closed", mine: written }
    await wait(60_000)
    expect(field("Story")!.value).toBe("sent")
    expect(text()).toContain("Not sent: this stayed on your phone")
    expect(text()).toContain("typed after the save")
  })

  it("never shows a draft as an entry when nothing was sent", async () => {
    serve(at(CLOSE_AT, 60), { state: "closed" })
    window.localStorage.setItem(DRAFT, JSON.stringify({ story: "never sent" }))
    await show()
    expect(field("Story")).toBeNull()
    expect(field("Your name")).toBeNull()
    expect(text()).toContain("Not sent: this stayed on your phone")
    expect(button("Already saved an entry?")).toBeDefined()
  })
})

describe("the form notices the time", () => {
  it("opens by itself at opening, by the server's clock, then asks once within 20 seconds", async () => {
    serve(at(OPEN_AT, -60), { state: "not_open" })
    await show()
    expect(field("What is your build")!.readOnly).toBe(true)
    expect(text()).not.toContain("Reload this page")

    server.state = "open"
    await wait(60_000)
    expect(field("What is your build")!.readOnly).toBe(false)
    expect(gets).toBe(1)
    await wait(20_000)
    expect(gets).toBe(2)
    await wait(600_000)
    expect(gets).toBe(2)
  })

  it("stops taking typing at closing and says so", async () => {
    serve(at(CLOSE_AT, -60), { state: "open", mine: entry() })
    await show()
    expect(field("What is your build")!.readOnly).toBe(false)
    server.state = "closed"
    await wait(61_000)
    expect(field("What is your build")!.readOnly).toBe(true)
    expect(text()).toContain("Entries are closed")
    expect(button("Save changes")).toBeUndefined()
  })

  it("asks again when the tab is seen or the phone is back online", async () => {
    serve(at(OPEN_AT, 60), { state: "open" })
    await show()
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(gets).toBe(3)
  })

  it("keeps the typed event code through a refresh", async () => {
    serve(at(OPEN_AT, 60), { state: "open" })
    await show()
    await type("Event code", "12345678")
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(field("Event code")!.value).toBe("12345678")
  })
})

describe("a first load that fails", () => {
  async function failThenType() {
    serve(at(OPEN_AT, 3600), { state: "open" })
    offline = true
    await show()
  }

  it("offers to try again, not the join form, and keeps the draft", async () => {
    window.localStorage.setItem(DRAFT, JSON.stringify({ story: "kept" }))
    await failThenType()
    expect(field("Your email")).toBeNull()
    expect(button("Try again")).toBeDefined()
    expect(window.localStorage.getItem(DRAFT)).toContain("kept")
    offline = false
    await press("Try again")
    expect(field("Story")!.value).toBe("kept")
  })

  /** Unmounting is a full reload as far as the page's memory goes. */
  async function reload() {
    await act(async () => root.unmount())
    root = createRoot(box)
    await show()
  }

  const signIn = (email: string) =>
    Object.assign(server, { signedInAs: email, account: true, mine: { name: "Made Up", email, entry: null, editCode: "" } })

  async function typeBlind() {
    await failThenType()
    await press("Enter with the event code")
    await type("Your name", "Amani Test")
    await type("Your email", "amani@")
    await type("Story", "typed blind")
    offline = false
  }

  it("keeps what was typed blind when the connection comes back", async () => {
    await typeBlind()
    signIn("amani@example.com")
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(field("Story")!.value).toBe("typed blind")
    expect(window.localStorage.getItem(DRAFT)).not.toContain("blind\":")

    // Another account signing in still drops it.
    signIn("other@example.com")
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(field("Story")!.value).toBe("")
    expect(window.localStorage.getItem(DRAFT)).toBeNull()
  })

  it("drops it after a reload when an account is found", async () => {
    await typeBlind()
    signIn("baraka@example.com")
    await reload()
    expect(field("Story")!.value).toBe("")
    expect(window.localStorage.getItem(DRAFT)).toBeNull()
  })

  it("ignores a mark stored by an earlier version", async () => {
    window.localStorage.setItem(DRAFT, JSON.stringify({ story: "typed blind", blind: "1" }))
    serve(at(OPEN_AT, 3600), { state: "open" })
    signIn("baraka@example.com")
    await show()
    expect(field("Story")!.value).toBe("")
    expect(window.localStorage.getItem(DRAFT)).toBeNull()
  })

  it("hands nothing to an account when it was typed after a good answer", async () => {
    await failThenType()
    await press("Enter with the event code")
    offline = false
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    await type("Story", "typed after the answer")
    signIn("baraka@example.com")
    await reload()
    expect(field("Story")!.value).toBe("")
    expect(window.localStorage.getItem(DRAFT)).toBeNull()
  })

  it("adopts only what was typed on this page, not an older draft under it", async () => {
    window.localStorage.setItem(DRAFT, JSON.stringify({ fix: "left by someone else" }))
    await failThenType()
    await press("Enter with the event code")
    await type("Story", "typed blind")
    offline = false
    signIn("baraka@example.com")
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(field("Story")!.value).toBe("typed blind")
    expect(field("Fix")!.value).toBe("")
  })

  it("leaves no older name or half email under an account that is not on the list", async () => {
    window.localStorage.setItem(DRAFT, JSON.stringify({ name: "Amani Test", email: "amani@" }))
    await failThenType()
    await press("Enter with the event code")
    await type("Story", "typed blind")
    offline = false
    Object.assign(server, { signedInAs: "baraka@example.com" })
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait()
    expect(field("Story")!.value).toBe("typed blind")
    expect(field("Your name")!.value).toBe("")
    expect(field("Your email")!.value).toBe("baraka@example.com")
    expect(window.localStorage.getItem(DRAFT)).not.toContain("Amani")
  })
})

describe("a save still running at closing", () => {
  it("keeps saying it is saving, and does not yet call the typing unsent", async () => {
    serve(at(CLOSE_AT, -2), { state: "open", mine: { ...entry(), entry: null } })
    await show()
    holdPost = true
    await type("What is your build", "Tracker")
    await type("Story", "s")
    await type("Fix", "f")
    await press("Send my entry")
    await wait(4_000)
    expect(text()).toContain("Entries are closed")
    expect(text()).toContain("Saving.")
    expect(text()).not.toContain("Not sent")

    server.state = "closed"
    server.mine = entry({ story: "s", fix: "f" })
    await act(async () => held!(null as never))
    await wait(50)
    expect(text()).not.toContain("Saving.")
    expect(text()).not.toContain("Not sent")
  })
})

describe("when the form is not open", () => {
  it("can be checked again, keeping what is typed", async () => {
    serve(at(OPEN_AT, -600), { state: "not_open" })
    await show()
    await type("Your name", "Amani Test")
    await type("Event code", "12345678")
    await press("Check again")
    expect(gets).toBe(2)
    expect(field("Your name")!.value).toBe("Amani Test")
    expect(field("Event code")!.value).toBe("12345678")
  })

  it("opens again when the deadline has moved, and says when it could not ask", async () => {
    serve(at(CLOSE_AT, 60), { state: "closed", mine: entry() })
    window.localStorage.setItem(DRAFT, JSON.stringify({ email: "amani@example.com", story: "never sent", savedAt: String(Date.parse(at(OPEN_AT, 900))) }))
    await show()
    offline = true
    await press("Check again")
    expect(text()).toContain("No connection.")
    offline = false
    Object.assign(server, { state: "open", closeAt: at(CLOSE_AT, 1800) })
    await press("Check again")
    expect(field("Story")!.value).toBe("never sent")
    expect(field("Story")!.readOnly).toBe(false)
    expect(button("Check again")).toBeUndefined()
  })
})

describe("small things at the edges", () => {
  it("drops the no connection message once the server answers", async () => {
    serve(at(OPEN_AT, 3600), { state: "open" })
    offline = true
    await show()
    offline = false
    await press("Try again")
    expect(field("Story")).not.toBeNull()
    expect(text()).not.toContain("No connection.")
  })

  it("keeps saying that a save may not have gone through, after the phone is back online", async () => {
    serve(at(OPEN_AT, 3600), { state: "open", mine: entry() })
    await show()
    await type("Story", "changed")
    offline = true
    await press("Save changes")
    expect(text()).toContain("may not have gone through")
    offline = false
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await wait(50)
    expect(posts).toHaveLength(0)
    expect(field("Story")!.value).toBe("changed")
    expect(text()).toContain("may not have gone through")
    await press("Save changes")
    expect(posts).toHaveLength(1)
    expect(text()).not.toContain("may not have gone through")
  })

  it("never opens late because a timer fired a fraction early", async () => {
    const real = performance.now.bind(performance)
    let behind = 0
    vi.spyOn(performance, "now").mockImplementation(() => real() - behind)
    serve(at(OPEN_AT, -60), { state: "not_open" })
    await show()
    server.state = "open"
    // The page's clock now runs a few milliseconds behind its timers.
    behind = 5
    // The page draws when a wait ends: end this one just as the opening passes,
    // 50 ms of the minute having gone in show().
    await wait(59_952)
    await wait(600_000)
    expect(field("Story")!.readOnly).toBe(false)
  })
})

describe("who may read an entry the builders vote on", () => {
  const open = at(OPEN_AT, 3600)
  const choice = (label: string) =>
    [...box.querySelectorAll("label")].find((l) => l.textContent === label)?.querySelector<HTMLInputElement>("input")
  const firstEntry = async () => {
    serve(open, { state: "open" })
    await show({ voted: true })
    for (const [label, value] of [["Your name", "Amani Test"], ["Your email", "amani@example.com"], ["Event code", "12345678"], ["What is your build", "Tracker"], ["Story", "A"], ["Fix", "B"]]) {
      await type(label, value)
    }
  }

  it("asks inside a first entry, chooses nothing for them, and waits for an answer", async () => {
    await firstEntry()
    expect(choice("Yes, show them")!.checked || choice("No, keep them private")!.checked).toBe(false)
    await press("Send my entry")
    expect(posts).toHaveLength(0)
    expect(text()).toContain("Choose yes or no.")
    await act(async () => { choice("No, keep them private")!.click() })
    expect(text()).not.toContain("Choose yes or no.")
    await press("Send my entry")
    expect(posts).toHaveLength(1)
    expect(posts[0].share).toBe(false)
  })

  it("says at the top of a saved entry that it is hidden, and one press saves the answer", async () => {
    serve(open, { state: "open", mine: { ...entry(), shared: null } })
    await show({ voted: true })
    expect(text()).toContain("Your answers and links are hidden from the voters.")
    await press("Yes, show them")
    expect(patches).toEqual([true])
    expect(text()).toContain("The voters can read your answers and open your links.")
    expect(button("Yes, show them")).toBeUndefined()
  })

  it("lets a saved entry be changed without an answer, and asks right after", async () => {
    serve(open, { state: "open", mine: { ...entry(), shared: null } })
    await show({ voted: true })
    await type("Story", "better")
    await press("Save changes")
    expect(posts).toHaveLength(1)
    expect("share" in posts[0]).toBe(false)
    expect(text()).toContain("You are in")
    expect(button("Yes, show them")).toBeDefined()
  })

  it("does not ask again after a no, and leaves the way back", async () => {
    serve(open, { state: "open", mine: { ...entry(), shared: false } })
    await show({ voted: true })
    expect(button("Yes, show them")).toBeUndefined()
    await press("Show my answers and links")
    expect(patches).toEqual([true])
  })

  it("still asks once entries are closed, but not once the vote is over, nor on a judged night", async () => {
    serve(at(CLOSE_AT, 60), { state: "closed", mine: { ...entry(), shared: null } })
    await show({ voted: true })
    expect(button("Yes, show them")).toBeDefined()
    await show({ voted: true, voteOver: true })
    expect(button("Yes, show them")).toBeUndefined()
    await show()
    expect(button("Yes, show them")).toBeUndefined()
  })

  it("never lays another builder's draft over the entry a link opened", async () => {
    window.localStorage.setItem(DRAFT, JSON.stringify({ email: "other@example.com", story: "private words", savedAt: "1" }))
    serve(open, { state: "open", mine: { ...entry(), shared: true } })
    await show({ voted: true })
    expect(field("Story")!.value).toBe("A")
    expect(window.localStorage.getItem(DRAFT)).toContain("private words")
    await press("Save changes")
    expect(posts[0].actingAs).toBe("amani@example.com")
  })

  it("warns about a link that only its maker can open", async () => {
    serve(open, { state: "open", mine: { ...entry(), shared: true } })
    await show({ voted: true })
    await type("A live link", "http://localhost:3000")
    expect(text()).toContain("works only on your own computer")
  })
})
