import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/constants/theme";
import { passwordChecks } from "@/utils/validation";

// One point each for an uppercase letter, a lowercase letter and a number.
const STRENGTH = [
  { label: "Too weak", color: colors.muted },
  { label: "Weak", color: "#EF4444" },
  { label: "Fair", color: "#F97316" },
  { label: "Strong", color: "#22C55E" },
];

export function PasswordStrength({ password }: { password: string }) {
  const strength = passwordChecks(password).strength;
  const s = STRENGTH[strength];
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>Password strength:</Text>
        <Text style={[styles.label, { color: s.color }]}>{s.label}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(strength / 3) * 100}%`, backgroundColor: s.color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: -4, marginBottom: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  label: { fontSize: 12, fontWeight: "600", color: colors.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
});
