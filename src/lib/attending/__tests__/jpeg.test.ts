import { describe, expect, it } from "vitest"
import { stripJpegApp1 } from "../jpeg"

const app1 = [255, 225, 0, 6, 69, 120, 105, 102]
const profile = [255, 226, 0, 6, 11, 255, 225, 12]
const scan = [255, 218, 0, 8, 1, 1, 0, 0, 63, 0, 3, 255, 0, 225, 255, 217]
const jpeg = (...header: number[]) => Uint8Array.of(255, 216, ...header, ...scan)

describe("stripJpegApp1", () => {
  it("passes an ordinary export through without copying", () => {
    const original = jpeg(255, 224, 0, 3, 0)
    expect(stripJpegApp1(original)).toBe(original)
  })
  it("drops one APP1 without rewriting the scan", () => {
    expect(stripJpegApp1(jpeg(...app1))).toEqual(jpeg())
  })
  it("removes two APP1 segments even with a profile between them", () => {
    expect(stripJpegApp1(jpeg(...app1, ...profile, ...app1))).toEqual(jpeg(...profile))
  })
  it("keeps FF E1 inside APP2", () => {
    const original = jpeg(...profile)
    expect(stripJpegApp1(original)).toBe(original)
  })
  it("leaves truncated headers and scans intact even after a complete APP1", () => {
    const original = jpeg(...app1, ...profile)
    for (let end = 0; end < original.length; end++) {
      const bytes = original.subarray(0, end)
      expect(stripJpegApp1(bytes)).toBe(bytes)
      if (end < original.length - scan.length) {
        const incomplete = Uint8Array.of(...bytes, 255, 217)
        expect(stripJpegApp1(incomplete)).toBe(incomplete)
      }
    }
  })
})
