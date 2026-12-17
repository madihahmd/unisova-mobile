import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { type Application, applicationStatus, getLeaseApplications, updateApplicationStatus } from "@/api/account";
import { StatusPill } from "@/components/ActionSheet";
import { Avatar } from "@/components/Avatar";
import { openChat } from "@/components/InboxButton";
import { Button, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

// Applications sent to one of my listings.

const isPending = (a: Application) => a.status === "UNDER_REVIEW" || a.status === "SUBMITTED";

const formatDate = (s: string) =>
  new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function ListingApplicationsScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const { token } = useAuth();
  const [apps, setApps] = useState<Application[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    try {
      setApps(await getLeaseApplications(id, token));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load applications.");
      setApps((prev) => prev ?? []);
    }
  }, [id, token]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (appId: string, status: "APPROVED" | "REJECTED", reason?: string) => {
    if (!token) return;
    setUpdating(appId);
    setError(null);
    try {
      await updateApplicationStatus(
        appId,
        { status, ...(reason?.trim() ? { rejectionReason: reason.trim() } : {}) },
        token
      );
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : status === "APPROVED" ? "Failed to approve application" : "Failed to reject application"
      );
    } finally {
      setUpdating(null);
    }
  };

  const pending = (apps ?? []).filter(isPending);
  const processed = (apps ?? []).filter((a) => !isPending(a) && a.status !== "DRAFT");

  return (
    <>
      <Stack.Screen options={{ title: "Tenant Requests" }} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {title ? <Text style={styles.subtitle}>{title}</Text> : null}
        <Message messages={error} />

        {apps === null ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : apps.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="person-outline" size={30} color={colors.placeholder} />
            </View>
            <Text style={styles.emptyTitle}>No Applications</Text>
            <Text style={styles.muted}>No one has applied for this property yet.</Text>
          </View>
        ) : (
          <>
            {pending.length ? (
              <>
                <Text style={styles.section}>Pending Review ({pending.length})</Text>
                {pending.map((a) => (
                  <ApplicationCard
                    key={a.id}
                    app={a}
                    showActions
                    busy={updating === a.id}
                    onApprove={() => setStatus(a.id, "APPROVED")}
                    onReject={(reason) => setStatus(a.id, "REJECTED", reason)}
                  />
                ))}
              </>
            ) : null}
            {processed.length ? (
              <>
                <Text style={styles.section}>Previous Applications ({processed.length})</Text>
                {processed.map((a) => (
                  <ApplicationCard key={a.id} app={a} />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}

function ApplicationCard({
  app,
  showActions,
  busy,
  onApprove,
  onReject,
}: {
  app: Application;
  showActions?: boolean;
  busy?: boolean;
  onApprove?: () => void;
  onReject?: (reason: string) => void;
}) {
  const [showDocs, setShowDocs] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const status = applicationStatus(app.status);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Avatar name={app.fullName} size={44} />
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {app.fullName}
            </Text>
            <StatusPill label={status.label} tone={status.tone} />
          </View>
          <Pressable onPress={() => Linking.openURL(`mailto:${app.email}`)}>
            <Text style={styles.link}>{app.email}</Text>
          </Pressable>
          {app.phone ? (
            <Pressable onPress={() => Linking.openURL(`tel:${app.phone}`)}>
              <Text style={styles.link}>{app.phone}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.meta}>
        {app.city ? (
          <Text style={styles.metaText}>
            <Ionicons name="location-outline" size={13} /> {app.city}
            {app.state ? `, ${app.state}` : ""}
          </Text>
        ) : null}
        <Text style={styles.metaText}>
          <Ionicons name="calendar-outline" size={13} /> Applied {formatDate(app.createdAt)}
        </Text>
      </View>

      {app.status === "REJECTED" && app.rejectionReason ? (
        <Text style={styles.reason}>Reason: {app.rejectionReason}</Text>
      ) : null}

      <Pressable onPress={() => setShowDocs((v) => !v)} style={styles.docsToggle}>
        <Ionicons name="id-card-outline" size={16} color={colors.primary} />
        <Text style={styles.docsToggleText}>View Documents</Text>
        <Ionicons name={showDocs ? "chevron-up" : "chevron-down"} size={16} color={colors.primary} />
      </Pressable>

      {showDocs ? (
        <View style={styles.docs}>
          <Text style={styles.docLabel}>{app.idDocumentType?.replace(/_/g, " ") || "ID Document"}</Text>
          {app.idFrontUrl || app.idBackUrl ? (
            <View style={styles.docRow}>
              {app.idFrontUrl ? <DocThumb url={app.idFrontUrl} label="Front" /> : null}
              {app.idBackUrl ? <DocThumb url={app.idBackUrl} label="Back" /> : null}
            </View>
          ) : (
            <Text style={styles.muted}>Not provided</Text>
          )}
          <Text style={[styles.docLabel, { marginTop: 12 }]}>
            {app.affiliationDocType?.replace(/_/g, " ") || "Affiliation Proof"}
          </Text>
          {app.affiliationDocUrl ? (
            <View style={styles.docRow}>
              <DocThumb url={app.affiliationDocUrl} label="Proof" />
            </View>
          ) : (
            <Text style={styles.muted}>Not provided</Text>
          )}
        </View>
      ) : null}

      {app.roommates?.length ? (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.docLabel}>Co-Applicants ({app.roommates.length})</Text>
          <View style={styles.chips}>
            {app.roommates.map((r, i) => (
              <Text key={r.id || i} style={styles.chip}>
                {r.fullName}
              </Text>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.linksRow}>
        <Pressable
          onPress={() => router.push({ pathname: "/user/[id]", params: { id: app.applicantId } })}
          style={styles.inlineLink}
        >
          <Ionicons name="person-circle-outline" size={16} color={colors.primary} />
          <Text style={styles.docsToggleText}>View Tenant Profile</Text>
        </Pressable>
        <Pressable onPress={() => openChat(app.applicantId)} style={styles.inlineLink}>
          <Ionicons name="chatbubble-outline" size={16} color={colors.primary} />
          <Text style={styles.docsToggleText}>Message</Text>
        </Pressable>
      </View>

      {showActions && !rejecting ? (
        <View style={styles.actions}>
          <Button title="Approve" onPress={() => onApprove?.()} loading={busy} style={{ flex: 1 }} />
          <Button title="Decline" variant="secondary" onPress={() => setRejecting(true)} disabled={busy} style={{ flex: 1 }} />
        </View>
      ) : null}

      {showActions && rejecting ? (
        <View style={styles.rejectBox}>
          <Text style={styles.rejectTitle}>Decline this application?</Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for declining (optional)"
            placeholderTextColor={colors.placeholder}
            multiline
            style={styles.textarea}
            textAlignVertical="top"
          />
          <View style={styles.actions}>
            <Button title="Confirm Decline" onPress={() => onReject?.(reason)} loading={busy} style={{ flex: 1 }} />
            <Button title="Cancel" variant="secondary" onPress={() => setRejecting(false)} disabled={busy} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function DocThumb({ url, label }: { url: string; label: string }) {
  const isPdf = url.toLowerCase().endsWith(".pdf");
  return (
    <Pressable onPress={() => Linking.openURL(url)} style={styles.thumbWrap} accessibilityLabel={`Open ${label}`}>
      {isPdf ? (
        <View style={[styles.thumb, styles.pdf]}>
          <Ionicons name="document-text-outline" size={28} color={colors.muted} />
          <Text style={styles.pdfText}>PDF</Text>
        </View>
      ) : (
        <Image source={{ uri: url }} style={styles.thumb} />
      )}
      <Text style={styles.thumbLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 48 },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: 12 },
  section: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 8, marginBottom: 10 },
  empty: { alignItems: "center", paddingVertical: 48 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 4 },
  muted: { fontSize: 13, color: colors.muted },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 16,
    marginBottom: 14,
  },
  headerRow: { flexDirection: "row", gap: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text, flexShrink: 1 },
  link: { fontSize: 13, color: colors.primary, marginTop: 2 },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 12 },
  metaText: { fontSize: 13, color: colors.muted },
  reason: { fontSize: 13, color: colors.error, marginTop: 8 },
  docsToggle: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  docsToggleText: { fontSize: 14, color: colors.primary, fontWeight: "600" },
  docs: { marginTop: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.background },
  docLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 6, textTransform: "capitalize" },
  docRow: { flexDirection: "row", gap: 12 },
  thumbWrap: { alignItems: "center" },
  thumb: { width: 110, height: 76, borderRadius: radius.sm, backgroundColor: colors.divider },
  pdf: { alignItems: "center", justifyContent: "center" },
  pdfText: { fontSize: 11, color: colors.muted, fontWeight: "700" },
  thumbLabel: { fontSize: 12, color: colors.muted, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    fontSize: 12,
    color: colors.textSecondary,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  linksRow: { flexDirection: "row", gap: 18, marginTop: 14 },
  inlineLink: { flexDirection: "row", alignItems: "center", gap: 5 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  rejectBox: { marginTop: 14, padding: 12, borderRadius: radius.md, backgroundColor: colors.errorSoft },
  rejectTitle: { fontSize: 14, fontWeight: "600", color: colors.error, marginBottom: 8 },
  textarea: {
    minHeight: 60,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    fontSize: 14,
    color: colors.text,
  },
});
