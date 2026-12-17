import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  getCategoryLabel,
  getServices,
  SERVICE_CATEGORIES,
  type Service,
  type ServiceCategory,
  type ServiceType,
} from "@/api/services";
import { ConciergeBanner } from "@/components/ConciergeBanner";
import { InboxButton } from "@/components/InboxButton";
import { CATEGORY_ICONS, ServiceCard } from "@/components/services/ServiceCard";
import { Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

const PAGE_SIZE = 20;

type Category = ServiceCategory | "ALL";

const CATEGORIES: { key: Category; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "ALL", label: "All", icon: "star-outline" },
  ...SERVICE_CATEGORIES.map((c) => ({ key: c.value, label: c.label, icon: CATEGORY_ICONS[c.value] })),
];

export default function ServicesTab() {
  const { token, user } = useAuth();

  const [type, setType] = useState<ServiceType>("OFFER");
  const [category, setCategory] = useState<Category>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [services, setServices] = useState<Service[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [requestCount, setRequestCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ignore responses from older requests when filters change quickly.
  const requestId = useRef(0);

  // Search as you type, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(
    async (nextPage: number, mode: "replace" | "append") => {
      const id = ++requestId.current;
      setError(null);
      try {
        const res = await getServices(
          {
            type,
            category: category === "ALL" ? undefined : category,
            search: search || undefined,
            page: nextPage,
            limit: PAGE_SIZE,
          },
          token
        );
        if (id !== requestId.current) return;
        setServices((prev) => (mode === "append" ? [...prev, ...res.data] : res.data));
        setTotal(res.pagination.total);
        setPage(nextPage);
        setHasNext(res.pagination.hasNext);
      } catch (e) {
        if (id !== requestId.current) return;
        setError(e instanceof Error ? e.message : "Couldn't load services.");
      }
    },
    [type, category, search, token]
  );

  // Reload from page 1 whenever the filters change.
  useEffect(() => {
    setLoading(true);
    setServices([]);
    load(1, "replace").finally(() => setLoading(false));
  }, [load]);

  // The Requests tab shows a live count.
  useEffect(() => {
    getServices({ type: "REQUEST", page: 1, limit: 1 }, token)
      .then((r) => setRequestCount(r.pagination.total))
      .catch(() => {});
    // Refetched on tab switch so it stays current after a new request is posted.
  }, [token, type]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(1, "replace");
    setRefreshing(false);
  };

  const onEndReached = async () => {
    if (!hasNext || loadingMore || loading) return;
    setLoadingMore(true);
    await load(page + 1, "append");
    setLoadingMore(false);
  };

  const isRequestSide = type === "REQUEST";
  const canPost = user?.onboardingType === "university";

  // Always opens the create flow at its "Offer or Request" step.
  const openCreate = () => router.push("/services/create");

  const header = (
    <View>
      <View style={styles.hero}>
        <View style={styles.inboxCorner}>
          <InboxButton />
        </View>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>Live in Boston</Text>
        </View>
        <Text style={styles.heroTitle}>Find a student for anything.</Text>
        <Text style={styles.heroSubtitle}>
          Tutoring, design, photography, coaching and more, offered by students on your campus.
        </Text>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.placeholder} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search for tutoring, design, coaching…"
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}
      >
        {CATEGORIES.map((c) => {
          const active = category === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => setCategory(c.key)}
              style={[styles.categoryChip, active && styles.categoryChipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={c.icon} size={14} color={active ? "#FFFFFF" : colors.textSecondary} />
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.segment}>
        {(["OFFER", "REQUEST"] as const).map((t) => {
          const active = type === t;
          return (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {t === "OFFER" ? "Offer a Service" : "Request a Service"}
              </Text>
              {t === "REQUEST" && requestCount > 0 ? (
                <View style={[styles.badge, active && styles.badgeActive]}>
                  <Text style={[styles.badgeText, active && styles.badgeTextActive]}>
                    {requestCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.countRow}>
        <Text style={styles.count}>
          {loading
            ? " "
            : isRequestSide
              ? `${total} Request${total !== 1 ? "s" : ""}`
              : `${total} Service${total !== 1 ? "s" : ""}`}
        </Text>
        {canPost ? (
          <Pressable onPress={openCreate} style={styles.postButton} accessibilityRole="button">
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.postButtonText}>{isRequestSide ? "Post a Request" : "Offer"}</Text>
          </Pressable>
        ) : null}
      </View>

      <Message messages={error} />
    </View>
  );

  const empty = loading ? (
    <View style={styles.skeletons}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.skeleton} />
      ))}
    </View>
  ) : error ? null : (
    <View style={styles.empty}>
      <Ionicons name="search-outline" size={32} color={colors.placeholder} />
      <Text style={styles.emptyTitle}>{isRequestSide ? "No requests yet" : "No services yet"}</Text>
      <Text style={styles.emptyText}>
        {search
          ? `Nothing matches "${search}".`
          : category !== "ALL"
            ? `No ${getCategoryLabel(category).toLowerCase()} ${isRequestSide ? "requests posted" : "services available"} right now.`
            : isRequestSide
              ? "Be the first to post a request for a service you need."
              : "Be the first to offer a service to students on campus."}
      </Text>
      {canPost && !search ? (
        <Pressable onPress={openCreate} style={[styles.postButton, { marginTop: 14 }]}>
          <Text style={styles.postButtonText}>
            {isRequestSide ? "Post a Request" : "Offer Your Service"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <FlatList
        data={services}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <ServiceCard service={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} />
          ) : (
            <View style={{ marginHorizontal: -16 }}>
              <ConciergeBanner kind="service" />
            </View>
          )
        }
        contentContainerStyle={styles.list}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, paddingBottom: 32 },

  hero: { alignItems: "center", marginTop: 4, marginBottom: 16 },
  inboxCorner: { position: "absolute", top: 0, right: -16, zIndex: 1 },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(1,12,43,0.05)",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  liveText: { fontSize: 12, fontWeight: "500", color: colors.muted },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.brand,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },

  searchBox: {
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

  categoryRow: { gap: 8, paddingVertical: 14 },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.card,
  },
  categoryChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  categoryText: { fontSize: 13, fontWeight: "500", color: colors.textSecondary },
  categoryTextActive: { color: "#FFFFFF" },

  segment: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    borderRadius: radius.md,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.sm,
  },
  segmentItemActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  segmentTextActive: { color: "#FFFFFF" },
  badge: {
    minWidth: 20,
    paddingHorizontal: 6,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeActive: { backgroundColor: "#FFFFFF" },
  badgeText: { fontSize: 11, fontWeight: "700", color: "#1D4ED8" },
  badgeTextActive: { color: colors.primary },

  countRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 12,
  },
  count: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  postButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.navy,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  postButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },

  skeletons: { gap: 12 },
  skeleton: { height: 140, borderRadius: radius.lg, backgroundColor: "#E5E7EB" },
  empty: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 10 },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
});
