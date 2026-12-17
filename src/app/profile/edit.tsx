import { type CountryCode, isValidPhoneNumber, parsePhoneNumberFromString } from "libphonenumber-js";
import { router, Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { changePassword, deactivateAccount, type EditableProfile, getEditableProfile, updateProfile } from "@/api/account";
import { AvatarPicker } from "@/components/AvatarPicker";
import { ProfilePhotosUploader } from "@/components/ProfilePhotosUploader";
import { ChipGroup, DateField, FieldLabel, PhoneField, SectionTitle, Select, ToggleRow } from "@/components/form";
import { Button, Field, Message, PasswordField } from "@/components/ui";
import {
  ALCOHOL_PREFERENCE_OPTIONS,
  CLEANLINESS_OPTIONS,
  DIETARY_OPTIONS,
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
import { CUISINES, HOBBIES, LANGUAGES, LIFESTYLE, ROOMMATE_GENDER_OPTIONS } from "@/constants/profileOptions";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import {
  getProgramLevelForDegree,
  getProgramsBySchool,
  getSchoolsByUniversity,
  getUniversitiesByCity,
  universities,
} from "@/data/universities";
import { getNeighborhoodsByUniversity } from "@/data/universityNeighborhood";
import { getProximityByUniversity } from "@/data/universityProximity";
import { newPasswordErrors } from "@/utils/validation";

const DESCRIPTION_MAX = 1000;

export default function EditProfileScreen() {
  const { token, refreshUser, signOut } = useAuth();
  const [form, setForm] = useState<Partial<EditableProfile> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [country, setCountry] = useState<CountryCode>("US");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{ text: string[]; ok: boolean } | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!token) return;
    getEditableProfile(token)
      .then((p) => {
        setForm(p);
        const parsed = p.phone ? parsePhoneNumberFromString(p.phone) : undefined;
        if (parsed?.country) setCountry(parsed.country);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Couldn't load your profile."));
  }, [token]);

  const set = <K extends keyof EditableProfile>(key: K, value: EditableProfile[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const isUniversity = form?.onboardingType === "university";
  const affiliation = form?.universityAffiliation || "STUDENT";
  const isStudent = isUniversity && affiliation === "STUDENT";

  const selectedUni = useMemo(() => universities.find((u) => u.name === form?.university) ?? null, [form?.university]);
  const universityOptions = useMemo(() => getUniversitiesByCity("boston").map((u) => ({ value: u.name, label: u.name })), []);
  const schoolOptions = selectedUni ? getSchoolsByUniversity(selectedUni.id).map((s) => ({ value: s.name, label: s.name })) : [];
  const degreeOptions =
    selectedUni && form?.school
      ? getProgramsBySchool(selectedUni.id, form.school).map((p) => ({ value: p.name, label: p.name }))
      : [];
  const proximity = selectedUni ? getProximityByUniversity(selectedUni.id) : [];
  const neighborhoods = selectedUni ? getNeighborhoodsByUniversity(selectedUni.id) : [];

  if (loadError) {
    return (
      <View style={styles.center}>
        <Message messages={loadError} />
      </View>
    );
  }
  if (!form || !token) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const save = async () => {
    if (form.phone && !isValidPhoneNumber(form.phone)) {
      setSaveError("Enter a valid phone number for the selected country, or clear the field.");
      return;
    }
    if (isUniversity) {
      if (!form.university) return setSaveError("Please choose your university.");
      if (isStudent && !form.programLevel) return setSaveError("Please choose your program level.");
      if (!isStudent && !form.position?.trim()) return setSaveError("Please enter your role.");
      if (!isStudent && !form.department?.trim()) return setSaveError("Please enter your department.");
    }
    if (form.budgetMin && form.budgetMax && form.budgetMin > form.budgetMax) {
      return setSaveError("Min budget cannot exceed max budget.");
    }
    setSaving(true);
    setSaveError(null);
    try {
      // Email, gender and account type can't be changed here.
      const { id: _id, email: _email, gender: _gender, onboardingType: _t, universityAffiliation: _a, verificationStatus: _v, ...changes } = form;
      await updateProfile(changes, token);
      await refreshUser();
      router.back();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async () => {
    const errs = newPasswordErrors(newPassword, confirmPassword);
    if (!currentPassword) errs.unshift("Enter your current password.");
    if (errs.length) return setPasswordMsg({ text: errs, ok: false });
    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword, token);
      setPasswordMsg({ text: ["Password updated."], ok: true });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setPasswordMsg({ text: [e instanceof Error ? e.message : "Couldn't change your password."], ok: false });
    } finally {
      setChangingPassword(false);
    }
  };

  const deactivate = () =>
    Alert.alert(
      "Deactivate Your Account?",
      "Your profile and listings will be hidden. You can reactivate any time by logging in again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: async () => {
            try {
              await deactivateAccount(token);
              await signOut();
            } catch (e) {
              Alert.alert("Couldn't deactivate", e instanceof Error ? e.message : "Please try again.");
            }
          },
        },
      ]
    );

  const opt = (label: string, key: keyof EditableProfile, options: readonly { value: string; label: string }[]) => (
    <View style={styles.gap} key={key}>
      <FieldLabel label={label} optional />
      <ChipGroup options={options} value={(form[key] as string) ?? ""} onChange={(v: string) => set(key, (v || null) as never)} />
    </View>
  );
  const multi = (label: string, key: keyof EditableProfile, options: readonly string[] | readonly { value: string; label: string }[]) => (
    <View style={styles.gap} key={key}>
      <FieldLabel label={label} optional />
      <ChipGroup options={options} value={(form[key] as string[]) ?? []} onChange={(v: string[]) => set(key, v as never)} multiple />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: "Edit Profile" }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <SectionTitle icon="camera-outline" title="Profile Picture" />
          <AvatarPicker
            url={form.avatarUrl ?? undefined}
            onChange={(url) => set("avatarUrl", url ?? null)}
            token={token}
            onUploadingChange={setUploading}
          />
        </View>

        <View style={styles.card}>
          <SectionTitle icon="person-outline" title="Basic Information" />
          <View style={styles.row}>
            <Field label="First name" value={form.firstName ?? ""} onChangeText={(v) => set("firstName", v)} containerStyle={styles.half} />
            <Field label="Last name" value={form.lastName ?? ""} onChangeText={(v) => set("lastName", v)} containerStyle={styles.half} />
          </View>
          <FieldLabel label="Email" />
          <Text style={styles.readonly}>{form.email}</Text>
          <View style={styles.gap}>
            <FieldLabel label="Phone Number" optional />
            <PhoneField value={form.phone ?? ""} onChange={(v) => set("phone", v || null)} country={country} onCountryChange={setCountry} />
          </View>
          <View style={styles.gap}>
            <ToggleRow
              title="Show phone on profile"
              description="Allow other users to see your phone number"
              value={form.phoneVisible ?? true}
              onChange={(v) => set("phoneVisible", v)}
            />
          </View>
          <View style={styles.gap}>
            <FieldLabel label="Birth Date" optional />
            <DateField value={form.birthDate?.slice(0, 10) ?? ""} onChange={(v) => set("birthDate", v)} maximumDate={new Date()} />
          </View>
          <View style={styles.gap}>
            <FieldLabel label="Gender" hint="Gender cannot be changed after signup" />
            <Text style={styles.readonly}>{form.gender || "Not set"}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle icon="chatbubble-outline" title="About You" />
          <TextInput
            style={styles.textarea}
            multiline
            maxLength={DESCRIPTION_MAX}
            value={form.description ?? ""}
            onChangeText={(v) => set("description", v)}
            placeholder="Tell people a little about yourself."
            placeholderTextColor={colors.placeholder}
            textAlignVertical="top"
          />
          <Text style={styles.counter}>
            {(form.description ?? "").length} / {DESCRIPTION_MAX}
          </Text>
          <View style={styles.gap}>
            <FieldLabel label="Photos" optional hint="Optional photo gallery shown on your public profile." />
            <ProfilePhotosUploader
              value={form.profileImages ?? []}
              onChange={(urls) => set("profileImages", urls)}
              token={token ?? ""}
            />
          </View>
        </View>

        {isUniversity ? (
          <>
            <View style={styles.card}>
              <SectionTitle icon="school-outline" title="University Information" />
              <FieldLabel label="University" required />
              <Select
                value={form.university ?? ""}
                options={universityOptions}
                onChange={(v) => setForm((p) => (p ? { ...p, university: v, school: null, degree: null, preferredProximity: [], preferredNeighborhood: [] } : p))}
                searchable
              />
              <View style={styles.gap}>
                <FieldLabel label="School" optional />
                <Select
                  value={form.school ?? ""}
                  options={schoolOptions}
                  onChange={(v) => setForm((p) => (p ? { ...p, school: v, degree: null } : p))}
                  disabled={!schoolOptions.length}
                  searchable
                />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="Degree/Program" optional />
                <Select
                  value={form.degree ?? ""}
                  options={degreeOptions}
                  onChange={(v) => {
                    const level = getProgramLevelForDegree(selectedUni?.id ?? "", form.school ?? "", v);
                    setForm((p) => (p ? { ...p, degree: v, ...(level ? { programLevel: level } : {}) } : p));
                  }}
                  disabled={!degreeOptions.length}
                  searchable
                />
              </View>
              {isStudent ? (
                <>
                  <View style={styles.gap}>
                    <FieldLabel label="Program Level" required />
                    <ChipGroup options={PROGRAM_LEVEL_OPTIONS} value={form.programLevel ?? ""} onChange={(v: string) => set("programLevel", v || null)} />
                  </View>
                  {opt("Status", "internationalStatus", INTERNATIONAL_STATUS_OPTIONS)}
                </>
              ) : (
                <>
                  <View style={styles.gap}>
                    <Field label="Position *" value={form.position ?? ""} onChangeText={(v) => set("position", v)} containerStyle={{ marginBottom: 0 }} />
                  </View>
                  <View style={styles.gap}>
                    <Field label="Department *" value={form.department ?? ""} onChangeText={(v) => set("department", v)} containerStyle={{ marginBottom: 0 }} />
                  </View>
                </>
              )}
            </View>

            <View style={styles.card}>
              <SectionTitle icon="people-outline" title="Roommate Preferences" />
              <ToggleRow
                title="Available as a roommate?"
                description="Enable this to let others find you in roommate search"
                value={!!form.wantsToBeRoommate}
                onChange={(v) => set("wantsToBeRoommate", v)}
              />
              <View style={styles.gap}>
                <FieldLabel label="Preferred roommate gender" />
                <ChipGroup
                  options={ROOMMATE_GENDER_OPTIONS}
                  value={form.roommateGenderPreference ?? "ANY"}
                  onChange={(v: string) => v && set("roommateGenderPreference", v as "MALE" | "FEMALE" | "ANY")}
                />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="Available From" optional />
                <DateField value={form.availableFrom?.slice(0, 10) ?? ""} onChange={(v) => set("availableFrom", v)} />
              </View>
              <View style={styles.gap}>
                <FieldLabel label="Monthly Budget Range" optional />
                <View style={styles.row}>
                  <Field
                    label="Min ($)"
                    keyboardType="number-pad"
                    value={form.budgetMin ? String(form.budgetMin) : ""}
                    onChangeText={(v) => set("budgetMin", v ? parseInt(v.replace(/\D/g, ""), 10) : null)}
                    containerStyle={styles.half}
                  />
                  <Field
                    label="Max ($)"
                    keyboardType="number-pad"
                    value={form.budgetMax ? String(form.budgetMax) : ""}
                    onChangeText={(v) => set("budgetMax", v ? parseInt(v.replace(/\D/g, ""), 10) : null)}
                    containerStyle={styles.half}
                  />
                </View>
              </View>
              <ToggleRow
                title="Require profile photo"
                description="Only show users with profile photos in your matches"
                value={!!form.profilePhotoRequired}
                onChange={(v) => set("profilePhotoRequired", v)}
              />
            </View>

            {proximity.length || neighborhoods.length ? (
              <View style={styles.card}>
                <SectionTitle icon="location-outline" title="Location Preferences" />
                {proximity.length ? multi("Preferred Proximity To", "preferredProximity", proximity) : null}
                {neighborhoods.length ? multi("Preferred Neighborhoods", "preferredNeighborhood", neighborhoods) : null}
              </View>
            ) : null}

            <View style={styles.card}>
              <SectionTitle icon="moon-outline" title="Lifestyle & Living" />
              {opt("Sleep Schedule", "sleepSchedule", SLEEP_SCHEDULE_OPTIONS)}
              {opt("Work/Study Style", "workStudyStyle", WORK_STUDY_OPTIONS)}
              {opt("Cleanliness Level", "cleanlinessLevel", CLEANLINESS_OPTIONS)}
              {opt("Social Level", "socialLevel", SOCIAL_LEVEL_OPTIONS)}
              {opt("Guests Frequency", "guestsFrequency", GUESTS_FREQUENCY_OPTIONS)}
              {opt("Parties Preference", "partiesPreference", PARTIES_OPTIONS)}
              {opt("Smoking", "smokingPreference", SMOKING_PREFERENCE_OPTIONS)}
              {opt("Alcohol", "alcoholPreference", ALCOHOL_PREFERENCE_OPTIONS)}
              {opt("Pets", "petsPreference", PETS_PREFERENCE_OPTIONS)}
              {multi("Dietary Preferences", "dietaryPreferences", DIETARY_OPTIONS)}
            </View>

            <View style={styles.card}>
              <SectionTitle icon="heart-outline" title="Personal Preferences" />
              {multi("Hobbies", "hobbies", HOBBIES)}
              {multi("Favorite Cuisines", "cuisines", CUISINES)}
              {multi("Lifestyle", "lifestyle", LIFESTYLE)}
              {multi("Languages", "languages", LANGUAGES)}
            </View>
          </>
        ) : null}

        <Message messages={saveError} />
        <Button title="Save Changes" onPress={save} loading={saving} disabled={uploading} />

        <View style={[styles.card, { marginTop: 24 }]}>
          <SectionTitle icon="lock-closed-outline" title="Change Password" />
          <PasswordField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} autoComplete="current-password" />
          <PasswordField label="New password" value={newPassword} onChangeText={setNewPassword} autoComplete="new-password" />
          <PasswordField label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} autoComplete="new-password" />
          {passwordMsg ? <Message messages={passwordMsg.text} tone={passwordMsg.ok ? "success" : "error"} /> : null}
          <Button
            title="Update password"
            variant="secondary"
            onPress={updatePassword}
            loading={changingPassword}
            disabled={!currentPassword || !newPassword || !confirmPassword}
          />
        </View>

        <View style={styles.card}>
          <SectionTitle icon="warning-outline" title="Deactivate Account" />
          <Text style={styles.muted}>Hide your profile and listings. You can come back any time by logging in.</Text>
          <Button title="Deactivate account" variant="secondary" onPress={deactivate} style={{ marginTop: 12 }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  scroll: { padding: 16, paddingBottom: 48 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: colors.divider },
  gap: { marginTop: 16 },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1, marginBottom: 0 },
  readonly: { fontSize: 15, color: colors.muted, paddingVertical: 4 },
  textarea: { minHeight: 110, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 12, fontSize: 15, color: colors.text },
  counter: { textAlign: "right", fontSize: 12, color: colors.placeholder, marginTop: 4 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
