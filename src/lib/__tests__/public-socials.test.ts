import { afterEach, describe, expect, it, vi } from "vitest";
import { resources } from "@/data/resources";
import { SITE_CONFIG, SOCIAL_LINKS } from "../constants";
import { getSocialLinks, invalidateSocialLinksCache } from "../social-links";

const readSettings = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { siteSettings: { findUnique: readSettings } } }));

describe("public social destinations", () => {
  afterEach(invalidateSocialLinksCache);

  it("shares the community profiles across resources and the fallback", async () => {
    readSettings.mockResolvedValue(null);
    expect(SITE_CONFIG.twitterHandle).toBe("@ClaudeCodeKenya");
    expect((await getSocialLinks()).twitter).toBe("https://x.com/ClaudeCodeKenya");
    expect(resources.find(r => r.id === "cck-twitter")?.url).toBe(SOCIAL_LINKS.twitter);
    expect(resources.find(r => r.id === "cck-linkedin")?.url).toBe(SOCIAL_LINKS.linkedin);
    expect(SOCIAL_LINKS.instagram).toBe("https://instagram.com/claudecommunitykenya");
  });

  it("discards a stale profile while respecting other overrides", async () => {
    const oldHandle = ["Claude", "Community", "KE"].join("");
    readSettings.mockResolvedValue({ twitterUrl: `https://twitter.com/${oldHandle}/` });
    expect((await getSocialLinks()).twitter).toBe(SOCIAL_LINKS.twitter);
    invalidateSocialLinksCache();
    readSettings.mockResolvedValue({ twitterUrl: "https://x.com/sample" });
    expect((await getSocialLinks()).twitter).toBe("https://x.com/sample");
  });
});
