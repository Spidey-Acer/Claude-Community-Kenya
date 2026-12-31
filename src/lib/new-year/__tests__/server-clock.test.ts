import { afterEach, describe, expect, it, vi } from "vitest";
import { bestReading, readServerClock } from "../server-clock";

describe("bestReading", () => {
  it("trusts the quickest answer and adds half its journey", () => {
    const reading = bestReading([
      { serverAt: 1000, sentAt: 0, heardAt: 900 },
      { serverAt: 2000, sentAt: 1000, heardAt: 1040 },
    ]);
    expect(reading).toEqual({ serverAt: 2020, heardAt: 1040 });
  });
  it("has nothing to say without a usable answer", () => {
    expect(bestReading([])).toBeNull();
    expect(bestReading([{ serverAt: Number.NaN, sentAt: 0, heardAt: 1 }])).toBeNull();
  });
});

describe("readServerClock", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("never uses the phone's own clock", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ now: 5_000_000 })));
    const reading = await readServerClock();
    expect(reading!.serverAt).toBeGreaterThanOrEqual(5_000_000);
    expect(reading!.serverAt).toBeLessThan(5_001_000);
  });

  it.each([
    ["offline", async () => { throw new TypeError("offline"); }],
    ["an error page", async () => new Response("no", { status: 500 })],
    ["a venue's sign-in page", async () => new Response("<html>")],
    ["a wrong shape", async () => Response.json({ now: "noon" })],
  ])("gives up quietly on %s, after one try", async (_, answer) => {
    const fetching = vi.fn(answer);
    vi.stubGlobal("fetch", fetching);
    expect(await readServerClock()).toBeNull();
    expect(fetching).toHaveBeenCalledTimes(1);
  });
});
