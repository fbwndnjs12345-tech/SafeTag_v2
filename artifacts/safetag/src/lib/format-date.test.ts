import { describe, expect, it } from "vitest";
import { formatDateTime, formatRelative } from "./format-date";

describe("date formatting", () => {
  const now = new Date("2026-12-20T12:00:00.000Z");
  it("uses a calendar date at the seven-day boundary", () => {
    expect(formatRelative(new Date(now.getTime() - 7 * 86400000), now)).toMatch(/2026/);
    expect(formatRelative(new Date(now.getTime() - 7 * 86400000 + 1), now)).toContain("일 전");
  });
  it("uses a 12-hour clock", () => {
    expect(formatDateTime("2026-12-20T13:05:00.000Z", "en-US")).toMatch(/AM|PM/);
  });
});
