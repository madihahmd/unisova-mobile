import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type UniversityDistanceMap } from "@/api/leaseCreate";
import { type UniversityDistanceEntry } from "@/api/listings";
import { ChipGroup, Select } from "@/components/form";
import { Field } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { universities as UNIVERSITY_LIST } from "@/data/universities";

// Pieces shared by "List a place" (app/lease/create) and the multi-unit
// form (app/lease/bulk).

export const MAX_UNIVERSITIES = 5;
export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function readMinutes(entry: UniversityDistanceEntry | number | undefined): { mode: "walk" | "commute"; minutes: number | "" } {
  if (entry == null) return { mode: "walk", minutes: "" };
  if (typeof entry === "number") return { mode: "walk", minutes: Math.max(1, Math.round(entry * 20)) };
  return { mode: entry.mode ?? "walk", minutes: entry.minutes ?? entry.walkMinutes ?? "" };
}

export function universityError(unis: string[], distances: UniversityDistanceMap | null): string | null {
  if (!unis.length) return "Add at least one university.";
  if (unis.length > MAX_UNIVERSITIES) return `Remove some — maximum ${MAX_UNIVERSITIES} universities.`;
  for (const u of unis) {
    const { minutes } = readMinutes(distances?.[u]);
    if (typeof minutes !== "number" || minutes < 1 || minutes > 60) return "Enter minutes (1–60) for every university.";
  }
  return null;
}

export function Radio({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.radioRow} accessibilityRole="radio" accessibilityState={{ checked }}>
      <Ionicons name={checked ? "radio-button-on" : "radio-button-off"} size={20} color={checked ? colors.primary : colors.border} />
      <Text style={styles.radioText}>{label}</Text>
    </Pressable>
  );
}

export function AmenityChips({ list, selected, onToggle }: { list: string[]; selected: string[]; onToggle: (a: string) => void }) {
  return (
    <View style={styles.chips}>
      {list.map((a) => {
        const on = selected.includes(a);
        return (
          <Pressable key={a} onPress={() => onToggle(a)} style={[styles.chip, on && styles.chipOn]}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{a}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pick universities by short name. */
export function UniversityChips({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const options = UNIVERSITY_LIST.filter((u) => !value.includes(u.shortName)).map((u) => ({ value: u.shortName, label: u.name }));
  return (
    <>
      {value.length ? (
        <View style={[styles.chips, { marginBottom: 8 }]}>
          {value.map((s) => (
            <Pressable key={s} onPress={() => onChange(value.filter((x) => x !== s))} style={[styles.chip, styles.chipOn]}>
              <Text style={[styles.chipText, styles.chipTextOn]}>{s} ✕</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Select value="" placeholder="Add a university" title="Add a university" options={options} onChange={(v) => onChange([...value, v])} searchable />
    </>
  );
}

/** 1–5 universities, with minutes and walk/commute for each. */
export function UniversityDistances({
  universities,
  distances,
  onChange,
}: {
  universities: string[];
  distances: UniversityDistanceMap | null;
  onChange: (unis: string[], d: UniversityDistanceMap) => void;
}) {
  const available = UNIVERSITY_LIST.filter((u) => !universities.includes(u.shortName));

  const setUni = (short: string, patch: Partial<UniversityDistanceEntry>) => {
    const cur = distances?.[short];
    const merged: UniversityDistanceEntry & { source?: string } = {
      ...(typeof cur === "number" || !cur ? {} : cur),
      ...patch,
      source: "user",
    };
    delete merged.walkMinutes;
    delete merged.miles;
    if (!merged.mode) merged.mode = "walk";
    onChange(universities, { ...(distances || {}), [short]: merged });
  };

  return (
    <View>
      <Text style={[styles.hint, { marginBottom: 8 }]}>
        Pick 1–{MAX_UNIVERSITIES} universities this property is near. For each, enter how many minutes (1–60) to reach
        campus and whether that&apos;s walking or commuting.
      </Text>
      {!universities.length ? (
        <Text style={styles.emptyNote}>No universities selected yet. Add at least one below.</Text>
      ) : (
        universities.map((short) => {
          const uni = UNIVERSITY_LIST.find((u) => u.shortName === short);
          const { mode, minutes } = readMinutes(distances?.[short]);
          return (
            <View key={short} style={styles.uniRow}>
              <View style={styles.uniHead}>
                <Text style={styles.parkingName} numberOfLines={1}>
                  {uni?.name ?? short}
                </Text>
                <Pressable
                  onPress={() => {
                    const d = { ...(distances || {}) };
                    delete d[short];
                    onChange(
                      universities.filter((u) => u !== short),
                      d
                    );
                  }}
                  hitSlop={8}
                  accessibilityLabel={`Remove ${short}`}
                >
                  <Ionicons name="close" size={18} color={colors.muted} />
                </Pressable>
              </View>
              <View style={[styles.row, { alignItems: "center" }]}>
                <Field
                  value={minutes === "" ? "" : String(minutes)}
                  onChangeText={(v) => {
                    const n = v.replace(/\D/g, "");
                    setUni(short, { minutes: n ? Math.min(60, parseInt(n, 10)) : undefined, mode });
                  }}
                  keyboardType="number-pad"
                  placeholder="min"
                  containerStyle={{ width: 80, marginBottom: 0 }}
                />
                <Text style={styles.hint}>min</Text>
                <View style={{ flex: 1 }}>
                  <ChipGroup
                    options={[
                      { value: "walk", label: "Walk" },
                      { value: "commute", label: "Commute" },
                    ]}
                    value={mode}
                    onChange={(v: string) => v && setUni(short, { mode: v as "walk" | "commute", minutes: minutes === "" ? undefined : minutes })}
                  />
                </View>
              </View>
            </View>
          );
        })
      )}
      {universities.length < MAX_UNIVERSITIES && available.length ? (
        <Select
          value=""
          placeholder="Add a university"
          title="Add a university"
          searchable
          options={available.map((u) => ({ value: u.shortName, label: u.name }))}
          onChange={(short) => onChange([...universities, short], { ...(distances || {}), [short]: { mode: "walk" } })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  emptyNote: {
    fontSize: 13,
    color: colors.muted,
    fontStyle: "italic",
    padding: 12,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 8,
  },
  radioRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  radioText: { fontSize: 14, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.textSecondary },
  chipTextOn: { color: colors.primary, fontWeight: "600" },
  parkingName: { fontSize: 14, fontWeight: "600", color: colors.text, flex: 1 },
  uniRow: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, padding: 10, marginBottom: 8 },
  uniHead: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
});
