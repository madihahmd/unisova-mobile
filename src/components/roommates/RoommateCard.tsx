import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { roommateLines, type UserListItem } from "@/api/roommates";
import { openChat } from "@/components/InboxButton";
import { SaveButton } from "@/components/SaveButton";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

export function RoommateCard({ person }: { person: UserListItem }) {
  const { user } = useAuth();
  const isOwnCard = user?.id === person.id;
  const { universityLine, flavorLine } = roommateLines(person);
  const name = `${person.firstName} ${person.lastName}`;
  const openProfile = () => router.push({ pathname: "/user/[id]", params: { id: person.id } });

  return (
    <Pressable onPress={openProfile} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      {!isOwnCard ? (
        <View style={styles.save}>
          <SaveButton id={person.id} type="roommate" variant="plain" size={18} />
        </View>
      ) : null}

      {person.avatarUrl ? (
        <Image source={{ uri: person.avatarUrl }} style={styles.photo} accessibilityLabel={name} />
      ) : (
        <View style={[styles.photo, styles.initials]}>
          <Text style={styles.initialsText}>
            {person.firstName?.charAt(0) ?? ""}
            {person.lastName?.charAt(0) ?? ""}
          </Text>
        </View>
      )}

      <View style={styles.nameRow}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Ionicons name="checkmark-circle" size={14} color="#3B82F6" />
      </View>

      {person.availableFrom ? (
        <Text style={styles.available}>
          Available{" "}
          {new Date(person.availableFrom).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </Text>
      ) : null}

      {universityLine ? (
        <Text style={styles.uni} numberOfLines={2}>
          {universityLine}
        </Text>
      ) : null}
      {flavorLine ? (
        <Text style={styles.flavor} numberOfLines={2}>
          {flavorLine}
        </Text>
      ) : null}
      {!universityLine && !flavorLine ? (
        <Text style={styles.flavor} numberOfLines={2}>
          Looking to connect with potential roommates.
        </Text>
      ) : null}

      <View style={{ flex: 1 }} />
      <View style={styles.actions}>
        <Pressable onPress={openProfile} style={[styles.action, styles.view]} accessibilityLabel="View profile">
          <Ionicons name="eye-outline" size={16} color={colors.text} />
          <Text style={styles.viewText}>View</Text>
        </Pressable>
        {!isOwnCard ? (
          <Pressable
            onPress={() => openChat(person.id)}
            style={[styles.action, styles.message]}
            accessibilityLabel="Message"
          >
            <Ionicons name="chatbubbles-outline" size={16} color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 12,
    alignItems: "center",
    minHeight: 250,
  },
  save: { position: "absolute", top: 8, right: 8, zIndex: 1 },
  photo: { width: 80, height: 80, borderRadius: 40, marginTop: 6, marginBottom: 10 },
  initials: { backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  initialsText: { fontSize: 24, fontWeight: "700", color: colors.primary },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  name: { fontSize: 15, fontWeight: "700", color: colors.text, flexShrink: 1 },
  available: { fontSize: 11, fontWeight: "600", color: colors.success, marginTop: 4 },
  uni: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, textAlign: "center", marginTop: 6 },
  flavor: { fontSize: 12, color: colors.muted, textAlign: "center", marginTop: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12, alignSelf: "stretch" },
  action: {
    height: 36,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  view: { flex: 1, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  viewText: { fontSize: 13, fontWeight: "600", color: colors.text },
  message: { width: 44, backgroundColor: colors.primary },
});
