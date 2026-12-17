import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import {
  type AffiliationDocType,
  type Application,
  applicationStatus,
  getMyApplicationForLease,
  type IDDocumentType,
  submitApplication,
} from "@/api/account";
import { getLeaseById, type Lease } from "@/api/listings";
import { FieldError, FieldLabel, Select } from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { uploadImage } from "@/utils/upload";
import { rentParts, sizedImage } from "@/utils/listingFormat";
import { isValidEmail } from "@/utils/validation";

// Submitting accepts the terms (there is no separate agreement step).

const ID_DOCUMENT_TYPES: { value: IDDocumentType; label: string }[] = [
  { value: "DRIVERS_LICENSE", label: "Driver's License" },
  { value: "PASSPORT", label: "Passport" },
  { value: "STATE_ID", label: "State ID" },
  { value: "NATIONAL_ID", label: "National ID" },
];

const AFFILIATION_DOC_TYPES: { value: AffiliationDocType; label: string }[] = [
  { value: "UNIVERSITY_ID", label: "University ID" },
  { value: "ENROLLMENT_LETTER", label: "Enrollment Letter" },
  { value: "STUDENT_VISA", label: "Student Visa" },
  { value: "EMPLOYMENT_LETTER", label: "Employment Letter" },
];

type FormData = {
  fullName: string;
  email: string;
  idDocumentType: IDDocumentType;
  idFrontUrl: string;
  idBackUrl: string;
  affiliationDocType: AffiliationDocType;
  affiliationDocUrl: string;
  isSubmittingForSelf: boolean;
  roommates: { fullName: string; email: string }[];
};

type DocSlot = "idFrontUrl" | "idBackUrl" | "affiliationDocUrl";

const fromApplication = (a: Application): FormData => ({
  fullName: a.fullName,
  email: a.email,
  idDocumentType: a.idDocumentType ?? "DRIVERS_LICENSE",
  idFrontUrl: a.idFrontUrl || "",
  idBackUrl: a.idBackUrl || "",
  affiliationDocType: a.affiliationDocType ?? "UNIVERSITY_ID",
  affiliationDocUrl: a.affiliationDocUrl || "",
  isSubmittingForSelf: a.isSubmittingForSelf ?? true,
  roommates: (a.roommates ?? []).map((r) => ({ fullName: r.fullName, email: r.email })),
});

function validate(data: FormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.fullName.trim()) errors.fullName = "Full Name is required";
  if (!data.email.trim()) errors.email = "Email is required";
  else if (!isValidEmail(data.email)) errors.email = "Please enter a valid email address";
  // ID is optional; the affiliation document is required.
  if (!data.affiliationDocUrl) errors.affiliationDocUrl = "Affiliation document is required";
  if (!data.isSubmittingForSelf) {
    data.roommates.forEach((r, i) => {
      if (!r.fullName.trim()) errors[`roommate_${i}_fullName`] = "Full Name is required";
      if (!r.email.trim()) errors[`roommate_${i}_email`] = "Email is required";
      else if (!isValidEmail(r.email)) errors[`roommate_${i}_email`] = "Invalid email address";
    });
  }
  return errors;
}

