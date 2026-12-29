import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(`src/components/${path}`, "utf8");

describe("header over the cover photo", () => {
  it("leaves the open member menu its own ink, or its links are white on white", () => {
    const rule = read("karibu/Home.module.css").match(/^\.header\[data-cover\] :is\(span, a, button\)(.*) \{ color/m);
    expect(rule?.[1]).toBe(":not([data-panel] *)");
    expect(read("member/HeaderMemberMenu.tsx")).toMatch(/<ul id="member-menu" data-panel /);
  });
});
