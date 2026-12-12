import { describe, expect, it } from "vitest";
import { isLegacyChromePath } from "@/lib/chrome-path";

describe("isLegacyChromePath", () => {
  it.each([
    "/",
    "/dashboard",
    "/dashboard/x",
    "/dashboard/impact-lab",
    "/dashboard/impact-lab/x",
    "/dashboard/impact-labs",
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
