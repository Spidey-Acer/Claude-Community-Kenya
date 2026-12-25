import { describe, expect, it } from "vitest"
import { saveState } from "../save-state"

const base = { saving: false, failed: false, dirty: false, savedAtLabel: null }

describe("saveState", () => {
  it("says a failed save failed rather than only 'not saved yet'", () => {
    expect(saveState({ ...base, failed: true, dirty: true }).label).toBe("Save failed")
  })
  it("shows saving while a retry is in flight", () => {
    expect(saveState({ ...base, saving: true, failed: true, dirty: true }).tone).toBe("saving")
  })
  it("reports unsaved, saved and untouched sheets", () => {
    expect(saveState({ ...base, dirty: true, savedAtLabel: "16:52" }).tone).toBe("unsaved")
    expect(saveState({ ...base, savedAtLabel: "16:52" }).label).toBe("Saved 16:52")
    expect(saveState(base).label).toBe("Not scored")
  })
})
