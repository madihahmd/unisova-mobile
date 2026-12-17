import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { LeaseFilters } from "@/api/listings";
import { ChipGroup, DateField, FieldLabel, Select } from "@/components/form";
import { Button, Field } from "@/components/ui";
import { AMENITY_CATEGORIES, OUTDOOR_SPACES } from "@/constants/amenities";
import {
  ALCOHOL_POLICY_OPTIONS,
  DIETARY_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  LEASE_LENGTH_OPTIONS,
  PETS_POLICY_OPTIONS,
  SMOKING_POLICY_OPTIONS,
} from "@/constants/filterOptions";
import { colors } from "@/constants/theme";
import { universities } from "@/data/universities";
import { getProximityByUniversity } from "@/data/universityProximity";

export type HousingFilterState = Omit<LeaseFilters, "sortBy" | "page" | "limit">;

export const MAX_PRICE_LIMIT = 10000;

export function countHousingFilters(f: HousingFilterState): number {
  return Object.values(f).filter((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "")).length;
}

const AMENITIES = Array.from(new Set([...OUTDOOR_SPACES, ...AMENITY_CATEGORIES.flatMap((c) => c.amenities)])).sort((a, b) =>
  a.localeCompare(b)
);
const NEIGHBORHOODS = ["Back Bay", "Cambridgeport", "Allston", "Somerville"];
const BEDROOMS = [
  { value: "ONE_BED", label: "1 Bedroom" },
  { value: "TWO_BED", label: "2 Bedroom" },
  { value: "THREE_BED", label: "3 Bedroom" },
  { value: "FOUR_PLUS_BED", label: "4+ Bedroom" },
  { value: "SHARED", label: "Room in Apartment / Large Hall" },
];
const ROOMMATES = [
  { value: "0", label: "No roommates" },
  { value: "1", label: "1 roommate" },
  { value: "2", label: "2 roommates" },
  { value: "3", label: "3+ roommates" },
];
const RATINGS = [
  { value: "4", label: "4+ stars" },
  { value: "3", label: "3+ stars" },
  { value: "0", label: "Any rating" },
];
const ANY = { value: "", label: "Any" };
const opts = (list: readonly { value: string; label: string }[]) => [ANY, ...list.map((o) => ({ value: o.value, label: o.label }))];
const yesNo = (yes: string, no: string) => [ANY, { value: "true", label: yes }, { value: "false", label: no }];
const boolToStr = (v?: boolean) => (v === undefined ? "" : String(v));
const strToBool = (v: string) => (v === "" ? undefined : v === "true");

