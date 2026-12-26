import { describe, expect, it } from "vitest";
import { getItemState, STICKER_LINK_STATE_ENABLED } from "./item-state";

const item = { id: "item-1", status: "active" as const };
const scan = [{ itemId: "item-1" }];
const report = [{ itemId: "item-1", latestMessage: "발견 장소를 전달합니다." }];

describe("getItemState", () => {
  it("prioritizes returned/completed over a finder report", () => {
    expect(getItemState({ ...item, status: "recovered" }, scan, report)).toBe("completed");
  });
  it("prioritizes lost over a finder report", () => {
    expect(getItemState({ ...item, status: "lost" }, scan, report)).toBe("lost");
  });
  it("shows reported only after a conversation contains a message", () => {
    expect(getItemState(item, [], report)).toBe("reported");
  });
  it("does not treat a page-view scan alone as a report", () => {
    expect(getItemState(item, scan, [])).toBe("normal");
  });
  it("keeps sticker-link state disabled until an authoritative source is verified", () => {
    expect(STICKER_LINK_STATE_ENABLED).toBe(false);
    expect(getItemState({ ...item, stickerLinked: false }, [], [])).toBe("normal");
  });
  it("prioritizes a finder report over sticker-link-needed when explicitly enabled", () => {
    expect(getItemState({ ...item, stickerLinked: false }, [], report, { enableStickerLinkState: true })).toBe("reported");
  });
  it("shows sticker-link-needed only when explicitly enabled and source says unlinked", () => {
    expect(getItemState({ ...item, stickerLinked: false }, [], [], { enableStickerLinkState: true })).toBe("sticker-link-needed");
  });
  it("does not infer sticker linkage when the source is unknown", () => {
    expect(getItemState(item, [], [], { enableStickerLinkState: true })).toBe("normal");
  });
});
