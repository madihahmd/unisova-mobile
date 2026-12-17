import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { sizedImage } from "@/utils/listingFormat";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// Building blocks for the listing and market item detail screens.

export function ImageCarousel({ images, aspectRatio = 4 / 3 }: { images: string[]; aspectRatio?: number }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const height = width / aspectRatio;

  if (!images.length) {
    return (
      <View style={[styles.noPhoto, { width, height }]}>
        <Ionicons name="image-outline" size={40} color={colors.placeholder} />
      </View>
    );
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}>
        {images.map((uri, i) => (
          <Image
            key={`${uri}-${i}`}
            source={{ uri: sizedImage(uri, width) }}
            style={{ width, height, backgroundColor: "#E5E7EB" }}
            resizeMode="cover"
            accessibilityLabel={`Photo ${i + 1} of ${images.length}`}
          />
        ))}
      </ScrollView>
      {images.length > 1 ? (
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {index + 1} / {images.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={{ marginTop: 8 }}>{children}</View>
    </View>
  );
}

/** Label/value row; renders nothing when there's no value. */
export function InfoRow({ icon, label, value }: { icon: IconName; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={colors.muted} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const TAG_TONES = {
  gray: ["#F3F4F6", "#374151"],
  blue: [colors.primarySoft, colors.primary],
  green: [colors.successSoft, colors.success],
  amber: [colors.warningSoft, colors.warning],
} as const;

export function Tag({ label, tone = "gray", icon }: { label: string; tone?: keyof typeof TAG_TONES; icon?: IconName }) {
  const [bg, fg] = TAG_TONES[tone];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.tagText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Notice({ text }: { text: string }) {
  return (
    <View style={styles.notice}>
      <Ionicons name="alert-circle" size={18} color={colors.warning} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

/** Sticky bar at the bottom: price on the left, main action on the right. */
export function BottomBar({
  price,
  caption,
  actionTitle,
  onAction,
  disabled,
  secondaryIcon,
  secondaryLabel,
  onSecondary,
}: {
  price: React.ReactNode;
  caption?: string;
  actionTitle: string;
  onAction: () => void;
  disabled?: boolean;
  /** Optional small icon button shown before the main action. */
  secondaryIcon?: IconName;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.barPrice}>{price}</Text>
        {caption ? <Text style={styles.barCaption}>{caption}</Text> : null}
      </View>
      {secondaryIcon && onSecondary ? (
        <Pressable onPress={onSecondary} style={styles.barIcon} accessibilityRole="button" accessibilityLabel={secondaryLabel}>
          <Ionicons name={secondaryIcon} size={22} color={colors.primary} />
        </Pressable>
      ) : null}
      <Button title={actionTitle} onPress={onAction} disabled={disabled} style={{ paddingHorizontal: 20 }} />
    </View>
  );
}

export function DetailState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  return (
    <View style={styles.state}>
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Ionicons name="alert-circle-outline" size={32} color={colors.placeholder} />
          <Text style={styles.stateText}>{error ?? "This listing is no longer available."}</Text>
          <Button title="Try again" variant="secondary" onPress={onRetry} style={{ marginTop: 14, alignSelf: "stretch" }} />
        </>
      )}
    </View>
  );
}

export const detailStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  content: { padding: 16 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 10 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 4 },
  body: { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },
  unit: { fontSize: 14, fontWeight: "500", color: colors.muted },
});

const styles = StyleSheet.create({
  noPhoto: { backgroundColor: "#E5E7EB", alignItems: "center", justifyContent: "center" },
  counter: {
    position: "absolute",
    bottom: 12,
    right: 12,
    backgroundColor: "rgba(17,24,39,0.7)",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  section: { paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
  infoLabel: { fontSize: 14, color: colors.muted, width: 110 },
  infoValue: { flex: 1, fontSize: 14, fontWeight: "500", color: colors.text },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  tagText: { fontSize: 12, fontWeight: "600" },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
    marginBottom: 12,
  },
  noticeText: { flex: 1, fontSize: 14, color: colors.textSecondary },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  barIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  barPrice: { fontSize: 20, fontWeight: "800", color: colors.text },
  barCaption: { fontSize: 12, color: colors.muted, marginTop: 1 },
  state: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.background },
  stateText: { fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 10 },
});
