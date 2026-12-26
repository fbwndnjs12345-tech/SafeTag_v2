import { beforeEach, describe, expect, it, vi } from "vitest"

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }))

import { sendFinderLocationTextReport } from "./messages"

describe("finder location fallback after denied permission", () => {
  beforeEach(() => rpc.mockReset().mockResolvedValue({
    data: [{ id: "123e4567-e89b-12d3-a456-426614174000", sender_type: "finder", message: "발견 장소: 서울역 안내데스크", created_at: "2026-12-20T00:00:00.000Z" }],
    error: null,
  }))
  it("sends a text report without calling a location RPC", async () => {
    const result = await sendFinderLocationTextReport(
      "123e4567-e89b-12d3-a456-426614174000",
      "223e4567-e89b-12d3-a456-426614174001",
      "서울역 안내데스크",
    )
    expect(result.message).toBe("발견 장소: 서울역 안내데스크")
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("send_finder_message", expect.objectContaining({ p_message: "발견 장소: 서울역 안내데스크" }))
  })
  it("does not send an empty location", async () => {
    await expect(sendFinderLocationTextReport("123e4567-e89b-12d3-a456-426614174000", "223e4567-e89b-12d3-a456-426614174001", "  ")).rejects.toThrow()
    expect(rpc).not.toHaveBeenCalled()
  })
})
