import { describe, expect, it } from "vitest"
import { getItemNameIssue, getItemQuotaLabel } from "./item-validation"

describe("getItemNameIssue", () => {
  it("requires at least two trimmed characters", () => {
    expect(getItemNameIssue(" A ")).toBe("too-short")
    expect(getItemNameIssue(" ")).toBe("too-short")
  })
  it("warns when a name contains only numbers and symbols", () => {
    expect(getItemNameIssue("12345")).toBe("digits-symbols-only")
    expect(getItemNameIssue("!!!")).toBe("digits-symbols-only")
  })
  it("accepts names containing letters", () => {
    expect(getItemNameIssue("가방 2")).toBeNull()
    expect(getItemNameIssue("A-1")).toBeNull()
  })
})

describe("getItemQuotaLabel", () => {
  it("shows free quota for limits up to twenty", () => {
    expect(getItemQuotaLabel(2, 3)).toBe("무료 2/3")
    expect(getItemQuotaLabel(20, 20)).toBe("무료 20/20")
  })
  it("hides large limits and shows only the registered count", () => {
    expect(getItemQuotaLabel(7, 1000)).toBe("7개 등록됨")
  })
})
