import { describe, expect, it } from "vitest";
import { awardLine, BADGE_ICON_KEYS, BADGE_ICONS, timeAgo } from "./badges";

describe("awardLine", () => {
  const base = { badge_name: "Team player", recipient_name: "Sneha Patil", awarded_by_name: "Rohan Deshpande", nominated_by_name: null };

  it("names the giver and the receiver", () => {
    expect(awardLine(base)).toBe("Rohan gave Sneha the Team player badge");
  });

  it("credits the nominator when there is one", () => {
    expect(awardLine({ ...base, nominated_by_name: "Arjun Joshi" })).toBe("Rohan gave Sneha the Team player badge, nominated by Arjun");
  });

  it("copes with a giver who has since left", () => {
    expect(awardLine({ ...base, awarded_by_name: null })).toBe("Someone gave Sneha the Team player badge");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("reads naturally", () => {
    expect(timeAgo("2026-12-10T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-12-10T11:40:00Z", now)).toBe("20 minutes ago");
    expect(timeAgo("2026-12-10T11:00:00Z", now)).toBe("1 hour ago");
    expect(timeAgo("2026-12-07T12:00:00Z", now)).toBe("3 days ago");
    expect(timeAgo("2026-10-01T12:00:00Z", now)).toBe("over a month ago");
  });
});

describe("BADGE_ICONS", () => {
  it("has an icon for every key in the database type", () => {
    expect(BADGE_ICON_KEYS).toHaveLength(12);
    expect(Object.values(BADGE_ICONS).every(Boolean)).toBe(true);
  });
});
