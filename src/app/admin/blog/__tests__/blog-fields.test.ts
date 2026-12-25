import { describe, expect, it } from "vitest"
import { cleanBlogUpdate } from "@/lib/admin/blog"
import { toBody, toForm } from "../blog-fields"

describe("clearing a post's reading time", () => {
  it("reaches the database as null on an edit", () => {
    const body = JSON.parse(JSON.stringify(toBody({ ...toForm(), title: "A title", excerpt: "An excerpt long enough", content: "x".repeat(60) }, true)))
    const parsed = cleanBlogUpdate(body)
    expect(parsed.success).toBe(true)
    expect(parsed.data?.readingTime).toBeNull()
  })
  it("is left out of a new post", () => expect(toBody(toForm(), false).readingTime).toBeUndefined())
})
