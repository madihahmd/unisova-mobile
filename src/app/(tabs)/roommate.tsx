import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";

import { getRoommateListings, type LeaseSort, type RoommateListing } from "@/api/listings";
import { getRoommates, type UserListItem } from "@/api/roommates";
import { ChipRow, CountText, ListState, LoadingMore } from "@/components/listings/browse";
import { ListingCard } from "@/components/listings/ListingCard";
import { RoommateCard } from "@/components/roommates/RoommateCard";
import {
  countRoommateFilters,
  EMPTY_ROOMMATE_FILTERS,
  RoommateFilterSheet,
  type RoommateFilterState,
} from "@/components/roommates/RoommateFilterSheet";
import { CAMPUSES } from "@/constants/campuses";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { universities } from "@/data/universities";
import { usePagedList } from "@/hooks/usePagedList";

// Two tabs:
//   Find Roommate: people open to rooming (GET /api/user + filters)
//   Join:          places whose tenants want a roommate (roommate listings)

type Tab = "find" | "join";

export default function RoommateTab() {
  const [tab, setTab] = useState<Tab>("find");

  return (
    <View style={styles.screen}>
      <View style={styles.segment}>
        {(
          [
            ["find", "Find Roommate"],
            ["join", "Join"],
          ] as const
        ).map(([t, label]) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {tab === "find" ? <FindView /> : <JoinView />}
    </View>
  );
}

// ---- Find Roommate --------------------------------------------------------

function FindView() {
  const { token } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<RoommateFilterState>(EMPTY_ROOMMATE_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const uniName = universities.find((u) => u.id === filters.universityId)?.name;
  const query = {
    university: uniName,
    search: search || undefined,
    school: filters.school || undefined,
    degree: filters.degree || undefined,
    proximity: filters.proximity,
    neighborhood: filters.neighborhood,
    hobbies: filters.hobbies,
    languages: filters.languages,
    sleepSchedule: filters.sleepSchedule || undefined,
    workStudyStyle: filters.workStudyStyle || undefined,
    cleanlinessLevel: filters.cleanlinessLevel || undefined,
    socialLevel: filters.socialLevel || undefined,
    guestsFrequency: filters.guestsFrequency || undefined,
    partiesPreference: filters.partiesPreference || undefined,
    smokingPreference: filters.smokingPreference || undefined,
    alcoholPreference: filters.alcoholPreference || undefined,
    petsPreference: filters.petsPreference || undefined,
    roommateGenderPreference: filters.roommateGenderPreference || undefined,
    dietaryPreferences: filters.dietaryPreferences,
    programLevel: filters.programLevel || undefined,
    internationalStatus: filters.internationalStatus || undefined,
  };
  const list = usePagedList<UserListItem>(JSON.stringify(query), (page) =>
    getRoommates({ ...query, page, limit: 20 }, token)
  );
  const activeCount = countRoommateFilters(filters);

  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(u) => u.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        renderItem={({ item }) => (
          // maxWidth keeps a lone last card at half width.
          <View style={{ flex: 1, maxWidth: "50%" }}>
            <RoommateCard person={item} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={
          <View style={styles.findHeader}>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={colors.placeholder} />
                <TextInput
                  value={searchInput}
                  onChangeText={setSearchInput}
                  placeholder="Search by name..."
                  placeholderTextColor={colors.placeholder}
                  style={styles.searchInput}
                  returnKeyType="search"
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
                {activeCount > 0 ? (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
            <View style={styles.titleRow}>
              <Text style={styles.count}>{list.loading ? "Loading..." : `${list.total.toLocaleString()} Roommates`}</Text>
              <Pressable onPress={() => router.push("/saved")} hitSlop={10} accessibilityLabel="View Saved">
                <Ionicons name="heart-outline" size={22} color={colors.primary} />
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <ListState
            loading={list.loading}
            error={list.error}
            onRetry={list.reload}
            icon="people-outline"
            emptyTitle="No roommates found"
            emptyText="Try adjusting your filters or search criteria"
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
      <RoommateFilterSheet
        visible={sheetOpen}
        value={filters}
        onClose={() => setSheetOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setSheetOpen(false);
        }}
      />
    </>
  );
}

// ---- Join (places looking for a roommate) ----------------------------------

const SORTS: { value: LeaseSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];
const CAMPUS_OPTIONS = CAMPUSES.map((c) => ({ value: c.shortName, label: c.shortName }));

function JoinView() {
  const { token } = useAuth();
  const [campus, setCampus] = useState<string | undefined>();
  const [sort, setSort] = useState<LeaseSort | undefined>();

  const filters = { university: campus, sortBy: sort };
  const list = usePagedList<RoommateListing>(JSON.stringify(filters), (page) =>
    getRoommateListings({ ...filters, page, limit: 20 }, token)
  );

  return (
    <FlatList
      data={list.items}
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => <ListingCard listing={item} mode="roommate" />}
      ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
      ListHeaderComponent={
        <View>
          <ChipRow allLabel="All campuses" options={CAMPUS_OPTIONS} value={campus} onChange={setCampus} />
          <ChipRow allLabel="Recommended" options={SORTS} value={sort} onChange={setSort} />
          {!list.loading && !list.error && list.total > 0 ? (
            <CountText>
              {list.total} place{list.total === 1 ? "" : "s"} looking for roommates
            </CountText>
          ) : (
            <View style={{ height: 12 }} />
          )}
        </View>
      }
      ListEmptyComponent={
        <ListState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          icon="home-outline"
          emptyTitle="No roommate listings here yet"
          emptyText="Have a room to share? List your place and turn on roommates."
          action={{ title: "List a place", onPress: () => router.push("/lease/create") }}
        />
      }
      ListFooterComponent={<LoadingMore visible={list.loadingMore} />}
      contentContainerStyle={{ paddingBottom: 32 }}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  segment: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    borderRadius: radius.md,
    padding: 4,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
  },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.sm },
  segmentItemActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  segmentTextActive: { color: "#FFFFFF" },

  findHeader: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  searchRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 46,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, height: "100%" },
  filterButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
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
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  count: { fontSize: 18, fontWeight: "700", color: colors.text },
});
