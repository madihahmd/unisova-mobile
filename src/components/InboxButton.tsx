import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getConversations } from "@/api/chat";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

const POLL_MS = 30_000;

/** Chat icon with an unread count, shown at the top of the tabs. */
export function InboxButton({ color = colors.text }: { color?: string }) {
  const { token } = useAuth();
  const [unread, setUnread] = useState(0);

  const check = useCallback(() => {
    if (!token) return;
    getConversations(token)
      .then((list) => setUnread(list.reduce((n, c) => n + (c.unreadCount ?? 0), 0)))
      .catch(() => {});
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      check();
      const t = setInterval(check, POLL_MS);
      return () => clearInterval(t);
    }, [check])
  );

  return (
    <Pressable
      onPress={() => router.push("/messages")}
      hitSlop={10}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Messages, ${unread} unread` : "Messages"}
    >
      <Ionicons name="chatbubble-ellipses-outline" size={24} color={color} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Opens (or starts) a chat with someone, with an optional first message typed in. */
export function openChat(userId: string, draft?: string) {
  router.push({ pathname: "/messages/start", params: { userId, ...(draft ? { message: draft } : {}) } });
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 16 },
  badge: {
    position: "absolute",
    top: -4,
    right: 8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
});
