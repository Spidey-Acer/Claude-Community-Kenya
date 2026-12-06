import { describe, expect, it } from "vitest"
import { parseBlocks, tokenizeInline } from "@/lib/blog-markdown"

describe("tokenizeInline", () => {
  it("tokenises italic marks", () => {
    expect(tokenizeInline("a *b* c")).toEqual([
      { type: "text", text: "a " },
      { type: "italic", text: "b" },
      { type: "text", text: " c" },
    ])
  })

  it("keeps bold distinct from italic", () => {
    expect(tokenizeInline("**b**")).toEqual([{ type: "bold", text: "b" }])
  })
})

describe("parseBlocks", () => {
  it("parses a pipe table into header and rows, ignoring alignment colons", () => {
    const blocks = parseBlocks("| Name | Cost |\n|:---|---:|\n| Free | 0 |\n| **Pro** | `9` |")
    expect(blocks).toHaveLength(1)
    const table = blocks[0]
    expect(table.type).toBe("table")
    if (table.type !== "table") return
    expect(table.header).toEqual([[{ type: "text", text: "Name" }], [{ type: "text", text: "Cost" }]])
    expect(table.rows).toHaveLength(2)
    expect(table.rows[1][0]).toEqual([{ type: "bold", text: "Pro" }])
    expect(table.rows[1][1]).toEqual([{ type: "code", text: "9" }])
  })

  it("does not treat a lone pipe line as a table", () => {
    expect(parseBlocks("a | b")[0].type).toBe("paragraph")
  })

  it("tokenises inline marks inside headings", () => {
    const [block] = parseBlocks("### The **bold** and `code` heading")
    expect(block).toEqual({
      type: "heading",
      level: 3,
      tokens: [
        { type: "text", text: "The " },
        { type: "bold", text: "bold" },
        { type: "text", text: " and " },
        { type: "code", text: "code" },
        { type: "text", text: " heading" },
      ],
    })
  })

  it("keeps a paragraph set as ### a heading (fixed in the data, not guessed)", () => {
    const [block] = parseBlocks("### This is really a whole sentence. And another one.")
    expect(block.type).toBe("heading")
  })

  it("tokenises inline marks inside list items", () => {
    const [block] = parseBlocks("- one **two**\n- three")
    expect(block.type).toBe("list")
    if (block.type !== "list") return
    expect(block.ordered).toBe(false)
    expect(block.items[0]).toEqual([
      { type: "text", text: "one " },
      { type: "bold", text: "two" },
    ])
  })

  it("keeps a fence with blank lines in it as one code block", () => {
    const [block] = parseBlocks("```bash\nnpm i\n\nnpm test\n```")
    expect(block).toEqual({ type: "code", code: "npm i\n\nnpm test", lang: "bash" })
  })

  it("renders Further reading as a list from a run of link lines", () => {
    const blocks = parseBlocks("## Further reading\n\n[One](https://a.example)\n[Two](https://b.example)")
    expect(blocks[1].type).toBe("list")
    if (blocks[1].type !== "list") return
    expect(blocks[1].items).toHaveLength(2)
  })

  it("keeps Further reading a list when the source is already a list", () => {
    const blocks = parseBlocks("## Further reading\n\n- [One](https://a.example)")
    expect(blocks[1].type).toBe("list")
  })
})
