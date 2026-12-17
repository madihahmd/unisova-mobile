import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  chatTime,
  type Conversation,
  getConversations,
  messagePreview,
  otherPerson,
} from "@/api/chat";
import { Avatar } from "@/components/Avatar";
import { Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

const POLL_MS = 10_000;

export default function InboxScreen() {
  const { token, user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setConversations(await getConversations(token));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your messages.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Refresh whenever the screen is shown, and every few seconds while it is.
  useFocusEffect(
    useCallback(() => {
      load();
      timer.current = setInterval(load, POLL_MS);
      return () => {
        if (timer.current) clearInterval(timer.current);
      };
    }, [load])
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const other = otherPerson(c, user?.id);
      return (
        other.name.toLowerCase().includes(q) ||
        messagePreview(c.lastMessage).toLowerCase().includes(q)
      );
    });
  }, [conversations, query, user?.id]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "Messages" }} />
      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.search}>
              <Ionicons name="search" size={16} color={colors.placeholder} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search messages..."
                placeholderTextColor={colors.placeholder}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>
            <Message messages={error} />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={40} color={colors.placeholder} />
              <Text style={styles.emptyTitle}>{query ? "No matches" : "No messages yet"}</Text>
              <Text style={styles.emptyText}>
                {query
                  ? `Nothing matches "${query}".`
                  : "Message a seller, landlord or service provider and your conversations will show up here."}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const other = otherPerson(item, user?.id);
          const unread = item.unreadCount ?? 0;
          const last = item.lastMessage;
          const mine = last?.senderId === user?.id;
          return (
            <Pressable
              onPress={() => router.push({ pathname: "/messages/[id]", params: { id: item.id } })}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}
              accessibilityRole="button"
              accessibilityLabel={`Conversation with ${other.name}${unread ? `, ${unread} unread` : ""}`}
            >
              <Avatar url={other.avatarUrl} name={other.firstName} muted={other.deactivated} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.rowTop}>
                  <Text
                    style={[styles.name, other.deactivated && { color: colors.muted }, unread > 0 && { fontWeight: "700" }]}
                    numberOfLines={1}
                  >
                    {other.name}
                  </Text>
                  {last ? <Text style={styles.time}>{chatTime(last.createdAt)}</Text> : null}
                </View>
                <View style={styles.rowTop}>
                  <Text
                    style={[styles.preview, unread > 0 && { color: colors.text, fontWeight: "600" }]}
                    numberOfLines={1}
                  >
                    {mine ? "You: " : ""}
                    {messagePreview(last)}
                  </Text>
                  {unread > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  header: { padding: 16, paddingBottom: 8 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, height: "100%" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  name: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  time: { fontSize: 12, color: colors.muted },
  preview: { flex: 1, fontSize: 14, color: colors.muted, marginTop: 3 },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  empty: { alignItems: "center", paddingTop: 60, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
});
