import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  createMarketItem,
  getMyMarketItem,
  MARKET_CATEGORIES,
  MARKET_ITEM_TYPES as ITEM_TYPES,
  updateMarketItem,
} from "@/api/marketplace";
import { ChipGroup, FieldError, FieldLabel, Select } from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { type FieldConfig, getFieldsForItem } from "@/data/marketplaceItemFields";
import { getUniversitiesByCity } from "@/data/universities";
import { uploadImageWithId } from "@/utils/upload";

// 1 What are you selling? → 2 Describe & photos → 3 Preview & submit.

type Category = "furniture" | "stationary" | "bikes/e-bikes" | "electronics" | "other";
type Photo = { url: string; publicId: string };
type Errors = Partial<Record<string, string>>;

const CONDITIONS = ["Mint condition", "Good", "Fair"];
const FURNITURE_BRANDS = ["N/A", "Ikea", "Wayfair", "Other"];
const MAX_PHOTOS = 10;
const MAX_UNIVERSITIES = 3;
const STEP_TITLES = ["What Are You Selling?", "Describe Your Item & Upload Photos", "Preview & Submit"];

const optionList = (opts: FieldConfig["options"]) =>
  (opts ?? []).map((o) => (typeof o === "string" ? { value: o, label: o } : o));

export default function SellScreen() {
  const { token, user } = useAuth();
  // With an id this edits an existing item.
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude?: number; longitude?: number }>({});
  const universityNames = useMemo(() => getUniversitiesByCity("boston").map((u) => u.name), []);

  const [step, setStep] = useState<1 | 2 | 3>(isEdit ? 2 : 1);
  const [category, setCategory] = useState<Category>("furniture");
  const [itemType, setItemType] = useState("");
  const [customItemType, setCustomItemType] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(0);
  const [title, setTitle] = useState("");
  const [condition, setCondition] = useState("Mint condition");
  const [brand, setBrand] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [description, setDescription] = useState("");
  const [specs, setSpecs] = useState<Record<string, string | boolean>>({});
  const [price, setPrice] = useState("");
  const [address, setAddress] = useState("");
  const [universities, setUniversities] = useState<string[]>(
    user?.university && universityNames.includes(user.university) ? [user.university] : []
  );
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!isEdit || !token) return;
    let cancelled = false;
    getMyMarketItem(editId, token)
      .then((fetched) => {
        if (cancelled) return;
        // A live item may have an edit waiting for review: edit that.
        const it = { ...fetched, ...(fetched.pendingChanges ?? {}) };
        // The API may send the enum form (BIKES_E_BIKES) or the key (bikes/e-bikes).
        const raw = String(it.category).toLowerCase();
        const cat: Category =
          raw === "bikes_e_bikes" ? "bikes/e-bikes" : ((Object.keys(ITEM_TYPES) as Category[]).find((c) => c === raw) ?? "other");
        setCategory(cat);
        const known = ITEM_TYPES[cat].includes(it.itemType ?? "");
        setItemType(it.itemType ? (known ? it.itemType : "Others") : "");
        setCustomItemType(it.itemType && !known ? it.itemType : "");
        setPhotos((it.images ?? []).map((url) => ({ url, publicId: "" })));
        setTitle(it.title ?? "");
        setCondition(it.condition || "Good");
        const standard = ["Ikea", "Wayfair"].includes(it.brand ?? "");
        setBrand(standard ? it.brand! : it.brand ? "Other" : cat === "furniture" ? "N/A" : "");
        setCustomBrand(!standard && it.brand ? it.brand : "");
        setDescription(it.description ?? "");
        setSpecs((it.specifications as Record<string, string | boolean>) ?? {});
        setPrice(it.price != null ? String(it.price) : "");
        setAddress(it.address ?? "");
        setCoords({ latitude: fetched.latitude, longitude: fetched.longitude });
        setUniversities(it.universities ?? []);
      })
      .catch(() => !cancelled && setLoadError("Failed to load listing. You may not have permission to edit this listing."))
      .finally(() => !cancelled && setLoadingEdit(false));
    return () => {
      cancelled = true;
    };
  }, [isEdit, editId, token]);

  const fields = itemType && itemType !== "Others" ? getFieldsForItem(category, itemType) : [];
  const brandValue = brand === "Other" ? customBrand.trim() : brand;
  const itemTypeValue = itemType === "Others" ? customItemType.trim() : itemType;

  const goTo = (s: 1 | 2 | 3) => {
    setStep(s);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // ---- Photos ---------------------------------------------------------------
  const addPhotos = async () => {
    if (!token) return;
    const room = MAX_PHOTOS - photos.length - uploading;
    if (room <= 0) {
      Alert.alert("Photo limit", `You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.length) return;
    const picked = res.assets.slice(0, room);
    setUploading((n) => n + picked.length);
    await Promise.all(
      picked.map(async (a) => {
        try {
          const uploaded = await uploadImageWithId(
            { uri: a.uri, mimeType: a.mimeType, fileName: a.fileName },
            "temp_marketplace_image",
            token
          );
          setPhotos((prev) => [...prev, uploaded]);
        } catch {
          Alert.alert("Upload failed", "One of your photos couldn't be uploaded.");
        } finally {
          setUploading((n) => n - 1);
        }
      })
    );
    if (errors.images) setErrors((e) => ({ ...e, images: undefined }));
  };

  const removePhoto = (url: string) => setPhotos((prev) => prev.filter((p) => p.url !== url));
  const makeCover = (url: string) =>
    setPhotos((prev) => [...prev.filter((p) => p.url === url), ...prev.filter((p) => p.url !== url)]);

  // ---- Validation -----------------------------------------------------------
  const validate = (): boolean => {
    const e: Errors = {};
    if (photos.length < 2) e.images = "Please upload at least 2 photos";
    if (!itemType) e.itemType = "Please select an item type";
    else if (itemType === "Others" && !customItemType.trim()) e.customItemType = "Please enter the item type";
    const t = title.trim();
    if (!t) e.title = "Title is required";
    else if (t.length < 3) e.title = "Title must be at least 3 characters";
    else if (t.length > 100) e.title = "Title must be less than 100 characters";
    if (category === "furniture" && brand === "Other" && !customBrand.trim())
      e.customBrand = "Please enter the brand name";
    if (description.trim() && description.trim().length < 10)
      e.description = "Description must be at least 10 characters";
    fields.forEach((f) => {
      if (!f.required || f.type === "checkbox") return;
      const v = specs[f.name];
      if (!v || (typeof v === "string" && !v.trim())) e[f.name] = `${f.label} is required`;
    });
    if (!price) e.price = "Price is required";
    else if (!(parseFloat(price) > 0)) e.price = "Please enter a valid price";
    if (!address.trim()) e.address = "Pickup location is required";
    if (universities.length === 0) e.universities = "Please select at least one university";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!token) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const specifications: Record<string, string | number | boolean> = {};
      fields.forEach((f) => {
        const v = specs[f.name];
        if (v === undefined || v === "") return;
        specifications[f.name] = f.type === "number" && typeof v === "string" ? Number(v) : v;
      });
      if (isEdit) {
        const updated = await updateMarketItem(
          editId,
          {
            title: title.trim(),
            description: description.trim(),
            category,
            itemType: itemTypeValue,
            condition,
            brand: brandValue || undefined,
            specifications,
            price: parseFloat(price),
            address: address.trim(),
            ...coords,
            images: photos.map((p) => p.url),
            tempPublicIds: photos.map((p) => p.publicId).filter(Boolean),
            universities,
          },
          token
        );
        const parked = !!updated?.pendingSubmittedAt;
        Alert.alert(
          parked ? "Changes submitted for review" : "Listing updated",
          parked ? "Your item stays live until your changes are approved." : "Your listing has been updated.",
          [{ text: "OK", onPress: () => router.back() }]
        );
        return;
      }
      await createMarketItem(
        {
          title: title.trim(),
          description: description.trim(),
          category,
          itemType: itemTypeValue,
          condition,
          brand: brandValue || undefined,
          specifications,
          price: parseFloat(price),
          address: address.trim(),
          images: photos.map((p) => p.url),
          tempPublicIds: photos.map((p) => p.publicId).filter(Boolean),
          status: "ACTIVE",
          universities,
        },
        token
      );
      Alert.alert("Listing submitted!", "Your item has been submitted and will appear once it's approved.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Failed to submit listing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Render ---------------------------------------------------------------
  const dynamicField = (f: FieldConfig) => {
    const value = specs[f.name];
    const set = (v: string | boolean) => {
      setSpecs((prev) => ({ ...prev, [f.name]: v }));
      if (errors[f.name]) setErrors((e) => ({ ...e, [f.name]: undefined }));
    };
    const label = f.unit ? `${f.label} (${f.unit})` : f.label;
    return (
      <View key={f.name} style={styles.gap}>
        {f.type === "checkbox" ? (
          <View style={styles.checkRow}>
            <Text style={styles.checkLabel}>{f.label}</Text>
            <Switch
              value={value === true}
              onValueChange={set}
              trackColor={{ true: colors.primary, false: colors.divider }}
              thumbColor="#FFFFFF"
            />
          </View>
        ) : (
          <>
            <FieldLabel label={label} required={f.required} optional={!f.required} hint={f.helpText} />
            {f.type === "dropdown" ? (
              <Select value={String(value ?? "")} options={optionList(f.options)} onChange={set} placeholder="Select" />
            ) : f.type === "radio" ? (
              <ChipGroup options={optionList(f.options)} value={String(value ?? "")} onChange={set} />
            ) : (
              <Field
                value={String(value ?? "")}
                onChangeText={set}
                placeholder={f.placeholder}
                keyboardType={f.type === "number" ? "decimal-pad" : "default"}
                multiline={f.type === "textarea"}
                maxLength={f.validation?.maxLength}
                style={f.type === "textarea" ? styles.textarea : undefined}
                containerStyle={{ marginBottom: 0 }}
              />
            )}
          </>
        )}
        <FieldError message={errors[f.name]} />
      </View>
    );
  };

  if (isEdit && (loadingEdit || loadError)) {
    return (
      <SafeAreaView style={[styles.safe, { alignItems: "center", justifyContent: "center", padding: 24 }]}>
        {loadError ? (
          <>
            <Message messages={loadError} />
            <Button title="Go back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          <Text style={styles.stepCount} numberOfLines={1}>
            {isEdit ? "Edit · " : ""}Step {step} of 3 · {STEP_TITLES[step - 1]}
          </Text>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(step / 3) * 100}%` }]} />
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <>
              <Text style={styles.title}>Select Your Item Category</Text>
              <Text style={styles.subtitle}>Choose the category that best fits your item</Text>
              {MARKET_CATEGORIES.map((c) => {
                const active = category === c.value;
                return (
                  <Pressable
                    key={c.value}
                    onPress={() => {
                      if (category !== c.value) {
                        setItemType("");
                        setSpecs({});
                        setBrand("");
                      }
                      setCategory(c.value as Category);
                    }}
                    style={[styles.bigOption, active && styles.bigOptionActive]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <View style={styles.bigIcon}>
                      <Ionicons name={c.icon} size={24} color={colors.primary} />
                    </View>
                    <Text style={[styles.bigTitle, { flex: 1 }]}>{c.label}</Text>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>What&apos;s in This Category</Text>
                {ITEM_TYPES[category].filter((t) => t !== "Others").map((t) => (
                  <View key={t} style={styles.categoryItem}>
                    <Ionicons name="checkbox-outline" size={16} color={colors.primary} />
                    <Text style={styles.categoryItemText}>{t}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>Describe Your Item</Text>
              <Text style={styles.subtitle}>Upload photos and provide details about your item</Text>

              <View style={styles.card}>
                <FieldLabel
                  label="Photos"
                  required
                  hint={`Upload at least 2 images of your item (up to ${MAX_PHOTOS}). PNG, JPEG or WEBP. Tap a photo to make it the cover.`}
                />
                <View style={styles.photoGrid}>
                  {photos.map((p, i) => (
                    <Pressable key={p.url} onPress={() => makeCover(p.url)} style={styles.photoTile}>
                      <Image source={{ uri: p.url }} style={styles.photoImg} />
                      {i === 0 ? (
                        <View style={styles.coverTag}>
                          <Text style={styles.coverText}>Cover</Text>
                        </View>
                      ) : null}
                      <Pressable onPress={() => removePhoto(p.url)} hitSlop={8} style={styles.removePhoto} accessibilityLabel="Remove photo">
                        <Ionicons name="close" size={14} color="#FFFFFF" />
                      </Pressable>
                    </Pressable>
                  ))}
                  {Array.from({ length: uploading }).map((_, i) => (
                    <View key={`u${i}`} style={[styles.photoTile, styles.addTile]}>
                      <ActivityIndicator color={colors.primary} />
                    </View>
                  ))}
                  {photos.length + uploading < MAX_PHOTOS ? (
                    <Pressable onPress={addPhotos} style={[styles.photoTile, styles.addTile]} accessibilityLabel="Add photos">
                      <Ionicons name="camera-outline" size={26} color={colors.placeholder} />
                      <Text style={styles.addText}>Add</Text>
                    </Pressable>
                  ) : null}
                </View>
                <FieldError message={errors.images} />
              </View>

              <View style={styles.card}>
                <FieldLabel label="Item Type" required />
                <Select
                  value={itemType}
                  options={ITEM_TYPES[category].map((t) => ({ value: t, label: t }))}
                  onChange={(v) => {
                    setItemType(v);
                    setSpecs({});
                  }}
                  placeholder="Select an item type"
                />
                <FieldError message={errors.itemType} />
                {itemType === "Others" ? (
                  <>
                    <View style={{ height: 10 }} />
                    <Field value={customItemType} onChangeText={setCustomItemType} placeholder="Enter item type" containerStyle={{ marginBottom: 0 }} />
                    <FieldError message={errors.customItemType} />
                  </>
                ) : null}

                <View style={styles.gap} />
                <FieldLabel label="Listing Title" required hint="Minimum 3 characters required" />
                <Field value={title} onChangeText={setTitle} maxLength={100} placeholder="3-Seater Sofa" containerStyle={{ marginBottom: 0 }} />
                <FieldError message={errors.title} />

                <View style={styles.gap} />
                <FieldLabel label="Condition" required />
                <ChipGroup options={CONDITIONS} value={condition} onChange={(v: string) => v && setCondition(v)} />

                <View style={styles.gap} />
                <FieldLabel label="Brand" optional />
                {category === "furniture" ? (
                  <>
                    <Select
                      value={brand}
                      options={FURNITURE_BRANDS.map((b) => ({ value: b, label: b }))}
                      onChange={setBrand}
                      placeholder="Select from a list"
                    />
                    {brand === "Other" ? (
                      <>
                        <View style={{ height: 10 }} />
                        <Field value={customBrand} onChangeText={setCustomBrand} placeholder="Enter brand name" containerStyle={{ marginBottom: 0 }} />
                        <FieldError message={errors.customBrand} />
                      </>
                    ) : null}
                  </>
                ) : (
                  <Field value={brand} onChangeText={setBrand} placeholder="Enter brand name" containerStyle={{ marginBottom: 0 }} />
                )}

                <View style={styles.gap} />
                <FieldLabel label="Product and Services Description" optional />
                <TextInput
                  style={styles.textarea}
                  multiline
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Write a detailed description of your item…"
                  placeholderTextColor={colors.placeholder}
                  textAlignVertical="top"
                />
                <Text style={errors.description ? styles.errorText : styles.hint}>
                  {errors.description ?? "Minimum 10 characters if provided"}
                </Text>
              </View>

              {fields.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Item Specifications</Text>
                  {fields.map(dynamicField)}
                </View>
              ) : null}

              <View style={styles.card}>
                <FieldLabel label="Price ($)" required />
                <Field
                  value={price}
                  onChangeText={(v) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) && setPrice(v)}
                  keyboardType="decimal-pad"
                  placeholder="$350"
                  containerStyle={{ marginBottom: 0 }}
                />
                <FieldError message={errors.price} />

                <View style={styles.gap} />
                <FieldLabel label="Pickup Location" required hint="Where buyers can pick up this item" />
                <Field
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Start typing an address..."
                  autoComplete="street-address"
                  textContentType="fullStreetAddress"
                  containerStyle={{ marginBottom: 0 }}
                />
                <FieldError message={errors.address} />

                <View style={styles.gap} />
                <FieldLabel
                  label="Target Universities"
                  required
                  hint={`Select up to ${MAX_UNIVERSITIES} universities where your listing will be visible`}
                />
                <ChipGroup
                  options={universityNames}
                  value={universities}
                  multiple
                  onChange={(v: string[]) => {
                    if (v.length > MAX_UNIVERSITIES) return;
                    setUniversities(v);
                  }}
                />
                <FieldError message={errors.universities} />
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.title}>Listing Preview</Text>
              <Text style={styles.subtitle}>This is how your listing will appear to buyers</Text>
              <View style={styles.card}>
                {photos[0] ? <Image source={{ uri: photos[0].url }} style={styles.previewImage} /> : null}
                <Text style={styles.previewPrice}>${parseFloat(price || "0").toFixed(0)}</Text>
                <Text style={styles.previewTitle}>{title.trim()}</Text>
                <View style={styles.chips}>
                  {[itemTypeValue, condition, brandValue].filter(Boolean).map((c) => (
                    <View key={c} style={styles.chip}>
                      <Text style={styles.chipText}>{c}</Text>
                    </View>
                  ))}
                </View>
                {description.trim() ? <Text style={styles.previewBody}>{description.trim()}</Text> : null}
                <Text style={styles.previewMeta}>
                  <Ionicons name="location-outline" size={13} /> {address.trim()}
                </Text>
                <Text style={styles.previewMeta}>Visible at: {universities.join(", ")}</Text>
                <Text style={styles.previewMeta}>{photos.length} photos</Text>
              </View>
              <View style={styles.note}>
                <Text style={styles.noteText}>
                  <Text style={{ fontWeight: "700" }}>Please note:</Text> All listings are subject to review by our team.
                  Your listing will be reviewed and published within 24-48 hours of submission. We may reach out if any
                  additional information is needed.
                </Text>
              </View>
              <Message messages={submitError} />
            </>
          )}

          {Object.values(errors).some(Boolean) && step === 2 ? (
            <Message messages="Please fix the highlighted fields above." />
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {step > (isEdit ? 2 : 1) ? (
            <Pressable onPress={() => goTo((step - 1) as 1 | 2)} hitSlop={8}>
              <Text style={styles.backText}>Previous Step</Text>
            </Pressable>
          ) : null}
          {step === 1 ? (
            <Button title="Save & Continue" onPress={() => goTo(2)} style={{ flex: 1 }} />
          ) : step === 2 ? (
            <Button
              title="Preview"
              onPress={() => validate() ? goTo(3) : scrollRef.current?.scrollTo({ y: 0, animated: true })}
              disabled={uploading > 0}
              style={{ flex: 1 }}
            />
          ) : (
            <Button title={isEdit ? "Save Changes" : "Submit Listing"} onPress={submit} loading={submitting} style={{ flex: 1 }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  categoryItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  categoryItemText: { fontSize: 13, color: colors.textSecondary, flex: 1 },
  note: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 12, marginTop: 12 },
  noteText: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  safe: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 },
  stepCount: { fontSize: 13, fontWeight: "600", color: colors.muted, flex: 1, marginRight: 12 },
  progressTrack: { height: 4, backgroundColor: colors.divider, marginHorizontal: 16, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },
  scroll: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 24, fontWeight: "700", color: colors.text, textAlign: "center", marginTop: 8 },
  subtitle: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, marginBottom: 20 },

  bigOption: {
    flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.card,
    borderRadius: radius.lg, borderWidth: 2, borderColor: colors.divider, padding: 16, marginBottom: 12,
  },
  bigOptionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  bigIcon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 16, fontWeight: "700", color: colors.text },

  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
  cardTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 14 },
  gap: { marginTop: 18 },
  hint: { fontSize: 12, color: colors.placeholder, marginTop: 4 },
  errorText: { fontSize: 12, color: colors.error, marginTop: 4 },
  textarea: { minHeight: 100, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 12, fontSize: 15, color: colors.text, backgroundColor: colors.card, textAlignVertical: "top" },
  checkRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  checkLabel: { fontSize: 14, fontWeight: "600", color: colors.textSecondary, flex: 1, paddingRight: 12 },

  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photoTile: { width: 96, height: 96, borderRadius: radius.md, overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  addTile: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  addText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  coverTag: { position: "absolute", left: 6, bottom: 6, backgroundColor: "rgba(1,12,43,0.7)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  coverText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  removePhoto: { position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(1,12,43,0.7)", alignItems: "center", justifyContent: "center" },

  previewImage: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, marginBottom: 14, backgroundColor: colors.divider },
  previewPrice: { fontSize: 24, fontWeight: "800", color: colors.text },
  previewTitle: { fontSize: 17, fontWeight: "600", color: colors.text, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12, color: colors.primary, fontWeight: "600" },
  previewBody: { fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginTop: 12 },
  previewMeta: { fontSize: 13, color: colors.muted, marginTop: 8 },

  footer: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider, backgroundColor: colors.card },
  backText: { color: colors.muted, fontWeight: "600", fontSize: 14 },
});
