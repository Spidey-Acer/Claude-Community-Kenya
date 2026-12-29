import { describe, expect, it } from "vitest"
import { photoProblem } from "../photo-problem"

const file = (bytes: string, name = "a.jpg") => new File([bytes], name)

describe("photoProblem", () => {
  it("names HEIC by its content, even under a .jpg name, or by its ending", async () => {
    expect(await photoProblem(file("\0\0\0\x18ftypheic\0\0\0\0mif1heic"))).toContain("HEIC")
    expect(await photoProblem(file("", "IMG_1.HEIC"))).toContain("HEIC")
  })
  it("tells a guest what to do about any other broken picture", async () => {
    expect(await photoProblem(file("not a picture"))).toContain("screenshot")
    expect(await photoProblem(file("not a picture"))).not.toContain("HEIC")
  })
  it("explains a photo the phone cannot read, such as one that is only online", async () => {
    const gone = { name: "a.jpg", slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException("x", "NotReadableError")) }) } as unknown as File
    expect(await photoProblem(gone)).toContain("only online")
  })
})
