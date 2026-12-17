import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet } from "react-native";

import type { SavedItemType } from "@/api/saved";
import { colors } from "@/constants/theme";
import { useSaved } from "@/contexts/SavedContext";

/** Heart that saves or unsaves a listing. `variant="overlay"` sits on a photo. */
export function SaveButton({
  id,
  type,
  variant = "overlay",
  size = 20,
}: {
  id: string;
  type: SavedItemType;
  variant?: "overlay" | "plain";
  size?: number;
}) {
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(id);
  return (
    <Pressable
      onPress={() => toggle(id, type)}
      hitSlop={10}
      style={variant === "overlay" ? styles.overlay : styles.plain}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? "Remove from saved" : "Save"}
    >
      <Ionicons
        name={saved ? "heart" : "heart-outline"}
        size={size}
        color={saved ? colors.error : variant === "overlay" ? colors.text : colors.primary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  plain: { paddingHorizontal: 16 },
});
