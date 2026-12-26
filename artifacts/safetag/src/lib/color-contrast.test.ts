import { describe, expect, it } from "vitest";
import { getAccessibleForeground, getContrastRatio } from "./color-contrast";

describe("brand color contrast", () => {
  it("measures the primary brand blue against white at WCAG AA", () => {
    expect(getContrastRatio("#FFFFFF", "#1769E8")).toBeCloseTo(4.97, 1);
    expect(getAccessibleForeground("#1769E8")).toBe("#FFFFFF");
  });
  it("selects dark text for a light brand background", () => {
    expect(getAccessibleForeground("#F2F4F6")).toBe("#111827");
  });
  it("returns null when neither candidate meets the requested threshold", () => {
    expect(getAccessibleForeground("#777777")).toBeNull();
    expect(getAccessibleForeground("#777777", 7)).toBeNull();
  });
  it("supports short hex notation and rejects invalid colors", () => {
    expect(getContrastRatio("#fff", "#000")).toBe(21);
    expect(() => getContrastRatio("blue", "#FFFFFF")).toThrow("Invalid hex color");
  });
});
