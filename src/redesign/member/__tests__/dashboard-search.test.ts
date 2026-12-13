import { describe, expect, it } from "vitest";
import { dashboardSearchItems } from "@/redesign/member/dashboard-search";

describe("dashboardSearchItems", () => {
  const member = dashboardSearchItems("MEMBER");

  it("sends profile questions to the profile page, not the home page", () => {
    const profile = member.find((item) => item.label === "Profile");
    expect(profile?.href).toBe("/dashboard/profile");
    expect(profile?.keywords).toMatch(/linkedin/i);
    expect(profile?.keywords).toMatch(/github/i);
    expect(profile?.keywords).toMatch(/email/i);
  });

  it("can answer where a feature lives", () => {
    expect(member.find((item) => item.href === "/dashboard/impact-lab")?.keywords).toMatch(/where is my team/);
    expect(member.find((item) => item.href === "/dashboard/submit")?.keywords).toMatch(/how do I submit/);
  });

  it("hides the admin panel from members and shows it to staff", () => {
    expect(member.some((item) => item.href === "/admin")).toBe(false);
    expect(dashboardSearchItems("ADMIN").some((item) => item.href === "/admin")).toBe(true);
  });
});
