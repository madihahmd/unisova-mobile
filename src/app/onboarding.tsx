import Ionicons from "@expo/vector-icons/Ionicons";
import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { completeOnboarding, type OnboardingRequest } from "@/api/user";
import { AvatarPicker } from "@/components/AvatarPicker";
import { ProfilePhotosUploader } from "@/components/ProfilePhotosUploader";
import {
  ChipGroup,
  DateField,
  FieldError,
  FieldLabel,
  PhoneField,
  SectionTitle,
  Select,
  ToggleRow,
} from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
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
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import {
  CITIES,
  type City,
  getProgramLevelForDegree,
  getProgramsBySchool,
  getSchoolsByUniversity,
  getUniversitiesByCity,
  universities,
} from "@/data/universities";
import { getNeighborhoodsByUniversity } from "@/data/universityNeighborhood";
import { getProximityByUniversity } from "@/data/universityProximity";

// Short steps, with the required profile fields asked up front so there is
// no extra prompt for missing fields afterwards.

// ---- Option lists ---------------------------------------------------------

const GENDER_OPTIONS = ["Male", "Female", "Other", "Prefer not to say"].map((g) => ({
  value: g,
  label: g,
}));

const ROOMMATE_GENDER_OPTIONS = [
  { value: "MALE", label: "Male Only" },
  { value: "FEMALE", label: "Female Only" },
  { value: "ANY", label: "Any Gender" },
];

const HOBBIES = [
  "Reading", "Gaming", "Cooking", "Photography", "Traveling", "Music",
  "Sports", "Art", "Gardening", "Writing", "Yoga", "Dancing",
  "Hiking", "Cycling", "Swimming", "Coding",
];
const CUISINES = [
  "Italian", "Chinese", "Mexican", "Japanese", "Indian", "Thai",
  "French", "Greek", "Korean", "Vietnamese", "Mediterranean", "Spanish",
  "American", "Turkish", "Lebanese", "Brazilian",
];
const LIFESTYLE = [
  "Sports & Activities", "Activities", "Sports", "Gym", "Running",
  "Team Sports", "Outdoor Activities", "Meditation", "Social Events",
  "Quiet Time", "Early Bird", "Night Owl",
];
const LANGUAGES = [
  "English", "Spanish", "Mandarin", "Cantonese", "Hindi", "Arabic", "French",
  "Portuguese", "Bengali", "Russian", "Japanese", "Korean", "German",
  "Vietnamese", "Turkish", "Italian", "Thai", "Tagalog", "Urdu",
  "Swahili", "Hebrew",
];

const DESCRIPTION_MAX = 1000;

// ---- Validation -----------------------------------------------------------

function validateFullName(name: string, isLandlord: boolean): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return "Full name is required";
  if (trimmed.length < 2) return "Name must be at least 2 characters";
  if (trimmed.length > 100) return "Name must be less than 100 characters";
  // Landlords may use a business name with digits, e.g. "92NY Residence".
  const allowed = isLandlord ? /^[a-zA-Z0-9\s.'&-]+$/ : /^[a-zA-Z\s.'-]+$/;
  if (!allowed.test(trimmed)) {
    return isLandlord
      ? "Name can only contain letters, numbers, spaces, and basic punctuation"
      : "Name can only contain letters, spaces, and basic punctuation";
  }
  return undefined;
}

function validateBirthDate(date: string): string | undefined {
  if (!date) return "Birth date is required";
  const [y, m, d] = date.split("-").map(Number);
  const birth = new Date(y, m - 1, d);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const md = today.getMonth() - birth.getMonth();
  if (md < 0 || (md === 0 && today.getDate() < birth.getDate())) age -= 1;
  if (birth > today) return "Birth date cannot be in the future";
  if (age < 18) return "You must be at least 18 years old";
  if (age > 100) return "Please enter a valid birth date";
  return undefined;
}

