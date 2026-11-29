import { describe, expect, it } from "vitest";
import {
  shouldApplyServerForm,
  showUnsavedAtCloseNotice,
} from "../submission-load-policy";

describe("shouldApplyServerForm", () => {
  it("applies the server form when nothing was edited", () => {
    expect(shouldApplyServerForm(false)).toBe(true);
  });
  it("keeps typed text when the form is dirty", () => {
    expect(shouldApplyServerForm(true)).toBe(false);
  });
});

describe("showUnsavedAtCloseNotice", () => {
  it("shows only when dirty and closed", () => {
    expect(showUnsavedAtCloseNotice(true, "closed")).toBe(true);
    expect(showUnsavedAtCloseNotice(true, "open")).toBe(false);
    expect(showUnsavedAtCloseNotice(false, "closed")).toBe(false);
    expect(showUnsavedAtCloseNotice(true, null)).toBe(false);
  });
});
