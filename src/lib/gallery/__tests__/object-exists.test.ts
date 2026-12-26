// A bucket key without the right to list answers 403, not 404, for a missing file.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { S3Client } from "@aws-sdk/client-s3"
import { objectExists } from "../r2"

const fail = (status: number) => Object.assign(new Error("x"), { $metadata: { httpStatusCode: status } })
const send = vi.fn()

beforeEach(() => {
  for (const name of ["ACCOUNT_ID", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY", "BUCKET"]) vi.stubEnv(`R2_${name}`, "made-up")
  vi.spyOn(S3Client.prototype, "send").mockImplementation(send as never)
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  send.mockReset()
})

describe("objectExists", () => {
  it("is true for a stored object", async () => {
    send.mockResolvedValue({})
    await expect(objectExists("k")).resolves.toBe(true)
  })

  it("is false for 404, quietly", async () => {
    send.mockRejectedValue(fail(404))
    await expect(objectExists("k")).resolves.toBe(false)
    expect(console.error).not.toHaveBeenCalled()
  })

  it("is false for 403, and says so in the log", async () => {
    send.mockRejectedValue(fail(403))
    await expect(objectExists("k")).resolves.toBe(false)
    expect(console.error).toHaveBeenCalledTimes(1)
  })

  it("passes any other fault on", async () => {
    send.mockRejectedValue(fail(500))
    await expect(objectExists("k")).rejects.toThrow("x")
  })
})
