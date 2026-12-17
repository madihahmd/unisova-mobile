import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  clearReaction,
  type Conversation,
  EXTENDED_EMOJIS,
  getConversation,
  getMessages,
  markAsRead,
  type Message,
  otherPerson,
  QUICK_REACTIONS,
  type Reaction,
  replySummary,
  sendMessage,
  setReaction,
} from "@/api/chat";
import { Avatar } from "@/components/Avatar";
import { ReportSheet } from "@/components/ReportSheet";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { uploadImage } from "@/utils/upload";

// New messages are fetched every few seconds while the chat is open.

const POLL_MS = 4000;
const PAGE = 50;

type Pending = Message & { pending?: boolean; failed?: boolean };

export default function ChatScreen() {
  const { id, draft } = useLocalSearchParams<{ id: string; draft?: string }>();
  const { token, user } = useAuth();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState(draft ?? "");
  const [sending, setSending] = useState(false);
  const lastSeenId = useRef<string | null>(null);
  const [picking, setPicking] = useState<Pending | null>(null);
  const [moreEmoji, setMoreEmoji] = useState(false);
  const [emojiTab, setEmojiTab] = useState<string>("Smileys");
  const [replyTarget, setReplyTarget] = useState<Pending | null>(null);
  const listRef = useRef<FlatList<Pending>>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const other = conversation ? otherPerson(conversation, user?.id) : null;

  // Merge the latest page into what we have, keeping older pages and
  // messages still being sent.
  const mergeLatest = useCallback((latest: Message[]) => {
    setMessages((prev) => {
      const byId = new Map(prev.filter((m) => !m.pending && !m.failed).map((m) => [m.id, m]));
      latest.forEach((m) => byId.set(m.id, m));
      const local = prev.filter((m) => m.pending || m.failed);
      return [...byId.values(), ...local].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!token || !id) return;
    try {
      const latest = await getMessages(id, token, { limit: PAGE });
      mergeLatest(latest);
      const newest = latest[latest.length - 1];
      if (newest && newest.id !== lastSeenId.current) {
        lastSeenId.current = newest.id;
        if (newest.senderId !== user?.id) markAsRead(id, token).catch(() => {});
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load messages.");
    }
  }, [id, token, user?.id, mergeLatest]);

  useEffect(() => {
    if (!token || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const [conv, latest] = await Promise.all([
          getConversation(id, token),
          getMessages(id, token, { limit: PAGE }),
        ]);
        if (cancelled) return;
        setConversation(conv);
        setMessages(latest);
        setHasOlder(latest.length >= PAGE);
        lastSeenId.current = latest[latest.length - 1]?.id ?? null;
        markAsRead(id, token).catch(() => {});
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't open this conversation.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  // Poll while the screen is visible.
  useFocusEffect(
    useCallback(() => {
      const t = setInterval(refresh, POLL_MS);
      return () => clearInterval(t);
    }, [refresh])
  );

  const loadOlder = async () => {
    if (!token || !id || loadingOlder || !hasOlder || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldest = messages.find((m) => !m.pending && !m.failed);
      const older = oldest ? await getMessages(id, token, { limit: PAGE, before: oldest.createdAt }) : [];
      setHasOlder(older.length >= PAGE);
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !ids.has(m.id)), ...prev];
      });
    } catch {
      // Leave it; the user can scroll again.
    } finally {
      setLoadingOlder(false);
    }
  };

  const deliver = async (
    content: string,
    file?: { fileUrl: string; fileName: string; fileSize: number; messageType: "IMAGE" | "FILE" },
    replyTo?: Pending["replyTo"]
  ) => {
    if (!token || !id || !user) return;
    const tempId = `temp-${Date.now()}`;
    const now = new Date().toISOString();
    const temp: Pending = {
      id: tempId,
      conversationId: id,
      senderId: user.id,
      content,
      messageType: file?.messageType ?? "TEXT",
      fileUrl: file?.fileUrl,
      fileName: file?.fileName,
      fileSize: file?.fileSize,
      createdAt: now,
      updatedAt: now,
      sender: { id: user.id, firstName: user.firstName, lastName: user.lastName, avatarUrl: user.avatarUrl ?? null },
      replyTo: replyTo ?? null,
      pending: true,
    };
    setMessages((prev) => [...prev, temp]);
    try {
      const saved = await sendMessage(id, content, token, file, replyTo?.id);
      setMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)));
      lastSeenId.current = saved.id;
    } catch (e) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      Alert.alert("Message not sent", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setText("");
    setSending(true);
    const quoted = takeReply();
    await deliver(content, undefined, quoted);
    setSending(false);
  };

  // The quote preview that goes with the next message, if replying.
  const takeReply = (): Pending["replyTo"] => {
    const r = replyTarget;
    setReplyTarget(null);
    if (!r) return null;
    return {
      id: r.id,
      senderId: r.senderId,
      content: r.content.slice(0, 200),
      messageType: r.messageType,
      fileUrl: r.fileUrl,
      fileName: r.fileName,
      senderFirstName: r.sender.firstName,
      senderLastName: r.sender.lastName,
    };
  };

  // Tapping a quote jumps to the original message if it's loaded.
  const scrollToMessage = (messageId: string) => {
    const index = [...messages].reverse().findIndex((m) => m.id === messageId);
    if (index >= 0) listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
  };

  const sendPhoto = async () => {
    if (!token || sending) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setSending(true);
    try {
      const url = await uploadImage({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }, "chat_image", token);
      const caption = text.trim();
      setText("");
      await deliver(
        caption,
        {
          fileUrl: url,
          fileName: a.fileName ?? "photo.jpg",
          fileSize: a.fileSize ?? 0,
          messageType: "IMAGE",
        },
        takeReply()
      );
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Couldn't send the photo.");
    } finally {
      setSending(false);
    }
  };

  // The backend's chat_file type takes PDFs and images, up to 20MB.
  const sendDocument = async () => {
    if (!token || sending) return;
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*"],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const f = res.assets[0];
    if (f.size && f.size > 20 * 1024 * 1024) {
      Alert.alert("File too large", "Files must be under 20MB.");
      return;
    }
    const isImage = (f.mimeType ?? "").startsWith("image/");
    setSending(true);
    try {
      const url = await uploadImage(
        { uri: f.uri, mimeType: f.mimeType, fileName: f.name },
        isImage ? "chat_image" : "chat_file",
        token
      );
      const caption = text.trim();
      setText("");
      await deliver(
        // A file with no caption is sent with its name as the text.
        caption || (isImage ? "" : f.name),
        { fileUrl: url, fileName: f.name, fileSize: f.size ?? 0, messageType: isImage ? "IMAGE" : "FILE" },
        takeReply()
      );
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Failed to upload file. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const attach = () =>
    Alert.alert("Send", undefined, [
      { text: "Photo", onPress: sendPhoto },
      { text: "Document (PDF)", onPress: sendDocument },
      { text: "Cancel", style: "cancel" },
    ]);

  const retry = (m: Pending) => {
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    deliver(
      m.content,
      m.fileUrl
        ? { fileUrl: m.fileUrl, fileName: m.fileName ?? "", fileSize: m.fileSize ?? 0, messageType: m.messageType as "IMAGE" | "FILE" }
        : undefined,
      m.replyTo
    );
  };

  // Reactions: update right away, then keep what the server says.
  const applyReactions = (messageId: string, reactions: Reaction[]) =>
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions } : m)));

  const react = async (m: Pending, emoji: string) => {
    if (!token || !user) return;
    const mineNow = (m.reactions ?? []).find((r) => r.userId === user.id)?.emoji;
    const others = (m.reactions ?? []).filter((r) => r.userId !== user.id);
    const clearing = mineNow === emoji;
    applyReactions(m.id, clearing ? others : [...others, { userId: user.id, emoji }]);
    try {
      applyReactions(m.id, clearing ? await clearReaction(m.id, token) : await setReaction(m.id, emoji, token));
    } catch {
      applyReactions(m.id, m.reactions ?? []);
    }
  };

  const closePicker = () => {
    setPicking(null);
    setMoreEmoji(false);
  };
  const pickEmoji = (e: string) => {
    if (picking) react(picking, e);
    closePicker();
  };

  // Newest at the bottom: an inverted list shows data from the end.
  const reversed = [...messages].reverse();

  return (
    <SafeAreaView style={styles.screen} edges={["bottom", "left", "right"]}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            other ? (
              <Pressable
                onPress={() =>
                  !other.deactivated &&
                  router.push({ pathname: "/user/[id]", params: { id: other.id } })
                }
                style={styles.headerTitle}
                accessibilityRole="button"
                accessibilityLabel={`View ${other.name}'s profile`}
              >
                <Avatar url={other.avatarUrl} name={other.firstName} size={30} muted={other.deactivated} />
                <Text style={styles.headerName} numberOfLines={1}>
                  {other.name}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.headerName}>Messages</Text>
            ),
          headerRight: () =>
            other && !other.deactivated ? (
              <Pressable onPress={() => setReportOpen(true)} hitSlop={10} accessibilityLabel="Report user">
                <Ionicons name="flag-outline" size={20} color={colors.muted} />
              </Pressable>
            ) : null,
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : error && messages.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="alert-circle-outline" size={36} color={colors.placeholder} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            inverted
            data={reversed}
            // Rows have different heights; if the target isn't measured yet,
            // scroll near it and try once more.
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: true });
              setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 }), 250);
            }}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 12 }}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            keyboardDismissMode="interactive"
            ListFooterComponent={
              loadingOlder ? <ActivityIndicator style={{ marginVertical: 12 }} color={colors.primary} /> : null
            }
            ListEmptyComponent={
              <View style={[styles.center, { transform: [{ scaleY: -1 }] }]}>
                <Text style={styles.muted}>Say hi to start the conversation.</Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const mine = item.senderId === user?.id;
              // reversed: index - 1 is the next (newer) message.
              const newer = reversed[index - 1];
              const showTime =
                !newer ||
                newer.senderId !== item.senderId ||
                new Date(newer.createdAt).getTime() - new Date(item.createdAt).getTime() > 5 * 60 * 1000;
              return (
                <Bubble
                  message={item}
                  mine={mine}
                  showTime={showTime}
                  myId={user?.id}
                  onRetry={() => retry(item)}
                  onLongPress={() => !item.pending && !item.failed && item.messageType !== "SYSTEM" && setPicking(item)}
                  onReactionPress={(emoji) => react(item, emoji)}
                  onQuotePress={scrollToMessage}
                />
              );
            }}
          />
        )}

        {other?.deactivated ? (
          <View style={styles.disabledBar}>
            <Text style={styles.muted}>This user has deactivated their account.</Text>
          </View>
        ) : (
          <View>
          {replyTarget ? (
            <View style={styles.replyStrip}>
              <View style={styles.replyBar} />
              <View style={{ flex: 1 }}>
                <Text style={styles.replyWho}>
                  Replying to {replyTarget.senderId === user?.id ? "yourself" : replyTarget.sender.firstName}
                </Text>
                <Text style={styles.replyText} numberOfLines={1}>
                  {replySummary(replyTarget)}
                </Text>
              </View>
              <Pressable onPress={() => setReplyTarget(null)} hitSlop={10} accessibilityLabel="Cancel reply">
                <Ionicons name="close" size={20} color={colors.muted} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.composer}>
            <Pressable onPress={attach} hitSlop={8} disabled={sending} accessibilityLabel="Attach a photo or file">
              <Ionicons name="attach-outline" size={26} color={colors.primary} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Type a message..."
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              multiline
              maxLength={2000}
            />
            <Pressable
              onPress={send}
              disabled={!text.trim() || sending}
              style={[styles.sendButton, (!text.trim() || sending) && { opacity: 0.4 }]}
              accessibilityLabel="Send"
            >
              {sending ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
              )}
            </Pressable>
          </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <Modal visible={!!picking} transparent animationType="fade" onRequestClose={closePicker}>
        <Pressable style={styles.pickerBackdrop} onPress={closePicker}>
          <Pressable style={styles.pickerCard} onPress={() => {}}>
            <View style={styles.picker}>
              {QUICK_REACTIONS.map((e) => {
                const active = (picking?.reactions ?? []).some((r) => r.userId === user?.id && r.emoji === e);
                return (
                  <Pressable
                    key={e}
                    onPress={() => pickEmoji(e)}
                    style={[styles.pickerItem, active && styles.pickerActive]}
                    accessibilityLabel={`React ${e}`}
                  >
                    <Text style={styles.pickerEmoji}>{e}</Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setMoreEmoji((v) => !v)}
                style={[styles.pickerItem, moreEmoji && styles.pickerActive]}
                accessibilityLabel="More reactions"
              >
                <Ionicons name={moreEmoji ? "chevron-up" : "add"} size={22} color={colors.muted} />
              </Pressable>
            </View>

            {moreEmoji ? (
              <View style={styles.more}>
                <View style={styles.moreTabs}>
                  {Object.keys(EXTENDED_EMOJIS).map((cat) => (
                    <Pressable key={cat} onPress={() => setEmojiTab(cat)} style={[styles.moreTab, emojiTab === cat && styles.moreTabOn]}>
                      <Text style={[styles.moreTabText, emojiTab === cat && { color: colors.primary }]}>{cat}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.moreGrid}>
                  {EXTENDED_EMOJIS[emojiTab].map((e) => (
                    <Pressable key={e} onPress={() => pickEmoji(e)} style={styles.moreItem} accessibilityLabel={`React ${e}`}>
                      <Text style={styles.pickerEmoji}>{e}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.actionsList}>
              <Pressable
                style={styles.actionRow}
                onPress={() => {
                  setReplyTarget(picking);
                  closePicker();
                }}
              >
                <Ionicons name="arrow-undo-outline" size={18} color={colors.text} />
                <Text style={styles.actionText}>Reply</Text>
              </Pressable>
              {picking && picking.senderId !== user?.id ? (
                <Pressable
                  style={styles.actionRow}
                  onPress={() => {
                    closePicker();
                    setReportOpen(true);
                  }}
                >
                  <Ionicons name="flag-outline" size={18} color={colors.error} />
                  <Text style={[styles.actionText, { color: colors.error }]}>Report user</Text>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {other ? (
        <ReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={other.id}
          userName={other.name}
          contextType="CHAT"
          contextId={id}
          conversationId={id}
          webPath="/messages"
        />
      ) : null}
    </SafeAreaView>
  );
}

function Bubble({
  message,
  mine,
  showTime,
  myId,
  onRetry,
  onLongPress,
  onReactionPress,
  onQuotePress,
}: {
  message: Pending;
  mine: boolean;
  showTime: boolean;
  myId?: string;
  onRetry: () => void;
  onLongPress: () => void;
  onReactionPress: (emoji: string) => void;
  onQuotePress: (messageId: string) => void;
}) {
  if (message.messageType === "SYSTEM") {
    return <Text style={styles.system}>{message.content}</Text>;
  }

  const time = new Date(message.createdAt).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
      <Pressable
        onLongPress={onLongPress}
        delayLongPress={300}
        style={[
          styles.bubble,
          mine ? styles.bubbleMine : styles.bubbleTheirs,
          message.messageType === "IMAGE" && styles.bubbleImage,
          message.pending && { opacity: 0.6 },
        ]}
      >
        {message.replyTo ? (
          <Pressable
            onPress={() => onQuotePress(message.replyTo!.id)}
            style={[styles.quote, mine ? styles.quoteMine : styles.quoteTheirs, message.messageType === "IMAGE" && { margin: 6 }]}
            accessibilityLabel="Go to quoted message"
          >
            <Text style={[styles.quoteWho, mine && { color: "#FFFFFF" }]} numberOfLines={1}>
              {message.replyTo.senderId === myId ? "You" : message.replyTo.senderFirstName}
            </Text>
            <Text style={[styles.quoteText, mine && { color: "rgba(255,255,255,0.85)" }]} numberOfLines={2}>
              {replySummary(message.replyTo)}
            </Text>
          </Pressable>
        ) : null}
        {message.messageType === "IMAGE" && message.fileUrl ? (
          <Pressable onPress={() => Linking.openURL(message.fileUrl!)} accessibilityLabel="Open photo">
            <Image source={{ uri: message.fileUrl }} style={styles.photo} resizeMode="cover" />
          </Pressable>
        ) : null}
        {message.messageType === "FILE" && message.fileUrl ? (
          <Pressable onPress={() => Linking.openURL(message.fileUrl!)} style={styles.file}>
            <Ionicons name="document-outline" size={20} color={mine ? "#FFFFFF" : colors.primary} />
            <Text style={[styles.fileName, mine && { color: "#FFFFFF" }]} numberOfLines={1}>
              {message.fileName || "File"}
            </Text>
          </Pressable>
        ) : null}
        {message.content ? (
          <Text
            style={[
              styles.text,
              mine && { color: "#FFFFFF" },
              message.messageType === "IMAGE" && { paddingHorizontal: 10, paddingBottom: 6 },
            ]}
          >
            {message.content}
          </Text>
        ) : null}
      </Pressable>
      {message.reactions?.length ? (
        <View style={[styles.reactions, mine ? { justifyContent: "flex-end" } : null]}>
          {Object.entries(
            message.reactions.reduce<Record<string, { n: number; mine: boolean }>>((acc, r) => {
              const cur = acc[r.emoji] ?? { n: 0, mine: false };
              acc[r.emoji] = { n: cur.n + 1, mine: cur.mine || r.userId === myId };
              return acc;
            }, {})
          ).map(([emoji, { n, mine: byMe }]) => (
            <Pressable
              key={emoji}
              onPress={() => onReactionPress(emoji)}
              style={[styles.reactionChip, byMe && styles.reactionMine]}
              accessibilityLabel={`${emoji} ${n}`}
            >
              <Text style={styles.reactionText}>
                {emoji}
                {n > 1 ? ` ${n}` : ""}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {message.failed ? (
        <Pressable onPress={onRetry} hitSlop={8}>
          <Text style={styles.failed}>Not sent · Tap to retry</Text>
        </Pressable>
      ) : showTime ? (
        <Text style={styles.time}>{message.pending ? "Sending…" : time}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  errorText: { color: colors.muted, textAlign: "center" },
  muted: { color: colors.muted, fontSize: 14, textAlign: "center" },
  headerTitle: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 240 },
  headerName: { fontSize: 16, fontWeight: "700", color: colors.text, flexShrink: 1 },

  bubbleRow: { marginVertical: 2, maxWidth: "80%" },
  left: { alignSelf: "flex-start", alignItems: "flex-start" },
  right: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, overflow: "hidden" },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: "#F1F3F7", borderBottomLeftRadius: 6 },
  bubbleImage: { paddingHorizontal: 0, paddingVertical: 0 },
  photo: { width: 220, height: 220 },
  file: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 220 },
  fileName: { fontSize: 14, fontWeight: "600", color: colors.primary, flexShrink: 1 },
  text: { fontSize: 15, lineHeight: 21, color: colors.text },
  time: { fontSize: 11, color: colors.placeholder, marginTop: 3, marginBottom: 6, marginHorizontal: 4 },
  failed: { fontSize: 11, color: colors.error, marginTop: 3, marginBottom: 6 },
  reactions: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: -6, marginHorizontal: 6 },
  reactionChip: {
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  reactionMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  reactionText: { fontSize: 13, color: colors.text },
  pickerCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 8, maxWidth: 360, width: "90%" },
  more: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider, marginTop: 6, paddingTop: 6 },
  moreTabs: { flexDirection: "row", gap: 4, marginBottom: 6 },
  moreTab: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  moreTabOn: { backgroundColor: colors.primarySoft },
  moreTabText: { fontSize: 12, fontWeight: "600", color: colors.muted },
  moreGrid: { flexDirection: "row", flexWrap: "wrap" },
  moreItem: { width: "12.5%", aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  actionsList: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider, marginTop: 6 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 10 },
  actionText: { fontSize: 15, color: colors.text },
  replyStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  replyBar: { width: 3, alignSelf: "stretch", borderRadius: 2, backgroundColor: colors.primary },
  replyWho: { fontSize: 12, fontWeight: "700", color: colors.primary },
  replyText: { fontSize: 13, color: colors.muted, marginTop: 1 },
  quote: { borderLeftWidth: 3, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 4 },
  quoteMine: { borderLeftColor: "rgba(255,255,255,0.7)", backgroundColor: "rgba(255,255,255,0.15)" },
  quoteTheirs: { borderLeftColor: colors.primary, backgroundColor: colors.primarySoft },
  quoteWho: { fontSize: 12, fontWeight: "700", color: colors.primary },
  quoteText: { fontSize: 13, color: colors.textSecondary },
  pickerBackdrop: { flex: 1, backgroundColor: "rgba(1,12,43,0.25)", alignItems: "center", justifyContent: "center" },
  picker: { flexDirection: "row", gap: 4, backgroundColor: colors.card, borderRadius: radius.pill, padding: 8 },
  pickerItem: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  pickerActive: { backgroundColor: colors.primarySoft },
  pickerEmoji: { fontSize: 26 },
  system: { alignSelf: "center", fontSize: 12, color: colors.muted, marginVertical: 8, textAlign: "center" },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    color: colors.text,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBar: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
