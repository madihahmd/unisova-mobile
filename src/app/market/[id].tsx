import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  getMarketItemById,
  getSimilarMarketItems,
  postedAgo,
  type MarketplaceItem,
} from "@/api/marketplace";
import { BottomBar, DetailState, detailStyles as d, ImageCarousel, Notice, Section, Tag } from "@/components/listings/detail";
import { openChat } from "@/components/InboxButton";
import { MarketCard } from "@/components/market/MarketCard";
import { ReportSheet } from "@/components/ReportSheet";
import { SaveButton } from "@/components/SaveButton";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { toNumber } from "@/utils/listingFormat";

const SPEC_UNITS: Record<string, string> = {
  weight: "lbs",
  screenSize: '"',
  power: "W",
  voltage: "V",
  capacity: "L",
  storageCapacity: "GB",
  ram: "GB",
};
const DIMENSION_KEYS = new Set(["width", "height", "depth", "length"]);
type SpecValue = string | number | boolean | string[];

function specLabel(key: string): string {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
}
function specValue(key: string, value: SpecValue): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === "true") return "Yes";
  if (value === "false") return "No";
  const unit = SPEC_UNITS[key];
  if (unit && (typeof value === "number" || !isNaN(Number(value)))) return `${value}${unit}`;
  return String(value);
}
function dimensions(specs: Record<string, SpecValue>): string | null {
  const parts = [specs.width, specs.depth ?? specs.length, specs.height].filter(
    (v) => v !== undefined && v !== null && v !== ""
  );
  return parts.length ? parts.map((v) => `${v}"`).join(" × ") : null;
}

