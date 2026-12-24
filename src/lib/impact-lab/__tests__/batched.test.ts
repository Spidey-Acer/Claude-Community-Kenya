import { describe, expect, it, vi } from "vitest"
import { batched } from "../batched"

const echo = () => vi.fn(async (keys: string[]) => new Map(keys.map((k) => [k, k.toUpperCase()])))

describe("batched", () => {
  it("sends everyone who arrives during a run together in the next one", async () => {
    const work = echo()
    const call = batched(work)
    await expect(Promise.all(["a", "b", "c", "b"].map(call))).resolves.toEqual(["A", "B", "C", "B"])
    expect(work.mock.calls).toEqual([[["a"]], [["b", "c"]]])
  })

  it("fails only the batch that failed, then carries on", async () => {
    const work = echo().mockRejectedValueOnce(new Error("busy"))
    const call = batched(work)
    const [first, second] = await Promise.allSettled([call("a"), call("b")])
    expect(first.status).toBe("rejected")
    expect(second).toEqual({ status: "fulfilled", value: "B" })
    await expect(call("a")).resolves.toBe("A")
  })

  it("answers undefined for a key the work left out", async () => {
    await expect(batched(async () => new Map<string, string>())("a")).resolves.toBeUndefined()
  })
})
