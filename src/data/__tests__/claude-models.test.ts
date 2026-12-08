import { describe, expect, it } from "vitest";
import {
  CLAUDE_MODEL_LIST,
  CLAUDE_MODELS_AS_OF,
  CLAUDE_MODELS_SOURCE_URL,
  CLAUDE_PRICING_URL,
} from "../claude-models";

describe("claude-models data", () => {
  it("lists the four current models", () => {
    expect(CLAUDE_MODEL_LIST).toHaveLength(4);
  });

  it("has non-empty names and ids", () => {
    for (const model of CLAUDE_MODEL_LIST) {
      expect(model.name.trim()).not.toBe("");
      expect(model.id.trim()).not.toBe("");
    }
  });

  it("has unique ids", () => {
    const ids = CLAUDE_MODEL_LIST.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has an asOf date that parses", () => {
    expect(Number.isNaN(Date.parse(CLAUDE_MODELS_AS_OF))).toBe(false);
  });

  it("links https sources", () => {
    expect(CLAUDE_MODELS_SOURCE_URL).toMatch(/^https:\/\//);
    expect(CLAUDE_PRICING_URL).toMatch(/^https:\/\//);
  });
});
