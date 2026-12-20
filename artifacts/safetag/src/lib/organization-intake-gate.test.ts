import { describe, expect, it } from "vitest"
import { getOrganizationIntakeGateState } from "./organization-intake-gate"

describe("organization intake read-only gate", () => {
  it("keeps intake enabled when the feature is writable", () => expect(getOrganizationIntakeGateState(false)).toEqual({ disabled: false, showNotice: false }))
  it("disables all intake controls and shows the notice in read-only mode", () => expect(getOrganizationIntakeGateState(true)).toEqual({ disabled: true, showNotice: true }))
})
