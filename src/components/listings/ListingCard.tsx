import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { RoommateListing } from "@/api/listings";
import { SaveButton } from "@/components/SaveButton";
import { colors, radius } from "@/constants/theme";
import { availableLabel, bathLabel, bedroomLabel, rentParts, sizedImage } from "@/utils/listingFormat";

/** Photo card used by the Lease and Roommate tabs. */
function ListingCardBase({
  listing,
  mode = "lease",
}: {
  listing: RoommateListing;
  mode?: "lease" | "roommate";
}) {
  const rentValue = listing.isSublet && listing.subletRent ? listing.subletRent : listing.monthlyRent;
  const rent = rentParts(rentValue, listing.isFixedPrice);
  const facts = [bedroomLabel(listing.bedroomType, listing.bedrooms), bathLabel(listing.bathrooms)]
    .filter(Boolean)
    .join(" · ");
  const campuses = listing.universities?.length
    ? listing.universities
    : listing.university
      ? [listing.university]
      : [];
  const available = availableLabel(listing.moveInDate || listing.availableFrom);
  const photo = listing.images?.[0];

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/listings/[id]", params: { id: listing.id, mode } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${rent.amount}${rent.unit}`}
    >
      <View>
        {photo ? (
          <Image source={{ uri: sizedImage(photo, 400) }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.noPhoto]}>
            <Ionicons name="home-outline" size={36} color={colors.placeholder} />
          </View>
        )}
        <View style={styles.badges}>
          {listing.isSublet ? <Badge label="Sublet" bg={colors.warningSoft} fg={colors.warning} /> : null}
          {mode === "roommate" && listing.availableSpots ? (
            <Badge
              label={`${listing.availableSpots} spot${listing.availableSpots === 1 ? "" : "s"} open`}
              bg={colors.successSoft}
              fg={colors.success}
            />
          ) : null}
        </View>
        {/* Places are always saved as "accommodation"; "roommate" means a person. */}
        <SaveButton id={listing.id} type="accommodation" />
        {listing.images.length > 1 ? (
          <View style={styles.photoCount}>
            <Ionicons name="images-outline" size={12} color="#FFFFFF" />
            <Text style={styles.photoCountText}>{listing.images.length}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.priceRow}>
          <Text style={styles.price}>
            {rent.amount}
            <Text style={styles.unit}>{rent.unit}</Text>
          </Text>
          {available ? <Text style={styles.available}>{available}</Text> : null}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {listing.title}
        </Text>
        {facts ? <Text style={styles.facts}>{facts}</Text> : null}
        <View style={styles.locRow}>
          <Ionicons name="location-outline" size={13} color={colors.muted} />
          <Text style={styles.loc} numberOfLines={1}>
            {[listing.city, listing.state].filter(Boolean).join(", ")}
          </Text>
        </View>
        {campuses.length > 0 ? (
          <View style={styles.campuses}>
            {campuses.slice(0, 3).map((c) => (
              <Badge key={c} label={`Near ${c}`} bg={colors.primarySoft} fg={colors.primary} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export const ListingCard = memo(ListingCardBase);

function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    marginHorizontal: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.divider,
  },
  photo: { width: "100%", aspectRatio: 16 / 10, backgroundColor: "#E5E7EB" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  badges: { position: "absolute", top: 12, left: 12, flexDirection: "row", gap: 6 },
  photoCount: {
    position: "absolute",
    bottom: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(17,24,39,0.7)",
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  photoCountText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  body: { padding: 14, gap: 3 },
  priceRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  price: { fontSize: 20, fontWeight: "800", color: colors.text },
  unit: { fontSize: 14, fontWeight: "500", color: colors.muted },
  available: { fontSize: 12, fontWeight: "600", color: colors.success },
  title: { fontSize: 15, fontWeight: "600", color: colors.text },
  facts: { fontSize: 14, color: colors.textSecondary },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  loc: { fontSize: 13, color: colors.muted, flexShrink: 1 },
  campuses: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: "600" },
});
