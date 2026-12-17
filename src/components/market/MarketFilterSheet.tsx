import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MARKET_CONDITIONS, MARKET_ITEM_TYPES, type MarketSort } from "@/api/marketplace";
import { FieldLabel, Select } from "@/components/form";
import { Button, Field } from "@/components/ui";
import { colors } from "@/constants/theme";
import { universities } from "@/data/universities";

// Values are API values; "" means Any.

export type MarketFilterState = {
  itemType: string;
  condition: string;
  minPrice?: number;
  maxPrice?: number;
  university: string; // full university name, as the website sends
  sort: MarketSort | "";
};

export const EMPTY_MARKET_FILTERS: MarketFilterState = { itemType: "", condition: "", university: "", sort: "" };
export const MARKET_MAX_PRICE = 2000;

export function countMarketFilters(f: MarketFilterState): number {
  return [f.itemType, f.condition, f.university, f.sort, f.minPrice, f.maxPrice].filter((v) => v !== "" && v !== undefined)
    .length;
}

// "Most Popular" is left out: the backend has no such sort.
const SORTS: { value: MarketSort | ""; label: string }[] = [
  { value: "", label: "Any" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "newest", label: "Newest First" },
];

export function MarketFilterSheet({
  visible,
  category,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  category: string;
  value: MarketFilterState;
  onApply: (f: MarketFilterState) => void;
  onClose: () => void;
}) {
  const [p, setP] = useState(value);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  useEffect(() => {
    if (!visible) return;
    setP(value);
    setMinText(value.minPrice !== undefined ? String(value.minPrice) : "");
    setMaxText(value.maxPrice !== undefined ? String(value.maxPrice) : "");
  }, [visible, value]);

  const itemOptions = useMemo(
    () => [
      { value: "", label: "Any" },
      ...(MARKET_ITEM_TYPES[category] ?? []).filter((t) => t !== "Others").map((t) => ({ value: t, label: t })),
    ],
    [category]
  );
  const uniOptions = useMemo(
    () => [{ value: "", label: "All Universities" }, ...universities.map((u) => ({ value: u.name, label: u.name }))],
    []
  );

  const apply = () => {
    // Only send a price when it's narrower than $0–$2,000.
    const min = Math.min(parseInt(minText, 10) || 0, MARKET_MAX_PRICE);
    const max = Math.min(parseInt(maxText, 10) || MARKET_MAX_PRICE, MARKET_MAX_PRICE);
    onApply({
      ...p,
      minPrice: min > 0 ? Math.min(min, max) : undefined,
      maxPrice: max < MARKET_MAX_PRICE ? Math.max(min, max) : undefined,
    });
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
          <Row label="Item Type">
            <Select value={p.itemType} options={itemOptions} title="Item Type" onChange={(v) => setP({ ...p, itemType: v })} />
          </Row>
          <Row label="Condition">
            <Select
              value={p.condition}
              options={[{ value: "", label: "Any" }, ...MARKET_CONDITIONS.map((c) => ({ value: c, label: c }))]}
              title="Condition"
              onChange={(v) => setP({ ...p, condition: v })}
            />
          </Row>
          <Row label="Price Range">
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
                placeholder={`$${MARKET_MAX_PRICE.toLocaleString()}`}
                keyboardType="number-pad"
                value={maxText}
                onChangeText={(t) => setMaxText(t.replace(/[^0-9]/g, ""))}
                containerStyle={styles.priceField}
                accessibilityLabel="Maximum price"
              />
            </View>
          </Row>
          <Row label="University">
            <Select
              value={p.university}
              options={uniOptions}
              searchable
              title="University"
              onChange={(v) => setP({ ...p, university: v })}
            />
          </Row>
          <Row label="Sort by">
            <Select
              value={p.sort}
              options={SORTS}
              title="Sort by"
              onChange={(v) => setP({ ...p, sort: v as MarketSort | "" })}
            />
          </Row>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title="Clear All"
            variant="secondary"
            onPress={() => {
              setP(EMPTY_MARKET_FILTERS);
              setMinText("");
              setMaxText("");
            }}
            style={{ flex: 1 }}
          />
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
  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
