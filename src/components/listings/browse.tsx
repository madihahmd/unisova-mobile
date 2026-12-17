import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/ui";
import { colors, radius } from "@/constants/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// Shared pieces for the Lease, Roommate and Market tabs.

export function Chip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? "#FFFFFF" : colors.textSecondary} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

/**
 * One horizontal row of single-choice chips. The first chip ("All ...")
 * clears the choice. `leading` renders extra chips first (e.g. a toggle).
 */
export function ChipRow<T extends string>({
  allLabel,
  options,
  value,
  onChange,
  leading,
}: {
  allLabel: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  leading?: React.ReactNode;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {leading}
      <Chip label={allLabel} active={value === undefined} onPress={() => onChange(undefined)} />
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          icon={o.icon}
          active={value === o.value}
          onPress={() => onChange(value === o.value ? undefined : o.value)}
        />
      ))}
    </ScrollView>
  );
}

/** Loading skeletons, an error with retry, or an empty message. */
export function ListState({
  loading,
  error,
  onRetry,
  icon,
  emptyTitle,
  emptyText,
  action,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  icon: IconName;
  emptyTitle: string;
  emptyText: string;
  action?: { title: string; onPress: () => void };
}) {
  if (loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.skeleton} />
        ))}
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.empty}>
        <Ionicons name="cloud-offline-outline" size={32} color={colors.placeholder} />
        <Text style={styles.emptyTitle}>Couldn't load</Text>
        <Text style={styles.emptyText}>{error}</Text>
        <Button title="Try again" variant="secondary" onPress={onRetry} style={{ marginTop: 14, alignSelf: "stretch" }} />
      </View>
    );
  }
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={32} color={colors.placeholder} />
      <Text style={styles.emptyTitle}>{emptyTitle}</Text>
      <Text style={styles.emptyText}>{emptyText}</Text>
      {action ? (
        <Button title={action.title} variant="secondary" onPress={action.onPress} style={{ marginTop: 14, alignSelf: "stretch" }} />
      ) : null}
    </View>
  );
}

export function LoadingMore({ visible }: { visible: boolean }) {
  return visible ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} /> : null;
}

export function CountText({ children }: { children: React.ReactNode }) {
  return <Text style={styles.count}>{children}</Text>;
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "500", color: colors.textSecondary },
  chipTextActive: { color: "#FFFFFF" },
  skeletons: { gap: 12, paddingHorizontal: 16 },
  skeleton: { height: 220, borderRadius: radius.lg, backgroundColor: "#E5E7EB" },
  empty: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 10, textAlign: "center" },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, lineHeight: 20 },
  count: { fontSize: 14, fontWeight: "600", color: colors.textSecondary, paddingHorizontal: 16, marginTop: 8, marginBottom: 12 },
});
