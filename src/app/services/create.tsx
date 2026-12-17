import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AVAILABILITY_OPTIONS,
  createService,
  getServiceById,
  updateService,
  type PricingType,
  SERVICE_CATEGORIES,
  type ServiceCategory,
  SUBCATEGORIES,
} from "@/api/services";
import { ChipGroup, DateField, FieldError, FieldLabel, Select } from "@/components/form";
import { CATEGORY_ICONS } from "@/components/services/ServiceCard";
import { Button, Field, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { uploadImage } from "@/utils/upload";

// 1 Offer or Request → 2 Category → 3 Details → 4 Portfolio (offers) / Budget (requests)

type Errors = Partial<Record<string, string>>;

const STEP_TITLES = {
  offer: ["Offer or Request", "What Service Do You Offer?", "Service Details", "Portfolio & Availability"],
  request: ["Offer or Request", "What Are You Looking For?", "Request Details", "Budget & Timing"],
};

const TITLE_PLACEHOLDERS: Record<ServiceCategory, string> = {
  TUTORING_COACHING: "e.g. Calculus Tutoring, GMAT Prep, Tennis Lessons, Interview Prep",
  CREATIVE_PROFESSIONAL: "e.g. Logo Design, Web Development, Resume Review, Pitch Deck Design",
  COMMUNITY_EVERYDAY: "e.g. Dog Walking, Airport Pickup, Furniture Assembly",
};

const PRICING_OPTIONS: { value: PricingType; label: string }[] = [
  { value: "HOURLY", label: "Per Hour" },
  { value: "FIXED", label: "Fixed Price" },
  { value: "BOTH", label: "Both" },
];

const MAX_LINKS = 5;
const MAX_CERTS = 5;
const MAX_CERT_BYTES = 20 * 1024 * 1024;

/** Accept digits and one decimal point. */
const money = (v: string) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v) ? v : null);

