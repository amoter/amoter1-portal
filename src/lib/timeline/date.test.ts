import { describe, expect, it } from "vitest";
import { currentShanghaiMonth, monthBounds, monthLabel, normalizeMonth, wasEdited } from "./date";

describe("timeline date helpers", () => {
  it("uses the Shanghai calendar month", () => {
    expect(currentShanghaiMonth(new Date("2026-08-31T16:30:00.000Z"))).toBe("2026-09");
  });

  it("normalizes invalid month values", () => {
    expect(normalizeMonth("2026-13")).toMatch(/^\d{4}-\d{2}$/);
    expect(normalizeMonth("2026-09")).toBe("2026-09");
  });

  it("builds correct year-crossing month bounds", () => {
    expect(monthBounds("2026-12")).toEqual({
      start: "2026-12-01T00:00:00+08:00",
      end: "2027-01-01T00:00:00+08:00",
    });
    expect(monthLabel("2026-09")).toBe("2026 年 9 月");
  });

  it("only marks meaningful update time differences as edited", () => {
    expect(wasEdited("2026-09-01T00:00:00Z", "2026-09-01T00:00:01Z")).toBe(false);
    expect(wasEdited("2026-09-01T00:00:00Z", "2026-09-01T00:00:03Z")).toBe(true);
  });
});
