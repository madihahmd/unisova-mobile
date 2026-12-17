import { Ionicons } from "@expo/vector-icons";
import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { router, Stack, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { SERVICE_CATEGORIES } from "@/api/services";
import { calendlyUrl, type ConciergeRequest, submitConciergeRequest } from "@/api/support";
import { FieldLabel, PhoneField, Select } from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { universities } from "@/data/universities";
import { isValidEmail } from "@/utils/validation";

// Concierge requests: ?kind=place (find a place) or ?kind=service.

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const PLACE_BUDGETS = [
  { value: "", min: null, max: null, label: "Any budget" },
  { value: "0-1000", min: 0, max: 1000, label: "Up to $1,000" },
  { value: "1000-1500", min: 1000, max: 1500, label: "$1,000 – $1,500" },
  { value: "1500-2000", min: 1500, max: 2000, label: "$1,500 – $2,000" },
  { value: "2000-2500", min: 2000, max: 2500, label: "$2,000 – $2,500" },
  { value: "2500-3000", min: 2500, max: 3000, label: "$2,500 – $3,000" },
  { value: "3000-5000", min: 3000, max: 5000, label: "$3,000 – $5,000" },
  { value: "5000+", min: 5000, max: 100_000, label: "Above $5,000" },
];
const SERVICE_BUDGETS = [
  { value: "", min: null, max: null, label: "Not sure yet" },
  { value: "0-25", min: 0, max: 25, label: "Under $25" },
  { value: "25-50", min: 25, max: 50, label: "$25 – $50" },
  { value: "50-100", min: 50, max: 100, label: "$50 – $100" },
  { value: "100-250", min: 100, max: 250, label: "$100 – $250" },
  { value: "250-500", min: 250, max: 500, label: "$250 – $500" },
  { value: "500+", min: 500, max: 100_000, label: "Above $500" },
];
const GROUP_OPTIONS = [
  { value: "", label: "Just me" },
  { value: "2", label: "2 people" },
  { value: "3", label: "3 people" },
  { value: "4", label: "4+" },
];
const TIMEFRAMES = [
  { value: "", label: "Flexible" },
  { value: "ASAP", label: "ASAP" },
  { value: "This week", label: "This week" },
  { value: "This month", label: "This month" },
];

const COPY = {
  place: {
    badge: "Concierge",
    title: "Tell us what you're looking for.",
    intro: "Our team finds places that fit your school, budget, and lifestyle, then walks you through the neighborhoods.",
    steps: [
      ["Tell us the essentials", "School, budget, and timing."],
      ["We curate places that fit", "A short list, hand-picked for you."],
      ["We walk you through the area", "On a call, like a friend would."],
    ],
    doneText:
      "Your request is with the concierge team. Expect a curated shortlist within 24 hours, or grab a free call slot below to talk it through now.",
    nextTitle: "What we cover on the call",
    next: [
      ["Your must-haves.", "Dealbreakers, room type, roommate vibe."],
      ["Neighborhoods that fit.", "Commute time, safety, what's around."],
      ["Next steps.", "Tour scheduling, applications, and timing."],
    ],
  },
  service: {
    badge: "Services",
    title: "Need something done? We'll find the student for it.",
    intro:
      "Our team matches you with a vetted student who can help, from tutoring and design to tech help and moving. Tell us what you need and we'll do the legwork.",
    steps: [
      ["Tell us what you need", "The task, your budget, and timing."],
      ["We find the right student", "Vetted, reviewed, close to you."],
      ["We make the intro", "You connect and get it done."],
    ],
    doneText: "Your request is with the UniSova team. We'll line up a student who can help.",
    nextTitle: "What happens next",
    next: [
      ["We read your request.", "What you need, your budget, and timing."],
      ["We find the right student.", "Vetted, reviewed, and close to you."],
      ["We make the intro.", "You connect, agree on details, and get it done."],
    ],
  },
} as const;

function moveInOptions() {
  const now = new Date();
  const out = [{ value: "", label: "Flexible" }];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    out.push({
      value: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
    });
  }
  return out;
}

