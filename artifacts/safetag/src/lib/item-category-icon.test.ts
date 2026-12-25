import { describe, expect, it } from "vitest"
import { getItemCategoryIcon } from "./item-category-icon"

describe("getItemCategoryIcon", () => {
  it.each([
    ["bag", "bag"],
    ["electronics", "electronics"],
    ["wallet", "wallet"],
    ["keys", "keys"],
    ["bicycle", "sports"],
    ["sports", "sports"],
    ["other", "other"],
    ["unknown-category", "other"],
    ["", "other"],
  ] as const)("maps app category %s to %s", (category, expected) => {
    expect(getItemCategoryIcon(category)).toBe(expected)
  })
})
