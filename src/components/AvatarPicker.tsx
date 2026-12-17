import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/constants/theme";
import { uploadImage } from "@/utils/upload";

/**
 * Round profile photo with Edit / Remove. Picks from the photo library,
 * crops square, uploads as `profile_image`.
 */
export function AvatarPicker({
  url,
  onChange,
  token,
  disabledReason,
  onUploadingChange,
}: {
  url?: string;
  onChange: (url?: string) => void;
  token: string;
  /** When set, uploading is unavailable and this text explains why. */
  disabledReason?: string;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [previewUri, setPreviewUri] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);

  const setBusy = (b: boolean) => {
    setUploading(b);
    onUploadingChange?.(b);
  };

  const pick = async () => {
    if (disabledReason || uploading) return;

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Photos access needed",
        "Allow UniSova to access your photos in Settings to add a profile picture."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setPreviewUri(asset.uri);
    setBusy(true);
    try {
      const uploaded = await uploadImage(
        { uri: asset.uri, mimeType: asset.mimeType, fileName: asset.fileName },
        "profile_image",
        token
      );
      onChange(uploaded);
    } catch (e) {
      Alert.alert(
        "Upload failed",
        e instanceof Error ? e.message : "Failed to upload image. Please try again."
      );
    } finally {
      setPreviewUri(undefined);
      setBusy(false);
    }
  };

  const shown = previewUri ?? url;

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={pick}
        style={styles.circle}
        accessibilityRole="button"
        accessibilityLabel="Change profile photo"
      >
        {shown ? (
          <Image source={{ uri: shown }} style={styles.image} />
        ) : (
          <Ionicons name="camera-outline" size={32} color={colors.placeholder} />
        )}
        {uploading ? (
          <View style={styles.overlay}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </Pressable>

      {disabledReason ? (
        <Text style={styles.note}>{disabledReason}</Text>
      ) : (
        <View style={styles.actions}>
          <Pressable onPress={pick} disabled={uploading} hitSlop={8}>
            <Text style={styles.action}>{url ? "Change photo" : "Add photo"}</Text>
          </Pressable>
          {url && !uploading ? (
            <Pressable onPress={() => onChange(undefined)} hitSlop={8}>
              <Text style={[styles.action, { color: colors.error }]}>Remove photo</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", marginVertical: 8 },
  circle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.divider,
  },
  image: { width: "100%", height: "100%" },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(1,12,43,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { flexDirection: "row", gap: 20, marginTop: 10 },
  action: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  note: { marginTop: 10, fontSize: 12, color: colors.muted, textAlign: "center", lineHeight: 17 },
});
