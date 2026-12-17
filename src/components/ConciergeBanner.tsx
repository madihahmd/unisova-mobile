import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/constants/theme";

/** "Let our team find it for you" card that opens the concierge form. */
export function ConciergeBanner({ kind }: { kind: "place" | "service" }) {
  const place = kind === "place";
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/concierge", params: { kind } })}
      style={styles.card}
      accessibilityRole="button"
    >
      <View style={styles.icon}>
        <Ionicons name={place ? "sparkles-outline" : "hand-left-outline"} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{place ? "Can't find the right place?" : "Need something done?"}</Text>
        <Text style={styles.text}>
          {place
            ? "Tell our team what you need. We'll send a shortlist within 24 hours. Free for students."
            : "Tell us what you need and we'll find a student who can help."}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginVertical: 16,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontWeight: "700", color: colors.text },
  text: { fontSize: 13, color: colors.textSecondary, marginTop: 2, lineHeight: 18 },
});
