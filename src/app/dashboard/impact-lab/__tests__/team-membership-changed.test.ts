import { describe, expect, it } from "vitest";
import { teamMembershipChanged } from "../team-membership-changed";

const shown = [{ id: "a" }, { id: "b" }];

describe("teamMembershipChanged", () => {
  it("is true when the server returns no team", () => {
    expect(teamMembershipChanged(undefined, shown)).toBe(true);
    expect(teamMembershipChanged(null, shown)).toBe(true);
  });

  it("is false when the same members come back, in any order", () => {
    expect(teamMembershipChanged({ members: [{ id: "b" }, { id: "a" }] }, shown)).toBe(false);
  });

  it("is true when a member was removed", () => {
    expect(teamMembershipChanged({ members: [{ id: "a" }] }, shown)).toBe(true);
  });

  it("is true when a member was added", () => {
    expect(
      teamMembershipChanged({ members: [{ id: "a" }, { id: "b" }, { id: "c" }] }, shown)
    ).toBe(true);
  });

  it("is true when a member was swapped for another", () => {
    expect(teamMembershipChanged({ members: [{ id: "a" }, { id: "c" }] }, shown)).toBe(true);
  });
});
