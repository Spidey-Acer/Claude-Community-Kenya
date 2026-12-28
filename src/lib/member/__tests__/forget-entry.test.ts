import { afterEach, expect, it, vi } from "vitest"

vi.mock("@/lib/csrf-client", () => ({ csrfHeaders: async () => ({ "x-csrf-token": "t" }) }))

import { forgetEntry } from "../forget-entry"

afterEach(() => vi.unstubAllGlobals())

function phone(fetch: ReturnType<typeof vi.fn>) {
  const stored = new Map([["cck.entry.night", "{}"], ["cck.entry.other", "{}"], ["theme", "dark"]])
  const localStorage = {
    get length() {
      return stored.size
    },
    key: (i: number) => [...stored.keys()][i] ?? null,
    removeItem: (key: string) => void stored.delete(key),
  }
  vi.stubGlobal("window", { localStorage })
  vi.stubGlobal("fetch", fetch)
  return stored
}

it("drops the typed drafts and the entry cookie, and nothing else", async () => {
  const fetch = vi.fn(async () => new Response())
  const stored = phone(fetch)
  await forgetEntry()
  expect([...stored.keys()]).toEqual(["theme"])
  expect(fetch).toHaveBeenCalledWith("/api/impact-lab/entry", { method: "DELETE", headers: { "x-csrf-token": "t" } })
})

it("never stops the sign-out", async () => {
  const stored = phone(vi.fn(async () => Promise.reject(new Error("offline"))))
  await expect(forgetEntry()).resolves.toBeUndefined()
  expect([...stored.keys()]).toEqual(["theme"])
})
