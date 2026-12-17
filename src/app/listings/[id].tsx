import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { getLeaseById, type RoommateListing } from "@/api/listings";
import {
  BottomBar,
  DetailState,
  detailStyles as d,
  ImageCarousel,
  InfoRow,
  Notice,
  Section,
  Tag,
} from "@/components/listings/detail";
import { openChat } from "@/components/InboxButton";
import { ReportSheet } from "@/components/ReportSheet";
import { SaveButton } from "@/components/SaveButton";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import {
  availableLabel,
  bathLabel,
  bedroomLabel,
  distanceLabel,
  money,
  propertyLabel,
  rentParts,
  shortDate,
  titleCase,
} from "@/utils/listingFormat";

// Detail for both housing and roommate listings.

export default function ListingDetailScreen() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const isRoommate = mode === "roommate";
  const { token, user } = useAuth();

  const [listing, setListing] = useState<RoommateListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getLeaseById(id, token)
      .then((l) => !cancelled && setListing(l))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't load this listing."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  useEffect(load, [load]);

  if (!listing) return <DetailState loading={loading} error={error} onRetry={load} />;

  const l = listing;
  const rentValue = l.isSublet && l.subletRent ? l.subletRent : l.monthlyRent;
  const rent = rentParts(rentValue, l.isFixedPrice);
  const facts = [
    bedroomLabel(l.bedroomType, l.bedrooms),
    bathLabel(l.bathrooms),
    l.squareFootage ? `${l.squareFootage} sq ft` : "",
  ].filter(Boolean);
  const campuses = l.universities?.length ? l.universities : l.university ? [l.university] : [];
  const hasCoords = typeof l.latitude === "number" && typeof l.longitude === "number";
  const ownerId = l.landlord?.id || l.user?.id || l.userId;
  const ownerName = l.landlord?.firstName || l.user?.firstName;
  const isOwner = !!ownerId && ownerId === user?.id;
  const policies = (
    [
      ["Smoking", l.smokingPolicy],
      ["Alcohol", l.alcoholPolicy],
      ["Pets", l.petsPolicy],
      ["Tenant preference", l.tenantGenderPref],
    ] as const
  ).filter(([, v]) => !!v && v !== "NO_PREFERENCE");
  const webPath = isRoommate ? `/roommate/${l.id}` : `/listings/${l.id}`;
  // A sublease shows the original lease's landlord.
  const listedBy = (l.isSublet && l.parentLease?.landlord) || l.landlord || l.user;

  const share = () => {
    const url = `${WEB_URL}/listings/${l.id}`;
    const price = `${rent.amount}${l.isFixedPrice ? "" : "/mo"}`;
    const lines = [
      l.title,
      "",
      price,
      ...facts.slice(0, 3),
      l.address,
      ...(l.availableFrom ? [`Available ${l.availableFrom.slice(0, 10)}`] : []),
      "",
      url,
    ].filter((x) => x !== undefined && x !== null);
    Share.share({ message: lines.join("\n"), title: `${l.title} - ${price} on UniSova` }).catch(() => {});
  };

  const contact = () => {
    if (ownerId && !isOwner) {
      openChat(ownerId, `Hi, I'm interested in your listing at ${l.address}. Is it still available?\n${WEB_URL}${webPath}`);
    } else {
      Linking.openURL(`${WEB_URL}${webPath}`);
    }
  };

  // Owners manage their listing; renters apply (landlords can't) or message the owner.
  const isRejected = l.applicationStatus === "REJECTED";
  const applied = !!l.hasApplied && !isRejected;
  const canApply = !isRoommate && !isOwner && user?.onboardingType !== "landlord";
  const bar = l.isAvailable === false
    ? {
        actionTitle: "Browse",
        onAction: () => router.navigate("/lease"),
      }
    : isOwner
    ? {
        actionTitle: "Edit Listing",
        onAction: () => router.push({ pathname: "/lease/create", params: { id: l.id } }),
        secondaryIcon: "people-outline" as const,
        secondaryLabel: "Tenant requests",
        onSecondary: () => router.push({ pathname: "/my-listing/[id]", params: { id: l.id, title: l.title } }),
      }
    : canApply
      ? {
          actionTitle: applied ? "Already Applied" : isRejected ? "Reapply" : "Apply Now",
          onAction: () => router.push({ pathname: "/apply/[leaseId]", params: { leaseId: l.id } }),
          disabled: applied,
          secondaryIcon: "chatbubble-ellipses-outline" as const,
          secondaryLabel: "Message Owner",
          onSecondary: ownerId ? contact : undefined,
        }
      : {
          actionTitle: isRoommate ? "Message" : "Message Owner",
          onAction: contact,
        };

  return (
    <View style={d.screen}>
      <Stack.Screen
        options={{
          title: isRoommate ? "Roommate listing" : propertyLabel(l.propertyType) || "Listing",
          headerRight: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              {ownerId && !isOwner ? (
                <Pressable onPress={() => setReportOpen(true)} hitSlop={10} accessibilityLabel="Report">
                  <Ionicons name="flag-outline" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
              {l.isAvailable !== false ? (
                <Pressable onPress={share} hitSlop={10} accessibilityLabel="Share">
                  <Ionicons name="share-outline" size={22} color={colors.text} />
                </Pressable>
              ) : null}
              <SaveButton id={l.id} type="accommodation" variant="plain" size={24} />
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <ImageCarousel images={l.images ?? []} />

        <View style={d.content}>
          {l.isAvailable === false ? (
            <>
              <Notice text={l.unavailableReason || "This listing is no longer available."} />
              <Text style={styles.muted}>Browse other listings to find your next home.</Text>
            </>
          ) : null}

          <View style={d.tagRow}>
            {l.isSublet ? <Tag label="Sublet" tone="amber" /> : null}
            {l.furnished ? <Tag label="Furnished" icon="bed-outline" /> : null}
            {l.utilitiesIncluded || l.billsIncluded ? <Tag label="Utilities included" icon="flash-outline" /> : null}
            {l.graduateOnly ? <Tag label="Graduate students only" tone="blue" /> : null}
          </View>

          <View style={styles.headingRow}>
            <Text style={[d.title, { flexShrink: 1 }]}>
              {l.apartmentNumber ? `${l.apartmentNumber}, ${l.address}` : l.address}
            </Text>
            <Ionicons name="checkmark-circle" size={20} color="#3B82F6" accessibilityLabel="Verified listing" />
          </View>
          <View style={styles.viewsRow}>
            <Ionicons name="eye-outline" size={14} color={colors.muted} />
            <Text style={styles.muted}>
              {(l.views ?? 0).toLocaleString()} {(l.views ?? 0) === 1 ? "view" : "views"}
            </Text>
          </View>
          <Text style={d.subtitle}>{l.title}</Text>
          {facts.length ? <Text style={styles.facts}>{facts.join(" · ")}</Text> : null}
          {l.buildingGroupId ? (
            <Pressable
              onPress={() => router.push({ pathname: "/building/[groupId]", params: { groupId: l.buildingGroupId! } })}
              style={styles.buildingLink}
              accessibilityRole="link"
            >
              <Ionicons name="business-outline" size={16} color={colors.primary} />
              <Text style={styles.buildingText}>See all units in this building</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.primary} />
            </Pressable>
          ) : null}

          {isRoommate ? (
            <Section title="Roommate details">
              <InfoRow
                icon="people-outline"
                label="Open spots"
                value={l.availableSpots !== undefined ? String(l.availableSpots) : null}
              />
              <InfoRow
                icon="person-outline"
                label="Living there"
                value={l.currentTenants !== undefined ? String(l.currentTenants) : null}
              />
              <InfoRow
                icon="male-female-outline"
                label="Preference"
                value={l.preferredGender ? titleCase(l.preferredGender) : null}
              />
              <InfoRow icon="calendar-outline" label="Move in" value={shortDate(l.moveInDate)} />
              {l.roommateDescription ? (
                <Text style={[d.body, { marginTop: 8 }]}>{l.roommateDescription}</Text>
              ) : null}
            </Section>
          ) : null}

          <Section title="Lease">
            <InfoRow icon="cash-outline" label="Rent" value={`${rent.amount}${rent.unit}`} />
            <InfoRow icon="shield-outline" label="Deposit" value={money(l.securityDeposit)} />
            <InfoRow icon="calendar-outline" label="Availability" value={availableLabel(l.availableFrom || l.leaseStartDate)} />
            <InfoRow icon="calendar-clear-outline" label="Lease ends" value={shortDate(l.leaseEndDate)} />
            <InfoRow
              icon="hourglass-outline"
              label="Lease length"
              value={
                l.leaseLengthOptions?.length
                  ? l.leaseLengthOptions.map(titleCase).join(", ")
                  : l.minLeaseTerm
                    ? `${l.minLeaseTerm}+ months`
                    : null
              }
            />
            <InfoRow icon="business-outline" label="Type" value={propertyLabel(l.propertyType)} />
          </Section>

          {l.description ? (
            <Section title="About">
              <Text style={d.body}>{l.description}</Text>
            </Section>
          ) : null}

          {l.amenities?.length ? (
            <Section title="Amenities">
              <View style={styles.wrap}>
                {l.amenities.map((a) => (
                  <Tag key={a} label={a} icon="checkmark" />
                ))}
              </View>
            </Section>
          ) : null}

          {policies.length ? (
            <Section title="House rules">
              {policies.map(([label, value]) => (
                <InfoRow key={label} icon="list-outline" label={label} value={titleCase(String(value))} />
              ))}
            </Section>
          ) : null}

          {l.nearbyPlaces?.length ? (
            <Section title="In Close Proximity">
              {l.nearbyPlaces.slice(0, 8).map((p) => (
                <InfoRow key={p.name} icon="navigate-outline" label={p.type ? titleCase(p.type) : "Place"} value={p.name} />
              ))}
            </Section>
          ) : null}

          {listedBy ? (
            <Section title="Listed By">
              <PersonRow id={listedBy.id} name={`${listedBy.firstName} ${listedBy.lastName ?? ""}`.trim()} role="Landlord" />
              {l.isSublet && l.parentLease ? (
                <View style={styles.subleaseNote}>
                  <Ionicons name="information-circle-outline" size={18} color="#B45309" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.subleaseTitle}>This is a sublease listing</Text>
                    <Text style={styles.muted}>Original property: {l.parentLease.title}</Text>
                  </View>
                </View>
              ) : null}
            </Section>
          ) : null}

          {l.approvedTenants?.length ? (
            <Section title="Residents">
              {l.approvedTenants.map((t) => (
                <PersonRow key={t.id} id={t.id} name={t.fullName} role="Tenant" />
              ))}
            </Section>
          ) : null}

          {hasCoords || campuses.length || l.apartmentNumber || (l.reviewCount ?? 0) > 0 ? (
            <Section title="Location">
              {(l.reviewCount ?? 0) > 0 ? (
                <View style={styles.reviewRow}>
                  <View style={styles.ratingBox}>
                    <Text style={styles.ratingText}>{l.averageRating}</Text>
                  </View>
                  <Text style={styles.muted}>
                    {ratingText(l.averageRating ?? 0)} · Location score ({l.reviewCount} {l.reviewCount === 1 ? "review" : "reviews"})
                  </Text>
                </View>
              ) : null}
              {l.apartmentNumber ? (
                <>
                  <Text style={styles.smallLabel}>Unit</Text>
                  <View style={styles.campusRow}>
                    <Ionicons name="location-outline" size={18} color={colors.primary} />
                    <Text style={styles.campusName}>{l.apartmentNumber}</Text>
                  </View>
                </>
              ) : null}
              {campuses.length ? (
                <>
                  <Text style={styles.smallLabel}>Nearby University</Text>
                  {campuses.map((c) => {
                    const dist = distanceLabel(l.universityDistances?.[c]);
                    return (
                      <View key={c} style={styles.campusRow}>
                        <Ionicons name="school-outline" size={18} color={colors.primary} />
                        <Text style={styles.campusName}>{c}</Text>
                        {dist ? <Text style={styles.campusDist}>· {dist}</Text> : null}
                      </View>
                    );
                  })}
                </>
              ) : null}
              {hasCoords ? (
                <>
                  <View style={styles.mapWrap}>
                    <MapView
                      style={StyleSheet.absoluteFill}
                      initialRegion={{
                        latitude: l.latitude as number,
                        longitude: l.longitude as number,
                        latitudeDelta: 0.012,
                        longitudeDelta: 0.012,
                      }}
                      scrollEnabled={false}
                      zoomEnabled={false}
                      rotateEnabled={false}
                      pitchEnabled={false}
                      // A static map on Android avoids fighting the page scroll.
                      liteMode={Platform.OS === "android"}
                    >
                      <Marker coordinate={{ latitude: l.latitude as number, longitude: l.longitude as number }} />
                    </MapView>
                  </View>
                      <Pressable
                    onPress={() =>
                      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}`)
                    }
                    style={styles.mapsButton}
                    accessibilityRole="link"
                  >
                    <Ionicons name="location-outline" size={16} color={colors.primary} />
                    <Text style={styles.mapsText}>Show on map</Text>
                  </Pressable>
                </>
              ) : null}
            </Section>
          ) : null}
        </View>
      </ScrollView>

      <BottomBar
        price={
          <>
            {rent.amount}
            <Text style={d.unit}>{rent.unit}</Text>
          </>
        }
        caption={
          l.isAvailable === false
            ? l.unavailableReason || "No longer available"
            : availableLabel(l.availableFrom) || undefined
        }
        {...bar}
      />
      {ownerId && !isOwner ? (
        <ReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={ownerId}
          userName={ownerName || "this user"}
          contextType={isRoommate ? "ROOMMATE" : "LEASE"}
          contextId={l.id}
          webPath={webPath}
        />
      ) : null}
    </View>
  );
}

function ratingText(avg: number): string {
  if (avg >= 9) return "Exceptional";
  if (avg >= 8) return "Excellent";
  if (avg >= 7) return "Very Good";
  if (avg >= 6) return "Good";
  if (avg > 0) return "Fair";
  return "No reviews yet";
}

// Initial, name and role; opens their profile.
function PersonRow({ id, name, role }: { id: string; name: string; role: string }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/user/[id]", params: { id } })}
      style={styles.personRow}
      accessibilityRole="link"
    >
      <View style={styles.personInitial}>
        <Text style={styles.personInitialText}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.personName}>{name}</Text>
        <Text style={styles.muted}>{role}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  viewsRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginBottom: 6 },
  muted: { fontSize: 13, color: colors.muted },
  smallLabel: { fontSize: 12, fontWeight: "600", color: colors.muted, marginTop: 10, marginBottom: 2 },
  reviewRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  ratingBox: { backgroundColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 },
  ratingText: { color: "#FFFFFF", fontWeight: "700" },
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
  personRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  personInitial: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  personInitialText: { fontSize: 16, fontWeight: "700", color: colors.primary },
  personName: { fontSize: 15, fontWeight: "600", color: colors.text },
  subleaseNote: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: "#FFFBEB",
  },
  subleaseTitle: { fontSize: 13, fontWeight: "600", color: "#92400E" },
  buildingLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  buildingText: { fontSize: 13, fontWeight: "600", color: colors.primary },
  facts: { fontSize: 15, fontWeight: "600", color: colors.textSecondary, marginTop: 8 },
  campusRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
  campusName: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  campusDist: { fontSize: 13, color: colors.muted },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mapWrap: { height: 180, borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#E5E7EB" },
});
