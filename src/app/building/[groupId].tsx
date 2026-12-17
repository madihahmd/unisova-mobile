import { Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { apiRequest } from "@/api/client";
import { type Lease } from "@/api/listings";
import { DetailState, Tag } from "@/components/listings/detail";
import { ListingCard } from "@/components/listings/ListingCard";
import { AMENITY_CATEGORIES } from "@/constants/amenities";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { universities as UNIVERSITY_LIST } from "@/data/universities";
import { distanceLabel, toNumber } from "@/utils/listingFormat";

type Payload = {
  group: {
    id: string;
    name: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    universities: string[];
    universityDistances?: Record<string, unknown> | null;
  };
  units: (Lease & { amenities?: string[]; nearbyPlaces?: { name: string; distance?: number }[] })[];
};

// Only the bulk form's "building" amenity category is shared; the rest
// (kitchen, laundry, furnishing…) belongs to each unit.
const BUILDING_AMENITIES = new Set<string>(AMENITY_CATEGORIES.find((c) => c.key === "building")?.amenities ?? []);

const SMOKING: Record<string, string> = { NO: "Not allowed", YES: "Allowed", OUTDOOR_ONLY: "Outdoor only", OUTSIDE: "Outside only", OUTSIDE_ONLY: "Outside only", ALLOWED: "Allowed" };
const ALCOHOL: Record<string, string> = { NO: "Not allowed", ANY: "Allowed", YES: "Allowed", OCCASIONAL: "Occasional", SOCIAL: "Social", REGULAR: "Regular" };
const PETS: Record<string, string> = { NONE: "Not allowed", ANY: "Allowed", CATS: "Cats only", DOGS: "Dogs only", SMALL: "Small pets only", CAT: "Cats only", DOG: "Dogs only", OPEN_TO_PETS: "Open to pets" };
const TENANTS: Record<string, string> = { ANY: "Open to all", MALE: "Male only", FEMALE: "Female only", NONBINARY: "Nonbinary welcome" };
function humanize(map: Record<string, string>, v: string | null): string | null {
  return v ? (map[v] ?? v.toLowerCase()) : null;
}

export default function BuildingScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { token } = useAuth();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    apiRequest<{ data: Payload }>(`/api/lease/building/${encodeURIComponent(groupId)}/public`, { token })
      .then((r) => setData(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load this building."))
      .finally(() => setLoading(false));
  }, [groupId, token]);

  useEffect(load, [load]);

  // Building-only amenities found on any unit, a policy only when every
  // unit has the same value, and nearby places merged across units.
  const shared = useMemo(() => {
    if (!data?.units.length) return null;
    const units = data.units;
    const rents = units.map((u) => toNumber(u.monthlyRent)).filter((n): n is number => n != null && n > 0);
    const beds = units.map((u) => u.bedrooms).filter((n): n is number => Number.isFinite(n));
    const amenities = new Set<string>();
    for (const u of units) for (const a of u.amenities ?? []) if (BUILDING_AMENITIES.has(a)) amenities.add(a);
    const seen = new Set<string>();
    const nearby: { name: string; distance?: number }[] = [];
    for (const u of units) {
      for (const p of u.nearbyPlaces ?? []) {
        if (!p?.name || seen.has(p.name)) continue;
        seen.add(p.name);
        nearby.push(p);
      }
    }
    const same = (k: "smokingPolicy" | "alcoholPolicy" | "petsPolicy" | "tenantGenderPref") => {
      const v = units[0][k];
      return v && units.every((u) => u[k] === v) ? String(v) : null;
    };
    const minRent = rents.length ? Math.min(...rents) : null;
    const maxRent = rents.length ? Math.max(...rents) : null;
    const minBeds = beds.length ? Math.min(...beds) : null;
    const maxBeds = beds.length ? Math.max(...beds) : null;
    return {
      price:
        minRent == null
          ? null
          : minRent === maxRent
            ? `$${minRent.toLocaleString()}/mo`
            : `From $${minRent.toLocaleString()} / mo`,
      beds:
        minBeds == null || maxBeds == null
          ? null
          : minBeds === maxBeds
            ? minBeds === 0
              ? "Studio"
              : `${minBeds} BR`
            : `${minBeds}–${maxBeds} BR`,
      amenities: Array.from(amenities),
      nearby,
      policies: (
        [
          ["Smoking", humanize(SMOKING, same("smokingPolicy"))],
          ["Alcohol", humanize(ALCOHOL, same("alcoholPolicy"))],
          ["Pets", humanize(PETS, same("petsPolicy"))],
          ["Tenants", humanize(TENANTS, same("tenantGenderPref"))],
        ] as const
      ).filter(([, v]) => !!v),
    };
  }, [data]);

  if (!data) return <DetailState loading={loading} error={error} onRetry={load} />;
  const { group, units } = data;

  const header = (
    <View style={styles.head}>
      <Text style={styles.name}>{group.name}</Text>
      <Text style={styles.muted}>
        {group.address}, {group.city}, {group.state} {group.zipCode}
      </Text>
      <View style={styles.tags}>
        <Tag label={`${units.length} unit${units.length === 1 ? "" : "s"}`} icon="business-outline" />
        {shared?.price ? <Tag label={shared.price} tone="blue" icon="cash-outline" /> : null}
        {shared?.beds ? <Tag label={shared.beds} icon="home-outline" /> : null}
      </View>

      {group.universities?.length ? (
        <View style={styles.section}>
          <Text style={styles.h2}>Nearby universities</Text>
          {group.universities.map((u) => {
            // Skip universities with no distance saved.
            const dist = distanceLabel(group.universityDistances?.[u] as never);
            if (!dist) return null;
            return (
              <View key={u} style={styles.row}>
                <Text style={styles.rowName}>{UNIVERSITY_LIST.find((x) => x.shortName === u)?.name ?? u}</Text>
                <Text style={styles.muted}>{dist}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {shared?.amenities.length ? (
        <View style={styles.section}>
          <Text style={styles.h2}>Common building amenities</Text>
          <Text style={styles.muted}>Shared across every unit in this building.</Text>
          <View style={styles.tags}>
            {shared.amenities.map((a) => (
              <Tag key={a} label={a} />
            ))}
          </View>
        </View>
      ) : null}

      {shared?.policies.length ? (
        <View style={styles.section}>
          <Text style={styles.h2}>Building policies</Text>
          {shared.policies.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.rowName}>{k}</Text>
              <Text style={styles.muted}>{v}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {shared?.nearby.length ? (
        <View style={styles.section}>
          <Text style={styles.h2}>In close proximity to</Text>
          <Text style={styles.muted}>Landmarks and transit stops the landlord tagged for this building.</Text>
          {shared.nearby.map((p, i) => (
            <View key={`${p.name}-${i}`} style={styles.row}>
              <Text style={styles.rowName}>{p.name}</Text>
              {p.distance != null ? (
                <Text style={styles.muted}>
                  {p.distance} mile{p.distance === 1 ? "" : "s"} away
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <Text style={[styles.h2, { marginTop: 20 }]}>Available units</Text>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: group.name || "Building" }} />
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        data={units}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => <ListingCard listing={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={[styles.muted, { textAlign: "center", padding: 24 }]}>No units available in this building right now.</Text>}
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  head: { padding: 16, backgroundColor: colors.card, marginBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.divider },
  name: { fontSize: 22, fontWeight: "800", color: colors.text },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  section: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  h2: { fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, borderRadius: radius.sm },
  rowName: { fontSize: 14, fontWeight: "600", color: colors.text, flex: 1 },
});
