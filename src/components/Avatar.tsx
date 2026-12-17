import { useEffect, useState } from "react";
import { Image, PixelRatio, Text, View } from "react-native";

import { colors } from "@/constants/theme";

const CLOUDINARY_UPLOAD = "/image/upload/";

/**
 * Android can't draw some original uploads (huge photos, iPhone HEIC), so
 * ask Cloudinary for a square, face-centred, auto-format thumbnail at the
 * size we show.
 */
function avatarSource(url: string, size: number): string {
  if (!url.includes("res.cloudinary.com") || !url.includes(CLOUDINARY_UPLOAD)) return url;
  const px = Math.min(600, Math.ceil(PixelRatio.getPixelSizeForLayoutSize(size) / 50) * 50);
  const [prefix, suffix] = url.split(CLOUDINARY_UPLOAD);
  return `${prefix}${CLOUDINARY_UPLOAD}w_${px},h_${px},c_fill,g_face,q_auto,f_jpg/${suffix}`;
}

// A steady colour per name.
const AVATAR_COLORS = ["#2563EB", "#7C3AED", "#DB2777", "#059669", "#D97706", "#0891B2", "#4F46E5", "#DC2626"];
function colorFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

/** Round profile photo, or initials on a coloured circle. */
export function Avatar({
  url,
  name,
  lastName,
  size = 48,
  muted,
}: {
  url?: string | null;
  name?: string;
  lastName?: string;
  size?: number;
  muted?: boolean;
}) {
  // 0 = resized copy, 1 = the original upload, 2 = give up and show initials.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setAttempt(0), [url]);

  const style = { width: size, height: size, borderRadius: size / 2 };
  if (url && attempt < 2) {
    const src = attempt === 0 ? avatarSource(url, size) : url;
    return (
      <Image
        key={src}
        source={{ uri: src }}
        style={[style, { backgroundColor: colors.divider }]}
        onError={() => {
          // Skip the retry when the resized copy is the original anyway.
          setAttempt((a) => (a === 0 && src !== url ? 1 : 2));
        }}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const initials = ((name?.charAt(0) ?? "") + (lastName?.charAt(0) ?? "")).toUpperCase() || "?";
  return (
    <View
      style={[
        style,
        { backgroundColor: muted ? colors.placeholder : colorFor(name || "U"), alignItems: "center", justifyContent: "center" },
      ]}
    >
      <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: size * (initials.length > 1 ? 0.36 : 0.4) }}>{initials}</Text>
    </View>
  );
}
