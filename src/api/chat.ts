import { apiRequest } from "./client";

// All chat endpoints need a signed-in, verified user.

export interface ChatUser {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  isDeactivated?: boolean;
}

export interface Participant {
  id: string;
  userId: string;
  lastReadAt: string | null;
  user: ChatUser;
}

export type MessageType = "TEXT" | "IMAGE" | "FILE" | "SYSTEM";

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  messageType: MessageType;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
  sender: Omit<ChatUser, "isDeactivated">;
  /** One reaction per person per message. */
  reactions?: Reaction[];
  /** The message this one replies to (content cut to 200 characters). */
  replyTo?: ReplyPreview | null;
}

export type ReplyPreview = {
  id: string;
  senderId: string;
  content: string;
  messageType: string;
  fileUrl?: string | null;
  fileName?: string | null;
  senderFirstName: string;
  senderLastName: string;
};

/** Longer emoji list behind the "+" in the reaction bar. */
export const EXTENDED_EMOJIS: Record<string, string[]> = {
  Smileys: ["😀", "😁", "😅", "🥲", "😊", "😇", "🥰", "😘", "😜", "🤗", "🤔", "😴", "😎", "🤓", "🥳", "😭", "😤", "😡", "🤯", "🥶"],
  Gestures: ["👍", "👎", "👏", "🙌", "👋", "🤝", "💪", "👊", "✌️", "🤞", "🤟", "🤘", "👌", "🙏", "🫡", "🫶"],
  Hearts: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💔", "❣️", "💕", "💖", "💗", "💘", "💝"],
  Fun: ["🔥", "✨", "🎉", "🎊", "💯", "⭐", "🌟", "⚡", "💥", "🚀", "🎯", "🏆", "👀", "💀", "🤷", "🤦"],
};

/** One-line summary of a quoted message. */
export function replySummary(r: Pick<ReplyPreview, "content" | "messageType" | "fileName">): string {
  if (r.messageType === "IMAGE") return r.content || "📷 Photo";
  if (r.messageType === "FILE") return r.fileName || "📎 File";
  return r.content;
}

export type Reaction = { userId: string; emoji: string };

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

export async function setReaction(messageId: string, emoji: string, token: string): Promise<Reaction[]> {
  const res = await apiRequest<Envelope<{ reactions: Reaction[] }>>(
    `/api/chat/messages/${encodeURIComponent(messageId)}/reaction`,
    { method: "PUT", body: { emoji }, token }
  );
  return res.data.reactions;
}

export async function clearReaction(messageId: string, token: string): Promise<Reaction[]> {
  const res = await apiRequest<Envelope<{ reactions: Reaction[] }>>(
    `/api/chat/messages/${encodeURIComponent(messageId)}/reaction`,
    { method: "DELETE", token }
  );
  return res.data.reactions;
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  messages: Message[];
  lastMessage?: Message;
  unreadCount?: number;
}

type Envelope<T> = { success: boolean; data: T };

export async function getConversations(token: string): Promise<Conversation[]> {
  const res = await apiRequest<Envelope<Conversation[]>>("/api/chat/conversations", { token });
  return res.data ?? [];
}

/** Opens the existing conversation with this person, or starts one. */
export async function findOrCreateConversation(
  participantId: string,
  token: string
): Promise<Conversation> {
  const res = await apiRequest<Envelope<Conversation>>("/api/chat/conversations", {
    method: "POST",
    body: { participantId },
    token,
  });
  return res.data;
}

export async function getConversation(id: string, token: string): Promise<Conversation> {
  const res = await apiRequest<Envelope<Conversation>>(
    `/api/chat/conversations/${encodeURIComponent(id)}`,
    { token }
  );
  return res.data;
}

/** Messages oldest first. `before` is a createdAt timestamp, for loading older ones. */
export async function getMessages(
  conversationId: string,
  token: string,
  options: { limit?: number; before?: string } = {}
): Promise<Message[]> {
  const params: string[] = [];
  if (options.limit) params.push(`limit=${options.limit}`);
  if (options.before) params.push(`before=${encodeURIComponent(options.before)}`);
  const res = await apiRequest<Envelope<Message[]>>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages${
      params.length ? `?${params.join("&")}` : ""
    }`,
    { token }
  );
  return res.data ?? [];
}

export async function sendMessage(
  conversationId: string,
  content: string,
  token: string,
  file?: { fileUrl: string; fileName: string; fileSize: number; messageType: "IMAGE" | "FILE" },
  replyToId?: string
): Promise<Message> {
  const res = await apiRequest<Envelope<Message>>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body: {
        content,
        messageType: file?.messageType ?? "TEXT",
        fileUrl: file?.fileUrl,
        fileName: file?.fileName,
        fileSize: file?.fileSize,
        ...(replyToId ? { replyToId } : {}),
      },
      token,
    }
  );
  return res.data;
}

export async function markAsRead(conversationId: string, token: string): Promise<void> {
  await apiRequest(`/api/chat/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: "POST",
    body: {},
    token,
  });
}

/** The other person in a one-to-one conversation. */
export function otherPerson(conv: Conversation, myId?: string) {
  const p = conv.participants.find((x) => x.userId !== myId) ?? conv.participants[0];
  const deactivated = !!p?.user.isDeactivated;
  return {
    id: p?.userId ?? "",
    name: deactivated
      ? "Deactivated User"
      : `${p?.user.firstName ?? ""} ${p?.user.lastName ?? ""}`.trim() || "UniSova user",
    firstName: deactivated ? "Deactivated" : p?.user.firstName ?? "",
    avatarUrl: deactivated ? null : p?.user.avatarUrl ?? null,
    deactivated,
    lastReadAt: p?.lastReadAt ?? null,
  };
}

/** "9:41 AM" today, "Mon" this week, otherwise "Nov 3". */
export function chatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  const days = (now.getTime() - d.getTime()) / 86400000;
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function messagePreview(m?: Message): string {
  if (!m) return "No messages yet";
  if (m.messageType === "IMAGE") return m.content || "Photo";
  if (m.messageType === "FILE") return m.content || m.fileName || "File";
  return m.content;
}
