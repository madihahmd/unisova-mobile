import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ChipGroup, FieldLabel, Select } from "@/components/form";
import { Button } from "@/components/ui";
import {
  ALCOHOL_PREFERENCE_OPTIONS,
  CLEANLINESS_OPTIONS,
  DIETARY_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  GUESTS_FREQUENCY_OPTIONS,
  INTERNATIONAL_STATUS_OPTIONS,
  PARTIES_OPTIONS,
  PETS_PREFERENCE_OPTIONS,
  PROGRAM_LEVEL_OPTIONS,
  SLEEP_SCHEDULE_OPTIONS,
  SMOKING_PREFERENCE_OPTIONS,
  SOCIAL_LEVEL_OPTIONS,
  WORK_STUDY_OPTIONS,
} from "@/constants/filterOptions";
import { colors } from "@/constants/theme";
import { getProgramsBySchool, getSchoolsByUniversity, universities } from "@/data/universities";
import { getNeighborhoodsByUniversity } from "@/data/universityNeighborhood";
import { getProximityByUniversity } from "@/data/universityProximity";

// Values are API values; "" means Any.

export type RoommateFilterState = {
  universityId: string; // "" = all
  school: string;
  degree: string;
  programLevel: string;
  internationalStatus: string;
  sleepSchedule: string;
  workStudyStyle: string;
  cleanlinessLevel: string;
  socialLevel: string;
  guestsFrequency: string;
  partiesPreference: string;
  smokingPreference: string;
  alcoholPreference: string;
  petsPreference: string;
  roommateGenderPreference: string;
  dietaryPreferences: string[];
  proximity: string[];
  neighborhood: string[];
  hobbies: string[];
  languages: string[];
};

export const EMPTY_ROOMMATE_FILTERS: RoommateFilterState = {
  universityId: "",
  school: "",
  degree: "",
  programLevel: "",
  internationalStatus: "",
  sleepSchedule: "",
  workStudyStyle: "",
  cleanlinessLevel: "",
  socialLevel: "",
  guestsFrequency: "",
  partiesPreference: "",
  smokingPreference: "",
  alcoholPreference: "",
  petsPreference: "",
  roommateGenderPreference: "",
  dietaryPreferences: [],
  proximity: [],
  neighborhood: [],
  hobbies: [],
  languages: [],
};

/** How many filters differ from "Any" (for the badge on the filter button). */
export function countRoommateFilters(f: RoommateFilterState): number {
  return Object.entries(f).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : !!v)).length;
}

const HOBBIES = ["Sports", "Music", "Gaming", "Reading", "Cooking", "Travel", "Fitness", "Photography", "Art", "Dancing", "Hiking", "Movies"];
const LANGUAGES = [
  "English", "Spanish", "Mandarin", "Hindi", "Arabic", "French", "Portuguese", "Bengali", "Russian", "Japanese",
  "Korean", "German", "Vietnamese", "Turkish", "Italian", "Thai", "Tagalog", "Urdu", "Swahili", "Hebrew",
];
const COMMON_DEGREES = ["Undergraduate", "Masters", "PhD", "MBA", "JD", "MD"];

const ANY = { value: "", label: "Any" };
const withAny = (opts: readonly { value: string; label: string }[]) => [ANY, ...opts.map((o) => ({ value: o.value, label: o.label }))];

