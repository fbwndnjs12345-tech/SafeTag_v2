import type { Item, MessageConversation } from "../types";

export type ItemState = "completed" | "lost" | "reported" | "sticker-link-needed" | "normal";
export type ItemStateInput = Pick<Item, "id" | "status"> & {
  /**
   * Only set when a trusted data source explicitly confirms physical sticker
   * activation. Do not infer this from qrActive or the existence of qrToken.
   */
  stickerLinked?: boolean;
};
export type ItemStateScan = { itemId: string };
export type ItemStateConversation = Pick<MessageConversation, "itemId" | "latestMessage">;

/**
 * Derives one display state in the product-defined priority order.
 * Scan rows are page visits and do not count as finder reports. A report is
 * present only after a conversation contains a non-empty message.
 */
export function getItemState(
  item: ItemStateInput,
  scans: readonly ItemStateScan[],
  conversations: readonly ItemStateConversation[],
): ItemState {
  // Deliberately inspect neither scan count nor scan recency: a page view alone
  // must not create a report state or owner notification.
  void scans;

  if (item.status === "recovered") return "completed";
  if (item.status === "lost") return "lost";

  const hasFinderReport = conversations.some(
    (conversation) => conversation.itemId === item.id && conversation.latestMessage.trim().length > 0,
  );
  if (hasFinderReport) return "reported";

  if (item.stickerLinked === false) return "sticker-link-needed";
  return "normal";
}
