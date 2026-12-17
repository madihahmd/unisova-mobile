import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  DOC_LABELS,
  docTypesForUser,
  getVerificationMe,
  type LocalDocument,
  submitVerification,
  uploadVerificationFiles,
  type VerificationDocType,
  type VerificationMe,
  type VerificationSubmission,
} from "@/api/verification";
import { Select } from "@/components/form";
import { Button, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

// Upload proof of affiliation, then wait for review.

const POLL_MS = 20_000;
const MAX_BYTES = 20 * 1024 * 1024;
const NOTES_MAX = 500;

export default function VerifyScreen() {
  const { token, user, updateUser } = useAuth();
  const [state, setState] = useState<VerificationMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!token || busy.current) return;
    busy.current = true;
    try {
      const data = await getVerificationMe(token);
      setState(data);
      setError(null);
      if (user && user.accountVerificationStatus !== data.accountVerificationStatus) {
        await updateUser({ accountVerificationStatus: data.accountVerificationStatus });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your verification status.");
    } finally {
      busy.current = false;
    }
  }, [token, user, updateUser]);

  // Poll while the screen is open.
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const t = setInterval(() => void refresh(), POLL_MS);
      return () => clearInterval(t);
    }, [refresh])
  );

  const isLandlord = user?.onboardingType === "landlord";

  return (
    <>
      <Stack.Screen options={{ title: "Verification" }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Message messages={error} />
        {!state ? (
          error ? null : <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : state.accountVerificationStatus === "APPROVED" ? (
          <View style={[styles.card, { alignItems: "center" }]}>
            <Ionicons name="shield-checkmark" size={44} color={colors.success} />
            <Text style={styles.h1}>You are verified</Text>
            <Text style={[styles.muted, { textAlign: "center" }]}>Your account has been approved.</Text>
            <Button title="Done" onPress={() => router.back()} style={{ marginTop: 16, alignSelf: "stretch" }} />
          </View>
        ) : state.accountVerificationStatus === "PENDING_REVIEW" && state.submission ? (
          <PendingCard submission={state.submission} isLandlord={isLandlord} />
        ) : state.accountVerificationStatus === "REJECTED" && state.submission ? (
          <>
            <View style={styles.rejected}>
              <Ionicons name="alert-circle" size={22} color={colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rejectedTitle}>Your submission was not approved</Text>
                {state.submission.rejectionReason ? (
                  <Text style={styles.rejectedText}>{state.submission.rejectionReason}</Text>
                ) : null}
              </View>
            </View>
            {state.submission.documentUrls.length ? (
              <View style={styles.card}>
                <Text style={styles.caps}>Your last submission</Text>
                <Thumbs urls={state.submission.documentUrls} />
              </View>
            ) : null}
            <UploadForm onSubmitted={refresh} />
          </>
        ) : (
          <UploadForm onSubmitted={refresh} />
        )}
      </ScrollView>
    </>
  );
}

function PendingCard({ submission, isLandlord }: { submission: VerificationSubmission; isLandlord: boolean }) {
  const types = submission.docTypes?.length ? submission.docTypes : [submission.docType];
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
          <Ionicons name="time-outline" size={22} color={colors.warning} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>{isLandlord ? "We are reviewing your documents" : "Under review"}</Text>
          <Text style={styles.muted}>
            We usually review submissions within 24 hours. You will get an email as soon as we are done.
          </Text>
        </View>
      </View>
      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.muted}>{types.length > 1 ? "Document types" : "Document type"}</Text>
          <Text style={styles.summaryValue}>{types.map((t) => DOC_LABELS[t]).join(", ")}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.muted}>Submitted</Text>
          <Text style={styles.summaryValue}>{new Date(submission.submittedAt).toLocaleString()}</Text>
        </View>
      </View>
      {submission.documentUrls.length ? (
        <>
          <Text style={[styles.caps, { marginTop: 16 }]}>Files submitted</Text>
          <Thumbs urls={submission.documentUrls} />
        </>
      ) : null}
    </View>
  );
}

