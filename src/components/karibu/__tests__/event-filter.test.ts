import { describe, expect, it } from "vitest";
import {
  filterQuery,
  orderCities,
  resolveChosenFilters,
  resolveInitialFilter,
  type EventFilter,
} from "../event-filter";

const FILTERS: EventFilter[] = [
  { key: "all", label: "All" },
  { key: "city:Nairobi", label: "Nairobi" },
  { key: "type:workshop", label: "Workshops" },
];

describe("resolveInitialFilter", () => {
  it("honours a known city or type", () => {
    expect(resolveInitialFilter("Nairobi", null, FILTERS)).toBe("city:Nairobi");
    expect(resolveInitialFilter(null, "workshop", FILTERS)).toBe("type:workshop");
  });

  it("prefers the city when both are known", () => {
    expect(resolveInitialFilter("Nairobi", "workshop", FILTERS)).toBe("city:Nairobi");
  });

  it("matches ?city= case-insensitively via resolveChosenFilters", () => {
    expect(resolveChosenFilters("nairobi", null, FILTERS).city).toBe("Nairobi");
    expect(resolveChosenFilters("NAIROBI", null, FILTERS).city).toBe("Nairobi");
  });

  it("falls back to all for unknown values", () => {
    expect(resolveInitialFilter("Atlantis", null, FILTERS)).toBe("all");
    expect(resolveInitialFilter(null, "<script>", FILTERS)).toBe("all");
    expect(resolveInitialFilter(null, null, FILTERS)).toBe("all");
  });

  it("uses a known type when the city is unknown", () => {
    expect(resolveInitialFilter("Atlantis", "workshop", FILTERS)).toBe("type:workshop");
  });
});

describe("orderCities", () => {
  it("puts Nairobi, Mombasa, Kisumu first, then others A to Z, without duplicates", () => {
    expect(orderCities(["Kisumu", "Nakuru", "Nairobi", "Eldoret", "Nairobi", "Mombasa"])).toEqual([
      "Nairobi",
      "Mombasa",
      "Kisumu",
      "Eldoret",
      "Nakuru",
    ]);
  });

  it("drops empty names and handles an empty list", () => {
    expect(orderCities(["", "Mombasa"])).toEqual(["Mombasa"]);
    expect(orderCities([])).toEqual([]);
  });
});

describe("resolveChosenFilters", () => {
  it("reads a known city and a known type together", () => {
    expect(resolveChosenFilters("Nairobi", "workshop", FILTERS)).toEqual({ city: "Nairobi", type: "workshop" });
  });

  it("ignores values that name no chip", () => {
    expect(resolveChosenFilters("Atlantis", "<script>", FILTERS)).toEqual({ city: "all", type: "all" });
    expect(resolveChosenFilters(null, null, FILTERS)).toEqual({ city: "all", type: "all" });
  });
});

describe("filterQuery", () => {
  it("is empty when nothing is chosen", () => {
    expect(filterQuery({ city: "all", type: "all" })).toBe("");
  });

  it("encodes the chosen city and type", () => {
    expect(filterQuery({ city: "Nairobi", type: "all" })).toBe("?city=Nairobi");
    expect(filterQuery({ city: "Nairobi", type: "career-talk" })).toBe("?city=Nairobi&type=career-talk");
  });
});
