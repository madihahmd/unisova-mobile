import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { findOrCreateConversation } from "@/api/chat";
import { Button } from "@/components/ui";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Finds or creates the conversation, then swaps itself for the chat with
 * the draft message already typed in.
 */
export default function StartChatScreen() {
  const { userId, message } = useLocalSearchParams<{ userId: string; message?: string }>();
  const { token, user } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !userId) return;
    if (userId === user?.id) {
      setError("This is your own listing.");
      return;
    }
    findOrCreateConversation(userId, token)
      .then((conv) =>
        router.replace({
          pathname: "/messages/[id]",
          params: { id: conv.id, ...(message ? { draft: message } : {}) },
        })
      )
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't start the conversation."));
  }, [token, userId, message, user?.id]);

  return (
    <View style={styles.center}>
      {error ? (
        <>
          <Ionicons name="chatbubble-ellipses-outline" size={40} color={colors.placeholder} />
          <Text style={styles.text}>{error}</Text>
          <Button title="Go back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14, backgroundColor: colors.background },
  text: { fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 21 },
});
