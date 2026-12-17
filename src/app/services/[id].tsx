import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { ReportSheet } from "@/components/ReportSheet";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  budgetText,
  formatShortDate,
  getCategoryLabel,
  getServiceById,
  type Service,
  submitHireRequest,
} from "@/api/services";
import { ChipGroup, DateField, FieldLabel } from "@/components/form";
import { CATEGORY_ICONS } from "@/components/services/ServiceCard";
import { openChat } from "@/components/InboxButton";
import { Button, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

export default function ServiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();

  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hireOpen, setHireOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getServiceById(id, token)
      .then((s) => !cancelled && setService(s))
      .catch(() => !cancelled && setError("This service is no longer available."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error || !service) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={36} color={colors.placeholder} />
        <Text style={styles.emptyTitle}>Service not found</Text>
        <Text style={styles.muted}>{error}</Text>
      </View>
    );
  }

  const isRequest = service.type === "REQUEST";
  const isOwner = user?.id === service.userId;
  const provider = service.user;
  const neededBy = service.neededBy ? formatShortDate(service.neededBy) : null;

  const startChat = () => {
    if (!provider?.id) return;
    openChat(
      provider.id,
      isRequest
        ? `Hi ${provider.firstName}, I saw your request "${service.title}" and I can help.`
        : `Hi ${provider.firstName}, I'm interested in your service "${service.title}".`
    );
  };

  // Anything not remote-only reads as In-Person.
  const mode =
    service.isRemote && service.isInPerson ? "Remote & In-Person" : service.isRemote ? "Remote" : "In-Person";

  // Staff/faculty show position · department; students degree · school.
  const sidebarLine = provider
    ? (provider.universityAffiliation === "STAFF" || provider.universityAffiliation === "FACULTY"
        ? [provider.position, provider.department]
        : [provider.degree, provider.school]
      )
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <Stack.Screen
        options={{
          title: isRequest ? "Request" : "Service",
          headerRight: () =>
            !isOwner ? (
                <Pressable onPress={() => setReportOpen(true)} hitSlop={10} accessibilityLabel="Report">
                  <Ionicons name="flag-outline" size={20} color={colors.muted} />
                </Pressable>
              ) : null,
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Title + category */}
        <View style={styles.headerRow}>
          {/* Service thumbnail, else provider photo, else initial. */}
          {service.thumbnailUrl || provider?.avatarUrl ? (
            <Image source={{ uri: (service.thumbnailUrl || provider?.avatarUrl)! }} style={styles.heroImage} />
          ) : provider?.firstName ? (
            <View style={[styles.heroImage, styles.avatarFallback]}>
              <Text style={styles.heroInitial}>{provider.firstName.charAt(0)}</Text>
            </View>
          ) : (
            <View style={[styles.categoryIcon, styles.heroImage]}>
              <Ionicons name={CATEGORY_ICONS[service.category] ?? "briefcase-outline"} size={26} color={colors.primary} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.category}>
              {getCategoryLabel(service.category)}
              {service.subcategory ? <Text style={styles.subcategory}> · {service.subcategory}</Text> : null}
            </Text>
          </View>
        </View>
        <Text style={styles.title}>{service.title}</Text>
        <View style={styles.tagRow}>
          {service.isRemote ? <Tag icon="globe-outline" text="Remote" /> : null}
          {service.isInPerson ? <Tag icon="location-outline" text="In-Person" /> : null}
          <Tag icon="eye-outline" text={`${service.views ?? 0} views`} />
        </View>

        {/* Provider / requester */}
        {provider ? (
          <Pressable
            style={styles.providerRow}
            onPress={() => provider.id && router.push({ pathname: "/user/[id]", params: { id: provider.id } })}
            accessibilityRole="link"
          >
            {provider.avatarUrl ? (
              <Image source={{ uri: provider.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>{provider.firstName?.charAt(0)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.providerName} numberOfLines={1}>
                {provider.firstName} {provider.lastName}
              </Text>
              {provider.university ? (
                <Text style={styles.providerLabel} numberOfLines={1}>{provider.university}</Text>
              ) : null}
              {sidebarLine ? (
                <Text style={styles.providerLabel} numberOfLines={1}>{sidebarLine}</Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
          </Pressable>
        ) : null}

        {/* Price / budget */}
        <View style={styles.priceCard}>
          {isRequest ? (
            <>
              <Text style={styles.priceBig}>{budgetText(service) === "open" ? "Budget: open" : budgetText(service)}</Text>
              {service.budgetMin != null || service.budgetMax != null ? (
                <Text style={styles.muted}>Estimated budget</Text>
              ) : null}
              {neededBy ? <Text style={styles.neededBy}>Needed by {neededBy}</Text> : null}
            </>
          ) : (
            <View style={styles.priceRow}>
              {(service.pricingType === "HOURLY" || service.pricingType === "BOTH") && service.hourlyRate ? (
                <View>
                  <Text style={styles.priceBig}>
                    ${Number(service.hourlyRate).toFixed(0)}
                    <Text style={styles.priceUnit}>/hr</Text>
                  </Text>
                </View>
              ) : null}
              {(service.pricingType === "FIXED" || service.pricingType === "BOTH") && service.fixedPrice ? (
                <View>
                  <Text style={styles.priceBig}>
                    ${Number(service.fixedPrice).toFixed(0)}
                    <Text style={styles.priceUnit}> fixed</Text>
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* About */}
        <Section title={isRequest ? "What they are looking for" : "About this Service"}>
          <Text style={styles.body}>{service.description}</Text>
        </Section>

        {!isRequest && service.experience ? (
          <Section title="Experience">
            <Text style={styles.body}>{service.experience}</Text>
          </Section>
        ) : null}

        {service.availability.length > 0 || service.availabilityNote ? (
          <Section title="Availability">
            {service.availabilityNote ? <Text style={[styles.body, { marginBottom: 10 }]}>{service.availabilityNote}</Text> : null}
            <View style={styles.pills}>
              {service.availability.map((slot) => (
                <View key={slot} style={styles.pill}>
                  <Text style={styles.pillText}>{slot}</Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {service.location ? (
          <Section title="Location">
            <View style={styles.inline}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <Text style={styles.body}>{service.location}</Text>
            </View>
          </Section>
        ) : null}

        {!isRequest &&
        (service.portfolioImages.length > 0 ||
          service.portfolioLinks.length > 0 ||
          service.certifications.length > 0) ? (
          <Section title="Portfolio & Credentials">
            {service.portfolioImages.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {service.portfolioImages.map((img) => (
                  <Image key={img} source={{ uri: img }} style={styles.portfolioImage} />
                ))}
              </ScrollView>
            ) : null}
            {service.portfolioLinks.length > 0 ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.subheading}>Links</Text>
                {service.portfolioLinks.map((link) => (
                  <Pressable key={link} onPress={() => Linking.openURL(link)} style={styles.inline}>
                    <Ionicons name="link-outline" size={16} color={colors.primary} />
                    <Text style={styles.link} numberOfLines={1}>
                      {link}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {service.certifications.length > 0 ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.subheading}>Certifications</Text>
                {service.certifications.map((cert, i) => (
                  <Pressable key={cert} onPress={() => Linking.openURL(cert)} style={styles.inline}>
                    <Ionicons name="ribbon-outline" size={16} color={colors.primary} />
                    <Text style={styles.link}>Certificate {i + 1}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Section>
        ) : null}

        {/* Details */}
        <Section title="Details">
          <DetailRow label="Category" value={getCategoryLabel(service.category)} />
          {service.subcategory ? <DetailRow label="Specialty" value={service.subcategory} /> : null}
          <DetailRow label="Delivery" value={mode} />
          {service.city ? <DetailRow label="City" value={service.city} /> : null}
          <DetailRow label="Posted" value={formatShortDate(service.createdAt) ?? ""} />
        </Section>
      </ScrollView>

      {/* Actions */}
      <View style={styles.footer}>
        {isOwner ? (
          <Button
            title="Edit Listing"
            onPress={() => router.push({ pathname: "/services/create", params: { id: service.id } })}
            style={{ flex: 1 }}
          />
        ) : isRequest ? (
          <Button title="I can help" onPress={startChat} style={{ flex: 1 }} />
        ) : (
          <>
            <Button title="Hire" onPress={() => setHireOpen(true)} style={{ flex: 1 }} />
            <Button title="Message Provider" variant="secondary" onPress={startChat} style={{ flex: 1 }} />
          </>
        )}
      </View>

      {hireOpen ? (
        <HireSheet
          service={service}
          token={token ?? ""}
          onClose={() => setHireOpen(false)}
          onSent={() => {
            setHireOpen(false);
            Alert.alert("Request sent!", "The provider will respond soon.");
          }}
        />
      ) : null}

      {!isOwner ? (
        <ReportSheet
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={service.userId}
          userName={provider?.firstName || "this user"}
          contextType="SERVICE"
          contextId={service.id}
          webPath={`/services/${service.id}`}
        />
      ) : null}
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Tag({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  return (
    <View style={styles.tag}>
      <Ionicons name={icon} size={12} color={colors.muted} />
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

// ---- Hire form ------------------------------------------------------------

const TIME_OPTIONS = ["Morning (8-12)", "Afternoon (12-5)", "Evening (5-9)", "Flexible"];

function HireSheet({
  service,
  token,
  onClose,
  onSent,
}: {
  service: Service;
  token: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [description, setDescription] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [budget, setBudget] = useState("");
  const [requirements, setRequirements] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!description.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitHireRequest(
        {
          serviceId: service.id,
          description: description.trim(),
          preferredDate: preferredDate || undefined,
          preferredTime: preferredTime || undefined,
          budget: budget.trim() || undefined,
          requirements: requirements.trim() || undefined,
        },
        token
      );
      onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Request Service</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
            <Text style={[styles.body, { marginBottom: 20 }]}>
              Requesting <Text style={{ fontWeight: "700" }}>&ldquo;{service.title}&rdquo;</Text> from{" "}
              {service.user?.firstName} {service.user?.lastName}
            </Text>

            <FieldLabel label="What do you need?" required />
            <TextInput
              style={styles.textarea}
              multiline
              maxLength={500}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe what you need help with..."
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
            />

            <View style={{ height: 18 }} />
            <FieldLabel label="Preferred Date" />
            <DateField value={preferredDate} onChange={setPreferredDate} minimumDate={new Date()} />

            <View style={{ height: 18 }} />
            <FieldLabel label="Preferred Time" />
            <ChipGroup options={TIME_OPTIONS} value={preferredTime} onChange={setPreferredTime} />

            <View style={{ height: 18 }} />
            <FieldLabel label="Your Budget" />
            <TextInput
              style={styles.input}
              value={budget}
              onChangeText={setBudget}
              placeholder="e.g. Listed rate, $30/hr, Negotiable"
              placeholderTextColor={colors.placeholder}
            />

            <View style={{ height: 18 }} />
            <FieldLabel label="Special Requirements" />
            <TextInput
              style={styles.textarea}
              multiline
              value={requirements}
              onChangeText={setRequirements}
              placeholder="Any specific requirements or notes..."
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
            />

            <View style={{ height: 20 }} />
            <Message messages={error} />
            <Button
              title="Send Request"
              onPress={submit}
              loading={submitting}
              disabled={!description.trim()}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: colors.background,
  },
  scroll: { padding: 16, paddingBottom: 24 },

  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  categoryIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  category: { fontSize: 13, fontWeight: "600", color: colors.primary },
  subcategory: { fontSize: 12, color: colors.muted, marginTop: 2 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, marginBottom: 8 },
  heroImage: { width: 64, height: 64, borderRadius: radius.md },
  heroInitial: { fontSize: 24, fontWeight: "700", color: "#FFFFFF" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: "#F3F4F6",
  },
  tagText: { fontSize: 12, color: colors.textSecondary },
  priceUnit: { fontSize: 14, fontWeight: "400", color: colors.muted },

  providerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 12,
  },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarInitial: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  providerLabel: { fontSize: 12, color: colors.muted },
  providerName: { fontSize: 14, fontWeight: "600", color: colors.text, marginTop: 2 },

  priceCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 12,
  },
  priceRow: { flexDirection: "row", gap: 32 },
  priceBig: { fontSize: 24, fontWeight: "800", color: colors.text },
  neededBy: { marginTop: 8, fontSize: 13, fontWeight: "600", color: colors.warning },

  section: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 10 },
  subheading: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 },
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 21 },
  muted: { fontSize: 13, color: colors.muted },
  inline: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  link: { fontSize: 14, color: colors.primary, flexShrink: 1 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  pillText: { fontSize: 12, fontWeight: "500", color: colors.primary },
  portfolioImage: { width: 140, height: 140, borderRadius: radius.md, backgroundColor: colors.divider },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  detailValue: { fontSize: 13, fontWeight: "500", color: colors.text, flexShrink: 1, textAlign: "right" },

  emptyTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 10 },

  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.card,
  },
  ownerNote: {
    flex: 1,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: "center",
  },
  ownerText: { color: colors.primary, fontWeight: "600" },

  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.text,
  },
  textarea: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 15,
    color: colors.text,
  },
});
