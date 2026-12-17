import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import {
  type Application,
  applicationStatus,
  deleteService,
  getEditableProfile,
  getLeaseApplications,
  getMyApplications,
  getMyItems,
  getMyLeases,
  getMyServices,
  getPublicProfile,
  type PublicProfile,
  resubmitItem,
  resubmitLease,
  resubmitService,
  setItemSold,
  unlistItem,
  unlistLease,
  unlistService,
  updateProfile,
} from "@/api/account";
import type { Lease } from "@/api/listings";
import type { MarketplaceItem } from "@/api/marketplace";
import { getCategoryLabel, type Service } from "@/api/services";
import { StatusPill } from "@/components/ActionSheet";
import { Avatar } from "@/components/Avatar";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useSaved } from "@/contexts/SavedContext";
import { money, sizedImage } from "@/utils/listingFormat";

// Dashboard in phone order: [My Rental | My Properties] toggle, then home,
// applications, marketplace, services or the landlord's properties, then the
// profile card, roommates, help and the menu.

type IconName = React.ComponentProps<typeof Ionicons>["name"];
type Tone = "green" | "amber" | "red" | "gray" | "blue";

// Fields the dashboard uses that the shared types don't list.
type Extra = { pendingSubmittedAt?: string | null; adminRejectionReason?: string | null; status?: string };
type MyItem = MarketplaceItem & Extra;
type MyService = Service & Extra;
type MyLease = Lease &
  Extra & {
    hidden?: boolean;
    updatedAt?: string;
    leaseStartDate?: string;
    leaseEndDate?: string;
    buildingGroup?: { name?: string } | null;
  };

const VISIBLE_STATUSES = ["ACTIVE", "PENDING", "REJECTED", "UNLISTED"];

function propertyStatus(status?: string): { label: string; tone: Tone } {
  switch ((status ?? "").toUpperCase()) {
    case "VACANT":
    case "ACTIVE":
      return { label: "Vacant", tone: "green" };
    case "OCCUPIED":
    case "RENTED":
      return { label: "Occupied", tone: "blue" };
    case "MAINTENANCE":
      return { label: "Maintenance", tone: "amber" };
    case "DRAFT":
      return { label: "Draft", tone: "gray" };
    case "PENDING":
      return { label: "Pending", tone: "amber" };
    case "REJECTED":
      return { label: "Rejected", tone: "red" };
    case "EXPIRED":
      return { label: "Expired", tone: "red" };
    case "DELETED":
      return { label: "Deleted", tone: "red" };
    case "UNLISTED":
      return { label: "Unlisted", tone: "gray" };
    default:
      return { label: status ?? "", tone: "gray" };
  }
}

function servicePrice(s: Service): string {
  if (s.pricingType === "HOURLY" && s.hourlyRate) return `$${s.hourlyRate}/hr`;
  if (s.pricingType === "FIXED" && s.fixedPrice) return `$${s.fixedPrice}`;
  if (s.pricingType === "BOTH") {
    const parts = [s.hourlyRate && `$${s.hourlyRate}/hr`, s.fixedPrice && `$${s.fixedPrice}`].filter(Boolean);
    return parts.join(" / ") || "Contact for pricing";
  }
  return "Contact for pricing";
}

function serviceIcon(category: string): { name: IconName; color: string } {
  switch (category) {
    case "TUTORING_COACHING":
      return { name: "school-outline", color: "#3B82F6" };
    case "CREATIVE_PROFESSIONAL":
      return { name: "color-palette-outline", color: "#A855F7" };
    case "COMMUNITY_EVERYDAY":
      return { name: "briefcase-outline", color: "#F43F5E" };
    default:
      return { name: "briefcase-outline", color: colors.muted };
  }
}

const RANGED = new Set(["LESS_THAN_6", "MORE_THAN_1_YEAR", "FLEXIBLE"]);
const CLAUSE: Record<string, string> = {
  "12_MONTHS": "for 1 year",
  LESS_THAN_6: "for under 6 months",
  MORE_THAN_1_YEAR: "for over 1 year",
  FLEXIBLE: "· Flexible",
};
const shortDate = (iso?: string | null) =>
  iso
    ? new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
function availability(startIso?: string | null, endIso?: string | null, category?: string | null) {
  const start = startIso ? shortDate(startIso) : null;
  const end = !(category && RANGED.has(category)) && endIso ? shortDate(endIso) : null;
  const line = start && end ? `From ${start} → ${end}` : start ? `From ${start}` : "Available now";
  const clause = category ? CLAUSE[category] : null;
  return clause ? `${line} ${clause}` : line;
}

