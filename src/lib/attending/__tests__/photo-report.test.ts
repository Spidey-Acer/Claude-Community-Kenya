import { describe, expect, it } from "vitest"
import { photoReportSchema } from "../photo-report"
import { describeBrowser } from "../send-photo-report"

const REPORT = {
  way: "picker",
  outcome: "cancelled",
  files: 0,
  fileType: "",
  fileKb: 0,
  secondsOpen: 12,
  pageWasHidden: true,
  errorName: "",
  browser: "Google Chrome 143.0.7499.52",
  system: "Android 15.0.0",
  model: "Phone 1",
  insideAnotherApp: false,
  memoryGb: 4,
}

describe("the photo report", () => {
  it("takes the facts about the phone", () => {
    expect(photoReportSchema.safeParse(REPORT).success).toBe(true)
  })

  it.each(["name", "email", "fileName", "photo"])("refuses a report that also carries a %s", (key) => {
    expect(photoReportSchema.safeParse({ ...REPORT, [key]: "x" }).success).toBe(false)
  })

  it("refuses free text that could hold an address", () => {
    expect(photoReportSchema.safeParse({ ...REPORT, model: "guest@example.test" }).success).toBe(false)
  })
})

describe("describeBrowser", () => {
  const about = (userAgent: string, more = {}) => describeBrowser({ userAgent, ...more } as unknown as Navigator)

  it("names the browser and the phone model where the browser gives them", async () => {
    const facts = await about("Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Mobile", {
      deviceMemory: 4,
      userAgentData: {
        getHighEntropyValues: async () => ({
          model: "Phone 1",
          platform: "Android",
          platformVersion: "15.0.0",
          fullVersionList: [{ brand: "Not_A Brand", version: "24" }, { brand: "Google Chrome", version: "143.0.7499.52" }],
        }),
      },
    })
    expect(facts).toEqual({ browser: "Google Chrome 143.0.7499.52", system: "Android 15.0.0", model: "Phone 1", insideAnotherApp: false, memoryGb: 4 })
    expect(photoReportSchema.safeParse({ ...REPORT, ...facts }).success).toBe(true)
  })

  it("reads an older browser from its own line, and sees when it runs inside another app", async () => {
    const facts = await about("Mozilla/5.0 (Linux; Android 14; Phone; wv) Version/4.0 Chrome/120.0.1 Mobile Instagram 300")
    expect(facts.insideAnotherApp).toBe(true)
    expect(facts.system).toBe("Android 14")
    expect(photoReportSchema.safeParse({ ...REPORT, ...facts }).success).toBe(true)
  })
})
