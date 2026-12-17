import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { type ReportContextType, submitUserReport } from "@/api/reports";
import { Button } from "@/components/ui";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

// One required reason, sent to POST /api/reports with what the user was
// looking at so admins can jump straight to it.

const MAX_REASON = 2000;

export function ReportSheet({
  visible,
  onClose,
  userId,
  userName,
  contextType,
  contextId,
  webPath,
  conversationId,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  contextType: ReportContextType;
  contextId?: string;
  /** Web path of what's being reported, e.g. /listings/123. */
  webPath?: string;
  conversationId?: string;
}) {
  const { token } = useAuth();
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (visible) setReason("");
  }, [visible]);

  const submit = async () => {
    if (!token || !reason.trim()) return;
    setSending(true);
    try {
      await submitUserReport(
        {
          reportedUserId: userId,
          conversationId: conversationId ?? null,
          contextType,
          contextId: contextId ?? null,
          contextUrl: webPath ? `${WEB_URL}${webPath}` : null,
          reason: reason.trim(),
        },
        token
      );
      onClose();
      Alert.alert("Report submitted", "Our team will review it shortly.");
    } catch (e) {
      Alert.alert("Couldn't send report", e instanceof Error && e.message ? e.message : "We couldn't submit your report. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => !sending && onClose()}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={{ flex: 1 }} onPress={() => !sending && onClose()} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={styles.flag}>
              <Ionicons name="flag-outline" size={20} color={colors.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Report user</Text>
              <Text style={styles.sub}>Reporting {userName}</Text>
            </View>
            <Pressable onPress={onClose} disabled={sending} hitSlop={10} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.label}>Why are you reporting {userName}?</Text>
          <TextInput
            value={reason}
            onChangeText={(v) => setReason(v.slice(0, MAX_REASON))}
            placeholder="Describe what happened. Include as much detail as you can."
            placeholderTextColor={colors.placeholder}
            multiline
            style={styles.input}
            textAlignVertical="top"
            autoFocus
          />
          <View style={styles.meta}>
            <Text style={styles.small}>Reports are reviewed by our team.</Text>
            <Text style={styles.small}>
              {reason.length}/{MAX_REASON}
            </Text>
          </View>
          <Button title="Submit report" onPress={submit} loading={sending} disabled={!reason.trim()} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(1,12,43,0.45)" },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 32,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  flag: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.errorSoft, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  label: { fontSize: 14, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 14,
    color: colors.text,
  },
  meta: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, marginBottom: 14 },
  small: { fontSize: 12, color: colors.placeholder },
});
