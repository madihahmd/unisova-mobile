import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import {
  audienceLabel,
  budgetText,
  formatShortDate,
  getCategoryLabel,
  priceText,
  providerByline,
  type Service,
  type ServiceCategory,
} from "@/api/services";
import { colors, radius } from "@/constants/theme";

export const CATEGORY_ICONS: Record<ServiceCategory, React.ComponentProps<typeof Ionicons>["name"]> = {
  TUTORING_COACHING: "school-outline",
  CREATIVE_PROFESSIONAL: "briefcase-outline",
  COMMUNITY_EVERYDAY: "heart-outline",
};

/** One card for both offers and requests. */
export function ServiceCard({ service }: { service: Service }) {
  const isRequest = service.type === "REQUEST";
  const icon = CATEGORY_ICONS[service.category] ?? "star-outline";
  const neededBy = isRequest && service.neededBy ? formatShortDate(service.neededBy) : null;
  const audience = audienceLabel(service);
  // Offers show their thumbnail first; requests show the poster.
  const imageUrl = (!isRequest && service.thumbnailUrl) || service.user?.avatarUrl || null;

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/services/[id]", params: { id: service.id } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={`${service.title}, ${isRequest ? budgetText(service) : priceText(service)}`}
    >
      <View style={styles.top}>
        <View style={styles.thumb}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.thumbImage} />
          ) : service.user?.firstName ? (
            <View style={[styles.thumbImage, styles.initialBox]}>
              <Text style={styles.initial}>{service.user.firstName.charAt(0)}</Text>
            </View>
          ) : (
            <Ionicons name={icon} size={24} color={colors.placeholder} />
          )}
        </View>

        <View style={styles.info}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {service.title}
            </Text>
            {isRequest ? (
              <View style={styles.budget}>
                <Ionicons name="cash-outline" size={14} color={colors.primary} />
                <Text style={styles.budgetText}>{budgetText(service)}</Text>
              </View>
            ) : (
              <Text style={styles.price}>{priceText(service)}</Text>
            )}
          </View>
          <Text style={styles.byline} numberOfLines={1}>
            {isRequest ? requestByline(service) : providerByline(service.user)}
          </Text>
        </View>
      </View>

      <View style={styles.tags}>
        {/* Offers: category, subcategory, remote, in-person, school.
            Requests: category, needed-by, remote, in-person. */}
        <Tag text={getCategoryLabel(service.category)} />
        {!isRequest && service.subcategory ? <Tag text={service.subcategory} /> : null}
        {neededBy ? <Tag text={`By ${neededBy}`} icon="calendar-outline" tone="amber" /> : null}
        {service.isRemote ? <Tag text="Remote" icon="globe-outline" tone="green" /> : null}
        {service.isInPerson ? <Tag text="In-Person" icon="location-outline" tone="blue" /> : null}
        {!isRequest && audience ? <Tag text={audience} tone="indigo" /> : null}
      </View>

      {service.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {service.description}
        </Text>
      ) : null}
    </Pressable>
  );
}

// RequestCard shows just "Maya R. · Northeastern".
function requestByline(s: Service): string {
  const u = s.user;
  if (!u) return "";
  const name = `${u.firstName} ${u.lastName?.charAt(0) ?? ""}.`.trim();
  return u.university ? `${name} · ${u.university}` : name;
}

const TONES = {
  gray: { bg: "#F3F4F6", fg: "#4B5563" },
  green: { bg: "#ECFDF5", fg: "#059669" },
  blue: { bg: "#EFF6FF", fg: "#2563EB" },
  indigo: { bg: "#EEF2FF", fg: "#4F46E5" },
  amber: { bg: "#FFFBEB", fg: "#B45309" },
};

function Tag({
  text,
  icon,
  tone = "gray",
}: {
  text: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]}>
      {icon ? <Ionicons name={icon} size={10} color={t.fg} /> : null}
      <Text style={[styles.tagText, { color: t.fg }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  top: { flexDirection: "row", gap: 12 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  initialBox: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  initial: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
  info: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  title: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  price: { fontSize: 15, fontWeight: "700", color: colors.primary },
  budget: { flexDirection: "row", alignItems: "center", gap: 2 },
  budgetText: { fontSize: 13, fontWeight: "700", color: colors.primary },
  byline: { fontSize: 12, color: colors.muted, marginTop: 3 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    maxWidth: 200,
  },
  tagText: { fontSize: 11, fontWeight: "500" },
  description: { fontSize: 13, color: colors.muted, marginTop: 8, lineHeight: 18 },
});
