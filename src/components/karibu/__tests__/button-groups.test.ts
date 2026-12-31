import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BTN_GROUP } from "../kit/tokens";

/** Buttons that belong together: each of these once wrapped into uneven rows on a phone. */
const GROUPED = [
  "src/app/blog/[slug]/BlogPostContent.tsx",
  "src/app/dashboard/impact-lab/ConversationsReportCard.tsx",
  "src/app/dashboard/impact-lab/ImpactLabClient.tsx",
  "src/components/karibu/HomeStories.tsx",
  "src/components/karibu/KaribuHome.tsx",
  "src/components/karibu/KaribuJoin.tsx",
  "src/components/karibu/objects/PrintGallery.tsx",
  "src/components/member/DoSomething.tsx",
];

describe("button groups", () => {
  it("fills every row on a phone and keeps natural widths from sm up", () => {
    expect(BTN_GROUP.split(" ")).toEqual(expect.arrayContaining(["w-full", "flex-wrap", "*:flex-auto", "sm:w-fit"]));
  });

  it.each(GROUPED)("%s uses the shared group", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/className=\{(`[^`]*\$\{)?BTN_GROUP/);
  });
});
