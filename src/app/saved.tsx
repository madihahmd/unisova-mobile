import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { clearAllSaved, getSavedItems, type SavedItem, type SavedItemType, unsaveItem } from "@/api/saved";
import { Button, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useSaved } from "@/contexts/SavedContext";
import { money, sizedImage } from "@/utils/listingFormat";

type Tab = "all" | SavedItemType;
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "accommodation", label: "Accommodation" },
  { key: "marketplace", label: "Marketplace" },
  { key: "roommate", label: "Roommate" },
];

function open(item: SavedItem) {
  if (item.type === "marketplace") {
    router.push({ pathname: "/market/[id]", params: { id: item.id } });
  } else if (item.type === "roommate") {
    // A saved roommate is a person.
    router.push({ pathname: "/user/[id]", params: { id: item.id } });
  } else {
    router.push({ pathname: "/listings/[id]", params: { id: item.id, mode: "lease" } });
  }
}

export default function SavedScreen() {
  const { token, user } = useAuth();
  const { forget, forgetAll } = useSaved();
  const [items, setItems] = useState<SavedItem[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setItems(await getSavedItems(token));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your saved items.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shown = useMemo(() => (tab === "all" ? items : items.filter((i) => i.type === tab)), [items, tab]);

  const remove = async (item: SavedItem) => {
    if (!token) return;
    setItems((prev) => prev.filter((i) => !(i.id === item.id && i.type === item.type)));
    forget(item.id);
    try {
      await unsaveItem(item.id, item.type, token);
    } catch {
      load();
    }
  };

  const clearAll = () =>
    Alert.alert("Clear all saved items?", "This removes everything you've saved.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear all",
        style: "destructive",
        onPress: async () => {
          if (!token) return;
          try {
            await clearAllSaved(token);
            setItems([]);
            forgetAll();
          } catch (e) {
            Alert.alert("Couldn't clear saved items", e instanceof Error ? e.message : "Please try again.");
          }
        },
      },
    ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "Saved",
          headerRight: () =>
            items.length > 0 ? (
              <Pressable onPress={clearAll} hitSlop={10} style={{ paddingHorizontal: 16 }}>
                <Text style={{ color: colors.error, fontWeight: "600" }}>Clear all</Text>
              </Pressable>
            ) : null,
        }}
      />
      <FlatList
        data={shown}
        keyExtractor={(i) => `${i.type}-${i.id}`}
        contentContainerStyle={{ padding: 16, paddingBottom: 32, flexGrow: 1 }}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {TABS.map((t) => {
                const count = t.key === "all" ? items.length : items.filter((i) => i.type === t.key).length;
                const active = tab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setTab(t.key)}
                    style={[styles.tab, active && styles.tabActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {t.label} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Message messages={error} />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={40} color={colors.placeholder} />
              <Text style={styles.emptyTitle}>No saved items yet</Text>
              <Text style={styles.emptyText}>Start saving items to see them here!</Text>
              <Button title="Browse Items" onPress={() => router.navigate(user?.onboardingType === "landlord" ? "/lease" : "/")} style={{ marginTop: 16, paddingHorizontal: 24 }} />
            </View>
          )
        }
        renderItem={({ item }) => {
          const facts =
            item.type === "marketplace"
              ? [item.condition, item.brand].filter(Boolean).join(" · ")
              : [
                  item.bedrooms ? `${item.bedrooms} bed` : null,
                  item.bathrooms ? `${item.bathrooms} bath` : null,
                  item.location,
                ]
                  .filter(Boolean)
                  .join(" · ");
          return (
            <Pressable onPress={() => open(item)} style={styles.card} accessibilityRole="button">
              {item.image ? (
                <Image source={{ uri: sizedImage(item.image, 200) }} style={styles.photo} />
              ) : (
                <View style={[styles.photo, styles.noPhoto]}>
                  <Ionicons
                    name={item.type === "marketplace" ? "pricetag-outline" : item.type === "roommate" ? "person-outline" : "home-outline"}
                    size={24}
                    color={colors.placeholder}
                  />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.kind}>
                  {item.type === "marketplace" ? "Marketplace" : item.type === "roommate" ? "Roommate" : "Accommodation"}
                </Text>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.price !== undefined && item.price !== null ? (
                  <Text style={styles.price}>
                    {money(item.price)}
                    {item.type !== "marketplace" ? <Text style={styles.unit}>/mo</Text> : null}
                  </Text>
                ) : null}
                {facts ? (
                  <Text style={styles.facts} numberOfLines={1}>
                    {facts}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => remove(item)} hitSlop={10} accessibilityLabel="Remove from saved">
                <Ionicons name="heart" size={22} color={colors.error} />
              </Pressable>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tabs: { gap: 8, paddingBottom: 14 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.card,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  tabTextActive: { color: "#FFFFFF" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  photo: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.divider },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  kind: { fontSize: 11, fontWeight: "700", color: colors.primary, textTransform: "uppercase" },
  title: { fontSize: 15, fontWeight: "600", color: colors.text, marginTop: 2 },
  price: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 4 },
  unit: { fontSize: 12, fontWeight: "500", color: colors.muted },
  facts: { fontSize: 12, color: colors.muted, marginTop: 2 },
  empty: { alignItems: "center", paddingTop: 60, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
});