export default function ApplyScreen() {
  const { leaseId } = useLocalSearchParams<{ leaseId: string }>();
  const { token, user } = useAuth();
  const isLandlord = user?.onboardingType === "landlord";

  const [lease, setLease] = useState<Lease | null>(null);
  const [existing, setExisting] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<DocSlot | null>(null);
  const [data, setData] = useState<FormData>({
    fullName: user ? `${user.firstName} ${user.lastName}` : "",
    email: user?.email ?? "",
    idDocumentType: "DRIVERS_LICENSE",
    idFrontUrl: "",
    idBackUrl: "",
    affiliationDocType: "UNIVERSITY_ID",
    affiliationDocUrl: "",
    isSubmittingForSelf: true,
    roommates: [],
  });

  const load = useCallback(async () => {
    if (!token || !leaseId || isLandlord) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [l, app] = await Promise.all([getLeaseById(leaseId, token), getMyApplicationForLease(leaseId, token)]);
      setLease(l);
      if (app && app.status !== "WITHDRAWN") {
        // Drafts and rejected applications come back pre-filled.
        if (app.status === "DRAFT" || app.status === "REJECTED") setData(fromApplication(app));
        else setExisting(app);
      }
    } catch {
      setLoadError("Failed to load application data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [token, leaseId, isLandlord]);

  useEffect(() => {
    load();
  }, [load]);

  // Clear errors as soon as the field is fixed (after the first submit).
  const update = (next: FormData) => {
    setData(next);
    if (Object.keys(errors).length) setErrors(validate(next));
  };

  const pick = async (slot: DocSlot) => {
    if (!token) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setUploading(slot);
    try {
      const url = await uploadImage(
        { uri: a.uri, mimeType: a.mimeType, fileName: a.fileName },
        "temp_application_document",
        token
      );
      update({ ...data, [slot]: url });
    } catch {
      Alert.alert("Upload Failed", "Failed to upload file. Please try again.");
    } finally {
      setUploading(null);
    }
  };

  const submit = async () => {
    if (!token || !leaseId) return;
    setError(null);
    const errs = validate(data);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setError("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    try {
      await submitApplication(
        {
          leaseId,
          ...data,
          idFrontUrl: data.idFrontUrl || undefined,
          idBackUrl: data.idBackUrl || undefined,
          roommates: data.isSubmittingForSelf ? [] : data.roommates,
          agreedToTerms: true,
          signatureUrl: "",
        },
        token
      );
      Alert.alert("Application submitted", "The owner will review it. You can track it on your profile.");
      router.dismissTo("/profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit application");
    } finally {
      setSaving(false);
    }
  };

  const screen = <Stack.Screen options={{ title: "Apply" }} />;

  if (isLandlord) {
    return (
      <View style={styles.center}>
        {screen}
        <View style={[styles.bigIcon, { backgroundColor: colors.errorSoft }]}>
          <Ionicons name="close" size={30} color={colors.error} />
        </View>
        <Text style={styles.h1}>Application Not Available</Text>
        <Text style={styles.centerText}>
          As a landlord, you cannot apply for lease or sublease listings. This feature is only available for university
          affiliates looking for accommodation.
        </Text>
        <Button title="Browse Listings" onPress={() => router.dismissTo("/lease")} style={{ marginTop: 20, alignSelf: "stretch" }} />
      </View>
    );
  }
  if (loading) {
    return (
      <View style={styles.center}>
        {screen}
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (loadError && !lease) {
    return (
      <View style={styles.center}>
        {screen}
        <Message messages={loadError} />
        <Button title="Go Back" variant="secondary" onPress={() => router.back()} style={{ marginTop: 12, alignSelf: "stretch" }} />
      </View>
    );
  }
  if (existing) {
    const s = applicationStatus(existing.status);
    return (
      <View style={styles.center}>
        {screen}
        <View style={[styles.bigIcon, { backgroundColor: colors.successSoft }]}>
          <Ionicons name="checkmark" size={30} color={colors.success} />
        </View>
        <Text style={styles.h1}>Already Applied</Text>
        <Text style={styles.centerText}>You have already submitted an application for this property.</Text>
        <Text style={styles.centerText}>
          Application Status: <Text style={{ fontWeight: "700", color: colors.text }}>{s.label}</Text>
        </Text>
        <Button title="View My Applications" onPress={() => router.dismissTo("/profile")} style={{ marginTop: 20, alignSelf: "stretch" }} />
        <Button title="Browse Other Listings" variant="secondary" onPress={() => router.dismissTo("/lease")} style={{ marginTop: 10, alignSelf: "stretch" }} />
      </View>
    );
  }

  const rent = lease ? rentParts(lease.isSublet && lease.subletRent ? lease.subletRent : lease.monthlyRent, lease.isFixedPrice) : null;

  return (
    <>
      {screen}
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {lease ? (
          <View style={[styles.card, styles.leaseRow]}>
            <Image source={{ uri: sizedImage(lease.images?.[0], 120) }} style={styles.leaseImage} />
            <View style={{ flex: 1 }}>
              <Text style={styles.leaseTitle} numberOfLines={1}>
                {lease.title}
              </Text>
              <Text style={styles.muted} numberOfLines={1}>
                {lease.address}, {lease.city}
              </Text>
              {rent ? (
                <Text style={styles.leaseRent}>
                  {rent.amount}
                  <Text style={styles.muted}>{rent.unit}</Text>
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.h2}>Personal Details Summary</Text>
          <Field
            label="Full Name"
            value={data.fullName}
            onChangeText={(v) => update({ ...data, fullName: v })}
            containerStyle={{ marginBottom: 0 }}
          />
          <FieldError message={errors.fullName} />
          <Field
            label="Email"
            value={data.email}
            onChangeText={(v) => update({ ...data, email: v })}
            keyboardType="email-address"
            autoCapitalize="none"
            containerStyle={{ marginTop: 12, marginBottom: 0 }}
          />
          <FieldError message={errors.email} />
        </View>

        <View style={styles.card}>
          <Text style={styles.h2}>Affiliation Proof</Text>
          <Text style={styles.muted}>Upload your university ID, enrollment letter, student visa, or employment letter</Text>
          <View style={{ marginTop: 12 }}>
            <FieldLabel label="Document Type" />
            <Select
              value={data.affiliationDocType}
              options={AFFILIATION_DOC_TYPES}
              onChange={(v) => update({ ...data, affiliationDocType: v as AffiliationDocType })}
            />
          </View>
          <View style={{ marginTop: 12 }}>
            <FieldLabel label="Document" required />
            <DocBox
              url={data.affiliationDocUrl}
              uploading={uploading === "affiliationDocUrl"}
              onPick={() => pick("affiliationDocUrl")}
              onRemove={() => update({ ...data, affiliationDocUrl: "" })}
              hasError={!!errors.affiliationDocUrl}
            />
            <FieldError message={errors.affiliationDocUrl} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.h2}>
            ID <Text style={styles.optional}>(Optional)</Text>
          </Text>
          <FieldLabel label="Document Type" />
          <Select
            value={data.idDocumentType}
            options={ID_DOCUMENT_TYPES}
            onChange={(v) => update({ ...data, idDocumentType: v as IDDocumentType })}
          />
          <View style={styles.sides}>
            <View style={{ flex: 1 }}>
              <FieldLabel label="Front Side" />
              <DocBox
                url={data.idFrontUrl}
                uploading={uploading === "idFrontUrl"}
                onPick={() => pick("idFrontUrl")}
                onRemove={() => update({ ...data, idFrontUrl: "" })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel label="Back Side" />
              <DocBox
                url={data.idBackUrl}
                uploading={uploading === "idBackUrl"}
                onPick={() => pick("idBackUrl")}
                onRemove={() => update({ ...data, idBackUrl: "" })}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.h2}>Agreement Type</Text>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.toggleTitle}>I am submitting only for myself</Text>
              <Text style={styles.muted}>
                All roommates will be invited to join the platform and required to pass the verification process.
              </Text>
            </View>
            <Switch
              value={data.isSubmittingForSelf}
              onValueChange={(v) =>
                update({
                  ...data,
                  isSubmittingForSelf: v,
                  roommates: !v && data.roommates.length === 0 ? [{ fullName: "", email: "" }] : data.roommates,
                })
              }
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor="#fff"
            />
          </View>

          {!data.isSubmittingForSelf ? (
            <View style={{ marginTop: 12 }}>
              {data.roommates.map((r, i) => (
                <View key={i} style={styles.roommate}>
                  <View style={styles.roommateHead}>
                    <Text style={styles.roommateTitle}>#{i + 1} Roommate</Text>
                    <Text style={styles.pending}>Verification Pending...</Text>
                    <Pressable
                      onPress={() => update({ ...data, roommates: data.roommates.filter((_, j) => j !== i) })}
                      hitSlop={8}
                      accessibilityLabel={`Remove roommate ${i + 1}`}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </Pressable>
                  </View>
                  <Field
                    label="Full Name *"
                    placeholder="Person Name"
                    value={r.fullName}
                    onChangeText={(v) =>
                      update({ ...data, roommates: data.roommates.map((x, j) => (j === i ? { ...x, fullName: v } : x)) })
                    }
                    containerStyle={{ marginBottom: 0 }}
                  />
                  <FieldError message={errors[`roommate_${i}_fullName`]} />
                  <Field
                    label="Email *"
                    placeholder="example@mail.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={r.email}
                    onChangeText={(v) =>
                      update({ ...data, roommates: data.roommates.map((x, j) => (j === i ? { ...x, email: v } : x)) })
                    }
                    containerStyle={{ marginTop: 10, marginBottom: 0 }}
                  />
                  <FieldError message={errors[`roommate_${i}_email`]} />
                </View>
              ))}
              <Pressable
                onPress={() => update({ ...data, roommates: [...data.roommates, { fullName: "", email: "" }] })}
                style={styles.addRoommate}
              >
                <Ionicons name="add" size={18} color={colors.primary} />
                <Text style={styles.addRoommateText}>Add Another Roommate</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.note}>
          <Text style={styles.noteText}>
            <Text style={{ fontWeight: "700" }}>Please note:</Text> Your application will be reviewed by the property
            owner. You can expect a response within 24-48 hours. We may reach out if any additional information is
            needed.
          </Text>
        </View>

        <Message messages={error} />
        <Button title="Submit Application" onPress={submit} loading={saving} disabled={!!uploading} />
        <Button title="Cancel" variant="secondary" onPress={() => router.back()} style={{ marginTop: 10 }} />
      </ScrollView>
    </>
  );
}

function DocBox({
  url,
  uploading,
  onPick,
  onRemove,
  hasError,
}: {
  url: string;
  uploading: boolean;
  onPick: () => void;
  onRemove: () => void;
  hasError?: boolean;
}) {
  if (url) {
    return (
      <View style={styles.docBox}>
        <Image source={{ uri: url }} style={styles.docImage} />
        <Pressable onPress={onRemove} style={styles.docRemove} hitSlop={8} accessibilityLabel="Remove">
          <Ionicons name="trash-outline" size={16} color={colors.error} />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPick}
      disabled={uploading}
      style={[styles.docBox, styles.docEmpty, hasError && { borderColor: colors.error, backgroundColor: colors.errorSoft }]}
    >
      {uploading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Ionicons name="image-outline" size={26} color={colors.placeholder} />
          <Text style={styles.docHint}>Tap to upload</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 12, marginBottom: 14 },
  noteText: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.background },
  centerText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
  bigIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  h1: { fontSize: 20, fontWeight: "700", color: colors.text },
  scroll: { padding: 16, paddingBottom: 48 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 16,
    marginBottom: 14,
  },
  leaseRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  leaseImage: { width: 72, height: 60, borderRadius: radius.sm, backgroundColor: colors.divider },
  leaseTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  leaseRent: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 2 },
  h2: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 6 },
  optional: { fontSize: 13, fontWeight: "400", color: colors.placeholder },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  sides: { flexDirection: "row", gap: 12, marginTop: 12 },
  docBox: {
    height: 120,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  docEmpty: { borderStyle: "dashed", borderWidth: 2, alignItems: "center", justifyContent: "center", gap: 4 },
  docImage: { width: "100%", height: "100%" },
  docRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: colors.card,
    borderRadius: 14,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  docHint: { fontSize: 12, color: colors.muted },
  toggleRow: { flexDirection: "row", alignItems: "center" },
  toggleTitle: { fontSize: 15, fontWeight: "600", color: colors.text, marginBottom: 2 },
  roommate: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, padding: 12, marginBottom: 10 },
  roommateHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  roommateTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  pending: { flex: 1, fontSize: 12, color: colors.warning },
  addRoommate: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8 },
  addRoommateText: { fontSize: 14, fontWeight: "600", color: colors.primary },
});
