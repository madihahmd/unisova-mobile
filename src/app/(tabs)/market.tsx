import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { getMarketItems, MARKET_CATEGORIES, type MarketplaceItem } from "@/api/marketplace";
import { Chip, ListState, LoadingMore } from "@/components/listings/browse";
import { MarketCard } from "@/components/market/MarketCard";
import {
  countMarketFilters,
  EMPTY_MARKET_FILTERS,
  MarketFilterSheet,
  type MarketFilterState,
} from "@/components/market/MarketFilterSheet";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { usePagedList } from "@/hooks/usePagedList";

export default function MarketTab() {
  const { token, user } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>(MARKET_CATEGORIES[0].value);
  const [filters, setFilters] = useState<MarketFilterState>(EMPTY_MARKET_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const changeCategory = (value: string) => {
    if (value === category) return;
    setCategory(value);
    // Item types belong to a category, so they reset with it.
    setFilters((f) => ({ ...f, itemType: "" }));
  };

  const query = {
    q: search || undefined,
    category,
    itemType: filters.itemType || undefined,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    condition: filters.condition || undefined,
    university: filters.university || undefined,
    // With no university picked, only items aimed at the Boston universities show.
    city: filters.university ? undefined : "Boston",
    sort: filters.sort || undefined,
  };
  const list = usePagedList<MarketplaceItem>(JSON.stringify(query), (page) =>
    getMarketItems({ ...query, page, limit: 20 }, token)
  );

  // Only university affiliates can sell.
  const canSell = user?.onboardingType === "university";
  const filterCount = countMarketFilters(filters);

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        style={styles.screen}
        data={list.items}
        keyExtractor={(i) => i.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <MarketCard item={item} />
          </View>
        )}
        ListHeaderComponent={
          <View style={{ paddingTop: 12 }}>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={colors.placeholder} />
                <TextInput
                  value={searchInput}
                  onChangeText={setSearchInput}
                  placeholder="Search items, brands, keywords…"
                  placeholderTextColor={colors.placeholder}
                  style={styles.searchInput}
                  returnKeyType="search"
                  onSubmitEditing={() => setSearch(searchInput.trim())}
                  autoCorrect={false}
                />
                {searchInput ? (
                  <Pressable onPress={() => setSearchInput("")} hitSlop={10} accessibilityLabel="Clear search">
                    <Ionicons name="close-circle" size={18} color={colors.placeholder} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable onPress={() => setSheetOpen(true)} style={styles.filterButton} accessibilityLabel="Filters">
                <Ionicons name="options-outline" size={20} color="#FFFFFF" />
                {filterCount > 0 ? (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{filterCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
              keyboardShouldPersistTaps="handled"
            >
              {MARKET_CATEGORIES.map((c) => (
                <Chip
                  key={c.value}
                  label={c.label}
                  icon={c.icon}
                  active={category === c.value}
                  onPress={() => changeCategory(c.value)}
                />
              ))}
            </ScrollView>

            <View style={styles.titleRow}>
              <Text style={styles.count} accessibilityLiveRegion="polite">
                {list.loading ? "Loading..." : `${list.total} Listing${list.total !== 1 ? "s" : ""}`}
              </Text>
              <View style={styles.titleActions}>
                <Pressable onPress={() => router.push("/saved")} hitSlop={8} accessibilityLabel="View Saved">
                  <Ionicons name="heart-outline" size={22} color={colors.primary} />
                </Pressable>
                {canSell ? (
                  <Pressable
                    onPress={() => router.push("/market/sell")}
                    style={({ pressed }) => [styles.sellButton, pressed && { opacity: 0.9 }]}
                    accessibilityRole="button"
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={styles.sellText}>Sell Item</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <ListState
            loading={list.loading}
            error={list.error}
            onRetry={list.reload}
            icon="bag-handle-outline"
            emptyTitle="No listings found in this category."
            emptyText={canSell ? "Be the first to sell something!" : ""}
            action={canSell ? { title: "Sell Item", onPress: () => router.push("/market/sell") } : undefined}
          />
        }
        ListFooterComponent={<LoadingMore visible={list.loadingMore} />}
        contentContainerStyle={{ paddingBottom: 32 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} />
        }
      />
      <MarketFilterSheet
        visible={sheetOpen}
        category={category}
        value={filters}
        onClose={() => setSheetOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setSheetOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16 },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, height: "100%" },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadgeText: { fontSize: 10, fontWeight: "700", color: "#FFFFFF" },
  categoryRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginBottom: 12,
  },
  count: { fontSize: 16, fontWeight: "700", color: colors.text },
  titleActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  sellButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  sellText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
  // Equal-width columns, including a lone last item.
  column: { paddingHorizontal: 10 },
  cell: { width: "50%", paddingHorizontal: 6, marginBottom: 12 },
});