function validatePhone(phone: string): string | undefined {
  if (!phone.trim()) return "Phone number is required";
  if (!isValidPhoneNumber(phone)) return "Enter a valid phone number";
  return undefined;
}

// ---- Types ------------------------------------------------------------------

type StepId = "profile" | "university" | "housing" | "lifestyle" | "interests";

const STEP_TITLES: Record<StepId, { title: string; subtitle: string }> = {
  profile: {
    title: "Tell Us About Yourself",
    subtitle: "Add your photo and a few details",
  },
  university: {
    title: "Your University",
    subtitle: "We use this to show listings and services near your campus",
  },
  housing: {
    title: "Housing & Roommates",
    subtitle: "Help us find you the right place and people",
  },
  lifestyle: {
    title: "Lifestyle & Living",
    subtitle: "Used for roommate matching. All optional.",
  },
  interests: {
    title: "Your Interests",
    subtitle: "Choose what best represents you. All optional.",
  },
};

type Errors = Partial<Record<string, string>>;

// ---- Screen -----------------------------------------------------------------

export default function OnboardingScreen() {
  const { user, token, signOut, refreshUser, updateUser } = useAuth();

  const isLandlord = user?.onboardingType === "landlord";
  const affiliation =
    user?.universityAffiliation === "STAFF" || user?.universityAffiliation === "FACULTY"
      ? user.universityAffiliation
      : "STUDENT";
  const isStudent = !isLandlord && affiliation === "STUDENT";
  // Photo uploads need an approved account (backend requireVerified).
  const canUpload =
    !user?.accountVerificationStatus || user.accountVerificationStatus === "APPROVED";
  const photoRequired = !isLandlord && canUpload;

  const steps: StepId[] = isLandlord
    ? ["profile"]
    : ["profile", "university", "housing", "lifestyle", "interests"];
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  // Profile
  const [fullName, setFullName] = useState(
    [user?.firstName, user?.lastName].filter(Boolean).join(" ")
  );
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(user?.avatarUrl);
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState<CountryCode>("US");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState("");
  const [description, setDescription] = useState("");

  // University
  const [city, setCity] = useState<City>(CITIES[0]?.id ?? "boston");
  const [university, setUniversity] = useState(user?.university ?? "");
  const [school, setSchool] = useState("");
  const [degree, setDegree] = useState("");
  const [programLevel, setProgramLevel] = useState(user?.programLevel ?? "");
  const [internationalStatus, setInternationalStatus] = useState("");
  const [position, setPosition] = useState(user?.position ?? "");
  const [department, setDepartment] = useState(user?.department ?? "");

  // Housing & roommates
  const [roommateGender, setRoommateGender] = useState<"MALE" | "FEMALE" | "ANY">("ANY");
  const [wantsToBeRoommate, setWantsToBeRoommate] = useState(false);
  const [availableFrom, setAvailableFrom] = useState("");
  const [profileImages, setProfileImages] = useState<string[]>([]);
  const [proximity, setProximity] = useState<string[]>([]);
  const [neighborhood, setNeighborhood] = useState<string[]>([]);
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [profilePhotoRequired, setProfilePhotoRequired] = useState(false);

  // Lifestyle & living
  const [sleepSchedule, setSleepSchedule] = useState("");
  const [workStudyStyle, setWorkStudyStyle] = useState("");
  const [cleanlinessLevel, setCleanlinessLevel] = useState("");
  const [socialLevel, setSocialLevel] = useState("");
  const [guestsFrequency, setGuestsFrequency] = useState("");
  const [partiesPreference, setPartiesPreference] = useState("");
  const [smokingPreference, setSmokingPreference] = useState("");
  const [alcoholPreference, setAlcoholPreference] = useState("");
  const [petsPreference, setPetsPreference] = useState("");
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>([]);

  // Interests
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [lifestyle, setLifestyle] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);

  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // ---- Derived university data --------------------------------------------
  const universityOptions = useMemo(
    () => getUniversitiesByCity(city).map((u) => ({ value: u.name, label: u.name })),
    [city]
  );
  const selectedUniversity = useMemo(
    () => universities.find((u) => u.name === university) ?? null,
    [university]
  );
  const schoolOptions = useMemo(
    () =>
      selectedUniversity
        ? getSchoolsByUniversity(selectedUniversity.id).map((s) => ({
            value: s.name,
            label: s.name,
          }))
        : [],
    [selectedUniversity]
  );
  const degreeOptions = useMemo(
    () =>
      selectedUniversity && school
        ? getProgramsBySchool(selectedUniversity.id, school).map((p) => ({
            value: p.name,
            label: p.name,
          }))
        : [],
    [selectedUniversity, school]
  );
  const proximityOptions = useMemo(
    () => (selectedUniversity ? getProximityByUniversity(selectedUniversity.id) : []),
    [selectedUniversity]
  );
  const neighborhoodOptions = useMemo(
    () => (selectedUniversity ? getNeighborhoodsByUniversity(selectedUniversity.id) : []),
    [selectedUniversity]
  );

  const changeUniversity = (name: string) => {
    setUniversity(name);
    setSchool("");
    setDegree("");
    setProximity([]);
    setNeighborhood([]);
  };
  const changeSchool = (name: string) => {
    setSchool(name);
    setDegree("");
  };
  const changeDegree = (name: string) => {
    setDegree(name);
    const level = getProgramLevelForDegree(selectedUniversity?.id ?? "", school, name);
    if (level) setProgramLevel(level);
  };

  // ---- Validation per step -------------------------------------------------
  const validateStep = (id: StepId): Errors => {
    const e: Errors = {};
    if (id === "profile") {
      e.fullName = validateFullName(fullName, isLandlord);
      e.phone = validatePhone(phone);
      e.birthDate = validateBirthDate(birthDate);
      e.gender = gender ? undefined : "Gender is required";
      if (photoRequired && !avatarUrl) e.avatar = "Please add a profile photo";
    }
    if (id === "university") {
      e.university = university ? undefined : "Please select your university";
      if (isStudent) {
        e.programLevel = programLevel ? undefined : "Please select your program level";
      } else {
        e.position = position.trim() ? undefined : "Position is required";
        e.department = department.trim() ? undefined : "Department is required";
      }
    }
    if (id === "housing") {
      const min = budgetMin ? parseInt(budgetMin, 10) : null;
      const max = budgetMax ? parseInt(budgetMax, 10) : null;
      if ((min === null) !== (max === null)) e.budget = "Please fill in both min and max budget";
      else if (min !== null && max !== null && min > max)
        e.budget = "Min budget cannot exceed max budget";
    }
    Object.keys(e).forEach((k) => e[k] === undefined && delete e[k]);
    return e;
  };

  // ---- Save (same payload as OnboardingFlow.finish) -------------------------
  const finish = async () => {
    if (!token) {
      signOut("Please log in again to complete onboarding.");
      return;
    }
    setSaving(true);
    setSaveError(null);

    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] ?? "";
    const lastName = nameParts.slice(1).join(" ");
    const min = budgetMin ? parseInt(budgetMin, 10) : undefined;
    const max = budgetMax ? parseInt(budgetMax, 10) : undefined;
    const arr = (a: string[]) => (a.length > 0 ? a : undefined);
    const str = (s: string) => s || undefined;

    const data: OnboardingRequest = {
      firstName,
      lastName,
      gender,
      birthDate,
      avatarUrl,
      description: description.trim() || undefined,
      profileImages: profileImages.length > 0 ? profileImages : undefined,
      phone,
      // On by default for new accounts so landlords can contact applicants.
      phoneVisible: true,
      onboardingType: isLandlord ? "landlord" : "university",
    };

    if (!isLandlord) {
      Object.assign(data, {
        wantsToBeRoommate,
        roommateGenderPreference: roommateGender,
        availableFrom: str(availableFrom),
        university: str(university),
        school: str(school),
        degree: str(degree),
        preferredProximity: arr(proximity),
        preferredNeighborhood: arr(neighborhood),
        hobbies: arr(hobbies),
        cuisines: arr(cuisines),
        lifestyle: arr(lifestyle),
        languages: arr(languages),
        sleepSchedule: str(sleepSchedule),
        workStudyStyle: str(workStudyStyle),
        cleanlinessLevel: str(cleanlinessLevel),
        socialLevel: str(socialLevel),
        guestsFrequency: str(guestsFrequency),
        partiesPreference: str(partiesPreference),
        smokingPreference: str(smokingPreference),
        alcoholPreference: str(alcoholPreference),
        petsPreference: str(petsPreference),
        dietaryPreferences: arr(dietaryPreferences),
        programLevel: isStudent ? str(programLevel) : undefined,
        internationalStatus: isStudent ? str(internationalStatus) : undefined,
        position: isStudent ? undefined : position.trim(),
        department: isStudent ? undefined : department.trim(),
        budgetMin: min && min > 0 ? min : undefined,
        budgetMax: max && max > 0 ? max : undefined,
        profilePhotoRequired: profilePhotoRequired || undefined,
      } satisfies OnboardingRequest);
    }

    try {
      await completeOnboarding(data, token);
      // Update the cached user so the app opens right away, then refresh.
      await updateUser({
        firstName,
        lastName,
        avatarUrl,
        gender,
        university: data.university,
        school: data.school,
        programLevel: data.programLevel,
        position: data.position,
        department: data.department,
        onboardingCompleted: true,
      });
      refreshUser().catch(() => {});
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Failed to complete onboarding. Please try again."
      );
      setSaving(false);
    }
  };

  const goNext = () => {
    const e = validateStep(step);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (isLast) {
      finish();
    } else {
      setStepIndex((i) => i + 1);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  };

  const goBack = () => {
    setErrors({});
    setStepIndex((i) => Math.max(0, i - 1));
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "Your answers on this screen won't be saved.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);

  // Lifestyle and interests are optional, so let people finish from there.
  const canSkipRest = step === "lifestyle" || step === "interests";

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          {stepIndex > 0 ? (
            <Pressable onPress={goBack} hitSlop={10} accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={26} color={colors.text} />
            </Pressable>
          ) : (
            <View style={{ width: 26 }} />
          )}
          <Text style={styles.stepCount}>
            {steps.length > 1 ? `Step ${stepIndex + 1} of ${steps.length}` : "Almost done"}
          </Text>
          <Pressable onPress={confirmSignOut} hitSlop={10}>
            <Text style={styles.signOut}>Sign out</Text>
          </Pressable>
        </View>
        {steps.length > 1 ? (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${((stepIndex + 1) / steps.length) * 100}%` },
              ]}
            />
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>
            {step === "university" && user?.firstName
              ? `Hey ${user.firstName}, we're almost there!`
              : STEP_TITLES[step].title}
          </Text>
          <Text style={styles.subtitle}>{STEP_TITLES[step].subtitle}</Text>

          {step === "profile" && (
            <View style={styles.card}>
              <FieldLabel
                label="Profile photo"
                required={photoRequired}
                optional={!photoRequired}
                hint="We highly encourage our users to upload their real profile photo."
              />
              <AvatarPicker
                url={avatarUrl}
                onChange={setAvatarUrl}
                token={token ?? ""}
                onUploadingChange={setUploading}
                disabledReason={
                  canUpload
                    ? undefined
                    : "You can add a photo once your student status is verified."
                }
              />
              <FieldError message={errors.avatar} />

              <View style={styles.gap} />
              <FieldLabel label="Full Name" required />
              <Field
                placeholder={isLandlord ? "e.g., 92NY Residence" : "e.g., Jim C. Bowls"}
                value={fullName}
                onChangeText={setFullName}
                autoComplete="name"
                textContentType="name"
                containerStyle={styles.noMargin}
              />
              <FieldError message={errors.fullName} />

              <View style={styles.gap} />
              <FieldLabel label="Phone Number" required />
              <PhoneField
                value={phone}
                onChange={setPhone}
                country={country}
                onCountryChange={setCountry}
                hasError={!!errors.phone}
              />
              <FieldError message={errors.phone} />

              <View style={styles.gap} />
              <FieldLabel label="Birth Date" required />
              <DateField
                value={birthDate}
                onChange={setBirthDate}
                maximumDate={new Date()}
                initialDate={new Date(new Date().getFullYear() - 20, 0, 1)}
                hasError={!!errors.birthDate}
              />
              <FieldError message={errors.birthDate} />

              <View style={styles.gap} />
              <FieldLabel label="Gender" required />
              <Select value={gender} options={GENDER_OPTIONS} onChange={setGender} title="Gender" />
              <FieldError message={errors.gender} />

              <View style={styles.gap} />
              <FieldLabel
                label="About you"
                optional
                hint="A short bio helps other students get a feel for who you are."
              />
              <TextInput
                style={styles.textarea}
                multiline
                maxLength={DESCRIPTION_MAX}
                placeholder="Tell people a little about yourself. What are you studying, what are you into, what kind of person are you to live around?"
                placeholderTextColor={colors.placeholder}
                value={description}
                onChangeText={setDescription}
                textAlignVertical="top"
              />
              <Text style={styles.counter}>
                {description.length} / {DESCRIPTION_MAX}
              </Text>

              {/* Photo uploads need an approved account, like the avatar. */}
              {canUpload ? (
                <>
                  <View style={styles.gap} />
                  <FieldLabel
                    label="Your photos"
                    optional
                    hint="Add up to 10 photos. Casual, real-life shots work best."
                  />
                  <ProfilePhotosUploader
                    value={profileImages}
                    onChange={setProfileImages}
                    token={token ?? ""}
                  />
                </>
              ) : null}
            </View>
          )}

          {step === "university" && (
            <View style={styles.card}>
              <SectionTitle icon="school-outline" title="University" />
              {CITIES.length > 1 ? (
                <>
                  <FieldLabel label="City" required />
                  <Select
                    value={city}
                    options={CITIES.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(c) => {
                      setCity(c as City);
                      changeUniversity("");
                    }}
                  />
                  <View style={styles.gap} />
                </>
              ) : null}

              <FieldLabel label="University" required />
              <Select
                value={university}
                options={universityOptions}
                onChange={changeUniversity}
                placeholder="Select University"
                searchable
              />
              <FieldError message={errors.university} />

              <View style={styles.gap} />
              <FieldLabel label="School" optional />
              <Select
                value={school}
                options={schoolOptions}
                onChange={changeSchool}
                placeholder="Select School"
                disabled={!university || schoolOptions.length === 0}
                searchable
              />

              <View style={styles.gap} />
              <FieldLabel label="Degree/Program" optional />
              <Select
                value={degree}
                options={degreeOptions}
                onChange={changeDegree}
                placeholder="Select Degree/Program"
                disabled={!school || degreeOptions.length === 0}
                searchable
              />

              {isStudent ? (
                <>
                  <View style={styles.gap} />
                  <FieldLabel label="Program Level" required />
                  <ChipGroup
                    options={PROGRAM_LEVEL_OPTIONS}
                    value={programLevel}
                    onChange={setProgramLevel}
                  />
                  <FieldError message={errors.programLevel} />

                  <View style={styles.gap} />
                  <FieldLabel label="Status" optional />
                  <ChipGroup
                    options={INTERNATIONAL_STATUS_OPTIONS}
                    value={internationalStatus}
                    onChange={setInternationalStatus}
                  />
                </>
              ) : (
                <>
                  <View style={styles.gap} />
                  <FieldLabel label="Position" required />
                  <Field
                    placeholder={
                      affiliation === "FACULTY"
                        ? "e.g. Associate Professor of Physics"
                        : "e.g. Career Services Advisor"
                    }
                    value={position}
                    onChangeText={setPosition}
                    containerStyle={styles.noMargin}
                  />
                  <FieldError message={errors.position} />

                  <View style={styles.gap} />
                  <FieldLabel label="Department" required />
                  <Field
                    placeholder={affiliation === "FACULTY" ? "e.g. Physics" : "e.g. Student Affairs"}
                    value={department}
                    onChangeText={setDepartment}
                    containerStyle={styles.noMargin}
                  />
                  <FieldError message={errors.department} />
                </>
              )}
            </View>
          )}

          {step === "housing" && (
            <>
              <View style={styles.card}>
                <SectionTitle icon="people-outline" title="Roommates" />
                <FieldLabel
                  label="Preferred roommate gender"
                  required
                  hint="Select who you'd be comfortable living with. This will be used for roommate matching."
                />
                <ChipGroup
                  options={ROOMMATE_GENDER_OPTIONS}
                  value={roommateGender}
                  onChange={(v: string) => v && setRoommateGender(v as "MALE" | "FEMALE" | "ANY")}
                />

                <View style={styles.gap} />
                <ToggleRow
                  title="Available as a roommate?"
                  description="Enable this to let others find you in roommate search"
                  value={wantsToBeRoommate}
                  onChange={setWantsToBeRoommate}
                />

                <View style={styles.gap} />
                <FieldLabel
                  label="Available From"
                  optional
                  hint="When are you available to move in or find a roommate?"
                />
                <DateField
                  value={availableFrom}
                  onChange={setAvailableFrom}
                  minimumDate={new Date()}
                />
              </View>

              <View style={styles.card}>
                <SectionTitle icon="location-outline" title="Location Preferences" />
                {proximityOptions.length > 0 ? (
                  <>
                    <FieldLabel label="Preferred Proximity To" optional />
                    <ChipGroup
                      options={proximityOptions}
                      value={proximity}
                      onChange={setProximity}
                      multiple
                    />
                    <View style={styles.gap} />
                  </>
                ) : null}
                {neighborhoodOptions.length > 0 ? (
                  <>
                    <FieldLabel label="Preferred Neighborhoods" optional />
                    <ChipGroup
                      options={neighborhoodOptions}
                      value={neighborhood}
                      onChange={setNeighborhood}
                      multiple
                    />
                    <View style={styles.gap} />
                  </>
                ) : null}

                <FieldLabel label="Monthly Budget Range" optional />
                <View style={styles.row}>
                  <Field
                    label="Min ($)"
                    placeholder="e.g. 500"
                    keyboardType="number-pad"
                    value={budgetMin}
                    onChangeText={(t) => setBudgetMin(t.replace(/\D/g, ""))}
                    containerStyle={[styles.flex1, styles.noMargin]}
                  />
                  <Field
                    label="Max ($)"
                    placeholder="e.g. 2000"
                    keyboardType="number-pad"
                    value={budgetMax}
                    onChangeText={(t) => setBudgetMax(t.replace(/\D/g, ""))}
                    containerStyle={[styles.flex1, styles.noMargin]}
                  />
                </View>
                <FieldError message={errors.budget} />

                <View style={styles.gap} />
                <ToggleRow
                  title="Require profile photo"
                  description="Only show users with profile photos in your matches"
                  value={profilePhotoRequired}
                  onChange={setProfilePhotoRequired}
                />
              </View>
            </>
          )}

          {step === "lifestyle" && (
            <>
              <View style={styles.card}>
                <SectionTitle icon="moon-outline" title="Lifestyle Preferences" />
                <Choice label="Sleep Schedule" options={SLEEP_SCHEDULE_OPTIONS} value={sleepSchedule} onChange={setSleepSchedule} />
                <Choice label="Work/Study Style" options={WORK_STUDY_OPTIONS} value={workStudyStyle} onChange={setWorkStudyStyle} />
                <Choice label="Cleanliness Level" options={CLEANLINESS_OPTIONS} value={cleanlinessLevel} onChange={setCleanlinessLevel} />
                <Choice label="Social Level" options={SOCIAL_LEVEL_OPTIONS} value={socialLevel} onChange={setSocialLevel} />
                <Choice label="Guests Frequency" options={GUESTS_FREQUENCY_OPTIONS} value={guestsFrequency} onChange={setGuestsFrequency} />
                <Choice label="Parties Preference" options={PARTIES_OPTIONS} value={partiesPreference} onChange={setPartiesPreference} last />
              </View>
              <View style={styles.card}>
                <SectionTitle icon="home-outline" title="Living Preferences" />
                <Choice label="Smoking" options={SMOKING_PREFERENCE_OPTIONS} value={smokingPreference} onChange={setSmokingPreference} />
                <Choice label="Alcohol" options={ALCOHOL_PREFERENCE_OPTIONS} value={alcoholPreference} onChange={setAlcoholPreference} />
                <Choice label="Pets" options={PETS_PREFERENCE_OPTIONS} value={petsPreference} onChange={setPetsPreference} />
                <FieldLabel label="Dietary Preferences" optional />
                <ChipGroup
                  options={DIETARY_OPTIONS}
                  value={dietaryPreferences}
                  onChange={setDietaryPreferences}
                  multiple
                />
              </View>
            </>
          )}

          {step === "interests" && (
            <View style={styles.card}>
              <SectionTitle
                icon="heart-outline"
                title="Personal Preferences"
                subtitle="Choose what best represents you: your favorite hobbies, sports, and food."
              />
              <FieldLabel label="Hobbies" optional />
              <ChipGroup options={HOBBIES} value={hobbies} onChange={setHobbies} multiple />
              <View style={styles.gap} />
              <FieldLabel label="Favorite Cuisines" optional />
              <ChipGroup options={CUISINES} value={cuisines} onChange={setCuisines} multiple />
              <View style={styles.gap} />
              <FieldLabel label="Lifestyle" optional />
              <ChipGroup options={LIFESTYLE} value={lifestyle} onChange={setLifestyle} multiple />
              <View style={styles.gap} />
              <FieldLabel label="Languages" optional />
              <ChipGroup options={LANGUAGES} value={languages} onChange={setLanguages} multiple />
            </View>
          )}

          <Message messages={saveError} />
          {Object.keys(errors).length > 0 ? (
            <Message messages="Please fix the highlighted fields above." />
          ) : null}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          {canSkipRest && !isLast ? (
            <Pressable onPress={finish} disabled={saving} hitSlop={8} style={styles.skip}>
              <Text style={styles.skipText}>Skip & finish</Text>
            </Pressable>
          ) : null}
          <Button
            title={isLast ? "Finish" : "Save & Continue"}
            onPress={goNext}
            loading={saving}
            disabled={uploading}
            style={styles.flex1}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Optional single-choice row used on the lifestyle step. */
function Choice({
  label,
  options,
  value,
  onChange,
  last,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  last?: boolean;
}) {
  return (
    <View style={last ? undefined : styles.gap}>
      <FieldLabel label={label} optional />
      <ChipGroup options={options} value={value} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  stepCount: { fontSize: 13, fontWeight: "600", color: colors.muted },
  signOut: { fontSize: 14, color: colors.muted, fontWeight: "500" },
  progressTrack: { height: 4, backgroundColor: colors.divider, marginHorizontal: 16, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },

  scroll: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 24, fontWeight: "700", color: colors.text, textAlign: "center", marginTop: 8 },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  gap: { marginBottom: 18 },
  noMargin: { marginBottom: 0 },
  row: { flexDirection: "row", gap: 12 },
  flex1: { flex: 1 },
  textarea: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
  counter: { textAlign: "right", fontSize: 12, color: colors.placeholder, marginTop: 4 },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.card,
  },
  skip: { paddingHorizontal: 4 },
  skipText: { color: colors.muted, fontWeight: "600", fontSize: 14 },
});
