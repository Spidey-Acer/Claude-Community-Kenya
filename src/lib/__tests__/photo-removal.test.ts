import { describe, expect, it } from "vitest";
import {
  CONTACT_MESSAGE_MAX,
  DESCRIPTION_MAX,
  LINK_MAX,
  PHOTO_PLACES,
  PHOTO_REMOVAL_SUBJECT,
  photoRemovalMessage,
} from "../photo-removal";

describe("photoRemovalMessage", () => {
  it("uses the fixed subject so admins can spot removal requests", () => {
    const { subject } = photoRemovalMessage({ place: "The home page", description: "Red shirt, second row." });
    expect(subject).toBe(PHOTO_REMOVAL_SUBJECT);
  });

  it("puts the place, link and description in the message", () => {
    const { message } = photoRemovalMessage({
      place: "An event page",
      link: "  https://www.claudekenya.org/events/x  ",
      description: "  I am at the front, holding the mic.  ",
    });
    expect(message).toContain("Where: An event page");
    expect(message).toContain("Link: https://www.claudekenya.org/events/x");
    expect(message).toContain("I am at the front, holding the mic.");
    expect(message).not.toContain("  I am");
  });

  it("leaves out an empty link and refuses an unknown place", () => {
    const { message } = photoRemovalMessage({ place: "<script>", link: "   ", description: "Back row, left." });
    expect(message).not.toContain("Link:");
    expect(message).toContain("Where: Not given");
  });

  it("keeps the longest request the form allows under the contact endpoint's cap", () => {
    const longestPlace = [...PHOTO_PLACES].sort((a, b) => b.length - a.length)[0];
    const { message } = photoRemovalMessage({
      place: longestPlace,
      link: "x".repeat(LINK_MAX),
      description: "y".repeat(DESCRIPTION_MAX),
    });
    expect(message.length).toBeLessThanOrEqual(CONTACT_MESSAGE_MAX);
  });
});
