import { describe, expect, it } from "vitest";
import { isLegacyChromePath } from "@/lib/chrome-path";

describe("isLegacyChromePath", () => {
  it.each([
    "/",
    "/dashboard",
    "/dashboard/impact-lab",
    "/login",
    "/signup",
    "/account",
    "/account/data",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ])("%s is Karibu", (path) => {
    expect(isLegacyChromePath(path)).toBe(false);
  });
});
