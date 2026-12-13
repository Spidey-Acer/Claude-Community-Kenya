import { describe, expect, it } from "vitest";
import { normalizeProfileLink, profileLinkLabel } from "@/lib/profile-links";

describe("normalizeProfileLink", () => {
  it("clears a blank value", () => {
    expect(normalizeProfileLink("  ", "github")).toEqual({ ok: true, url: null });
  });

  it("accepts a GitHub path without a scheme", () => {
    expect(normalizeProfileLink("github.com/ada", "github")).toEqual({
      ok: true,
      url: "https://github.com/ada",
    });
  });

  it("accepts a LinkedIn profile and a short link", () => {
    expect(normalizeProfileLink("linkedin.com/in/ada", "linkedin").ok).toBe(true);
    expect(normalizeProfileLink("https://lnkd.in/abc", "linkedin").ok).toBe(true);
  });

  it("rejects a GitHub value that is not GitHub", () => {
    const result = normalizeProfileLink("linkedin.com/in/ada", "github");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/GitHub/);
  });

  it("rejects a javascript URL", () => {
    expect(normalizeProfileLink("javascript:alert(1)", "website").ok).toBe(false);
  });

  it("accepts a bare website", () => {
    expect(normalizeProfileLink("ada.dev", "website")).toEqual({ ok: true, url: "https://ada.dev/" });
  });
});

describe("profileLinkLabel", () => {
  it("drops the scheme and a trailing slash", () => {
    expect(profileLinkLabel("https://www.github.com/ada/")).toBe("github.com/ada");
  });
});