function Thumbs({ urls }: { urls: string[] }) {
  return (
    <View style={styles.thumbs}>
      {urls.map((url, i) => (
        <Pressable key={i} onPress={() => Linking.openURL(url)} style={styles.thumb}>
          {url.toLowerCase().endsWith(".pdf") ? (
            <Ionicons name="document-text-outline" size={28} color={colors.muted} />
          ) : (
            <Image source={{ uri: url }} style={{ width: 72, height: 72 }} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

type Staged = LocalDocument & { id: string; docType: VerificationDocType };

const formatBytes = (b?: number) =>
  b == null ? "" : b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;

function UploadForm({ onSubmitted }: { onSubmitted: () => void }) {
  const { token, user, updateUser } = useAuth();
  const isLandlord = user?.onboardingType === "landlord";
  const docTypes = useMemo(() => docTypesForUser(isLandlord, user?.universityAffiliation), [isLandlord, user?.universityAffiliation]);
  const maxFiles = docTypes.length;

  const [staged, setStaged] = useState<Staged[]>([]);
  const [notes, setNotes] = useState("");
  const [phase, setPhase] = useState<"idle" | "uploading" | "submitting">("idle");
  const [error, setError] = useState<string | null>(null);
  const working = phase !== "idle";

  const add = (incoming: LocalDocument[]) => {
    if (!incoming.length) return;
    const big = incoming.find((f) => (f.size ?? 0) > MAX_BYTES);
    if (big) return setError(`${big.name} is over 20 MB. Please compress or replace it.`);
    const remaining = maxFiles - staged.length;
    if (remaining <= 0) return setError(`You can upload up to ${maxFiles} documents.`);
    // Each new file gets the next unused document type.
    const used = new Set(staged.map((s) => s.docType));
    const unused = docTypes.filter((d) => !used.has(d.value));
    const accepted = incoming.slice(0, remaining).map((f, i) => ({
      ...f,
      id: `${f.name}-${Date.now()}-${i}`,
      docType: unused[i].value,
    }));
    setError(
      incoming.length > remaining
        ? `Only ${remaining} more file${remaining === 1 ? "" : "s"} allowed. Extras were ignored.`
        : null
    );
    setStaged((prev) => [...prev, ...accepted]);
  };

  const pickPhotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, maxFiles - staged.length),
      quality: 0.9,
    });
    if (res.canceled) return;
    add(
      res.assets.map((a, i) => ({
        uri: a.uri,
        name: a.fileName || `photo-${Date.now()}-${i}.jpg`,
        mimeType: a.mimeType || "image/jpeg",
        size: a.fileSize,
      }))
    );
  };

  const pickFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    add(
      res.assets.map((a) => ({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType || (a.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg"),
        size: a.size,
      }))
    );
  };

  const submit = async () => {
    if (!token || !staged.length) return;
    setError(null);
    setPhase("uploading");
    try {
      const urls = await uploadVerificationFiles(staged, token);
      setPhase("submitting");
      await submitVerification(
        { notes: notes.trim() || null, documents: staged.map((s, i) => ({ url: urls[i], docType: s.docType })) },
        token
      );
      await updateUser({ accountVerificationStatus: "PENDING_REVIEW" });
      Alert.alert("Submitted", "We will review it shortly.");
      onSubmitted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setPhase("idle");
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>{isLandlord ? "Verify your landlord account" : "Verify your university affiliation"}</Text>
          <Text style={styles.muted}>
            {isLandlord
              ? "Upload a government ID plus proof that you own or manage the property. A person reviews every submission and your files are deleted right after approval."
              : "Upload proof of enrollment, employment, or admission. A person reviews every submission and your files are deleted right after approval."}
          </Text>
        </View>
      </View>

      <View style={styles.docsHead}>
        <Text style={styles.label}>
          Documents <Text style={styles.placeholder}>(at least 1 required)</Text>
        </Text>
        <Text style={styles.placeholder}>
          {staged.length}/{maxFiles} added
        </Text>
      </View>

      {staged.map((s) => (
        <View key={s.id} style={styles.fileRow}>
          <View style={styles.fileThumb}>
            {s.mimeType.startsWith("image/") ? (
              <Image source={{ uri: s.uri }} style={{ width: "100%", height: "100%" }} />
            ) : (
              <Ionicons name="document-outline" size={24} color={colors.muted} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={styles.placeholder}>{formatBytes(s.size)}</Text>
            <View style={{ marginTop: 6 }}>
              <Select
                value={s.docType}
                title="Document type"
                disabled={working}
                // A type used on another file can't be picked again.
                options={docTypes.filter((d) => d.value === s.docType || !staged.some((o) => o.id !== s.id && o.docType === d.value))}
                onChange={(v) => setStaged((prev) => prev.map((o) => (o.id === s.id ? { ...o, docType: v as VerificationDocType } : o)))}
              />
            </View>
          </View>
          <Pressable
            onPress={() => setStaged((prev) => prev.filter((o) => o.id !== s.id))}
            disabled={working}
            hitSlop={8}
            accessibilityLabel={`Remove ${s.name}`}
          >
            <Ionicons name="close-circle" size={24} color={colors.placeholder} />
          </Pressable>
        </View>
      ))}

      {staged.length < maxFiles ? (
        <View style={staged.length ? styles.addRow : styles.dropzone}>
          {!staged.length ? (
            <>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft, alignSelf: "center" }]}>
                <Ionicons name="cloud-upload-outline" size={22} color={colors.primary} />
              </View>
              <Text style={[styles.placeholder, { textAlign: "center", marginVertical: 8 }]}>
                1 to {maxFiles} files, 20 MB each. JPG, PNG, WEBP, HEIC, or PDF.
              </Text>
            </>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Photos" variant="secondary" onPress={pickPhotos} disabled={working} style={{ flex: 1 }} />
            <Button title="Files" variant="secondary" onPress={pickFiles} disabled={working} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      <Text style={[styles.label, { marginTop: 18 }]}>
        Notes <Text style={styles.placeholder}>(optional)</Text>
      </Text>
      <TextInput
        style={styles.textarea}
        multiline
        value={notes}
        onChangeText={(v) => setNotes(v.slice(0, NOTES_MAX))}
        placeholder="Anything you would like our team to know..."
        placeholderTextColor={colors.placeholder}
        textAlignVertical="top"
      />
      <Text style={[styles.placeholder, { textAlign: "right", marginTop: 4 }]}>
        {notes.length}/{NOTES_MAX}
      </Text>

      <Message messages={error} />
      <Button
        title={phase === "uploading" ? "Uploading..." : phase === "submitting" ? "Submitting..." : "Submit for review"}
        onPress={submit}
        disabled={!staged.length || working}
        loading={working}
        style={{ marginTop: 8 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 48 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 18,
    marginBottom: 16,
  },
  headRow: { flexDirection: "row", gap: 12, marginBottom: 8 },
  iconCircle: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 4, marginTop: 4 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  placeholder: { fontSize: 12, color: colors.placeholder, fontWeight: "400" },
  caps: { fontSize: 11, fontWeight: "700", color: colors.muted, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 8 },
  label: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  summary: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, padding: 12, gap: 8, marginTop: 12 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  summaryValue: { fontSize: 13, fontWeight: "600", color: colors.text, flexShrink: 1, textAlign: "right" },
  thumbs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  rejected: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  rejectedTitle: { fontSize: 15, fontWeight: "700", color: colors.error },
  rejectedText: { fontSize: 13, color: colors.error, marginTop: 4 },
  docsHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 16, marginBottom: 8 },
  fileRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.background,
    marginBottom: 10,
  },
  fileThumb: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  fileName: { fontSize: 14, fontWeight: "600", color: colors.text },
  dropzone: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
  },
  addRow: { marginTop: 2 },
  textarea: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    marginTop: 6,
  },
});