export default function ConciergeScreen() {
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const kind: "place" | "service" = kindParam === "service" ? "service" : "place";
  const copy = COPY[kind];
  const { user, token } = useAuth();

  const [name, setName] = useState(user ? [user.firstName, user.lastName].filter(Boolean).join(" ") : "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState<CountryCode>("US");
  const [school, setSchool] = useState(user?.university ?? "");
  const [moveIn, setMoveIn] = useState("");
  const [budgetKey, setBudgetKey] = useState("");
  const [group, setGroup] = useState("");
  const [category, setCategory] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ name: string; email: string; message: string } | null>(null);

  const schoolOptions = useMemo(
    () => universities.map((u) => u.name).sort((a, b) => a.localeCompare(b)).map((n) => ({ value: n, label: n })),
    []
  );
  const months = useMemo(moveInOptions, []);
  const budgets = kind === "place" ? PLACE_BUDGETS : SERVICE_BUDGETS;

  const submit = async () => {
    setError(null);
    const budget = budgets.find((b) => b.value === budgetKey);
    const payload: ConciergeRequest = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      school: school.trim(),
      budgetMin: budget?.min ?? null,
      budgetMax: budget?.max ?? null,
      message: message.trim() || null,
      calendlySlot: null,
      source: null,
      ...(kind === "place"
        ? { moveInMonth: moveIn || null, groupSize: group ? parseInt(group, 10) : null }
        : { kind: "SERVICE" as const, serviceCategory: category || null, timeframe: timeframe || null }),
    };
    if (!payload.name) return setError("Please enter your name.");
    if (!isValidEmail(payload.email)) return setError("Please enter a valid email.");
    if (!payload.phone || !isValidPhoneNumber(payload.phone)) return setError("Please enter a valid phone number.");
    if (!payload.school) return setError("Please pick your school.");
    if (kind === "service" && !payload.serviceCategory) return setError("Please choose what kind of help you need.");
    setSubmitting(true);
    try {
      await submitConciergeRequest(payload, token);
      setSuccess({ name: payload.name, email: payload.email, message: payload.message ?? "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const title = kind === "place" ? "Find me a place" : "Request a service";

  if (success) {
    const more: { icon: IconName; label: string; sub: string; go: () => void }[] =
      kind === "place"
        ? [
            { icon: "home-outline", label: "Find a room", sub: "Verified listings near campus", go: () => router.dismissTo("/lease") },
            { icon: "people-outline", label: "Find a roommate", sub: "Match by lifestyle & budget", go: () => router.dismissTo("/roommate") },
            { icon: "bag-outline", label: "Buy & sell on the marketplace", sub: "Textbooks, furniture & move-in essentials", go: () => router.dismissTo("/market") },
          ]
        : [
            { icon: "search-outline", label: "Browse students offering help", sub: "Tutoring, design, tech & more", go: () => router.dismissTo("/") },
            { icon: "briefcase-outline", label: "Offer a service yourself", sub: "Get paid for your skills", go: () => router.replace({ pathname: "/services/create", params: { type: "offer" } }) },
            { icon: "people-outline", label: "Find a roommate", sub: "Match by lifestyle & budget", go: () => router.dismissTo("/roommate") },
          ];
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <Stack.Screen options={{ title }} />
        <Text style={styles.badgeOk}>REQUEST RECEIVED</Text>
        <Text style={styles.doneTitle}>
          Thank you, {success.name.split(" ")[0]}. <Text style={{ color: colors.text }}>We&apos;re on it.</Text>
        </Text>
        <Text style={styles.muted}>{copy.doneText}</Text>

        <Pressable style={styles.callCta} onPress={() => Linking.openURL(calendlyUrl(success.name, success.email, success.message))}>
          <Ionicons name="calendar-outline" size={22} color="#FFFFFF" />
          <Text style={styles.callText}>Schedule a free call with our team</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.caps}>{copy.nextTitle}</Text>
          {copy.next.map(([b, t], i) => (
            <View key={b} style={styles.stepRow}>
              <Text style={styles.stepNum}>{i + 1}</Text>
              <Text style={styles.stepText}>
                <Text style={{ fontWeight: "700", color: colors.text }}>{b}</Text> {t}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.caps}>Meanwhile on UniSova</Text>
        {more.map((m) => (
          <Pressable key={m.label} style={styles.moreRow} onPress={m.go}>
            <View style={styles.moreIcon}>
              <Ionicons name={m.icon} size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.moreLabel}>{m.label}</Text>
              <Text style={styles.small}>{m.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.placeholder} />
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.heroBadge}>{copy.badge.toUpperCase()}</Text>
          <Text style={styles.heroTitle}>{copy.title}</Text>
          <Text style={styles.heroText}>{copy.intro}</Text>
          {copy.steps.map(([t, b], i) => (
            <View key={t} style={styles.heroStep}>
              <Text style={styles.heroNum}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroStepTitle}>{t}</Text>
                <Text style={styles.heroStepBody}>{b}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Field label="Full name *" value={name} onChangeText={setName} editable={!user} style={user ? styles.locked : undefined} />
          <Field
            label="Email *"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!user}
            style={user ? styles.locked : undefined}
          />
          <FieldLabel label="Phone" required />
          <PhoneField value={phone} onChange={setPhone} country={country} onCountryChange={setCountry} hasError={!!phone && !isValidPhoneNumber(phone)} />
          <View style={styles.gap}>
            <FieldLabel label="School" required />
            <Select value={school} options={schoolOptions} onChange={setSchool} placeholder="Select your school…" searchable />
          </View>

          {kind === "place" ? (
            <>
              <View style={styles.gap}>
                <FieldLabel label="Move-in by" />
                <Select value={moveIn} options={months} onChange={setMoveIn} placeholder="Flexible" />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="Budget" />
                <Select value={budgetKey} options={budgets.map(({ value, label }) => ({ value, label }))} onChange={setBudgetKey} placeholder="Any budget" />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="For how many?" />
                <Select value={group} options={GROUP_OPTIONS} onChange={setGroup} placeholder="Just me" />
              </View>
            </>
          ) : (
            <>
              <View style={styles.gap}>
                <FieldLabel label="What kind of help?" required />
                <Select value={category} options={SERVICE_CATEGORIES} onChange={setCategory} placeholder="Choose a category…" />
              </View>
            </>
          )}

          <View style={styles.gap}>
            <FieldLabel
              label={kind === "place" ? "Tell us more" : "What do you need?"}
              hint={kind === "place" ? "Out of town, want walking distance, female roommates only…" : undefined}
            />
            <TextInput
              style={styles.textarea}
              multiline
              value={message}
              onChangeText={setMessage}
              placeholder={
                kind === "service" ? "e.g. I need help building a portfolio website before my internship applications…" : undefined
              }
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
            />
          </View>

          {kind === "service" ? (
            <>
              <View style={styles.gap}>
                <FieldLabel label="Budget" />
                <Select value={budgetKey} options={budgets.map(({ value, label }) => ({ value, label }))} onChange={setBudgetKey} placeholder="Not sure yet" />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="When do you need it?" />
                <Select value={timeframe} options={TIMEFRAMES} onChange={setTimeframe} placeholder="Flexible" />
              </View>
            </>
          ) : null}

          <View style={{ height: 16 }} />
          <Message messages={error} />
          <Button title="Send request" onPress={submit} loading={submitting} />
          <Text style={[styles.small, { textAlign: "center", marginTop: 10 }]}>Free for students. We reply within 24 hours.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 48 },
  hero: { backgroundColor: colors.brand, borderRadius: radius.lg, padding: 18, marginBottom: 14 },
  heroBadge: { color: "rgba(255,255,255,0.8)", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800", marginTop: 8, lineHeight: 28 },
  heroText: { color: "rgba(255,255,255,0.9)", fontSize: 14, marginTop: 8, lineHeight: 20 },
  heroStep: { flexDirection: "row", gap: 10, marginTop: 14 },
  heroNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    color: colors.brand,
    textAlign: "center",
    lineHeight: 26,
    fontWeight: "700",
    overflow: "hidden",
  },
  heroStepTitle: { color: "#FFFFFF", fontWeight: "600", fontSize: 14 },
  heroStepBody: { color: "rgba(255,255,255,0.8)", fontSize: 12, marginTop: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.divider, padding: 16, marginBottom: 14 },
  locked: { backgroundColor: colors.background, color: colors.muted },
  gap: { marginTop: 14 },
  textarea: { minHeight: 100, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 12, fontSize: 15, color: colors.text },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20, marginTop: 8 },
  small: { fontSize: 12, color: colors.muted },
  badgeOk: { fontSize: 11, fontWeight: "700", color: colors.success, letterSpacing: 1.2 },
  doneTitle: { fontSize: 24, fontWeight: "800", color: colors.brand, marginTop: 8 },
  callCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: 16,
    marginVertical: 18,
  },
  callText: { flex: 1, color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  caps: { fontSize: 11, fontWeight: "700", color: colors.primary, letterSpacing: 1.2, marginBottom: 10 },
  stepRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    textAlign: "center",
    lineHeight: 22,
    fontSize: 11,
    fontWeight: "700",
    overflow: "hidden",
  },
  stepText: { flex: 1, fontSize: 14, color: colors.muted, lineHeight: 20 },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 12,
    marginBottom: 8,
  },
  moreIcon: { width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  moreLabel: { fontSize: 14, fontWeight: "600", color: colors.text },
});