export function RoommateFilterSheet({
  visible,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: RoommateFilterState;
  onApply: (f: RoommateFilterState) => void;
  onClose: () => void;
}) {
  // Changes stay pending until "Apply Filters".
  const [p, setP] = useState(value);
  useEffect(() => {
    if (visible) setP(value);
  }, [visible, value]);
  const set = <K extends keyof RoommateFilterState>(k: K, v: RoommateFilterState[K]) => setP((prev) => ({ ...prev, [k]: v }));

  const uniOptions = useMemo(() => [{ value: "", label: "All" }, ...universities.map((u) => ({ value: u.id, label: u.name }))], []);
  const schoolOptions = useMemo(
    () => [ANY, ...(p.universityId ? getSchoolsByUniversity(p.universityId) : []).map((s) => ({ value: s.name, label: s.name }))],
    [p.universityId]
  );
  const degreeOptions = useMemo(() => {
    const names = p.school && p.universityId ? getProgramsBySchool(p.universityId, p.school).map((x) => x.name) : COMMON_DEGREES;
    return [ANY, ...names.map((n) => ({ value: n, label: n }))];
  }, [p.universityId, p.school]);
  const proximityOptions = p.universityId ? getProximityByUniversity(p.universityId) : [];
  const neighborhoodOptions = p.universityId ? getNeighborhoodsByUniversity(p.universityId) : [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>Filters</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>Academic</Text>
          <Row label="University">
            <Select
              value={p.universityId}
              options={uniOptions}
              searchable
              title="University"
              onChange={(v) =>
                // Switching university clears the campus-specific picks.
                setP((prev) => ({ ...prev, universityId: v, school: "", degree: "", proximity: [], neighborhood: [] }))
              }
            />
          </Row>
          <Row label="School">
            <Select
              value={p.school}
              options={schoolOptions}
              title="School"
              disabled={!p.universityId}
              placeholder={p.universityId ? "Any" : "Pick a university first"}
              onChange={(v) => setP((prev) => ({ ...prev, school: v, degree: "" }))}
            />
          </Row>
          <Row label="Degree">
            <Select value={p.degree} options={degreeOptions} title="Degree" searchable onChange={(v) => set("degree", v)} />
          </Row>
          <Row label="Program Level">
            <Select value={p.programLevel} options={withAny(PROGRAM_LEVEL_OPTIONS)} title="Program Level" onChange={(v) => set("programLevel", v)} />
          </Row>
          <Row label="Status">
            <Select value={p.internationalStatus} options={withAny(INTERNATIONAL_STATUS_OPTIONS)} title="Status" onChange={(v) => set("internationalStatus", v)} />
          </Row>

          <Text style={styles.section}>Lifestyle</Text>
          <Row label="Sleep Schedule">
            <Select value={p.sleepSchedule} options={withAny(SLEEP_SCHEDULE_OPTIONS)} title="Sleep Schedule" onChange={(v) => set("sleepSchedule", v)} />
          </Row>
          <Row label="Work/Study Style">
            <Select value={p.workStudyStyle} options={withAny(WORK_STUDY_OPTIONS)} title="Work/Study Style" onChange={(v) => set("workStudyStyle", v)} />
          </Row>
          <Row label="Cleanliness">
            <Select value={p.cleanlinessLevel} options={withAny(CLEANLINESS_OPTIONS)} title="Cleanliness" onChange={(v) => set("cleanlinessLevel", v)} />
          </Row>
          <Row label="Social Level">
            <Select value={p.socialLevel} options={withAny(SOCIAL_LEVEL_OPTIONS)} title="Social Level" onChange={(v) => set("socialLevel", v)} />
          </Row>
          <Row label="Guests Frequency">
            <Select value={p.guestsFrequency} options={withAny(GUESTS_FREQUENCY_OPTIONS)} title="Guests Frequency" onChange={(v) => set("guestsFrequency", v)} />
          </Row>
          <Row label="Parties">
            <Select value={p.partiesPreference} options={withAny(PARTIES_OPTIONS)} title="Parties" onChange={(v) => set("partiesPreference", v)} />
          </Row>

          <Text style={styles.section}>Living Preferences</Text>
          <Row label="Smoking">
            <Select value={p.smokingPreference} options={withAny(SMOKING_PREFERENCE_OPTIONS)} title="Smoking" onChange={(v) => set("smokingPreference", v)} />
          </Row>
          <Row label="Alcohol">
            <Select value={p.alcoholPreference} options={withAny(ALCOHOL_PREFERENCE_OPTIONS)} title="Alcohol" onChange={(v) => set("alcoholPreference", v)} />
          </Row>
          <Row label="Pets">
            <Select value={p.petsPreference} options={withAny(PETS_PREFERENCE_OPTIONS)} title="Pets" onChange={(v) => set("petsPreference", v)} />
          </Row>
          <Row label="Gender Preference">
            <Select
              value={p.roommateGenderPreference}
              // ANY means no filter.
              options={GENDER_PREFERENCE_OPTIONS.map((o) => ({ value: o.value === "ANY" ? "" : o.value, label: o.label }))}
              title="Gender Preference"
              onChange={(v) => set("roommateGenderPreference", v)}
            />
          </Row>
          <Row label="Dietary Preferences">
            <ChipGroup multiple options={DIETARY_OPTIONS} value={p.dietaryPreferences} onChange={(v: string[]) => set("dietaryPreferences", v)} />
          </Row>

          <Text style={styles.section}>Location & Interests</Text>
          <Row label="Proximity to">
            {proximityOptions.length ? (
              <ChipGroup multiple options={proximityOptions} value={p.proximity} onChange={(v: string[]) => set("proximity", v)} />
            ) : (
              <Text style={styles.hint}>Pick a university to see places near it.</Text>
            )}
          </Row>
          <Row label="Neighborhood">
            {neighborhoodOptions.length ? (
              <ChipGroup multiple options={neighborhoodOptions} value={p.neighborhood} onChange={(v: string[]) => set("neighborhood", v)} />
            ) : (
              <Text style={styles.hint}>Pick a university to see its neighborhoods.</Text>
            )}
          </Row>
          <Row label="Hobbies">
            <ChipGroup multiple options={HOBBIES} value={p.hobbies} onChange={(v: string[]) => set("hobbies", v)} />
          </Row>
          <Row label="Languages">
            <ChipGroup multiple options={LANGUAGES} value={p.languages} onChange={(v: string[]) => set("languages", v)} />
          </Row>
        </ScrollView>

        <View style={styles.footer}>
          <Button title="Clear All" variant="secondary" onPress={() => setP(EMPTY_ROOMMATE_FILTERS)} style={{ flex: 1 }} />
          <Button title="Apply Filters" onPress={() => onApply(p)} style={{ flex: 1 }} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <FieldLabel label={label} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 18, fontWeight: "700", color: colors.text },
  body: { padding: 16, paddingBottom: 32 },
  section: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 8, marginBottom: 10 },
  row: { marginBottom: 14 },
  hint: { fontSize: 12, color: colors.muted },
  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