export default function MarketItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const [item, setItem] = useState<MarketplaceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [similar, setSimilar] = useState<MarketplaceItem[] | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getMarketItemById(id, token)
      .then((i) => !cancelled && setItem(i))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't load this item."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  useEffect(load, [load]);

  useEffect(() => {
    let cancelled = false;
    setSimilar(null);
    getSimilarMarketItems(id, 10, token)
      .then((items) => !cancelled && setSimilar(items))
      .catch(() => !cancelled && setSimilar([]));
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  if (!item) return <DetailState loading={loading} error={error} onRetry={load} />;

  const price = `$${Number(toNumber(item.price) ?? 0).toLocaleString()}`;
  const specs = (item.specifications ?? {}) as Record<string, SpecValue>;
  const specEntries = Object.entries(specs).filter(
    ([k, v]) => !DIMENSION_KEYS.has(k) && v !== "" && v !== null && v !== undefined
  );
  const dims = dimensions(specs);
  const unavailable = !!item.sold || item.isAvailable === false;
  const seller = item.user;
  const sellerId = seller?.id || item.userId;
  const isSeller = !!sellerId && sellerId === user?.id;
  const hasCoords = item.latitude != null && item.longitude != null;

  const contact = () => {
    if (!sellerId) return;
    openChat(
      sellerId,
      `Hi, I'm interested in your listing "${item.title}" for ${price}. Is it still available?\n${WEB_URL}/marketplace/${item.id}`
    );
  };

  return (
    <View style={d.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              {sellerId && !isSeller ? (
                <Pressable onPress={() => setReportOpen(true)} hitSlop={10} accessibilityLabel="Report this item">
                  <Ionicons name="flag-outline" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
              <SaveButton id={item.id} type="marketplace" variant="plain" size={24} />
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <ImageCarousel images={item.images ?? []} aspectRatio={1} />
        <View style={d.content}>
          {unavailable ? (
            <>
              <Notice text={item.unavailableReason || (item.sold ? "This item has been sold." : "This listing is no longer available.")} />
              <Text style={styles.muted}>Browse other items on the marketplace.</Text>
            </>
          ) : null}

          <Text style={d.title}>{item.title}</Text>
          <Text style={styles.posted}>
            Posted {postedAgo(item.createdAt)} • {(item.views ?? 0).toLocaleString()} views
          </Text>

          <View style={styles.chips}>
            <InfoChip label="Condition" value={item.condition} />
            {item.brand ? <InfoChip label="Brand" value={item.brand} /> : null}
            {item.itemType ? <InfoChip label="Type" value={item.itemType} /> : null}
            {dims ? <InfoChip label="Dimensions" value={dims} icon="resize-outline" /> : null}
            <View style={styles.chip}>
              <Ionicons name="car-outline" size={13} color={colors.textSecondary} />
              <Text style={styles.chipText}>{item.deliveryOnDemand ? "Delivery Available" : "Self Pickup Only"}</Text>
            </View>
          </View>

          <View style={styles.priceCard}>
            <Text style={styles.price}>{price}</Text>
            {item.acceptsOffers ? <Tag label="Open to offers" tone="blue" /> : null}
          </View>

          {item.description?.trim() ? (
            <Section title="Item Description">
              <Text style={d.body}>{item.description}</Text>
            </Section>
          ) : null}

          {specEntries.length ? (
            <Section title="Item Specifications">
              {specEntries.map(([k, v]) => (
                <View key={k} style={styles.specRow}>
                  <Text style={styles.specLabel}>{specLabel(k)}</Text>
                  <Text style={styles.specValue}>{specValue(k, v)}</Text>
                </View>
              ))}
            </Section>
          ) : null}

          {seller ? (
            <Section title="Seller">
              <Pressable
                onPress={() => router.push({ pathname: "/user/[id]", params: { id: seller.id } })}
                style={styles.sellerCard}
                accessibilityRole="link"
              >
                {seller.avatarUrl ? (
                  <Image source={{ uri: seller.avatarUrl }} style={styles.sellerAvatar} />
                ) : (
                  <View style={[styles.sellerAvatar, styles.sellerInitials]}>
                    <Text style={styles.sellerInitialsText}>
                      {`${seller.firstName?.[0] ?? ""}${seller.lastName?.[0] ?? ""}`.toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.sellerName}>
                    {seller.firstName} {seller.lastName}
                  </Text>
                  <Text style={styles.muted}>Seller</Text>
                  <Text style={styles.viewProfile}>View profile</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
              </Pressable>
            </Section>
          ) : null}

          <Section title="Location">
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={16} color={colors.primary} />
              <Text style={styles.locationText}>Pickup Location</Text>
            </View>
            {item.universities?.map((u) => (
              <View key={u} style={styles.locationRow}>
                <Ionicons name="school-outline" size={16} color={colors.primary} />
                <Text style={styles.locationText}>{u}</Text>
              </View>
            ))}
            {hasCoords ? (
              <Pressable
                onPress={() =>
                  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`)
                }
                style={styles.mapsButton}
                accessibilityRole="link"
              >
                <Ionicons name="location-outline" size={16} color={colors.primary} />
                <Text style={styles.mapsText}>Show on map</Text>
              </Pressable>
            ) : null}
          </Section>
        </View>

        {similar === null || similar.length > 0 ? (
          <View style={styles.similar}>
            <Text style={styles.similarTitle}>Similar Items</Text>
            {similar === null ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
                {similar.map((s) => (
                  <View key={s.id} style={{ width: 170 }}>
                    <MarketCard item={s} />
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        ) : null}
      </ScrollView>

      <BottomBar
        price={price}
        caption={unavailable ? item.unavailableReason || "No longer available" : item.acceptsOffers ? "Open to offers" : undefined}
        actionTitle={unavailable ? "Browse" : isSeller ? "Edit Listing" : "Message Seller"}
        onAction={
          unavailable
            ? () => router.navigate("/market")
            : isSeller
              ? () => router.push({ pathname: "/market/sell", params: { id: item.id } })
              : contact
        }
      />
      {sellerId && !isSeller ? (
        <ReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={sellerId}
          userName={seller?.firstName || "this seller"}
          contextType="MARKETPLACE"
          contextId={item.id}
          webPath={`/marketplace/${item.id}`}
        />
      ) : null}
    </View>
  );
}

function InfoChip({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
}) {
  const lower = value.toLowerCase();
  const autoIcon = icon ?? (lower.includes("mint") || lower.includes("new") ? "sparkles-outline" : lower.includes("good") ? "checkmark-circle-outline" : undefined);
  return (
    <View style={styles.chip}>
      {autoIcon ? <Ionicons name={autoIcon} size={13} color={colors.textSecondary} /> : null}
      <Text style={styles.chipText}>
        <Text style={styles.chipLabel}>{label}:</Text> {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 13, color: colors.muted },
  posted: { fontSize: 13, color: colors.muted, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: "#F3F4F6",
  },
  chipText: { fontSize: 12, color: colors.textSecondary },
  chipLabel: { fontWeight: "600", color: colors.text },
  priceCard: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  price: { fontSize: 28, fontWeight: "800", color: colors.text },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  specLabel: { fontSize: 13, color: colors.muted },
  specValue: { fontSize: 13, fontWeight: "600", color: colors.text, flexShrink: 1, textAlign: "right" },
  sellerCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  sellerAvatar: { width: 48, height: 48, borderRadius: 24 },
  sellerInitials: { backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  sellerInitialsText: { fontSize: 16, fontWeight: "700", color: colors.primary },
  sellerName: { fontSize: 15, fontWeight: "600", color: colors.text },
  viewProfile: { fontSize: 12, fontWeight: "600", color: colors.primary, marginTop: 2 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  locationText: { fontSize: 14, color: colors.text },
  mapsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapsText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  similar: { marginTop: 8 },
  similarTitle: { fontSize: 18, fontWeight: "700", color: colors.text, marginHorizontal: 16, marginBottom: 12 },
});
