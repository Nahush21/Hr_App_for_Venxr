import { describe, expect, it } from "vitest";
import { avatarPath } from "./photo";

describe("avatarPath", () => {
  const id = "00000000-0000-0000-0000-0000000000a1";
  const base = "https://abc.supabase.co/storage/v1/object/public/avatars/";

  it("finds my own uploaded photo", () => {
    expect(avatarPath(`${base}${id}/x.jpg`, id)).toBe(`${id}/x.jpg`);
  });

  it("ignores no photo, outside photos and other people's files", () => {
    expect(avatarPath(null, id)).toBeNull();
    expect(avatarPath("https://example.com/me.jpg", id)).toBeNull();
    expect(avatarPath(`${base}someone-else/x.jpg`, id)).toBeNull();
    expect(avatarPath(`${base}${id}/../other/x.jpg`, id)).toBeNull();
  });
});
