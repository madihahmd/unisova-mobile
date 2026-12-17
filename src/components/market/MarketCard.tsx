import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { MarketplaceItem } from "@/api/marketplace";
import { openChat } from "@/components/InboxButton";
import { SaveButton } from "@/components/SaveButton";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { sizedImage } from "@/utils/listingFormat";

function MarketCardBase({ item }: { item: MarketplaceItem }) {
  const { user } = useAuth();
  const photo = item.images?.[0];
  const price = `$${Number(item.price ?? 0).toLocaleString()}`;
  const badges = [item.condition, item.brand].filter((b): b is string => !!b);
  const sellerId = item.userId || item.user?.id;
  const open = () => router.push({ pathname: "/market/[id]", params: { id: item.id } });

  // Your own item goes to your Profile; otherwise open a chat with the seller
  // and a ready-made first message.
  const message = () => {
    if (!sellerId) return;
    if (sellerId === user?.id) {
      router.navigate("/profile");
      return;
    }
    const draft = `Hi, I'm interested in your listing "${item.title}" for ${price}. Is it still available?\n${WEB_URL}/marketplace/${item.id}`;
    openChat(sellerId, draft);
  };

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${price}`}
    >
      {photo ? (
        <Image source={{ uri: sizedImage(photo, 200) }} style={styles.photo} resizeMode="cover" />
      ) : (
        <View style={[styles.photo, styles.noPhoto]}>
          <Ionicons name="pricetag-outline" size={28} color={colors.placeholder} />
        </View>
      )}
      <SaveButton id={item.id} type="marketplace" size={18} />
      {item.sold ? (
        <View style={styles.sold}>
          <Text style={styles.soldText}>SOLD</Text>
        </View>
      ) : null}

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.price}>{price}</Text>
        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {badges.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badges}>
            {badges.map((b) => (
              <View key={b} style={styles.badge}>
                {b.toLowerCase().includes("mint") ? (
                  <Ionicons name="sparkles-outline" size={11} color={colors.textSecondary} />
                ) : b.toLowerCase().includes("good") ? (
                  <Ionicons name="checkmark-circle-outline" size={11} color={colors.textSecondary} />
                ) : null}
                <Text style={styles.badgeText}>{b}</Text>
              </View>
            ))}
          </ScrollView>
        ) : null}

        <View style={{ flex: 1 }} />
        <View style={styles.actions}>
          <Pressable onPress={open} style={[styles.action, styles.view]} accessibilityRole="button">
            <Text style={styles.viewText}>View</Text>
          </Pressable>
          {sellerId ? (
            <Pressable
              onPress={message}
              style={[styles.action, styles.message]}
              accessibilityRole="button"
              accessibilityLabel="Message seller"
            >
              <Ionicons name="chatbubble-outline" size={14} color="#FFFFFF" />
              <Text style={styles.messageText}>Msg</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export const MarketCard = memo(MarketCardBase);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.divider,
  },
  photo: { width: "100%", aspectRatio: 1, backgroundColor: "#E5E7EB" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  sold: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.text,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  soldText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  body: { flex: 1, padding: 10, gap: 3 },
  title: { fontSize: 14, fontWeight: "600", color: colors.text, lineHeight: 19 },
  price: { fontSize: 16, fontWeight: "800", color: colors.text },
  description: { fontSize: 12, color: colors.muted, lineHeight: 16 },
  badges: { gap: 6, paddingVertical: 4 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: "#F3F4F6",
  },
  badgeText: { fontSize: 11, color: colors.textSecondary },
  actions: { flexDirection: "row", gap: 6, marginTop: 6 },
  action: {
    height: 32,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  view: { flex: 1, borderWidth: 1, borderColor: colors.border },
  viewText: { fontSize: 13, fontWeight: "600", color: colors.text },
  message: { flex: 1, backgroundColor: colors.primary },
  messageText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
});
