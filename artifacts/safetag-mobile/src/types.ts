export type ItemStatus = "active" | "lost" | "recovered" | "inactive" | string;
export interface OwnerItem {
  id: string;
  name: string;
  description: string;
  category: string;
  status: ItemStatus;
  imageUrl: string | null;
  qrActive: boolean;
  createdAt: string;
}
export interface OwnerConversation {
  conversationId: string;
  itemId: string;
  itemName: string;
  latestMessage: string;
  latestSenderType: "finder" | "owner";
  latestMessageAt: string;
  unreadCount: number;
}
export interface OwnerMessage {
  id: string;
  senderType: "finder" | "owner";
  message: string;
  createdAt: string;
  readAt: string | null;
}
export interface OwnerNotification {
  id: string;
  item_id: string | null;
  type: string;
  title: string;
  body: string | null;
  read: boolean;
  created_at: string;
}
