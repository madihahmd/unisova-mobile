import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { getLeases, type Lease, type LeaseSort } from "@/api/listings";
import { Chip, ChipRow, CountText, ListState, LoadingMore } from "@/components/listings/browse";
import { ConciergeBanner } from "@/components/ConciergeBanner";
import { ListingCard } from "@/components/listings/ListingCard";
import {
  countHousingFilters,
  HousingFilterSheet,
  type HousingFilterState,
} from "@/components/listings/HousingFilterSheet";
import { CAMPUSES, campusRegion } from "@/constants/campuses";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { usePagedList } from "@/hooks/usePagedList";
import { bedroomLabel, money, rentParts, sizedImage } from "@/utils/listingFormat";

// "Featured" is the default order.
const SORTS: { value: LeaseSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Rent: low to high" },
  { value: "price_desc", label: "Rent: high to low" },
  { value: "availableSoon", label: "Available soonest" },
];
const CAMPUS_OPTIONS = CAMPUSES.map((c) => ({ value: c.shortName, label: c.shortName }));

export default function LeaseTab() {
  const { token } = useAuth();
  const [view, setView] = useState<"list" | "map">("list");
  const [hf, setHf] = useState<HousingFilterState>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sort, setSort] = useState<LeaseSort | undefined>();
  const [selected, setSelected] = useState<Lease | null>(null);
  const mapRef = useRef<MapView>(null);
  const campus = hf.university;
  const filterCount = countHousingFilters({ ...hf, university: undefined });

  const filters = { ...hf, sortBy: sort };
  const list = usePagedList<Lease>(JSON.stringify(filters), (page) =>
    getLeases({ ...filters, page, limit: 30 }, token)
  );

  const pins = useMemo(
    () => list.items.filter((l) => typeof l.latitude === "number" && typeof l.longitude === "number"),
    [list.items]
  );

  const changeCampus = (value: string | undefined) => {
    // Proximity options belong to a university, so they reset with it.
    setHf((f) => ({ ...f, university: value, proximity: [] }));
    setSelected(null);
    mapRef.current?.animateToRegion(campusRegion(value), 400);
  };

  const filtersBar = (
    <View style={styles.filters}>
      <View style={styles.segment}>
        {(["list", "map"] as const).map((v) => (
          <Pressable
            key={v}
            onPress={() => setView(v)}
            style={[styles.segmentItem, view === v && styles.segmentItemActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: view === v }}
          >
            <Ionicons name={v === "list" ? "list" : "map-outline"} size={15} color={view === v ? "#FFFFFF" : colors.textSecondary} />
            <Text style={[styles.segmentText, view === v && styles.segmentTextActive]}>
              {v === "list" ? "List" : "Map"}
            </Text>
          </Pressable>
        ))}
      </View>
      <ChipRow allLabel="All campuses" options={CAMPUS_OPTIONS} value={campus} onChange={changeCampus} />
      {/* Filters stays pinned; Furnished and the sort chips scroll beside it. */}
      <View style={styles.filterRow}>
        <View style={styles.pinned}>
          <Chip
            label={filterCount > 0 ? `Filters (${filterCount})` : "Filters"}
            icon="options-outline"
            active={filterCount > 0}
            onPress={() => setSheetOpen(true)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ChipRow
            allLabel="Featured"
            options={SORTS}
            value={sort}
            onChange={setSort}
            leading={
              <Chip
                label="Furnished"
                icon={hf.furnished ? "checkmark" : "bed-outline"}
                active={hf.furnished === true}
                onPress={() => setHf((f) => ({ ...f, furnished: f.furnished === true ? undefined : true }))}
              />
            }
          />
        </View>
      </View>
      <HousingFilterSheet
        visible={sheetOpen}
        value={hf}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setSheetOpen(false);
          if (next.university !== hf.university) changeCampus(next.university);
          setHf(next);
        }}
      />
    </View>
  );

  if (view === "list") {
    return (
      <FlatList
        style={styles.screen}
        data={list.items}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingCard listing={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        ListHeaderComponent={
          <View>
            {filtersBar}
            {!list.loading && !list.error && list.total > 0 ? (
              <CountText>
                {list.total} place{list.total === 1 ? "" : "s"} near campus
              </CountText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <ListState
            loading={list.loading}
            error={list.error}
            onRetry={list.reload}
            icon="business-outline"
            emptyTitle="No places match yet"
            emptyText="Try another campus or remove a filter."
          />
        }
        ListFooterComponent={
          <>
            <LoadingMore visible={list.loadingMore} />
            {!list.loading && !list.loadingMore ? <ConciergeBanner kind="place" /> : null}
          </>
        }
        contentContainerStyle={{ paddingBottom: 32 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.primary} />
        }
      />
    );
  }

  const selectedRent = selected ? rentParts(selected.monthlyRent, selected.isFixedPrice) : null;

  return (
    <View style={styles.screen}>
      {filtersBar}
      <View style={{ flex: 1 }}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={campusRegion(campus)}
          onPress={() => setSelected(null)}
          showsPointsOfInterests={false}
        >
          {CAMPUSES.map((c) => (
            <Marker
              key={`campus-${c.id}`}
              coordinate={{ latitude: c.latitude, longitude: c.longitude }}
              tracksViewChanges={false}
            >
              <View style={styles.campusPin}>
                <Ionicons name="school" size={12} color="#FFFFFF" />
                <Text style={styles.campusPinText}>{c.shortName}</Text>
              </View>
            </Marker>
          ))}
          {pins.map((l) => {
            const active = selected?.id === l.id;
            return (
              <Marker
                key={l.id}
                coordinate={{ latitude: l.latitude as number, longitude: l.longitude as number }}
                onPress={(e) => {
                  e.stopPropagation();
                  setSelected(l);
                }}
                tracksViewChanges={active}
                zIndex={active ? 10 : 1}
              >
                <View style={[styles.pricePin, active && styles.pricePinActive]}>
                  <Text style={[styles.pricePinText, active && { color: "#FFFFFF" }]}>
                    {money(l.monthlyRent) || "—"}
                  </Text>
                </View>
              </Marker>
            );
          })}
        </MapView>

        <View style={styles.mapStatus} pointerEvents="box-none">
          <View style={styles.mapPill}>
            <Text style={styles.mapPillText}>
              {list.loading ? "Loading…" : list.error ? "Couldn't load" : `${pins.length} of ${list.total} on map`}
            </Text>
          </View>
          {list.hasNext ? (
            <Pressable style={styles.mapPill} onPress={list.loadMore} accessibilityRole="button">
              <Text style={[styles.mapPillText, { color: colors.primary }]}>
                {list.loadingMore ? "Loading…" : "Load more"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {selected && selectedRent ? (
          <Pressable
            style={styles.preview}
            onPress={() => router.push({ pathname: "/listings/[id]", params: { id: selected.id } })}
            accessibilityRole="button"
          >
            {selected.images?.[0] ? (
              <Image source={{ uri: sizedImage(selected.images[0], 80) }} style={styles.previewImg} />
            ) : (
              <View style={[styles.previewImg, { backgroundColor: "#E5E7EB" }]} />
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.previewPrice}>
                {selectedRent.amount}
                <Text style={styles.previewUnit}>{selectedRent.unit}</Text>
              </Text>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selected.title}
              </Text>
              <Text style={styles.previewMeta} numberOfLines={1}>
                {[bedroomLabel(selected.bedroomType, selected.bedrooms), selected.city].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const shadow = {
  shadowColor: "#000",
  shadowOpacity: 0.12,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
};

const styles = StyleSheet.create({
  filterRow: { flexDirection: "row", alignItems: "center" },
  pinned: { paddingLeft: 16, justifyContent: "center" },
  screen: { flex: 1, backgroundColor: colors.background },
  filters: { paddingTop: 12, paddingBottom: 6, backgroundColor: colors.background },
  segment: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    borderRadius: radius.md,
    padding: 4,
    marginHorizontal: 16,
    marginBottom: 6,
  },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.sm,
  },
  segmentItemActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  segmentTextActive: { color: "#FFFFFF" },
  campusPin: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  campusPinText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  pricePin: {
    backgroundColor: "#FFFFFF",
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  pricePinActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pricePinText: { fontSize: 12, fontWeight: "700", color: colors.text },
  mapStatus: { position: "absolute", top: 12, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 8 },
  mapPill: { backgroundColor: "#FFFFFF", borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, ...shadow },
  mapPillText: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  preview: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: radius.lg,
    padding: 12,
    ...shadow,
  },
  previewImg: { width: 72, height: 72, borderRadius: radius.md },
  previewPrice: { fontSize: 17, fontWeight: "800", color: colors.text },
  previewUnit: { fontSize: 13, fontWeight: "500", color: colors.muted },
  previewTitle: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 1 },
  previewMeta: { fontSize: 13, color: colors.muted },
});
