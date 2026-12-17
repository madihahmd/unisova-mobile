import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius } from "@/constants/theme";

export type SheetAction = { label: string; onPress: () => void; destructive?: boolean };

/** Bottom sheet of actions (Android alerts only allow three buttons). */
export function ActionSheet({
  title,
  actions,
  visible,
  onClose,
}: {
  title?: string;
  actions: SheetAction[];
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <SafeAreaView edges={["bottom"]} style={styles.sheet}>
        {title ? (
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={() => {
              onClose();
              a.onPress();
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}
            accessibilityRole="button"
          >
            <Text style={[styles.label, a.destructive && { color: colors.error }]}>{a.label}</Text>
          </Pressable>
        ))}
        <View style={styles.divider} />
        <Pressable onPress={onClose} style={styles.row} accessibilityRole="button">
          <Text style={[styles.label, { color: colors.muted }]}>Cancel</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

/** Small coloured status label, e.g. "Live" or "Pending review". */
export function StatusPill({ label, tone }: { label: string; tone: "green" | "amber" | "red" | "gray" | "blue" }) {
  const t = {
    green: { bg: colors.successSoft, fg: colors.success },
    amber: { bg: colors.warningSoft, fg: colors.warning },
    red: { bg: colors.errorSoft, fg: colors.error },
    gray: { bg: "#F3F4F6", fg: colors.muted },
    blue: { bg: colors.primarySoft, fg: colors.primary },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[styles.pillText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(1,12,43,0.4)" },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 8,
  },
  title: { fontSize: 13, color: colors.muted, textAlign: "center", paddingHorizontal: 24, paddingVertical: 10 },
  row: { paddingVertical: 16, alignItems: "center" },
  label: { fontSize: 16, fontWeight: "600", color: colors.primary },
  divider: { height: 6, backgroundColor: colors.background },
  pill: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  pillText: { fontSize: 11, fontWeight: "700" },
});
