import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius } from "@/constants/theme";
import { uploadImage } from "@/utils/upload";

// Up to 10 photos, JPG/PNG/WebP, 20MB each, uploaded as "profile_photo".
const MAX_PHOTOS = 10;
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const VALID_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ProfilePhotosUploader({
  value,
  onChange,
  token,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  token: string;
}) {
  const [uploadingCount, setUploadingCount] = useState(0);
  const remainingSlots = MAX_PHOTOS - value.length;
  const canAddMore = value.length < MAX_PHOTOS && uploadingCount === 0;

  const add = async () => {
    if (!canAddMore) return;
    if (!token) {
      Alert.alert("Authentication Required", "Please log in again to upload photos.");
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings to add photos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remainingSlots,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;

    const files = result.assets;
    const eligible = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      Alert.alert(
        "Photo Limit",
        `You can add ${remainingSlots} more photo${remainingSlots === 1 ? "" : "s"}. Extra files were ignored.`
      );
    }
    const ok = eligible.filter((a) => {
      const type = (a.mimeType || "image/jpeg").toLowerCase();
      if (!VALID_TYPES.includes(type)) {
        Alert.alert("Unsupported File", "Only JPG, PNG, or WebP images are supported.");
        return false;
      }
      if (a.fileSize && a.fileSize > MAX_FILE_SIZE_BYTES) {
        Alert.alert("File Too Large", "Each photo must be under 20MB.");
        return false;
      }
      return true;
    });
    if (ok.length === 0) return;

    setUploadingCount(ok.length);
    const uploaded: string[] = [];
    for (const a of ok) {
      try {
        uploaded.push(
          await uploadImage({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }, "profile_photo", token)
        );
      } catch {
        Alert.alert("Upload Failed", "One photo failed to upload. Please try again.");
      }
    }
    setUploadingCount(0);
    if (uploaded.length > 0) onChange([...value, ...uploaded]);
  };

  return (
    <View>
      <View style={styles.grid}>
        {value.map((url, idx) => (
          <View key={`${url}-${idx}`} style={styles.tile}>
            <Image source={{ uri: url }} style={styles.img} accessibilityLabel={`Profile photo ${idx + 1}`} />
            <Pressable
              onPress={() => onChange(value.filter((_, i) => i !== idx))}
              accessibilityLabel="Remove photo"
              hitSlop={8}
              style={styles.remove}
            >
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
        {Array.from({ length: uploadingCount }).map((_, i) => (
          <View key={`uploading-${i}`} style={[styles.tile, styles.center]}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ))}
        {canAddMore ? (
          <Pressable onPress={add} style={[styles.tile, styles.center, styles.add]} accessibilityRole="button">
            <Ionicons name="add" size={24} color={colors.muted} />
            <Text style={styles.addText}>Add photo</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.hint}>
        {value.length} of {MAX_PHOTOS} photos. JPG, PNG, or WebP. Up to 20MB each.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "30%",
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.divider,
  },
  center: { alignItems: "center", justifyContent: "center" },
  img: { width: "100%", height: "100%" },
  remove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  add: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.border, backgroundColor: colors.card },
  addText: { fontSize: 12, fontWeight: "600", color: colors.muted, marginTop: 2 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 10 },
});