export function HousingFilterSheet({
  visible,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: HousingFilterState;
  onApply: (f: HousingFilterState) => void;
  onClose: () => void;
}) {
  const [p, setP] = useState<HousingFilterState>(value);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  useEffect(() => {
    if (!visible) return;
    setP(value);
    setMinText(value.minPrice !== undefined ? String(value.minPrice) : "");
    setMaxText(value.maxPrice !== undefined ? String(value.maxPrice) : "");
  }, [visible, value]);
  const set = <K extends keyof HousingFilterState>(k: K, v: HousingFilterState[K]) => setP((prev) => ({ ...prev, [k]: v }));

  const uniOptions = useMemo(() => [{ value: "", label: "All Universities" }, ...universities.map((u) => ({ value: u.shortName, label: u.name }))], []);
  const uniId = universities.find((u) => u.shortName === p.university)?.id;
  const proximityOptions = uniId ? getProximityByUniversity(uniId) : [];

  const apply = () => {
    // Only filter by price when it's narrower than $0–$10,000.
    const min = parseInt(minText, 10);
    const max = parseInt(maxText, 10);
    onApply({
      ...p,
      minPrice: min > 0 ? min : undefined,
      maxPrice: max > 0 && max < MAX_PRICE_LIMIT ? max : undefined,
    });
  };

  const clear = () => {
    setP({ university: p.university });
    setMinText("");
    setMaxText("");
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>Filters</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close filters">
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Row label="University">
            <Select
              value={p.university ?? ""}
              options={uniOptions}
              searchable
              title="University"
              onChange={(v) => setP((prev) => ({ ...prev, university: v || undefined, proximity: [] }))}
            />
          </Row>

          <Row label="Price">
            <View style={styles.priceRow}>
              <Field
                placeholder="$0"
                keyboardType="number-pad"
                value={minText}
                onChangeText={(t) => setMinText(t.replace(/[^0-9]/g, ""))}
                containerStyle={styles.priceField}
                accessibilityLabel="Minimum price"
              />
              <Text style={styles.dash}>–</Text>
              <Field
                placeholder={`$${MAX_PRICE_LIMIT.toLocaleString()}`}
                keyboardType="number-pad"
                value={maxText}
                onChangeText={(t) => setMaxText(t.replace(/[^0-9]/g, ""))}
                containerStyle={styles.priceField}
                accessibilityLabel="Maximum price"
              />
            </View>
          </Row>

          <Row label="Available From">
            <DateField value={p.availableFrom ?? ""} onChange={(v) => set("availableFrom", v || undefined)} minimumDate={new Date()} />
            {p.availableFrom ? (
              <Pressable onPress={() => set("availableFrom", undefined)} hitSlop={8}>
                <Text style={styles.clearLink}>Clear date</Text>
              </Pressable>
            ) : null}
          </Row>

          <Row label="Lease Length">
            <ChipGroup multiple options={LEASE_LENGTH_OPTIONS} value={p.leaseLengthOptions ?? []} onChange={(v: string[]) => set("leaseLengthOptions", v)} />
          </Row>

          <Row label="Amenities">
            <ChipGroup multiple options={AMENITIES} value={p.amenities ?? []} onChange={(v: string[]) => set("amenities", v)} />
          </Row>

          <Row label="Proximity">
            {proximityOptions.length ? (
              <ChipGroup multiple options={proximityOptions} value={p.proximity ?? []} onChange={(v: string[]) => set("proximity", v)} />
            ) : (
              <Text style={styles.hint}>Pick a university to see places near it.</Text>
            )}
          </Row>

          <Row label="Neighborhood">
            <Select
              value={p.neighborhood ?? ""}
              options={[ANY, ...NEIGHBORHOODS.map((n) => ({ value: n, label: n }))]}
              title="Neighborhood"
              onChange={(v) => set("neighborhood", v || undefined)}
            />
          </Row>

          <Row label="Bedrooms">
            <Select value={p.bedroomType ?? ""} options={opts(BEDROOMS)} title="Bedrooms" onChange={(v) => set("bedroomType", v || undefined)} />
          </Row>

          <Row label="Roommates">
            <Select
              value={p.roommates === undefined ? "" : String(p.roommates)}
              options={opts(ROOMMATES)}
              title="Roommates"
              onChange={(v) => set("roommates", v === "" ? undefined : Number(v))}
            />
          </Row>

          <Row label="Renovated">
            <Select value={boolToStr(p.renovated)} options={yesNo("Recently renovated", "Not renovated")} title="Renovated" onChange={(v) => set("renovated", strToBool(v))} />
          </Row>

          <Row label="Rating">
            <Select
              value={p.rating === undefined ? "" : String(p.rating)}
              options={opts(RATINGS)}
              title="Rating"
              onChange={(v) => set("rating", v === "" ? undefined : Number(v))}
            />
          </Row>

          <Row label="Bills Included">
            <Select value={boolToStr(p.billsIncluded)} options={yesNo("Bills included", "Bills not included")} title="Bills Included" onChange={(v) => set("billsIncluded", strToBool(v))} />
          </Row>

          <Row label="Utilities Included">
            <Select
              value={boolToStr(p.utilitiesIncluded)}
              options={yesNo("Utilities included", "Utilities not included")}
              title="Utilities Included"
              onChange={(v) => set("utilitiesIncluded", strToBool(v))}
            />
          </Row>

          <Row label="Furnished">
            <Select value={boolToStr(p.furnished)} options={yesNo("Furnished", "Unfurnished")} title="Furnished" onChange={(v) => set("furnished", strToBool(v))} />
          </Row>

          <Row label="Smoking Policy">
            <Select value={p.smokingPolicy ?? ""} options={opts(SMOKING_POLICY_OPTIONS)} title="Smoking Policy" onChange={(v) => set("smokingPolicy", v || undefined)} />
          </Row>

          <Row label="Alcohol Policy">
            <Select
              value={p.alcoholPolicy ?? ""}
              // ANY means no filter.
              options={ALCOHOL_POLICY_OPTIONS.map((o) => ({ value: o.value === "ANY" ? "" : o.value, label: o.label }))}
              title="Alcohol Policy"
              onChange={(v) => set("alcoholPolicy", v || undefined)}
            />
          </Row>

          <Row label="Pets Policy">
            <Select value={p.petsPolicy ?? ""} options={opts(PETS_POLICY_OPTIONS)} title="Pets Policy" onChange={(v) => set("petsPolicy", v || undefined)} />
          </Row>

          <Row label="Gender Preference">
            <Select
              value={p.tenantGenderPref ?? ""}
              options={GENDER_PREFERENCE_OPTIONS.map((o) => ({ value: o.value === "ANY" ? "" : o.value, label: o.label }))}
              title="Gender Preference"
              onChange={(v) => set("tenantGenderPref", v || undefined)}
            />
          </Row>

          <Row label="Dietary Preferences">
            <ChipGroup multiple options={DIETARY_OPTIONS} value={p.dietaryRestrictions ?? []} onChange={(v: string[]) => set("dietaryRestrictions", v)} />
          </Row>
        </ScrollView>

        <View style={styles.footer}>
          <Button title="Clear All" variant="secondary" onPress={clear} style={{ flex: 1 }} />
          <Button title="Apply Filters" onPress={apply} style={{ flex: 1 }} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <FieldLabel label={label} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.text },
  body: { padding: 16, paddingBottom: 32 },
  row: { marginBottom: 16 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  priceField: { flex: 1, marginBottom: 0 },
  dash: { fontSize: 16, color: colors.muted },
  hint: { fontSize: 12, color: colors.muted },
  clearLink: { fontSize: 13, fontWeight: "600", color: colors.primary, marginTop: 8 },
  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
