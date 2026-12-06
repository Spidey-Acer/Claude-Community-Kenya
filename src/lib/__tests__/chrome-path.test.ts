import { describe, expect, it } from "vitest";
import { isLegacyChromePath } from "@/lib/chrome-path";

describe("isLegacyChromePath", () => {
  it.each(["/dashboard", "/dashboard/x", "/dashboard/a/b"])("%s is legacy", (path) => {
    expect(isLegacyChromePath(path)).toBe(true);
  });

  it.each([
    "/",
    "/login",
    "/signup",
    "/account",
    "/account/data",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/dashboards-foo",
    "/dashboardx/y",
  ])("%s is Karibu", (path) => {
    expect(isLegacyChromePath(path)).toBe(false);
  });
});
