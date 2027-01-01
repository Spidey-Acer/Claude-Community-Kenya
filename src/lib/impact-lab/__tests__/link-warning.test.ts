import { describe, expect, it } from "vitest"
import { linkWarning } from "../link-warning"

describe("linkWarning", () => {
  it.each([
    ["http://localhost:3000", "only on your own computer"],
    ["192.168.1.14:5173/app", "only on your own computer"],
    ["https://drive.google.com/file/d/abc/view?usp=sharing", "Google Drive"],
    ["docs.google.com/presentation/d/abc", "Google Drive"],
    ["https://studio.youtube.com/video/abc/edit", "only you can open"],
    ["https://claude.ai/chat/abc", "private until"],
  ])("warns about %s", (url, words) => expect(linkWarning(url)).toContain(words))

  it.each([
    "", null, undefined, "not a link at all",
    "https://youtu.be/abc", "https://www.tiktok.com/@a/video/1", "https://github.com/a/b",
    "https://my-build.vercel.app", "https://claude.ai/public/artifacts/abc",
    "https://notdrive.google.com.example.com", "https://localhost.example.com", "https://10.example.com",
  ])("says nothing about %s", (url) => expect(linkWarning(url)).toBeNull())
})