export default function CreateServiceScreen() {
  const params = useLocalSearchParams<{ type?: string; id?: string }>();
  const { token, user } = useAuth();
  // With an id this edits an existing service: category and type are fixed,
  // so it starts on the details step.
  const editId = params.id;
  const isEdit = !!editId;
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wasParked, setWasParked] = useState(false);

  const [isRequest, setIsRequest] = useState<boolean | null>(
    params.type === "request" ? true : params.type === "offer" ? false : null
  );
  // ?type only pre-selects the choice; step 1 still shows.
  const [step, setStep] = useState<1 | 2 | 3 | 4>(isEdit ? 3 : 1);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const scrollRef = useRef<ScrollView>(null);

  // Step 2–3
  const [category, setCategory] = useState<ServiceCategory | "">("");
  const [title, setTitle] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [description, setDescription] = useState("");
  const [pricingType, setPricingType] = useState<PricingType>("HOURLY");
  const [hourlyRate, setHourlyRate] = useState("");
  const [fixedPrice, setFixedPrice] = useState("");
  const [isInPerson, setIsInPerson] = useState(true);
  const [isRemote, setIsRemote] = useState(false);
  const [location, setLocation] = useState("");

  // Step 4 (offer)
  const [useCustomThumbnail, setUseCustomThumbnail] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [thumbnailUploading, setThumbnailUploading] = useState(false);
  const [experience, setExperience] = useState("");
  const [portfolioLinks, setPortfolioLinks] = useState<string[]>([""]);
  const [certifications, setCertifications] = useState<{ url: string; name: string }[]>([]);
  const [certUploading, setCertUploading] = useState(false);

  // Step 4 (request)
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [neededBy, setNeededBy] = useState("");

  // Step 4 (both)
  const [availability, setAvailability] = useState<string[]>([]);
  const [availabilityNote, setAvailabilityNote] = useState("");

  useEffect(() => {
    if (!isEdit || !token || !user) return;
    let cancelled = false;
    getServiceById(editId, token)
      .then((fetched) => {
        if (cancelled) return;
        if (fetched.userId !== user.id) {
          setLoadError("You do not have permission to edit this service.");
          return;
        }
        // A live service may have an edit waiting for review: edit that.
        const sv = (fetched.pendingChanges ? { ...fetched, ...fetched.pendingChanges } : fetched) as typeof fetched;
        const str = (v: unknown) => (v != null && v !== "" ? String(v) : "");
        setCategory(sv.category);
        setIsRequest(sv.type === "REQUEST");
        setTitle(sv.title ?? "");
        setDescription(sv.description ?? "");
        setSubcategory(sv.subcategory || "");
        setPricingType(sv.pricingType ?? "HOURLY");
        setHourlyRate(str(sv.hourlyRate));
        setFixedPrice(str(sv.fixedPrice));
        setBudgetMin(str(sv.budgetMin));
        setBudgetMax(str(sv.budgetMax));
        setNeededBy(sv.neededBy ? sv.neededBy.slice(0, 10) : "");
        setIsRemote(!!sv.isRemote);
        setIsInPerson(!!sv.isInPerson);
        setLocation(sv.location || "");
        setAvailability(sv.availability || []);
        setAvailabilityNote(sv.availabilityNote || "");
        setExperience(sv.experience || "");
        if (sv.thumbnailUrl) {
          setUseCustomThumbnail(true);
          setThumbnailUrl(sv.thumbnailUrl);
        }
        setPortfolioLinks(sv.portfolioLinks?.length ? sv.portfolioLinks : [""]);
        setCertifications(
          (sv.certifications || []).map((url) => ({ url, name: decodeURIComponent(url.split("/").pop() || "Certificate") }))
        );
      })
      .catch(() => !cancelled && setLoadError("Failed to load service. It may not exist or you may not have access."))
      .finally(() => !cancelled && setLoadingEdit(false));
    return () => {
      cancelled = true;
    };
  }, [isEdit, editId, token, user]);

  const mode = isRequest ? "request" : "offer";
  const uploading = thumbnailUploading || certUploading;

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const goTo = (s: 1 | 2 | 3 | 4) => {
    setErrors({});
    setStep(s);
    scrollTop();
  };

  // Landlords can't post services.
  if (user?.onboardingType !== "university") {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <Ionicons name="close-circle-outline" size={44} color={colors.placeholder} />
        <Text style={styles.centerTitle}>Services Not Available</Text>
        <Text style={styles.centerText}>
          Service listings are only available for university students. As a landlord, you can list
          your properties instead.
        </Text>
        <Button title="Go back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
      </SafeAreaView>
    );
  }

  if (isEdit && (loadingEdit || loadError)) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        {loadError ? (
          <>
            <Ionicons name="alert-circle-outline" size={44} color={colors.placeholder} />
            <Text style={styles.centerText}>{loadError}</Text>
            <Button title="Go back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </SafeAreaView>
    );
  }

  if (done && isEdit) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={34} color={colors.success} />
        </View>
        <Text style={styles.centerTitle}>{wasParked ? "Changes Submitted for Review" : "Service Updated!"}</Text>
        <Text style={styles.centerText}>
          {wasParked
            ? "Your service stays live until your changes are approved."
            : "Your service listing has been updated successfully."}
        </Text>
        <Button title="Done" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
      </SafeAreaView>
    );
  }

  if (done) {
    return (
      <SafeAreaView style={styles.centerScreen}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={34} color={colors.success} />
        </View>
        <Text style={styles.centerTitle}>{isRequest ? "Request Submitted!" : "Service Submitted!"}</Text>
        <Text style={styles.centerText}>
          {isRequest
            ? "Your request has been submitted for admin review. You'll be notified once it's approved."
            : "Your service listing has been submitted for admin review. You'll be notified once it's approved."}
        </Text>
        <Button title="Browse Services" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
        <Button
          title="Go to Dashboard"
          variant="secondary"
          onPress={() => router.replace("/profile")}
          style={{ alignSelf: "stretch", marginTop: 12 }}
        />
      </SafeAreaView>
    );
  }

  // ---- Validation (plus the backend's "Both" pricing rule) -------------------
  const validateDetails = (): Errors => {
    const e: Errors = {};
    const t = title.trim();
    if (!t) e.title = "Title is required";
    else if (t.length < 3) e.title = "Title must be at least 3 characters";
    else if (t.length > 100) e.title = "Title must be less than 100 characters";

    const d = description.trim();
    if (!d) e.description = "Description is required";
    else if (d.length < 10) e.description = "Description must be at least 10 characters";

    if (!isRequest) {
      const hr = parseFloat(hourlyRate);
      const fp = parseFloat(fixedPrice);
      if ((pricingType === "HOURLY" || pricingType === "BOTH") && !(hr > 0))
        e.hourlyRate = "Enter an hourly rate greater than 0";
      // The backend needs both prices when "Both" is picked.
      if ((pricingType === "FIXED" || pricingType === "BOTH") && !(fp > 0))
        e.fixedPrice = "Enter a fixed price greater than 0";
    }
    return e;
  };

  const validateLast = (): Errors => {
    const e: Errors = {};
    if (!isRequest) {
      const x = experience.trim();
      if (!x) e.experience = "Experience is required";
      else if (x.length < 10) e.experience = "Please provide at least 10 characters";
    } else {
      const min = budgetMin ? parseFloat(budgetMin) : null;
      const max = budgetMax ? parseFloat(budgetMax) : null;
      if (max !== null && max <= 0) e.budget = "Maximum budget must be positive";
      else if (min !== null && max !== null && min > max)
        e.budget = "Minimum budget cannot be greater than maximum budget";
    }
    return e;
  };

  const next = () => {
    if (step === 3) {
      const e = validateDetails();
      setErrors(e);
      if (Object.keys(e).length) {
        scrollTop();
        return;
      }
    }
    goTo((step + 1) as 2 | 3 | 4);
  };

  // ---- Submit -------------------------------------------------------------
  const submit = async () => {
    const e = validateLast();
    setErrors(e);
    if (Object.keys(e).length || !token || !category) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      if (isEdit) {
        // Type and category can't change on edit.
        const certUrls = certifications.map((c) => c.url);
        const tempIds = certUrls
          .filter((url) => url.includes("/temp/"))
          .map((url) => url.match(/\/upload\/(?:v\d+\/)?(.+)$/)?.[1]?.replace(/\.[^/.]+$/, "") ?? "")
          .filter(Boolean);
        const updated = await updateService(
          editId,
          isRequest
            ? {
                title: title.trim(),
                description: description.trim(),
                subcategory: subcategory || undefined,
                budgetMin: budgetMin ? parseFloat(budgetMin) : undefined,
                budgetMax: budgetMax ? parseFloat(budgetMax) : undefined,
                neededBy: neededBy ? new Date(`${neededBy}T12:00:00`).toISOString() : undefined,
                isRemote,
                isInPerson,
                location: (isInPerson && location.trim()) || undefined,
                availability,
                availabilityNote: availabilityNote.trim() || undefined,
              }
            : {
                title: title.trim(),
                description: description.trim(),
                subcategory: subcategory || undefined,
                pricingType,
                hourlyRate: pricingType !== "FIXED" && hourlyRate ? parseFloat(hourlyRate) : undefined,
                fixedPrice: pricingType !== "HOURLY" && fixedPrice ? parseFloat(fixedPrice) : undefined,
                isRemote,
                isInPerson,
                location: (isInPerson && location.trim()) || undefined,
                availability,
                availabilityNote: availabilityNote.trim() || undefined,
                experience: experience.trim() || undefined,
                portfolioLinks: portfolioLinks.map((l) => l.trim()).filter(Boolean),
                certifications: certUrls,
                thumbnailUrl: useCustomThumbnail && thumbnailUrl ? thumbnailUrl : null,
                ...(tempIds.length ? { tempPublicIds: tempIds } : {}),
              },
          token
        );
        setWasParked(!!updated?.pendingSubmittedAt);
        setDone(true);
        return;
      }
      if (isRequest) {
        await createService(
          {
            type: "REQUEST",
            title: title.trim(),
            description: description.trim(),
            category,
            subcategory: subcategory || undefined,
            budgetMin: budgetMin ? parseFloat(budgetMin) : undefined,
            budgetMax: budgetMax ? parseFloat(budgetMax) : undefined,
            neededBy: neededBy ? new Date(`${neededBy}T12:00:00`).toISOString() : undefined,
            isRemote,
            isInPerson,
            location: (isInPerson && location.trim()) || undefined,
            availability,
            availabilityNote: availabilityNote.trim() || undefined,
          },
          token
        );
      } else {
        const certUrls = certifications.map((c) => c.url);
        // Temp uploads are moved to permanent storage by the backend.
        const tempPublicIds = certUrls
          .filter((url) => url.includes("/temp/"))
          .map((url) => url.match(/\/upload\/(?:v\d+\/)?(.+)$/)?.[1]?.replace(/\.[^/.]+$/, "") ?? "")
          .filter(Boolean);

        await createService(
          {
            title: title.trim(),
            description: description.trim(),
            category,
            subcategory: subcategory || undefined,
            pricingType,
            hourlyRate:
              pricingType !== "FIXED" && hourlyRate ? parseFloat(hourlyRate) : undefined,
            fixedPrice:
              pricingType !== "HOURLY" && fixedPrice ? parseFloat(fixedPrice) : undefined,
            isRemote,
            isInPerson,
            location: (isInPerson && location.trim()) || undefined,
            availability,
            availabilityNote: availabilityNote.trim() || undefined,
            experience: experience.trim() || undefined,
            portfolioLinks: portfolioLinks.map((l) => l.trim()).filter(Boolean),
            certifications: certUrls,
            tempPublicIds: tempPublicIds.length ? tempPublicIds : undefined,
            thumbnailUrl: useCustomThumbnail && thumbnailUrl ? thumbnailUrl : undefined,
          },
          token
        );
      }
      setDone(true);
    } catch (err) {
      // Show the backend's reason so the user knows what to fix.
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : isEdit
            ? "Failed to update service. Please try again."
            : "Failed to create service. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Uploads ---------------------------------------------------------------
  const pickThumbnail = async () => {
    if (!token || thumbnailUploading) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setThumbnailUploading(true);
    try {
      setThumbnailUrl(await uploadImage({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }, "service_image", token));
    } catch {
      Alert.alert("Upload failed", "Failed to upload image");
    } finally {
      setThumbnailUploading(false);
    }
  };

  const pickCertifications = async () => {
    if (!token || certUploading) return;
    const res = await DocumentPicker.getDocumentAsync({
      type: ["image/*", "application/pdf"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return;

    const remaining = MAX_CERTS - certifications.length;
    const files = res.assets.slice(0, remaining);
    if (res.assets.length > remaining) {
      Alert.alert("Limit reached", `You can upload up to ${MAX_CERTS} certifications.`);
    }
    setCertUploading(true);
    for (const f of files) {
      if (f.size && f.size > MAX_CERT_BYTES) {
        Alert.alert("File too large", `${f.name} is over 20MB.`);
        continue;
      }
      try {
        const url = await uploadImage(
          { uri: f.uri, mimeType: f.mimeType, fileName: f.name },
          "temp_service_document",
          token
        );
        setCertifications((prev) => [...prev, { url, name: f.name }]);
      } catch {
        Alert.alert("Upload failed", `Couldn't upload ${f.name}.`);
      }
    }
    setCertUploading(false);
  };

  // ---- Render -----------------------------------------------------------------
  const footer =
    step === 1 ? null : (
      <View style={styles.footer}>
        {isEdit && step === 3 ? null : (
          <Pressable onPress={() => goTo((step - 1) as 1 | 2 | 3)} hitSlop={8} style={styles.back}>
            <Text style={styles.backText}>Previous Step</Text>
          </Pressable>
        )}
        {step < 4 ? (
          <Button
            title="Save & Continue"
            onPress={next}
            disabled={step === 2 && !category}
            style={{ flex: 1 }}
          />
        ) : (
          <Button
            title={isEdit ? "Save Changes" : "Submit for Review"}
            onPress={submit}
            loading={submitting}
            disabled={uploading}
            style={{ flex: 1 }}
          />
        )}
      </View>
    );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          <Text style={styles.stepCount}>
            {isEdit ? `Edit · Step ${step - 2} of 2` : `Step ${step} of 4`} · {STEP_TITLES[mode][step - 1]}
          </Text>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(step / 4) * 100}%` }]} />
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <>
              <Text style={styles.title}>What would you like to post?</Text>
              <Text style={styles.subtitle}>Choose what to post</Text>
              {[
                { request: false, title: "Offer a service", sub: "I can provide this for other students", icon: "hand-right-outline" as const },
                { request: true, title: "Request a service", sub: "I'm looking for someone to help me", icon: "search-outline" as const },
              ].map((o) => (
                <Pressable
                  key={o.title}
                  onPress={() => {
                    setIsRequest(o.request);
                    goTo(2);
                  }}
                  style={[styles.bigOption, isRequest === o.request && styles.bigOptionActive]}
                  accessibilityRole="button"
                >
                  <View style={styles.bigIcon}>
                    <Ionicons name={o.icon} size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bigTitle}>{o.title}</Text>
                    <Text style={styles.bigSub}>{o.sub}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
                </Pressable>
              ))}
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>{isRequest ? "Post a Request" : "Select Your Service Category"}</Text>
              <Text style={styles.subtitle}>
                {isRequest
                  ? "Tell us what you're looking for, starting with a category"
                  : "Choose the category that best fits your service"}
              </Text>
              {SERVICE_CATEGORIES.map((c) => {
                const active = category === c.value;
                return (
                  <Pressable
                    key={c.value}
                    onPress={() => {
                      if (category !== c.value) setSubcategory("");
                      setCategory(c.value);
                    }}
                    style={[styles.bigOption, active && styles.bigOptionActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <View style={styles.bigIcon}>
                      <Ionicons name={CATEGORY_ICONS[c.value]} size={24} color={colors.primary} />
                    </View>
                    <Text style={[styles.bigTitle, { flex: 1 }]}>{c.label}</Text>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              {category ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    Services in {SERVICE_CATEGORIES.find((c) => c.value === category)?.label}
                  </Text>
                  <Text style={styles.subList}>
                    {SUBCATEGORIES[category].filter((s) => s !== "Other").join(" · ")}
                  </Text>
                </View>
              ) : null}
            </>
          )}

          {step === 3 && category && (
            <>
              <Text style={styles.title}>{isRequest ? "Request Details" : "Service Details"}</Text>
              <Text style={styles.subtitle}>
                {isRequest ? "Tell us what you're looking for" : "Tell students what you offer"}
              </Text>
              <View style={styles.card}>
                <FieldLabel label="Service Title" required />
                <Field
                  value={title}
                  onChangeText={setTitle}
                  maxLength={100}
                  placeholder={TITLE_PLACEHOLDERS[category]}
                  containerStyle={styles.noMargin}
                />
                <FieldError message={errors.title} />
                {!errors.title ? <Text style={styles.hint}>Minimum 3 characters required</Text> : null}

                <View style={styles.gap} />
                <FieldLabel label="Specialty / Subcategory" optional />
                <Select
                  value={subcategory}
                  options={SUBCATEGORIES[category].map((s) => ({ value: s, label: s }))}
                  onChange={setSubcategory}
                  placeholder="Select a specialty"
                  searchable
                />

                <View style={styles.gap} />
                <FieldLabel label="Description" required />
                <TextInput
                  style={[styles.textarea, errors.description && styles.inputError]}
                  multiline
                  maxLength={1000}
                  value={description}
                  onChangeText={setDescription}
                  textAlignVertical="top"
                  placeholderTextColor={colors.placeholder}
                  placeholder={
                    isRequest
                      ? "Describe what you need, any specifics, and what a good match looks like..."
                      : "Describe your service, what you offer, and what students can expect..."
                  }
                />
                <View style={styles.counterRow}>
                  <Text style={errors.description ? styles.errorText : styles.hint}>
                    {errors.description ?? "Minimum 10 characters required"}
                  </Text>
                  <Text style={styles.hint}>{description.length}/1000</Text>
                </View>

                {!isRequest ? (
                  <>
                    <View style={styles.gap} />
                    <FieldLabel label="Pricing" required />
                    <ChipGroup
                      options={PRICING_OPTIONS}
                      value={pricingType}
                      onChange={(v: string) => v && setPricingType(v as PricingType)}
                    />
                    <View style={[styles.row, { marginTop: 12 }]}>
                      {pricingType !== "FIXED" ? (
                        <View style={{ flex: 1 }}>
                          <Field
                            label="Hourly Rate ($)"
                            placeholder="25"
                            keyboardType="decimal-pad"
                            value={hourlyRate}
                            onChangeText={(v) => {
                              const ok = money(v);
                              if (ok !== null) setHourlyRate(ok);
                            }}
                            containerStyle={styles.noMargin}
                          />
                          <FieldError message={errors.hourlyRate} />
                        </View>
                      ) : null}
                      {pricingType !== "HOURLY" ? (
                        <View style={{ flex: 1 }}>
                          <Field
                            label="Fixed Price ($)"
                            placeholder="50"
                            keyboardType="decimal-pad"
                            value={fixedPrice}
                            onChangeText={(v) => {
                              const ok = money(v);
                              if (ok !== null) setFixedPrice(ok);
                            }}
                            containerStyle={styles.noMargin}
                          />
                          <FieldError message={errors.fixedPrice} />
                        </View>
                      ) : null}
                    </View>
                  </>
                ) : null}

                <View style={styles.gap} />
                <FieldLabel label={isRequest ? "Preferred format" : "How do you deliver?"} />
                <ChipGroup
                  options={["In-Person", "Remote"]}
                  multiple
                  value={[...(isInPerson ? ["In-Person"] : []), ...(isRemote ? ["Remote"] : [])]}
                  onChange={(v: string[]) => {
                    setIsInPerson(v.includes("In-Person"));
                    setIsRemote(v.includes("Remote"));
                  }}
                />

                {isInPerson ? (
                  <>
                    <View style={styles.gap} />
                    <FieldLabel
                      label="Location"
                      optional
                      hint={isRequest ? "Where you would like to meet" : "Where you can meet students"}
                    />
                    <Field
                      value={location}
                      onChangeText={setLocation}
                      placeholder="Start typing an address..."
                      autoComplete="street-address"
                      textContentType="fullStreetAddress"
                      containerStyle={styles.noMargin}
                    />
                  </>
                ) : null}
              </View>
            </>
          )}

          {step === 4 && !isRequest && (
            <>
              <Text style={styles.title}>Portfolio & Availability</Text>
              <Text style={styles.subtitle}>Experience & schedule</Text>
              <View style={styles.card}>
                <FieldLabel label="Service Thumbnail" />
                <ChipGroup
                  options={["Use Profile Picture", "Upload Custom Image"]}
                  value={useCustomThumbnail ? "Upload Custom Image" : "Use Profile Picture"}
                  onChange={(v: string) => v && setUseCustomThumbnail(v === "Upload Custom Image")}
                />
                {useCustomThumbnail ? (
                  <Pressable onPress={pickThumbnail} style={styles.thumbBox} accessibilityRole="button">
                    {thumbnailUrl ? (
                      <Image source={{ uri: thumbnailUrl }} style={styles.thumbImage} />
                    ) : thumbnailUploading ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons name="camera-outline" size={26} color={colors.placeholder} />
                        <Text style={styles.hint}>Upload image</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}

                <View style={styles.gap} />
                <FieldLabel label="Your Experience" required />
                <TextInput
                  style={[styles.textarea, errors.experience && styles.inputError]}
                  multiline
                  maxLength={1000}
                  value={experience}
                  onChangeText={setExperience}
                  textAlignVertical="top"
                  placeholderTextColor={colors.placeholder}
                  placeholder="Tell students about your background, skills, and experience..."
                />
                <View style={styles.counterRow}>
                  <Text style={errors.experience ? styles.errorText : styles.hint}>
                    {errors.experience ?? "Minimum 10 characters required"}
                  </Text>
                  <Text style={styles.hint}>{experience.length}/1000</Text>
                </View>

                <View style={styles.gap} />
                <FieldLabel label="Portfolio Links" optional hint="Website, GitHub, Behance, LinkedIn, etc." />
                {portfolioLinks.map((link, i) => (
                  <View key={i} style={[styles.row, { marginBottom: 8, alignItems: "center" }]}>
                    <Field
                      value={link}
                      onChangeText={(v) =>
                        setPortfolioLinks((prev) => prev.map((l, j) => (j === i ? v : l)))
                      }
                      placeholder="https://..."
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      containerStyle={[styles.noMargin, { flex: 1 }]}
                    />
                    {portfolioLinks.length > 1 ? (
                      <Pressable
                        onPress={() => setPortfolioLinks((prev) => prev.filter((_, j) => j !== i))}
                        hitSlop={8}
                        accessibilityLabel="Remove link"
                      >
                        <Ionicons name="close-circle" size={22} color={colors.placeholder} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
                {portfolioLinks.length < MAX_LINKS ? (
                  <Pressable onPress={() => setPortfolioLinks((p) => [...p, ""])} hitSlop={8}>
                    <Text style={styles.linkText}>+ Add another link</Text>
                  </Pressable>
                ) : null}

                <View style={styles.gap} />
                <FieldLabel label="Certifications / Qualifications" optional hint="Upload images or PDFs of your certifications (max 5)" />
                {certifications.map((c, i) => (
                  <View key={c.url} style={styles.certRow}>
                    <Ionicons
                      name={/\.pdf$/i.test(c.name) ? "document-text-outline" : "image-outline"}
                      size={18}
                      color={colors.primary}
                    />
                    <Pressable onPress={() => Linking.openURL(c.url)} style={{ flex: 1 }}>
                      <Text style={styles.certName} numberOfLines={1}>
                        {c.name || `Certificate ${i + 1}`}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setCertifications((prev) => prev.filter((x) => x.url !== c.url))}
                      hitSlop={8}
                      accessibilityLabel="Remove certification"
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </Pressable>
                  </View>
                ))}
                {certifications.length < MAX_CERTS ? (
                  <Pressable onPress={pickCertifications} style={styles.uploadButton} disabled={certUploading}>
                    {certUploading ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />
                        <Text style={styles.linkText}>Upload certification</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
              </View>
              <AvailabilityCard
                availability={availability}
                setAvailability={setAvailability}
                note={availabilityNote}
                setNote={setAvailabilityNote}
              />
              <ReviewNote isRequest={false} />
            </>
          )}

          {step === 4 && isRequest && (
            <>
              <Text style={styles.title}>Budget & Timing</Text>
              <Text style={styles.subtitle}>Budget and timeline</Text>
              <View style={styles.card}>
                <FieldLabel label="Budget" optional />
                <View style={styles.row}>
                  <Field
                    label="Budget min ($)"
                    placeholder="25"
                    keyboardType="decimal-pad"
                    value={budgetMin}
                    onChangeText={(v) => {
                      const ok = money(v);
                      if (ok !== null) setBudgetMin(ok);
                    }}
                    containerStyle={[styles.noMargin, { flex: 1 }]}
                  />
                  <Field
                    label="Budget max ($)"
                    placeholder="100"
                    keyboardType="decimal-pad"
                    value={budgetMax}
                    onChangeText={(v) => {
                      const ok = money(v);
                      if (ok !== null) setBudgetMax(ok);
                    }}
                    containerStyle={[styles.noMargin, { flex: 1 }]}
                  />
                </View>
                <FieldError message={errors.budget} />

                <View style={styles.gap} />
                <FieldLabel label="Needed by" optional />
                <DateField value={neededBy} onChange={setNeededBy} minimumDate={new Date()} />
              </View>
              <AvailabilityCard
                availability={availability}
                setAvailability={setAvailability}
                note={availabilityNote}
                setNote={setAvailabilityNote}
              />
              <ReviewNote isRequest />
            </>
          )}

          <Message messages={submitError} />
          {Object.keys(errors).length > 0 ? <Message messages="Please fill in all required fields before continuing." /> : null}
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AvailabilityCard({
  availability,
  setAvailability,
  note,
  setNote,
}: {
  availability: string[];
  setAvailability: (v: string[]) => void;
  note: string;
  setNote: (v: string) => void;
}) {
  return (
    <View style={styles.card}>
      <FieldLabel label="Availability" optional />
      <ChipGroup options={AVAILABILITY_OPTIONS} value={availability} onChange={setAvailability} multiple />
      <TextInput
        style={[styles.textarea, { marginTop: 12, minHeight: 72 }]}
        multiline
        value={note}
        onChangeText={setNote}
        textAlignVertical="top"
        placeholderTextColor={colors.placeholder}
        placeholder="Any additional notes about your availability..."
      />
    </View>
  );
}

function ReviewNote({ isRequest }: { isRequest: boolean }) {
  return (
    <View style={styles.reviewNote}>
      <Text style={styles.reviewText}>
        <Text style={{ fontWeight: "700" }}>Please note: </Text>
        {isRequest
          ? "All requests are subject to review by our team. Your request will be reviewed and published within 24-48 hours of submission. We may reach out if any additional information is needed."
          : "All service listings are subject to review by our team. Your listing will be reviewed and published within 24-48 hours of submission. We may reach out if any additional information is needed."}
      </Text>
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
  stepCount: { fontSize: 13, fontWeight: "600", color: colors.muted, flex: 1, marginRight: 12 },
  progressTrack: { height: 4, backgroundColor: colors.divider, marginHorizontal: 16, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },
  scroll: { padding: 16, paddingBottom: 32 },

  title: { fontSize: 24, fontWeight: "700", color: colors.text, textAlign: "center", marginTop: 8 },
  subtitle: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, marginBottom: 20 },

  bigOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.divider,
    padding: 16,
    marginBottom: 12,
  },
  bigOptionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  bigIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  bigTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  bigSub: { fontSize: 13, color: colors.muted, marginTop: 2 },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  cardTitle: { fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 8 },
  subList: { fontSize: 13, color: colors.muted, lineHeight: 20 },

  gap: { height: 18 },
  noMargin: { marginBottom: 0 },
  row: { flexDirection: "row", gap: 12 },
  hint: { fontSize: 12, color: colors.placeholder, marginTop: 4 },
  errorText: { fontSize: 12, color: colors.error, marginTop: 4 },
  counterRow: { flexDirection: "row", justifyContent: "space-between" },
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
  inputError: { borderColor: colors.error },
  linkText: { color: colors.primary, fontWeight: "600", fontSize: 14 },

  thumbBox: {
    marginTop: 12,
    width: 128,
    height: 128,
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },

  certRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    marginBottom: 8,
  },
  certName: { fontSize: 14, color: colors.text },
  uploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.primary,
  },

  reviewNote: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 16,
  },
  reviewText: { fontSize: 13, color: colors.primary, lineHeight: 19 },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.card,
  },
  back: { paddingHorizontal: 4 },
  backText: { color: colors.muted, fontWeight: "600", fontSize: 14 },

  centerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
    backgroundColor: colors.background,
  },
  centerTitle: { fontSize: 20, fontWeight: "700", color: colors.text, textAlign: "center" },
  centerText: { fontSize: 14, color: colors.muted, textAlign: "center", lineHeight: 20, marginBottom: 8 },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
});
