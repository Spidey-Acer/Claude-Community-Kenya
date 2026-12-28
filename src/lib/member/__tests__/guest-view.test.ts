/** What a guest reads in each state of the night. Entries 5 PM to 8:30 PM, as confirmed; the code reads them from the event. */
import { describe, expect, it } from "vitest";
import { guestState, guestView, hasDraft, type GuestFacts } from "../guest-view";

const at = (local: string) => new Date(`2026-12-31T${local}+03:00`);
const facts = (over: Partial<GuestFacts> = {}): GuestFacts => ({
  status: "guest", cohort: "impact-lab-season-finale-2026-12", stage: "open", sent: false, saved: false,
  opensAt: at("17:00:00").toISOString(), closesAt: at("20:30:00").toISOString(), cardOpen: true, ...over,
});
const words = (v: ReturnType<typeof guestView>) => JSON.stringify(v);

describe("guestState", () => {
  it.each([
    ["confirm-email", facts({ status: "confirm-email" }), "18:00:00"],
    ["not-listed", facts({ status: "not-listed" }), "18:00:00"],
    ["before", facts(), "16:59:00"],
    ["before", facts({ stage: "before", opensAt: null, closesAt: null }), "18:00:00"],
    ["open", facts(), "17:00:00"],
    ["open", facts({ opensAt: null, closesAt: null }), "09:00:00"],
    ["saved", facts({ saved: true }), "18:00:00"],
    ["sent", facts({ sent: true, saved: true }), "18:00:00"],
    ["closed", facts({ sent: true }), "20:30:00"],
    ["closed", facts({ stage: "closed" }), "12:00:00"],
    ["published", facts({ stage: "published" }), "23:59:00"],
  ] as const)("is %s", (state, given, time) => {
    expect(guestState(given, at(time))).toBe(state);
  });
});

describe("guestView", () => {
  it("before opening: the card is the next step, and the opening time shows", () => {
    const v = guestView(facts(), at("10:00:00"));
    expect(v.next.action).toEqual({ label: "Make my card", href: "/dashboard/card" });
    expect(v.entry.title).toBe("Not open yet");
    expect(v.entry.body).toContain("5:00 PM");
    expect(v.entry.action?.label).toBe("Read the questions");
  });
  it("with no opening time set it names none and offers no entry page", () => {
    const v = guestView(facts({ stage: "before", opensAt: null }), at("10:00:00"));
    expect(v.entry.action).toBeNull();
    expect(v.entry.body).not.toMatch(/\d:\d\d/);
  });
  it("open: send it in, with the time left", () => {
    const v = guestView(facts(), at("18:16:00"));
    expect(v.next.action?.href).toBe("/enter/impact-lab-season-finale-2026-12");
    expect(v.entry.title).toBe("Open, 2 h 14 min left");
    expect(v.entry.body).toContain("8:30 PM");
  });
  it("open with no closing time shows no countdown and no warning", () => {
    const v = guestView(facts({ closesAt: null }), at("18:00:00"));
    expect(v.entry.title).toBe("Open now");
    expect(v.warning).toBeNull();
  });
  it("saved says it is only on this phone", () => {
    expect(guestView(facts({ saved: true }), at("18:00:00")).entry.title).toBe("Saved, not sent");
  });
  it("sent says so, and points out unsent changes", () => {
    expect(guestView(facts({ sent: true }), at("18:00:00")).entry.title).toBe("Sent");
    expect(guestView(facts({ sent: true, saved: true }), at("18:00:00")).entry.body).toContain("not sent yet");
  });
  it("warns at 30 and at 10 minutes, not before", () => {
    const warn = (time: string) => guestView(facts(), at(time)).warning;
    expect(warn("19:59:00")).toBeNull();
    expect(warn("20:00:00")).toEqual({ urgent: false, text: "30 minutes left. Send your entry soon." });
    expect(warn("20:19:59")?.urgent).toBe(false);
    expect(warn("20:20:00")).toEqual({ urgent: true, text: "10 minutes left. Send your entry now." });
    expect(warn("20:29:30")?.text).toBe("1 minute left. Send your entry now.");
    expect(warn("20:30:00")).toBeNull();
  });
  it("closed tells sent from unsent", () => {
    expect(guestView(facts({ sent: true }), at("21:00:00")).next.title).toBe("Your entry is in");
    expect(guestView(facts(), at("21:00:00")).next.title).toBe("Entries are closed");
    expect(guestView(facts({ saved: true }), at("21:00:00")).next.body).toContain("organiser");
  });
  it("confirm-email reads the same whatever the account has done", () => {
    const a = guestView(facts({ status: "confirm-email" }), at("18:00:00"));
    const b = guestView(facts({ status: "confirm-email", sent: true }), at("18:00:00"));
    expect(a).toEqual(b);
  });
  it("confirm-email links to the confirmation page and back to the card", () => {
    expect(guestView(facts({ status: "confirm-email" }), at("18:00:00")).next.action?.href).toBe("/verify-email?callbackUrl=/dashboard/card");
  });
  it("not-listed gets the kind line and no address", () => {
    expect(guestView(facts({ status: "not-listed" }), at("18:00:00")).next.body).toBe(
      "We do not hold a registration for your account. If you used another email on Luma, sign up with that one.",
    );
  });
  it("published links to the results", () => {
    expect(guestView(facts({ stage: "published" }), at("23:00:00")).next.action?.label).toBe("See the results");
  });
  it("never mentions credits, a full night, a waitlist, codes or a long dash", () => {
    for (const status of ["confirm-email", "guest", "not-listed"] as const)
      for (const stage of ["before", "open", "closed", "published"] as const)
        for (const sent of [true, false])
          for (const saved of [true, false])
            for (const time of ["12:00:00", "18:00:00", "20:25:00", "22:00:00"])
              expect(words(guestView(facts({ status, stage, sent, saved }), at(time)))).not.toMatch(
                /credit|\bfull\b|waitlist|event code|edit code|[–—]/i,
              );
  });
});

describe("hasDraft", () => {
  it("counts typed answers only, never the name and email", () => {
    expect(hasDraft(null)).toBe(false);
    expect(hasDraft("not json")).toBe(false);
    expect(hasDraft(JSON.stringify({ name: "A", email: "a@example.test", editCode: "X" }))).toBe(false);
    expect(hasDraft(JSON.stringify({ problemTackled: "  " }))).toBe(false);
    expect(hasDraft(JSON.stringify({ problemTackled: "Queues" }))).toBe(true);
  });
});

describe("reading a sent entry after closing", () => {
  const href = "/enter/impact-lab-season-finale-2026-12"
  it("is offered in both places", () => {
    const v = guestView(facts({ sent: true }), at("21:00:00"))
    expect(v.next.action).toEqual({ label: "Read my entry", href })
    expect(v.entry.action).toEqual({ label: "Read my entry", href })
  })
  it("is not offered when nothing was sent", () => {
    expect(guestView(facts(), at("21:00:00")).entry.action).toBeNull()
  })
})
