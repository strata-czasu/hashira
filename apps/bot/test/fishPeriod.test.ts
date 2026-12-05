import { describe, expect, test } from "bun:test";

import { periodStart } from "../src/fishing/fishPeriod";

describe("ranking periods", () => {
  test("today and this week start at Warsaw midnight", () => {
    // Thursday 2026-12-03 23:30 UTC is already Friday in Warsaw
    const now = new Date("2026-12-03T23:30:00Z");
    expect(periodStart("dzis", now)).toEqual(new Date("2026-12-03T23:00:00Z"));
    expect(periodStart("tydzien", now)).toEqual(new Date("2026-11-29T23:00:00Z"));
    expect(periodStart("wszystko", now)).toBeNull();
  });
});
