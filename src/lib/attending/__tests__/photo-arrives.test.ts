/**
 * A chosen photo either reaches the card or the guest is told why. Seen on a
 * cheap phone: no photo on the card and no message.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { decodePhoto } from "../compose-card"
import { clearPicking, markPicking, takePicking } from "../picking-mark"

afterEach(() => vi.unstubAllGlobals())

describe("decodePhoto", () => {
  /** A browser whose canvas gives back `pixel` everywhere. */
  function browser(pixel: number) {
    class FakeImage {
      naturalWidth = 6120
      naturalHeight = 8160
      onload = () => {}
      set src(_: string) {
        queueMicrotask(() => this.onload())
      }
    }
    const options: unknown[] = []
    const context = { drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(1024).fill(pixel) }) }
    vi.stubGlobal("Image", FakeImage)
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: () => {} })
    vi.stubGlobal("document", { createElement: () => ({ getContext: (_: string, o: unknown) => (options.push(o), context) }) })
    vi.stubGlobal("createImageBitmap", async (canvas: { width: number; height: number }) => canvas)
    return options
  }

  it("shrinks a 50 megapixel photo in main memory", async () => {
    const options = browser(120)
    const photo = await decodePhoto(new File(["x"], "a.jpg"))
    expect([photo.width, photo.height]).toEqual([1620, 2160])
    expect(options[0]).toEqual({ willReadFrequently: true })
  })

  it("refuses a photo that the browser drew as nothing", async () => {
    browser(0)
    const outcome = await decodePhoto(new File(["x"], "a.jpg")).then(() => "opened", () => "refused")
    expect(outcome).toBe("refused")
  })
})

describe("the picking mark", () => {
  function storage() {
    const kept = new Map<string, string>()
    vi.stubGlobal("sessionStorage", {
      setItem: (k: string, v: string) => kept.set(k, v),
      getItem: (k: string) => kept.get(k) ?? null,
      removeItem: (k: string) => kept.delete(k),
    })
  }

  it("is found once by a page that opens after the picker closed it", () => {
    storage()
    markPicking()
    expect(takePicking()).toBe(true)
    expect(takePicking()).toBe(false)
  })

  it("is gone once a photo arrives or the picker is cancelled", () => {
    storage()
    markPicking()
    clearPicking()
    expect(takePicking()).toBe(false)
  })

  it("does no harm where storage is switched off", () => {
    vi.stubGlobal("sessionStorage", undefined)
    markPicking()
    clearPicking()
    expect(takePicking()).toBe(false)
  })
})

it("the card page shows its message fixed under the header, always in sight, and draws again after graphics memory is lost", () => {
  const flow = readFileSync(join(process.cwd(), "src/components/karibu/attending/ClothFlow.tsx"), "utf8")
  expect(flow).toMatch(/notice\.good \? "status" : "alert"\}\s+className=\{`fixed /)
  expect(flow).toContain('addEventListener("contextrestored"')
  expect(flow).toContain('addEventListener("cancel", onNone)')
})

it("the card page says whether the photo was added, each time", () => {
  const flow = readFileSync(join(process.cwd(), "src/components/karibu/attending/ClothFlow.tsx"), "utf8")
  expect(flow).toMatch(/setPhoto\(next\)\s+setNotice\(\{ good: true, title: "Photo added"/)
  expect(flow).toContain("setNotice({ ...notAdded(await photoProblem(file)), retry: true })")
  expect(flow).toContain("takePicking() ? notAdded(PAGE_CLOSED)")
  expect(flow).toMatch(/const nothingArrived = \(\) => \{\s+clearPicking\(\)\s+setCameBackEmpty\(true\)\s+setNotice\(\{ \.\.\.notAdded\(/)
})

it("after a picker that gave nothing, the next one lets the phone choose another app", () => {
  const flow = readFileSync(join(process.cwd(), "src/components/karibu/attending/ClothFlow.tsx"), "utf8")
  expect(flow).toContain('const ANY_APP = "image/*,text/plain"')
  expect(flow).toContain("accept={cameBackEmpty ? ANY_APP : PHOTO_PICKER}")
  expect(flow).toMatch(/notice\.retry && \(/)
})

it("there is a way in that opens no other app, and one that uses only the browser's own button", () => {
  const flow = readFileSync(join(process.cwd(), "src/components/karibu/attending/ClothFlow.tsx"), "utf8")
  expect(flow.match(/Take a photo here/g)).toHaveLength(2)
  const plain = flow.slice(flow.indexOf('id="plain-photo"'), flow.indexOf("When a photo does not arrive"))
  expect(plain).not.toContain("accept=")
  const config = readFileSync(join(process.cwd(), "next.config.ts"), "utf8")
  expect(config).toContain("camera=(self)")
  expect(config.match(/camera=\(self\)/g)).toHaveLength(1)
})
