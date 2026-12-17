import { Ionicons } from "@expo/vector-icons";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getPublicProfile, type PublicProfile, type PublicProperty } from "@/api/account";
import { Avatar } from "@/components/Avatar";
import { openChat } from "@/components/InboxButton";
import { ReportSheet } from "@/components/ReportSheet";
import { SaveButton } from "@/components/SaveButton";
import { Button, Message } from "@/components/ui";
import {
  ALCOHOL_PREFERENCE_OPTIONS,
  CLEANLINESS_OPTIONS,
  DIETARY_OPTIONS,
  getOptionLabel,
  GUESTS_FREQUENCY_OPTIONS,
  INTERNATIONAL_STATUS_OPTIONS,
  PARTIES_OPTIONS,
  PETS_PREFERENCE_OPTIONS,
  PROGRAM_LEVEL_OPTIONS,
  SLEEP_SCHEDULE_OPTIONS,
  SMOKING_PREFERENCE_OPTIONS,
  SOCIAL_LEVEL_OPTIONS,
  WORK_STUDY_OPTIONS,
} from "@/constants/filterOptions";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { money, rentParts, sizedImage } from "@/utils/listingFormat";

type Item = { label: string; value: string };

function calculateAge(birthDate: string): number {
  const birth = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

const formatPhone = (phone?: string | null) => {
  if (!phone) return null;
  const parsed = parsePhoneNumberFromString(phone);
  return parsed ? parsed.formatInternational() : phone;
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user: me } = useAuth();
  const [user, setUser] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    getPublicProfile(id, token)
      .then(setUser)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load user profile"));
  }, [id, token]);

  if (error) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Profile" }} />
        <Message messages={error} />
      </View>
    );
  }
  if (!user) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Profile" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const isMe = me?.id === user.id;
  const phone = formatPhone(user.phone);

  const about = [
    user.university && { label: "University", value: user.university },
    user.gender && { label: "Gender", value: capitalize(user.gender) },
    user.birthDate && { label: "Age", value: `${calculateAge(user.birthDate)} years old` },
    user.degree && { label: "Degree", value: user.degree },
    user.school && { label: "School", value: user.school },
    user.programLevel && { label: "Program", value: getOptionLabel(PROGRAM_LEVEL_OPTIONS, user.programLevel) },
    user.position && { label: "Role", value: user.position },
    user.department && { label: "Department", value: user.department },
    user.internationalStatus && { label: "Status", value: getOptionLabel(INTERNATIONAL_STATUS_OPTIONS, user.internationalStatus) },
    user.availableFrom && {
      label: "Available From",
      value: new Date(user.availableFrom).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    },
  ].filter(Boolean) as Item[];

  const lifestyle = [
    user.sleepSchedule && { label: "Sleep", value: getOptionLabel(SLEEP_SCHEDULE_OPTIONS, user.sleepSchedule) },
    user.workStudyStyle && { label: "Work/Study", value: getOptionLabel(WORK_STUDY_OPTIONS, user.workStudyStyle) },
    user.cleanlinessLevel && { label: "Cleanliness", value: getOptionLabel(CLEANLINESS_OPTIONS, user.cleanlinessLevel) },
    user.socialLevel && { label: "Social", value: getOptionLabel(SOCIAL_LEVEL_OPTIONS, user.socialLevel) },
    user.guestsFrequency && { label: "Guests", value: getOptionLabel(GUESTS_FREQUENCY_OPTIONS, user.guestsFrequency) },
    user.partiesPreference && { label: "Parties", value: getOptionLabel(PARTIES_OPTIONS, user.partiesPreference) },
  ].filter(Boolean) as Item[];

  const living = [
    user.smokingPreference && { label: "Smoking", value: getOptionLabel(SMOKING_PREFERENCE_OPTIONS, user.smokingPreference) },
    user.alcoholPreference && { label: "Alcohol", value: getOptionLabel(ALCOHOL_PREFERENCE_OPTIONS, user.alcoholPreference) },
    user.petsPreference && { label: "Pets", value: getOptionLabel(PETS_PREFERENCE_OPTIONS, user.petsPreference) },
    ...(user.dietaryPreferences ?? []).map((d) => ({ label: "Dietary", value: getOptionLabel(DIETARY_OPTIONS, d) })),
  ].filter(Boolean) as Item[];

  const interests = [
    { label: "Hobbies", list: user.hobbies },
    { label: "Favorite Cuisines", list: user.cuisines },
    { label: "Lifestyle", list: user.lifestyle },
    { label: "Languages", list: user.languages },
  ].filter((g) => g.list?.length);

  const hasBudget = user.budgetMin != null || user.budgetMax != null;
  const budget =
    user.budgetMin != null && user.budgetMax != null
      ? `${money(user.budgetMin)} – ${money(user.budgetMax)}`
      : user.budgetMin != null
        ? `From ${money(user.budgetMin)}`
        : `Up to ${money(user.budgetMax)}`;

  const isLandlord = user.role === "landlord" || user.role === "both" || user.onboardingType === "landlord";
  const vacant = isLandlord ? user.vacantProperties ?? [] : [];
  const rental = user.currentRental?.lookingForRoommate ? user.currentRental : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: fullName || "Profile",
          headerRight: () =>
            !isMe ? (
              <Pressable onPress={() => setReportOpen(true)} hitSlop={10} accessibilityLabel="Report this profile">
                <Ionicons name="flag-outline" size={20} color={colors.muted} />
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Avatar url={user.avatarUrl} name={fullName} size={80} />
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{fullName}</Text>
                {user.verified ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
              </View>
              {user.position || user.department ? (
                <Text style={styles.muted}>
                  {user.position}
                  {user.position && user.department ? " · " : ""}
                  {user.department}
                </Text>
              ) : user.university ? (
                <Text style={styles.muted}>{user.university}</Text>
              ) : null}
              {user.memberSince ? (
                <Text style={styles.small}>
                  Member since {new Date(user.memberSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </Text>
              ) : null}
              {phone ? (
                <Pressable onPress={() => Linking.openURL(`tel:${user.phone}`)} accessibilityLabel={`Call ${user.firstName}`}>
                  <Text style={styles.link}>
                    <Ionicons name="call-outline" size={13} /> {phone}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          {!isMe ? (
            <View style={styles.actions}>
              <Button title="Message" onPress={() => openChat(user.id)} style={{ flex: 1 }} />
              <View style={styles.saveBox}>
                <SaveButton id={user.id} type="roommate" variant="plain" size={22} />
              </View>
            </View>
          ) : (
            <View style={styles.actions}>
              <Button title="Edit profile" variant="secondary" onPress={() => router.push("/profile/edit")} style={{ flex: 1 }} />
            </View>
          )}
        </View>

        {user.description ? (
          <View style={styles.card}>
            <Text style={styles.body}>{user.description}</Text>
          </View>
        ) : null}

        {user.profileImages?.length ? (
          <View style={styles.card}>
            <Text style={styles.h2}>Photos</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {user.profileImages.map((url) => (
                <Image key={url} source={{ uri: sizedImage(url, 160) ?? url }} style={styles.photo} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <Tiles title="About" items={about} />
        <Tiles title="Lifestyle" items={lifestyle} />
        <Tiles title="Living Preferences" items={living} />

        {interests.length ? (
          <View style={styles.card}>
            <Text style={styles.h2}>Interests</Text>
            {interests.map((g) => (
              <View key={g.label} style={{ marginBottom: 10 }}>
                <Text style={styles.tileLabel}>{g.label}</Text>
                <View style={styles.chips}>
                  {g.list.map((v) => (
                    <Text key={v} style={styles.chip}>
                      {v}
                    </Text>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {hasBudget ? (
          <View style={styles.card}>
            <Text style={styles.h2}>Budget</Text>
            <View style={styles.tile}>
              <Text style={styles.tileLabel}>Monthly Budget</Text>
              <Text style={styles.tileValue}>{budget}</Text>
            </View>
          </View>
        ) : null}

        {rental ? (
          <View style={styles.card}>
            <View style={styles.sectionHead}>
              <Text style={styles.h2}>Looking for Roommate</Text>
              {rental.availableSpots ? (
                <Text style={styles.spots}>
                  {rental.availableSpots} spot{rental.availableSpots > 1 ? "s" : ""} available
                </Text>
              ) : null}
            </View>
            <PropertyRow p={rental} />
          </View>
        ) : null}

        {vacant.length ? (
          <View style={styles.card}>
            <Text style={styles.h2}>Properties for Lease</Text>
            {vacant.map((p) => (
              <PropertyRow key={p.id} p={p} />
            ))}
          </View>
        ) : null}

        {user.marketplaceItems?.length ? (
          <View style={styles.card}>
            <View style={styles.sectionHead}>
              <Text style={styles.h2}>Items for Sale</Text>
              <Text style={styles.small}>
                {user.marketplaceItems.length} {user.marketplaceItems.length === 1 ? "item" : "items"}
              </Text>
            </View>
            <View style={styles.grid}>
              {user.marketplaceItems.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.gridItem}
                  onPress={() => router.push({ pathname: "/market/[id]", params: { id: item.id } })}
                >
                  <Image source={{ uri: sizedImage(item.images?.[0], 200) }} style={styles.gridImage} />
                  <Text style={styles.gridTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.gridPrice}>{money(item.price)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
      {!isMe ? (
        <ReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={user.id}
          userName={fullName}
          contextType="PROFILE"
          contextId={user.id}
          webPath={`/user/${user.id}`}
        />
      ) : null}
    </>
  );
}

function Tiles({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.h2}>{title}</Text>
      <View style={styles.tiles}>
        {items.map((it, i) => (
          <View key={`${it.label}-${i}`} style={styles.tile}>
            <Text style={styles.tileLabel}>{it.label}</Text>
            <Text style={styles.tileValue}>{it.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PropertyRow({ p }: { p: PublicProperty }) {
  const rent = rentParts(p.monthlyRent, p.isFixedPrice);
  return (
    <Pressable
      style={styles.property}
      onPress={() => router.push({ pathname: "/listings/[id]", params: { id: p.id, mode: "lease" } })}
    >
      <Image source={{ uri: sizedImage(p.images?.[0], 120) }} style={styles.propertyImage} />
      <View style={{ flex: 1 }}>
        <Text style={styles.propertyTitle} numberOfLines={1}>
          {p.title}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {p.address}
          {p.city ? `, ${p.city}` : ""}
        </Text>
        <Text style={styles.propertyRent}>
          {rent.amount}
          <Text style={styles.small}>{rent.unit}</Text>
        </Text>
        {p.maxOccupancy ? (
          <Text style={styles.small}>
            Roommates {p.currentTenants ?? 0} / {p.maxOccupancy}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  scroll: { padding: 16, paddingBottom: 48 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 16,
    marginBottom: 14,
  },
  header: { flexDirection: "row", gap: 14, alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 20, fontWeight: "700", color: colors.text, flexShrink: 1 },
  muted: { fontSize: 14, color: colors.muted, marginTop: 2 },
  small: { fontSize: 12, color: colors.muted, marginTop: 2 },
  link: { fontSize: 14, color: colors.primary, marginTop: 6 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16, alignItems: "center" },
  saveBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },
  h2: { fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 10 },
  photo: { width: 120, height: 120, borderRadius: radius.md, backgroundColor: colors.divider },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
  tileLabel: { fontSize: 12, color: colors.muted, marginBottom: 2 },
  tileValue: { fontSize: 14, fontWeight: "600", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    fontSize: 13,
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  spots: { fontSize: 12, color: colors.warning, fontWeight: "600", marginBottom: 10 },
  property: { flexDirection: "row", gap: 12, paddingVertical: 8 },
  propertyImage: { width: 84, height: 72, borderRadius: radius.sm, backgroundColor: colors.divider },
  propertyTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  propertyRent: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  gridItem: { width: "47%" },
  gridImage: { width: "100%", aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.divider },
  gridTitle: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 6 },
  gridPrice: { fontSize: 14, color: colors.textSecondary },
});
