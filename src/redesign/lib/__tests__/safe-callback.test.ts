import { describe, expect, it } from "vitest";
import { afterSignInPath, safeCallbackPath } from "../safe-callback";

const bs = String.fromCharCode(92);
const tab = String.fromCharCode(9);
const lf = String.fromCharCode(10);

describe("safeCallbackPath", () => {
  it("keeps same-site relative paths", () => {
    expect(safeCallbackPath("/dashboard")).toBe("/dashboard");
    expect(safeCallbackPath("/dashboard/impact-lab")).toBe("/dashboard/impact-lab");
    expect(safeCallbackPath("/events?city=nairobi")).toBe("/events?city=nairobi");
    expect(safeCallbackPath("/")).toBe("/");
  });

  it("keeps the path of a same-origin absolute URL", () => {
    expect(safeCallbackPath("https://site.test/dashboard?tab=1", "https://site.test")).toBe("/dashboard?tab=1");
  });

  it("rejects absolute URLs to other origins", () => {
    expect(safeCallbackPath("https://evil.example")).toBeNull();
    expect(safeCallbackPath("https://evil.example/dashboard")).toBeNull();
    expect(safeCallbackPath("http://evil.example")).toBeNull();
    expect(safeCallbackPath("https://site.test.evil.example/", "https://site.test")).toBeNull();
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeCallbackPath("//evil.example")).toBeNull();
    expect(safeCallbackPath("//evil.example/path")).toBeNull();
    expect(safeCallbackPath(" //evil.example")).toBeNull();
    expect(safeCallbackPath("/%2F%2Fevil.example")).toBeNull();
    expect(safeCallbackPath("/%2fevil.example")).toBeNull();
  });

  it("rejects backslash tricks", () => {
    expect(safeCallbackPath("/" + bs + "evil.example")).toBeNull();
    expect(safeCallbackPath("/" + bs + "/evil.example")).toBeNull();
    expect(safeCallbackPath(bs + bs + "evil.example")).toBeNull();
    expect(safeCallbackPath(bs + "evil.example")).toBeNull();
    expect(safeCallbackPath("/%5Cevil.example")).toBeNull();
    expect(safeCallbackPath("/%5c%5cevil.example")).toBeNull();
  });

  it("rejects control characters", () => {
    expect(safeCallbackPath("/" + tab + "/evil.example")).toBeNull();
    expect(safeCallbackPath("/" + lf + "/evil.example")).toBeNull();
  });

  it("rejects javascript: and other schemes", () => {
    expect(safeCallbackPath("javascript:alert(1)")).toBeNull();
    expect(safeCallbackPath(" javascript:alert(1)")).toBeNull();
    expect(safeCallbackPath("JavaScript:alert(1)")).toBeNull();
    expect(safeCallbackPath("data:text/html,<script>alert(1)<\/script>")).toBeNull();
    expect(safeCallbackPath("vbscript:msgbox(1)")).toBeNull();
    expect(safeCallbackPath("http:evil.example")).toBeNull();
  });

  it("rejects empty, missing and non-path values", () => {
    expect(safeCallbackPath(null)).toBeNull();
    expect(safeCallbackPath(undefined)).toBeNull();
    expect(safeCallbackPath("")).toBeNull();
    expect(safeCallbackPath("dashboard")).toBeNull();
  });
});

describe("afterSignInPath", () => {
  it("falls back to /dashboard for unsafe values", () => {
    expect(afterSignInPath("https://evil.example")).toBe("/dashboard");
    expect(afterSignInPath("javascript:alert(1)")).toBe("/dashboard");
    expect(afterSignInPath("//evil.example")).toBe("/dashboard");
    expect(afterSignInPath("/" + bs + "evil.example")).toBe("/dashboard");
    expect(afterSignInPath(null)).toBe("/dashboard");
  });

  it("uses a safe callback path", () => {
    expect(afterSignInPath("/dashboard/impact-lab")).toBe("/dashboard/impact-lab");
  });
});