export default function ProfileTab() {
  const { user, token, signOut, refreshUser } = useAuth();
  const { count: savedCount } = useSaved();
  const isUni = user?.onboardingType === "university";
  const verified = (user?.accountVerificationStatus ?? "APPROVED").toUpperCase() === "APPROVED";

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [view, setView] = useState<"tenant" | "landlord" | null>(null);
  const [properties, setProperties] = useState<MyLease[]>([]);
  const [propsState, setPropsState] = useState<"loading" | "ready" | "error">("loading");
  const [pendingApps, setPendingApps] = useState<Record<string, number>>({});
  const [applications, setApplications] = useState<Application[]>([]);
  const [items, setItems] = useState<MyItem[]>([]);
  const [services, setServices] = useState<MyService[]>([]);
  const [roommate, setRoommate] = useState<{ wants: boolean; gender: "MALE" | "FEMALE" | "ANY" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showSold, setShowSold] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [showAllServices, setShowAllServices] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);

  const loadProperties = useCallback(async () => {
    if (!token) return;
    setPropsState("loading");
    try {
      const list = (await getMyLeases(token)) as MyLease[];
      setProperties(list);
      setPropsState("ready");
      // Pending tenant requests per listing, for the badge on the button.
      const counts: Record<string, number> = {};
      await Promise.all(
        list
          .filter((p) => !["DRAFT", "REJECTED", "UNLISTED"].includes((p.status ?? "").toUpperCase()))
          .map((p) =>
            getLeaseApplications(p.id, token)
              .then((apps) => {
                counts[p.id] = apps.filter((a) => a.status === "UNDER_REVIEW" || a.status === "SUBMITTED").length;
              })
              .catch(() => {})
          )
      );
      setPendingApps(counts);
    } catch {
      setPropsState("error");
    }
  }, [token]);

  const load = useCallback(async () => {
    if (!token || !user) return;
    // Each part loads on its own so one failure doesn't blank the page.
    const tasks: Promise<unknown>[] = [
      getPublicProfile(user.id, token)
        .then((p) => {
          setProfile(p);
          // Landlords open on My Properties.
          setView((v) => v ?? ((p.role === "landlord" || p.role === "both") && !isUni ? "landlord" : "tenant"));
        })
        .catch(() => {
          setView((v) => v ?? (isUni ? "tenant" : "landlord"));
        }),
      loadProperties(),
      getMyApplications(token).then(setApplications).catch(() => {}),
    ];
    if (isUni) {
      tasks.push(
        getMyItems(token).then((x) => setItems(x as MyItem[])).catch(() => {}),
        getMyServices(token).then((x) => setServices(x as MyService[])).catch(() => {}),
        getEditableProfile(token)
          .then((p) => setRoommate({ wants: !!p.wantsToBeRoommate, gender: p.roommateGenderPreference ?? "ANY" }))
          .catch(() => {})
      );
    }
    await Promise.all(tasks);
  }, [token, user, isUni, loadProperties]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(), refreshUser()]);
    setRefreshing(false);
  };

  // Runs a dashboard button, shows "Updating…" on it, then reloads that list.
  const act = async (key: string, fn: () => Promise<unknown>, after: () => Promise<unknown> | void) => {
    setBusy(key);
    try {
      await fn();
      await after();
    } catch (e) {
      Alert.alert("Something went wrong", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(null);
    }
  };
  const reloadItems = async () => {
    if (token) setItems((await getMyItems(token)) as MyItem[]);
  };
  const reloadServices = async () => {
    if (token) setServices((await getMyServices(token)) as MyService[]);
  };

  const saveRoommate = async (next: { wants: boolean; gender: "MALE" | "FEMALE" | "ANY" }) => {
    if (!token) return;
    const prev = roommate;
    setRoommate(next);
    try {
      await updateProfile({ wantsToBeRoommate: next.wants, roommateGenderPreference: next.gender }, token);
    } catch (e) {
      setRoommate(prev);
      Alert.alert("Couldn't update", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const activeItems = useMemo(
    () => items.filter((i) => !i.sold && VISIBLE_STATUSES.includes((i.status ?? "").toUpperCase())),
    [items]
  );
  const soldItems = useMemo(() => items.filter((i) => i.sold || (i.status ?? "").toUpperCase() === "SOLD"), [items]);
  const activeServices = useMemo(
    () => services.filter((s) => VISIBLE_STATUSES.includes((s.status ?? "").toUpperCase())),
    [services]
  );

  const stats = useMemo(() => {
    const st = (p: MyLease) => (p.status ?? "").toUpperCase();
    const occupied = properties.filter((p) => st(p) === "OCCUPIED" || st(p) === "RENTED");
    return {
      total: properties.length,
      occupied: occupied.length,
      vacant: properties.filter((p) => st(p) === "VACANT" || st(p) === "ACTIVE").length,
      income: occupied.reduce((sum, p) => sum + (Number(p.monthlyRent) || 0), 0),
    };
  }, [properties]);

  if (!user || !token) return null;

  const avatarUrl = profile?.avatarUrl ?? user.avatarUrl;
  const showToggle = !isUni || properties.length > 0;
  const activeView = view ?? (isUni ? "tenant" : "landlord");

  // ---- Profile card ---------------------------------------------------------
  const profileCard = (
    <View style={styles.card}>
      <View style={styles.cardHeadRow}>
        <Text style={styles.caps}>Profile</Text>
        <Pressable onPress={() => router.push("/profile/edit")} hitSlop={8} style={styles.inlineLink}>
          <Ionicons name="pencil-outline" size={14} color={colors.primary} />
          <Text style={styles.linkText}>Edit</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={() => router.push({ pathname: "/user/[id]", params: { id: user.id } })}
        style={styles.profileRow}
        accessibilityLabel="View your public profile"
      >
        <View style={styles.avatarRing}>
          <Avatar url={avatarUrl} name={user.firstName} lastName={user.lastName} size={56} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {user.firstName} {user.lastName}
            </Text>
            {profile?.verified ? <Ionicons name="checkmark-circle" size={16} color="#3B82F6" /> : null}
          </View>
          <Text style={styles.muted} numberOfLines={1}>
            {user.email}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
      </Pressable>
    </View>
  );

  const roommateCard =
    isUni && roommate ? (
      <View style={[styles.card, { padding: 0 }]}>
        <View style={styles.cardHead}>
          <Text style={styles.caps}>Roommates</Text>
        </View>
        <View style={{ padding: 16, gap: 12 }}>
          <View style={styles.softBox}>
            <View style={[styles.iconCircle, { backgroundColor: roommate.wants ? colors.successSoft : colors.divider }]}>
              <Ionicons name="people-outline" size={20} color={roommate.wants ? colors.success : colors.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Available as Roommate</Text>
              <Text style={styles.small}>Let others find you in roommate search</Text>
            </View>
            <Switch
              value={roommate.wants}
              onValueChange={(v) => saveRoommate({ ...roommate, wants: v })}
              trackColor={{ true: "#22C55E", false: colors.divider }}
              thumbColor="#FFFFFF"
            />
          </View>
          {roommate.wants ? (
            <View style={[styles.softBox, { flexDirection: "column", alignItems: "stretch" }]}>
              <Text style={styles.rowTitle}>Roommate Gender Preference</Text>
              <Text style={[styles.small, { marginBottom: 10 }]}>Select who you&apos;d be comfortable living with</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["ANY", "MALE", "FEMALE"] as const).map((g) => {
                  const on = roommate.gender === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => saveRoommate({ ...roommate, gender: g })}
                      style={[styles.segment, on && styles.segmentOn]}
                    >
                      <Text style={[styles.segmentText, on && { color: "#FFFFFF" }]}>
                        {g === "ANY" ? "Any" : g === "MALE" ? "Male" : "Female"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          <Pressable onPress={() => router.push("/roommate")} style={styles.softBox}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="search-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Find Roommates</Text>
              <Text style={styles.small}>Browse compatible roommates</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
          </Pressable>
        </View>
      </View>
    ) : null;

  const helpCard = (
    <Pressable onPress={() => router.push("/support")} style={styles.helpCard} accessibilityRole="button">
      <View style={styles.helpIcon}>
        <Ionicons name="help-circle-outline" size={22} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.helpTitle}>Need Help?</Text>
        <Text style={styles.helpText}>Contact Support Team</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
    </Pressable>
  );

  // ---- Student ("My Rental") view -------------------------------------------
  const tenantView = (
    <>
      {/* There's no active-rental data yet, so this always shows. */}
      <View style={[styles.card, styles.centerCard]}>
        <View style={styles.bigIcon}>
          <Ionicons name="home-outline" size={36} color={colors.placeholder} />
        </View>
        <Text style={styles.h3}>No Active Rental</Text>
        <Text style={[styles.muted, { textAlign: "center", marginBottom: 18 }]}>
          You don&apos;t have an active rental yet. Browse available listings to find your perfect home.
        </Text>
        <Pressable onPress={() => router.navigate("/lease")} style={[styles.pillBtn, styles.pillBlue, styles.pillBig]}>
          <Ionicons name="search-outline" size={16} color="#FFFFFF" />
          <Text style={[styles.pillText, { color: "#FFFFFF" }]}>Browse Listings</Text>
        </Pressable>
      </View>

      {applications.length > 0 ? (
        <View style={[styles.card, { padding: 0 }]}>
          <View style={styles.cardHead}>
            <Text style={styles.h2}>My Applications</Text>
          </View>
          {applications.map((a, i) => {
            const s = applicationStatus(a.status);
            return (
              <View key={a.id} style={[styles.listRow, i > 0 && styles.rowDivider]}>
                <Pressable
                  onPress={() => a.lease?.id && router.push({ pathname: "/listings/[id]", params: { id: a.lease.id, mode: "lease" } })}
                  style={{ flexDirection: "row", gap: 12, flex: 1, minWidth: 0 }}
                >
                  <Thumb url={a.lease?.images?.[0]} icon="home-outline" size={64} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {a.lease?.title || a.lease?.address || "Property Application"}
                    </Text>
                    <Text style={styles.small} numberOfLines={1}>
                      {a.lease?.address}, {a.lease?.city}
                    </Text>
                    <Text style={[styles.small, { marginTop: 4 }]}>Applied {shortDate(a.createdAt)}</Text>
                    {a.status === "REJECTED" && a.rejectionReason ? (
                      <Text style={[styles.small, { color: colors.error, marginTop: 4 }]}>Reason: {a.rejectionReason}</Text>
                    ) : null}
                  </View>
                </Pressable>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <StatusPill label={s.label} tone={s.tone} />
                  {a.status === "REJECTED" && a.lease?.id ? (
                    <PillButton
                      label="Reapply"
                      tone="blue"
                      onPress={() => router.push({ pathname: "/apply/[leaseId]", params: { leaseId: a.lease!.id } })}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {isUni ? (
        <>
          {activeItems.length > 0 ? (
            <View style={[styles.card, { padding: 0 }]}>
              <View style={[styles.cardHead, styles.cardHeadRow]}>
                <View>
                  <Text style={styles.h2}>My Marketplace Listings</Text>
                  <Text style={styles.small}>
                    {activeItems.length} listing{activeItems.length !== 1 ? "s" : ""}
                  </Text>
                </View>
                <Pressable onPress={() => router.push("/market/sell")} hitSlop={8}>
                  <Text style={styles.linkText}>+ Add New</Text>
                </Pressable>
              </View>
              {(showAllItems ? activeItems : activeItems.slice(0, 5)).map((item, idx) => {
                const st = (item.status ?? "").toUpperCase();
                return (
                  <View key={item.id} style={[styles.listBlock, idx > 0 && styles.rowDivider]}>
                    <Pressable
                      onPress={() => router.push({ pathname: "/market/[id]", params: { id: item.id } })}
                      style={{ flexDirection: "row", gap: 12 }}
                    >
                      <Thumb url={item.images?.[0]} icon="bag-outline" size={56} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Badges status={st} pending={!!item.pendingSubmittedAt} showActive={false} />
                        <Text style={styles.priceText}>{money(item.price)}</Text>
                        <Text style={styles.small}>{item.category}</Text>
                      </View>
                    </Pressable>
                    <View style={styles.btnRow}>
                      <PillButton
                        label="Edit"
                        tone="blueSoft"
                        onPress={() => router.push({ pathname: "/market/sell", params: { id: item.id } })}
                      />
                      {st === "ACTIVE" ? (
                        <>
                          <PillButton
                            label={busy === `sold-${item.id}` ? "Updating..." : "Mark Sold"}
                            tone="greenSoft"
                            disabled={!!busy}
                            onPress={() => act(`sold-${item.id}`, () => setItemSold(item.id, true, token), reloadItems)}
                          />
                          <PillButton
                            label={busy === `unlist-${item.id}` ? "Unlisting..." : "Unlist"}
                            tone="gray"
                            disabled={!!busy}
                            onPress={() => act(`unlist-${item.id}`, () => unlistItem(item.id, token), reloadItems)}
                          />
                        </>
                      ) : null}
                      {st === "REJECTED" || st === "UNLISTED" ? (
                        <PillButton
                          label={busy === `resubmit-${item.id}` ? "Submitting..." : "Submit for Review"}
                          tone="blue"
                          disabled={!!busy}
                          onPress={() => act(`resubmit-${item.id}`, () => resubmitItem(item.id, token), reloadItems)}
                        />
                      ) : null}
                    </View>
                    {st === "REJECTED" && item.adminRejectionReason ? <Rejection reason={item.adminRejectionReason} /> : null}
                  </View>
                );
              })}
              {activeItems.length > 5 && !showAllItems ? (
                <Pressable onPress={() => setShowAllItems(true)} style={styles.viewAll}>
                  <Text style={styles.linkText}>View all {activeItems.length} listings →</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {soldItems.length > 0 ? (
            <View style={[styles.card, { padding: 0 }]}>
              <Pressable onPress={() => setShowSold((v) => !v)} style={[styles.cardHead, styles.cardHeadRow, !showSold && { borderBottomWidth: 0 }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={[styles.h2, { color: colors.muted, fontSize: 15 }]}>Sold Items</Text>
                  <Text style={styles.countChip}>{soldItems.length}</Text>
                </View>
                <Ionicons name={showSold ? "chevron-up" : "chevron-down"} size={18} color={colors.placeholder} />
              </Pressable>
              {showSold
                ? soldItems.map((item, idx) => (
                    <View key={item.id} style={[styles.listRow, idx > 0 && styles.rowDivider]}>
                      <Thumb url={item.images?.[0]} icon="bag-outline" size={52} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.muted}>{money(item.price)}</Text>
                      </View>
                      <PillButton
                        label={busy === `relist-${item.id}` ? "Updating..." : "Relist"}
                        tone="blueSoft"
                        disabled={!!busy}
                        onPress={() => act(`relist-${item.id}`, () => setItemSold(item.id, false, token), reloadItems)}
                      />
                    </View>
                  ))
                : null}
            </View>
          ) : null}

          {activeItems.length === 0 ? (
            <Cta
              icon="bag-outline"
              color="#9333EA"
              soft="#FAF5FF"
              title="Sell Your Items"
              text="List furniture, textbooks, electronics & more"
              cta="Start Selling"
              onPress={() => router.push("/market/sell")}
            />
          ) : null}

          {activeServices.length > 0 ? (
            <View style={[styles.card, { padding: 0 }]}>
              <View style={[styles.cardHead, styles.cardHeadRow]}>
                <View>
                  <Text style={styles.h2}>My Services</Text>
                  <Text style={styles.small}>
                    {activeServices.length} service{activeServices.length !== 1 ? "s" : ""}
                  </Text>
                </View>
                <Pressable onPress={() => router.push("/services/create")} hitSlop={8}>
                  <Text style={styles.linkText}>+ Offer New Service</Text>
                </Pressable>
              </View>
              {(showAllServices ? activeServices : activeServices.slice(0, 5)).map((s, idx) => {
                const st = (s.status ?? "").toUpperCase();
                const icon = serviceIcon(s.category);
                return (
                  <View key={s.id} style={[styles.listBlock, idx > 0 && styles.rowDivider]}>
                    <Pressable
                      onPress={() => router.push({ pathname: "/services/[id]", params: { id: s.id } })}
                      style={{ flexDirection: "row", gap: 12 }}
                    >
                      <View style={[styles.thumb, styles.thumbIcon, { width: 56, height: 56 }]}>
                        <Ionicons name={icon.name} size={24} color={icon.color} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {s.title}
                        </Text>
                        <Badges status={st} pending={!!s.pendingSubmittedAt} showActive />
                        <Text style={styles.priceText}>{servicePrice(s)}</Text>
                        <Text style={styles.small}>{getCategoryLabel(s.category)}</Text>
                      </View>
                    </Pressable>
                    <View style={styles.btnRow}>
                      <PillButton
                        label="Edit"
                        tone="blueSoft"
                        onPress={() => router.push({ pathname: "/services/create", params: { id: s.id } })}
                      />
                      {st === "ACTIVE" ? (
                        <PillButton
                          label={busy === `sunlist-${s.id}` ? "Unlisting..." : "Unlist"}
                          tone="gray"
                          disabled={!!busy}
                          onPress={() => act(`sunlist-${s.id}`, () => unlistService(s.id, token), reloadServices)}
                        />
                      ) : null}
                      {st === "REJECTED" || st === "UNLISTED" ? (
                        <PillButton
                          label={busy === `sresubmit-${s.id}` ? "Submitting..." : "Submit for Review"}
                          tone="blue"
                          disabled={!!busy}
                          onPress={() => act(`sresubmit-${s.id}`, () => resubmitService(s.id, token), reloadServices)}
                        />
                      ) : null}
                      <PillButton
                        label={busy === `sdelete-${s.id}` ? "Deleting..." : "Delete"}
                        tone="redSoft"
                        disabled={!!busy}
                        onPress={() =>
                          Alert.alert("Delete this service?", "This can't be undone.", [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => act(`sdelete-${s.id}`, () => deleteService(s.id, token), reloadServices),
                            },
                          ])
                        }
                      />
                    </View>
                    {st === "REJECTED" && s.adminRejectionReason ? <Rejection reason={s.adminRejectionReason} /> : null}
                  </View>
                );
              })}
              {activeServices.length > 5 && !showAllServices ? (
                <Pressable onPress={() => setShowAllServices(true)} style={styles.viewAll}>
                  <Text style={styles.linkText}>View all {activeServices.length} services →</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <Cta
              icon="briefcase-outline"
              color="#2563EB"
              soft={colors.primarySoft}
              title="Offer Your Services"
              text="Tutoring, design, tech, fitness & more"
              cta="Get Started"
              onPress={() => router.push("/services/create")}
            />
          )}
        </>
      ) : null}

      {profileCard}
      {roommateCard}
      {helpCard}
    </>
  );

  // ---- Landlord ("My Properties") view --------------------------------------
  const rentals = properties.filter((p) => !p.isSublet);
  const subleases = properties.filter((p) => p.isSublet);
  const groups = new Map<string, MyLease[]>();
  const solo: MyLease[] = [];
  for (const r of rentals) {
    if (r.buildingGroupId) groups.set(r.buildingGroupId, [...(groups.get(r.buildingGroupId) ?? []), r]);
    else solo.push(r);
  }

  const propertyCard = (p: MyLease, nested?: boolean) => {
    const s = propertyStatus(p.status);
    const st = (p.status ?? "").toUpperCase();
    const pending = pendingApps[p.id] ?? 0;
    const rent = p.isSublet && p.subletRent ? p.subletRent : p.monthlyRent;
    return (
      <View key={p.id} style={[styles.propCard, nested && { paddingHorizontal: 0 }]}>
        <Pressable onPress={() => router.push({ pathname: "/listings/[id]", params: { id: p.id, mode: "lease" } })}>
          <Thumb url={p.images?.[0]} icon="home-outline" wide />
        </Pressable>
        <View style={styles.propHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.propTitle}>{p.title || p.address}</Text>
            {p.title ? (
              <Text style={styles.muted}>
                {p.address}, {p.city}
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            {p.pendingSubmittedAt ? <StatusPill label="Changes under review" tone="blue" /> : null}
            <StatusPill label={s.label} tone={s.tone} />
          </View>
        </View>
        <Text style={styles.muted}>
          ${(Number(rent) || 0).toLocaleString()}/month
          {p.bedrooms ? ` • ${p.bedrooms} bed` : ""}
          {p.bathrooms ? ` • ${p.bathrooms} bath` : ""}
        </Text>
        <Text style={[styles.small, { color: colors.placeholder }]}>
          {availability(p.leaseStartDate, p.leaseEndDate, p.leaseLengthOptions?.[0])}
        </Text>
        {p.isSublet && p.updatedAt ? (
          <Text style={[styles.small, { color: "#3B82F6" }]}>Subleased on {shortDate(p.updatedAt)}</Text>
        ) : null}
        {p.hidden ? (
          <View style={styles.removedBox}>
            <Text style={[styles.small, { fontWeight: "700", color: colors.textSecondary }]}>Removed by Admin</Text>
            <Text style={styles.small}>
              This listing has been removed and cannot be edited or resubmitted. Contact support for details.
            </Text>
          </View>
        ) : null}
        {st === "REJECTED" && !p.hidden && p.adminRejectionReason ? <Rejection reason={p.adminRejectionReason} /> : null}
        <View style={styles.btnRow}>
          <PillButton
            label="View"
            tone="outline"
            onPress={() => router.push({ pathname: "/listings/[id]", params: { id: p.id, mode: "lease" } })}
          />
          {!p.hidden ? (
            <PillButton label="Edit" tone="outline" onPress={() => router.push({ pathname: "/lease/create", params: { id: p.id } })} />
          ) : null}
          {!p.hidden && (st === "VACANT" || st === "ACTIVE") ? (
            <PillButton
              label={busy === `lunlist-${p.id}` ? "Unlisting..." : "Unlist"}
              tone="outline"
              disabled={!!busy}
              onPress={() => act(`lunlist-${p.id}`, () => unlistLease(p.id, token), loadProperties)}
            />
          ) : null}
          {!p.hidden && (st === "REJECTED" || st === "UNLISTED") ? (
            <PillButton
              label={busy === `lresubmit-${p.id}` ? "Submitting..." : "Submit for Review"}
              tone="blue"
              disabled={!!busy}
              onPress={() => act(`lresubmit-${p.id}`, () => resubmitLease(p.id, token), loadProperties)}
            />
          ) : null}
          {st !== "DRAFT" && st !== "REJECTED" && st !== "UNLISTED" ? (
            <View>
              <PillButton
                label="Tenant Requests"
                tone={pending > 0 ? "blue" : "outline"}
                onPress={() => router.push({ pathname: "/my-listing/[id]", params: { id: p.id, title: p.title || p.address } })}
              />
              {pending > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{pending}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {st === "DRAFT" ? <Text style={[styles.small, { marginLeft: "auto" }]}>Not published yet</Text> : null}
        </View>
      </View>
    );
  };

  const groupCard = (groupId: string, units: MyLease[]) => {
    const name = units[0].buildingGroup?.name ?? units[0].address;
    const firstImage = units.find((u) => u.images?.length)?.images[0];
    const count = (s: string) => units.filter((u) => (u.status ?? "").toUpperCase() === s).length;
    const open = openGroups.has(groupId);
    return (
      <View key={`group-${groupId}`} style={styles.propCard}>
        <View>
          <Thumb url={firstImage} icon="business-outline" wide />
          <Text style={styles.buildingTag}>Building · {units.length} units</Text>
        </View>
        <Text style={styles.propTitle}>{name}</Text>
        <Text style={styles.muted}>
          {units[0].address}, {units[0].city}
        </Text>
        <Text style={[styles.muted, { marginTop: 2 }]}>
          {units.length} unit{units.length === 1 ? "" : "s"}
          {count("VACANT") ? ` · ${count("VACANT")} vacant` : ""}
          {count("ACTIVE") ? ` · ${count("ACTIVE")} active` : ""}
          {count("PENDING") ? ` · ${count("PENDING")} pending` : ""}
        </Text>
        <View style={styles.btnRow}>
          <PillButton
            label="Edit all in batch"
            tone="blue"
            onPress={() => router.push({ pathname: "/lease/bulk", params: { groupId } })}
          />
          <PillButton
            label={open ? "Hide units" : `Show units (${units.length})`}
            tone="outline"
            onPress={() =>
              setOpenGroups((prev) => {
                const next = new Set(prev);
                if (next.has(groupId)) next.delete(groupId);
                else next.add(groupId);
                return next;
              })
            }
          />
        </View>
        {open ? <View style={styles.groupUnits}>{units.map((u) => propertyCard(u, true))}</View> : null}
      </View>
    );
  };

  const landlordView = (
    <>
      <View style={styles.statsGrid}>
        <Stat icon="eye-outline" color="#2563EB" soft={colors.primarySoft} value={stats.total} label="Total Properties" />
        <Stat icon="people-outline" color="#16A34A" soft={colors.successSoft} value={stats.occupied} label="Occupied" />
        <Stat icon="eye-outline" color="#EA580C" soft="#FFF7ED" value={stats.vacant} label="Vacant" />
        <View style={[styles.stat, { backgroundColor: "#16A34A", borderColor: "#16A34A" }]}>
          <View style={[styles.statIcon, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
            <Ionicons name="cash-outline" size={20} color="#FFFFFF" />
          </View>
          <Text style={[styles.statValue, { color: "#FFFFFF" }]}>${stats.income.toLocaleString()}</Text>
          <Text style={[styles.small, { color: "rgba(255,255,255,0.8)" }]}>Monthly Income</Text>
        </View>
      </View>

      <View style={[styles.card, { padding: 0 }]}>
        <View style={[styles.cardHead, styles.cardHeadRow]}>
          <Text style={styles.h2}>My Properties</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable onPress={loadProperties} disabled={propsState === "loading"} hitSlop={8} accessibilityLabel="Refresh">
              <Ionicons name="refresh" size={18} color={colors.muted} />
            </Pressable>
            <PillButton label="+ Add Property" tone="blue" onPress={() => router.push("/lease/create")} />
          </View>
        </View>
        {propsState === "loading" && !properties.length ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.muted, { marginTop: 10 }]}>Loading your properties...</Text>
          </View>
        ) : propsState === "error" ? (
          <View style={styles.stateBox}>
            <Text style={[styles.muted, { color: colors.error, marginBottom: 10 }]}>Failed to load properties</Text>
            <PillButton label="Try Again" tone="blue" onPress={loadProperties} />
          </View>
        ) : properties.length === 0 ? (
          <View style={styles.stateBox}>
            <View style={styles.bigIcon}>
              <Ionicons name="eye-outline" size={30} color={colors.placeholder} />
            </View>
            <Text style={styles.h3}>No properties yet</Text>
            <Text style={[styles.muted, { marginBottom: 14, textAlign: "center" }]}>
              Start by adding your first property to lease
            </Text>
            <PillButton label="+ Add Property" tone="blue" onPress={() => router.push("/lease/create")} />
          </View>
        ) : (
          <>
            {rentals.length > 0 ? (
              <>
                <Text style={styles.groupHeading}>Apartments You Are Renting ({rentals.length})</Text>
                {Array.from(groups.entries()).map(([id, units]) => groupCard(id, units))}
                {solo.map((p) => propertyCard(p))}
              </>
            ) : null}
            {subleases.length > 0 ? (
              <>
                <Text style={[styles.groupHeading, styles.subleaseHeading]}>
                  Apartments You Are Subleasing ({subleases.length})
                </Text>
                {subleases.map((p) => propertyCard(p))}
              </>
            ) : null}
          </>
        )}
      </View>

      {profileCard}

      <View style={styles.card}>
        <Text style={[styles.h2, { marginBottom: 14 }]}>Income Summary</Text>
        <View style={styles.sumRow}>
          <Text style={styles.muted}>Collected this month</Text>
          <Text style={[styles.sumValue, { color: colors.success }]}>$0</Text>
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.muted}>Pending payments</Text>
          <Text style={styles.sumValue}>$0</Text>
        </View>
        <View style={[styles.sumRow, styles.sumTotal]}>
          <Text style={[styles.muted, { color: colors.textSecondary, fontWeight: "600" }]}>Total expected</Text>
          <Text style={[styles.sumValue, { fontSize: 16, fontWeight: "800" }]}>${stats.income.toLocaleString()}</Text>
        </View>
      </View>

      {roommateCard}
      {helpCard}
    </>
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Unverified accounts: prompt to verify. */}
      {isUni && !verified ? (
        <Pressable onPress={() => router.push("/verify")} style={styles.verifyBanner} accessibilityRole="button">
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={styles.verifyTitle}>
              {(user.accountVerificationStatus ?? "").toUpperCase() === "PENDING_REVIEW"
                ? "Verification under review"
                : "Verify your university affiliation"}
            </Text>
            <Text style={styles.verifyText}>Messages, Saved and posting open up once you&apos;re verified.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.warning} />
        </Pressable>
      ) : null}

      {showToggle ? (
        <View style={styles.toggleBar}>
          <View style={styles.toggle}>
            {(["tenant", "landlord"] as const).map((v) => (
              <Pressable key={v} onPress={() => setView(v)} style={[styles.toggleBtn, activeView === v && styles.toggleOn]}>
                <Text style={[styles.toggleText, activeView === v && { color: "#FFFFFF" }]}>
                  {v === "tenant" ? "My Rental" : "My Properties"}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => router.push("/lease/create")} style={styles.listBtn}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.listBtnText}>{isUni ? "Sublease a Property" : "List Your Property"}</Text>
          </Pressable>
        </View>
      ) : null}

      {activeView === "landlord" && showToggle ? landlordView : tenantView}

      <View style={[styles.card, { padding: 6 }]}>
        <MenuRow icon="person-circle-outline" label="My Profile" onPress={() => router.push("/profile/edit")} />
        <MenuRow
          icon="chatbubbles-outline"
          label="Messages"
          disabledReason={!verified ? "Available once your profile is verified" : undefined}
          onPress={() => router.push("/messages")}
        />
        <MenuRow
          icon="bookmark-outline"
          label="Saved"
          count={savedCount}
          disabledReason={!verified ? "Available once your profile is verified" : undefined}
          onPress={() => router.push("/saved")}
        />
        <MenuRow icon="chatbubble-ellipses-outline" label="Contact Support" onPress={() => router.push("/support")} />
        <MenuRow icon="information-circle-outline" label="About Us" onPress={() => Linking.openURL(`${WEB_URL}/about`)} />
        <MenuRow icon="briefcase-outline" label="Careers" onPress={() => Linking.openURL(`${WEB_URL}/career`)} />
        <MenuRow icon="videocam-outline" label="Content Creators?" onPress={() => Linking.openURL(`${WEB_URL}/creators`)} />
        <MenuRow icon="clipboard-outline" label="Terms & Conditions" onPress={() => Linking.openURL(`${WEB_URL}/tos`)} />
        <MenuRow
          icon="log-out-outline"
          label="Log Out"
          last
          onPress={() =>
            Alert.alert("Log out?", undefined, [
              { text: "Cancel", style: "cancel" },
              { text: "Log Out", style: "destructive", onPress: () => signOut() },
            ])
          }
        />
      </View>
    </ScrollView>
  );
}

// ---- small pieces -----------------------------------------------------------

function Thumb({ url, icon, size = 64, wide }: { url?: string | null; icon: IconName; size?: number; wide?: boolean }) {
  const style = wide ? styles.wideThumb : [styles.thumb, { width: size, height: size }];
  return url ? (
    <Image source={{ uri: sizedImage(url, wide ? 360 : size) }} style={style} />
  ) : (
    <View style={[style, styles.thumbIcon]}>
      <Ionicons name={icon} size={wide ? 32 : 24} color={colors.divider} />
    </View>
  );
}

type PillTone = "blue" | "blueSoft" | "greenSoft" | "redSoft" | "gray" | "outline";
const PILL: Record<PillTone, { bg: string; fg: string; border?: string }> = {
  blue: { bg: colors.primary, fg: "#FFFFFF" },
  blueSoft: { bg: colors.primarySoft, fg: "#1D4ED8" },
  greenSoft: { bg: colors.successSoft, fg: colors.success },
  redSoft: { bg: colors.errorSoft, fg: colors.error },
  gray: { bg: "#F3F4F6", fg: colors.textSecondary },
  outline: { bg: colors.card, fg: colors.textSecondary, border: colors.divider },
};

function PillButton({ label, tone, onPress, disabled }: { label: string; tone: PillTone; onPress: () => void; disabled?: boolean }) {
  const t = PILL[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.pillBtn,
        { backgroundColor: t.bg, borderColor: t.border ?? t.bg },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.pillText, { color: t.fg }]}>{label}</Text>
    </Pressable>
  );
}

/** Inline status badges for marketplace items and services. */
function Badges({ status, pending, showActive }: { status: string; pending: boolean; showActive: boolean }) {
  return (
    <View style={styles.badgeRow}>
      {status === "PENDING" ? <StatusPill label="Pending Review" tone="amber" /> : null}
      {status === "ACTIVE" && showActive ? <StatusPill label="Active" tone="green" /> : null}
      {status === "REJECTED" ? <StatusPill label="Rejected" tone="red" /> : null}
      {status === "UNLISTED" ? <StatusPill label="Unlisted" tone="gray" /> : null}
      {pending ? <StatusPill label="Changes under review" tone="blue" /> : null}
    </View>
  );
}

function Rejection({ reason }: { reason: string }) {
  return (
    <View style={styles.rejection}>
      <Text style={[styles.small, { fontWeight: "700", color: colors.error }]}>Rejection Reason:</Text>
      <Text style={[styles.small, { color: colors.error }]}>{reason}</Text>
    </View>
  );
}

function Cta({
  icon,
  color,
  soft,
  title,
  text,
  cta,
  onPress,
}: {
  icon: IconName;
  color: string;
  soft: string;
  title: string;
  text: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <View style={[styles.card, styles.ctaRow]}>
      <View style={[styles.iconCircle, { width: 46, height: 46, borderRadius: 23, backgroundColor: soft }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{text}</Text>
      </View>
      <Pressable onPress={onPress} style={[styles.pillBtn, { backgroundColor: color, borderColor: color }]}>
        <Text style={[styles.pillText, { color: "#FFFFFF" }]}>{cta}</Text>
      </Pressable>
    </View>
  );
}

function Stat({ icon, color, soft, value, label }: { icon: IconName; color: string; soft: string; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: soft }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  count,
  disabledReason,
  last,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  count?: number;
  disabledReason?: string;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={() => (disabledReason ? Alert.alert(label, disabledReason) : onPress())}
      style={({ pressed }) => [styles.menuRow, !last && styles.menuDivider, pressed && { backgroundColor: colors.background }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabledReason }}
    >
      <Ionicons name={icon} size={22} color={disabledReason ? colors.divider : colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuText, disabledReason ? { color: colors.placeholder } : null]}>{label}</Text>
        {disabledReason ? <Text style={styles.small}>{disabledReason}</Text> : null}
      </View>
      {count ? <Text style={styles.menuCount}>{count}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color={colors.divider} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40, gap: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: "#F3F4F6", padding: 16, overflow: "hidden" },
  centerCard: { alignItems: "center", paddingVertical: 28 },
  cardHead: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  cardHeadRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  caps: { fontSize: 12, fontWeight: "700", color: colors.muted, letterSpacing: 0.8, textTransform: "uppercase" },
  h2: { fontSize: 17, fontWeight: "700", color: colors.text },
  h3: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 6 },
  muted: { fontSize: 13, color: colors.muted },
  small: { fontSize: 12, color: colors.muted },
  linkText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  inlineLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  priceText: { fontSize: 14, fontWeight: "600", color: colors.primary, marginTop: 2 },

  verifyBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  verifyTitle: { fontSize: 14, fontWeight: "700", color: colors.warning },
  verifyText: { fontSize: 12, color: colors.warning, marginTop: 2 },

  toggleBar: { gap: 10 },
  toggle: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    alignSelf: "flex-start",
  },
  toggleBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.md },
  toggleOn: { backgroundColor: colors.primary },
  toggleText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  listBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: colors.navy,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  listBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },

  bigIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  iconCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },

  listRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  listBlock: { padding: 14 },
  rowDivider: { borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.text },
  thumb: { borderRadius: radius.md, backgroundColor: "#F3F4F6" },
  wideThumb: { width: "100%", height: 150, borderRadius: radius.md, backgroundColor: "#F3F4F6" },
  thumbIcon: { alignItems: "center", justifyContent: "center", backgroundColor: "#F3F4F6" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 4 },
  btnRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 12 },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pillBig: { paddingHorizontal: 22, paddingVertical: 12 },
  pillBlue: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: 12, fontWeight: "600" },
  rejection: {
    marginTop: 10,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  viewAll: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  countChip: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: 12 },

  profileRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 },
  avatarRing: { borderRadius: 32, borderWidth: 2, borderColor: "#F3F4F6", padding: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 16, fontWeight: "800", color: colors.text, flexShrink: 1 },

  softBox: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.background },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  segmentOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },

  helpCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderRadius: radius.lg, backgroundColor: "#3B82F6" },
  helpIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  helpTitle: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  helpText: { fontSize: 13, color: "rgba(255,255,255,0.85)", marginTop: 2 },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: {
    width: "47.5%",
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    padding: 16,
  },
  statIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  statValue: { fontSize: 24, fontWeight: "800", color: colors.text },

  stateBox: { alignItems: "center", padding: 32 },
  groupHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  subleaseHeading: { color: "#B45309", backgroundColor: "#FFFBEB", borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  propCard: { padding: 16, borderBottomWidth: 1, borderBottomColor: "#F3F4F6", gap: 4 },
  propHead: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 10 },
  propTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginTop: 8 },
  buildingTag: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.primary,
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  groupUnits: { marginTop: 12, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  removedBox: { marginTop: 8, padding: 10, borderRadius: radius.sm, backgroundColor: "#F3F4F6", borderWidth: 1, borderColor: colors.border },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },

  sumRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sumTotal: { borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 12, marginBottom: 0 },
  sumValue: { fontSize: 14, fontWeight: "700", color: colors.text },

  menuRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 12, paddingVertical: 14, borderRadius: radius.md },
  menuDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  menuText: { fontSize: 15, fontWeight: "500", color: colors.text },
  menuCount: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
});
