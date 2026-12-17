import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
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

import { type Application } from "@/api/account";
import {
  type AddressMatch,
  addDaysIso,
  createLease,
  type CreateLeaseRequest,
  getApprovedTenantProperties,
  getMyLease,
  getSubleasedLeaseIds,
  leaseEndDaysFor,
  searchAddress,
  subletLease,
  type UniversityDistanceMap,
  updateLease,
} from "@/api/leaseCreate";
import { getLeaseById } from "@/api/listings";
import { ChipGroup, DateField, FieldError, FieldLabel, Select, ToggleRow } from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
import {
  AMENITY_CATEGORIES,
  deriveBooleanFields,
  normalizeAmenities,
  OUTDOOR_SPACES,
  PARKING_AMENITIES,
  type ParkingDetail,
  RADIO_GROUPS,
  toggleWithExclusivity,
} from "@/constants/amenities";
import {
  ALCOHOL_POLICY_OPTIONS,
  DIETARY_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  getOptionLabel,
  LEASE_LENGTH_OPTIONS,
  PETS_POLICY_OPTIONS,
  SMOKING_POLICY_OPTIONS,
} from "@/constants/filterOptions";
import {
  AmenityChips,
  Radio,
  range,
  universityError,
  UniversityChips,
  UniversityDistances,
} from "@/components/lease/LeaseFormParts";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { getProximityByUniversity } from "@/data/universityProximity";
import { money, sizedImage } from "@/utils/listingFormat";
import { uploadImageWithId } from "@/utils/upload";

// 1 Choose your type of leasing → 2 Set up listing → 3 Preview & submit.

type Role = "landlord" | "sublease" | "sublease_external" | "";
type UnitType =
  | "Studio"
  | "1 Bedroom"
  | "2 Bedroom"
  | "3 Bedroom"
  | "4+ Bedroom"
  | "Room in Shared Apartment"
  | "Room in a Large Hall"
  | "";

type Photo = { url: string; publicId: string };

type LeaseForm = {
  role: Role;
  unitCount: "single" | "bulk";
  parentLeaseId?: string;
  parentApplication?: Application;
  subletPrice: string;
  unitType: UnitType;
  description: string;
  universities: string[];
  universityDistances: UniversityDistanceMap | null;
  address: string;
  apartmentNumber: string;
  /** Street line; edits save this as the address. */
  streetAddress?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  lat?: number;
  lng?: number;
  nearby: string[];
  amenities: string[];
  parkingDetails: ParkingDetail[];
  footage: string;
  leaseStart: string;
  leaseEnd: string;
  price: string;
  isFixedPrice: boolean;
  images: Photo[];
  /** Optional walkthrough video. */
  video: Photo | null;
  roommateEnabled: boolean;
  totalCapacity: number;
  currentOccupied: number;
  bathrooms: number;
  renovated: boolean | null;
  billsIncluded: boolean;
  leaseLengthOptions: string[];
  smokingPolicy: string;
  alcoholPolicy: string;
  petsPolicy: string;
  tenantGenderPref: string;
  graduateOnly: boolean;
  staffOnly: boolean;
  facultyOnly: boolean;
  restrictedUniversities: string[];
  isStudentHousing: boolean;
  dietaryRestrictions: string[];
};

const DEFAULT_FORM: LeaseForm = {
  role: "",
  unitCount: "single",
  subletPrice: "",
  unitType: "",
  description: "",
  universities: [],
  universityDistances: null,
  address: "",
  apartmentNumber: "",
  city: "",
  state: "",
  zipCode: "",
  country: "US",
  nearby: [],
  amenities: ["Furnished", "Private bathroom", "Private kitchen"],
  parkingDetails: [],
  footage: "",
  leaseStart: "",
  leaseEnd: "",
  price: "",
  isFixedPrice: false,
  images: [],
  video: null,
  roommateEnabled: true,
  totalCapacity: 1,
  currentOccupied: 0,
  bathrooms: 1,
  renovated: null,
  billsIncluded: false,
  leaseLengthOptions: [],
  smokingPolicy: "NO",
  alcoholPolicy: "ANY",
  petsPolicy: "NONE",
  tenantGenderPref: "ANY",
  graduateOnly: false,
  staffOnly: false,
  facultyOnly: false,
  restrictedUniversities: [],
  isStudentHousing: false,
  dietaryRestrictions: [],
};

const UNIT_TYPES: Exclude<UnitType, "">[] = [
  "Studio",
  "1 Bedroom",
  "2 Bedroom",
  "3 Bedroom",
  "4+ Bedroom",
  "Room in Shared Apartment",
  "Room in a Large Hall",
];
const CAPACITY_FOR_UNIT: Record<string, number> = {
  Studio: 1,
  "1 Bedroom": 1,
  "2 Bedroom": 2,
  "3 Bedroom": 3,
  "4+ Bedroom": 4,
  "Room in Shared Apartment": 1,
  "Room in a Large Hall": 1,
};
const BEDROOM_TYPE: Record<string, string> = {
  Studio: "STUDIO",
  "1 Bedroom": "ONE_BED",
  "2 Bedroom": "TWO_BED",
  "3 Bedroom": "THREE_BED",
  "4+ Bedroom": "FOUR_PLUS_BED",
  "Room in Shared Apartment": "SHARED",
  "Room in a Large Hall": "SHARED",
};
const BEDROOM_COUNT: Record<string, number> = {
  Studio: 0,
  "1 Bedroom": 1,
  "2 Bedroom": 2,
  "3 Bedroom": 3,
  "4+ Bedroom": 4,
  "Room in Shared Apartment": 1,
  "Room in a Large Hall": 1,
};
const UNIT_FOR_BEDROOM: Record<string, UnitType> = {
  STUDIO: "Studio",
  ONE_BED: "1 Bedroom",
  TWO_BED: "2 Bedroom",
  THREE_BED: "3 Bedroom",
  FOUR_PLUS_BED: "4+ Bedroom",
  SHARED: "Room in Shared Apartment",
};

const MAX_IMAGES = 20;
const STEP_TITLES = ["Choose Your Type of Leasing", "Set Up Listing", "Preview & Submit"];

const isRoomType = (u: UnitType) => u === "Room in Shared Apartment" || u === "Room in a Large Hall";

type Missing = Partial<Record<string, string>>;

/** Step 3 checks, with a message per missing field. */
function findMissing(form: LeaseForm): Missing {
  const m: Missing = {};
  if (!form.unitType) m.unitType = "Choose an apartment type";
  if (!form.address) m.address = "Enter the address";
  if (!form.leaseStart) m.leaseStart = "Choose a start date";
  if (!form.leaseLengthOptions.length && !form.leaseEnd) m.leaseEnd = "Choose an end date or a lease length";
  if (!form.price) m.price = "Enter the price";
  // Size is required except when subleasing a UniSova listing (the parent has it).
  if (form.role === "sublease" ? form.footage && !/^\d+$/.test(form.footage) : !/^\d+$/.test(form.footage.trim()))
    m.footage = "Enter the size in sqft (numbers only)";
  if (form.images.length < 3) m.images = "Upload at least 3 images";
  if (!form.nearby.length) m.nearby = "Pick at least one nearby place";
  const uniErr = universityError(form.universities, form.universityDistances);
  if (uniErr) m.universities = uniErr;
  return m;
}

export default function CreateLeaseScreen() {
  const { token, user } = useAuth();
  // With an id this edits an existing listing.
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLegacy, setIsLegacy] = useState(false);
  const [wasParked, setWasParked] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(isEdit ? 2 : 1);
  const [form, setFormState] = useState<LeaseForm>({ ...DEFAULT_FORM });

  useEffect(() => {
    if (!isEdit || !token) return;
    let cancelled = false;
    getMyLease(editId, token)
      .then((lease) => {
        if (cancelled) return;
        // A live listing may have an edit waiting for review: edit that.
        const src: Record<string, any> = lease.pendingChanges ? { ...lease, ...lease.pendingChanges } : lease;
        const unitType: UnitType =
          src.bedroomType === "SHARED" && src.occupancyMode === "ROOMS"
            ? "Room in a Large Hall"
            : UNIT_FOR_BEDROOM[src.bedroomType] || "";
        const num = (v: unknown) => (typeof v === "number" ? v : parseFloat(String(v)) || undefined);
        setFormState({
          ...DEFAULT_FORM,
          role: src.isSublet ? "sublease" : "landlord",
          parentLeaseId: src.parentLeaseId,
          subletPrice: src.subletRent != null ? String(src.subletRent) : "",
          unitType,
          description: src.description || "",
          universities: src.universities || [],
          universityDistances: src.universityDistances ?? null,
          address: [src.address, src.city, [src.state, src.zipCode].filter(Boolean).join(" ")].filter(Boolean).join(", "),
          streetAddress: src.address,
          apartmentNumber: src.apartmentNumber || "",
          city: src.city || "",
          state: src.state || "",
          zipCode: src.zipCode || "",
          lat: num(src.latitude),
          lng: num(src.longitude),
          nearby: (src.nearbyPlaces || []).map((p: { name: string }) => p.name),
          amenities: normalizeAmenities(src.amenities || []),
          parkingDetails: src.parkingDetails || [],
          footage: src.squareFootage ? String(src.squareFootage) : "",
          leaseStart: src.leaseStartDate ? String(src.leaseStartDate).split("T")[0] : "",
          leaseEnd: src.leaseEndDate ? String(src.leaseEndDate).split("T")[0] : "",
          price: src.monthlyRent != null ? String(src.monthlyRent) : "",
          isFixedPrice: src.isFixedPrice === true,
          images: (src.images || []).map((url: string) => ({ url, publicId: "" })),
          video: src.videoUrl ? { url: src.videoUrl, publicId: "" } : null,
          roommateEnabled: (src.maxOccupancy ?? 0) > 0 || (src.roommates ?? 0) > 0,
          totalCapacity: src.maxOccupancy || 1,
          currentOccupied: src.roommates || 0,
          bathrooms: src.bathrooms || 1,
          renovated: src.renovated ?? null,
          billsIncluded: src.billsIncluded ?? false,
          leaseLengthOptions: src.leaseLengthOptions || [],
          smokingPolicy: src.smokingPolicy || "NO",
          alcoholPolicy: src.alcoholPolicy || "ANY",
          petsPolicy: src.petsPolicy || "NONE",
          tenantGenderPref: src.tenantGenderPref || "ANY",
          graduateOnly: src.graduateOnly === true,
          staffOnly: src.staffOnly === true,
          facultyOnly: src.facultyOnly === true,
          restrictedUniversities: src.restrictedUniversities || [],
          isStudentHousing: src.isStudentHousing === true,
          dietaryRestrictions: src.dietaryRestrictions || [],
        });
        // Listings made before 2026-03-17 keep the old rooms/roommates rules.
        setIsLegacy(new Date(lease.createdAt) < new Date("2026-03-16T00:00:00Z"));
      })
      .catch(() => !cancelled && setLoadError("Failed to load listing. You may not have permission to edit this listing."))
      .finally(() => !cancelled && setLoadingEdit(false));
    return () => {
      cancelled = true;
    };
  }, [isEdit, editId, token]);
  const [showMissing, setShowMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const setForm = (f: Partial<LeaseForm>) => setFormState((prev) => ({ ...prev, ...f }));
  const goTo = (s: 1 | 2 | 3) => {
    setStep(s);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const step1Valid = form.role === "sublease" ? !!form.parentLeaseId && !!form.subletPrice : !!form.role;
  const missing = useMemo(() => findMissing(form), [form]);
  const step2Valid = Object.keys(missing).length === 0;

  const next = () => {
    if (step === 1) {
      if (form.role === "landlord" && form.unitCount === "bulk") {
        router.replace("/lease/bulk");
        return;
      }
      goTo(2);
    } else if (step === 2) {
      if (!step2Valid) {
        setShowMissing(true);
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
      goTo(3);
    }
  };

  const submit = async () => {
    if (!token) return;
    setSubmitting(true);
    try {
      const isRoom = isRoomType(form.unitType);
      const data: CreateLeaseRequest = {
        title: form.apartmentNumber ? `${form.apartmentNumber}, ${form.address}` : form.address,
        description: form.description || "",
        propertyType: isRoom ? "SHARED_ROOM" : form.unitType === "Studio" ? "STUDIO" : "APARTMENT",
        bedroomType: BEDROOM_TYPE[form.unitType] || "ONE_BED",
        bedrooms: BEDROOM_COUNT[form.unitType] ?? 1,
        bathrooms: form.bathrooms,
        maxOccupancy: isRoom || form.roommateEnabled ? form.totalCapacity : 0,
        occupancyMode: form.unitType === "Room in a Large Hall" ? "ROOMS" : "ROOMMATES",
        address: form.address,
        apartmentNumber: form.apartmentNumber || undefined,
        city: form.city || "Unknown",
        state: form.state || "Unknown",
        zipCode: form.zipCode || "00000",
        country: form.country || "US",
        latitude: form.lat || 0,
        longitude: form.lng || 0,
        universities: form.universities,
        universityDistances: form.universityDistances ?? undefined,
        monthlyRent: parseFloat(form.price || "0"),
        isFixedPrice: form.isFixedPrice,
        securityDeposit: parseFloat(form.price || "0"),
        billsIncluded: form.billsIncluded,
        leaseStartDate: form.leaseStart,
        leaseEndDate:
          form.leaseEnd ||
          (form.leaseLengthOptions[0]
            ? addDaysIso(form.leaseStart, leaseEndDaysFor(form.leaseLengthOptions[0]))
            : addDaysIso(form.leaseStart, 365)),
        minLeaseTerm: 6,
        availableFrom: form.leaseStart,
        ...deriveBooleanFields(form.amenities),
        smokingAllowed: false,
        amenities: form.amenities,
        parkingDetails: form.parkingDetails.length ? form.parkingDetails : undefined,
        squareFootage: form.footage || undefined,
        renovated: form.renovated,
        roommates: isRoom || form.roommateEnabled ? form.currentOccupied : 0,
        leaseLengthOptions: form.leaseLengthOptions.length ? form.leaseLengthOptions : undefined,
        smokingPolicy: form.smokingPolicy,
        alcoholPolicy: form.alcoholPolicy,
        petsPolicy: form.petsPolicy,
        tenantGenderPref: form.tenantGenderPref,
        graduateOnly: form.graduateOnly,
        staffOnly: form.staffOnly,
        facultyOnly: form.facultyOnly,
        restrictedUniversities: form.restrictedUniversities.length ? form.restrictedUniversities : undefined,
        isStudentHousing: form.isStudentHousing,
        dietaryRestrictions: form.dietaryRestrictions.length ? form.dietaryRestrictions : undefined,
        images: form.images.map((i) => i.url),
        tempImagePublicIds: form.images.map((i) => i.publicId).filter(Boolean),
        videoUrl: form.video?.url || undefined,
        tempVideoPublicId: form.video?.publicId || undefined,
        nearbyPlaces: form.nearby.map((name) => ({ type: "landmark", name, distance: 1 })),
        status: "VACANT",
        ...(form.role === "sublease_external" ? { isSublet: true } : {}),
      };
      if (isEdit) {
        const street = form.streetAddress || form.address;
        const keepOccupancy = isLegacy || isRoom || form.roommateEnabled;
        const { tempImagePublicIds: _t, status: _s, minLeaseTerm: _m, smokingAllowed: _a, isSublet: _i, ...rest } = data;
        const updated = await updateLease(
          editId,
          {
            ...rest,
            title: form.apartmentNumber ? `${form.apartmentNumber}, ${street}` : street,
            address: street,
            maxOccupancy: keepOccupancy ? form.totalCapacity : 0,
            roommates: keepOccupancy ? form.currentOccupied : 0,
            restrictedUniversities: form.restrictedUniversities,
            leaseEndDate:
              form.leaseEnd ||
              (form.leaseStart && form.leaseLengthOptions[0]
                ? addDaysIso(form.leaseStart, leaseEndDaysFor(form.leaseLengthOptions[0]))
                : data.leaseEndDate),
          },
          token
        );
        setWasParked(!!updated?.pendingSubmittedAt);
        setDone(true);
        return;
      }
      if (form.role === "sublease" && form.parentLeaseId) {
        await subletLease(
          form.parentLeaseId,
          { ...data, subletRent: form.subletPrice ? parseFloat(form.subletPrice) : undefined },
          token
        );
      } else {
        await createLease(data, token);
      }
      setDone(true);
    } catch (e) {
      Alert.alert("Submission Failed", e instanceof Error ? e.message : "Failed to submit lease. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <SafeAreaView style={[styles.safe, styles.successWrap]}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={48} color="#FFFFFF" />
        </View>
        <Text style={styles.successTitle}>Great job{user?.firstName ? ` ${user.firstName}` : ""}!</Text>
        <Text style={styles.successText}>
          {!isEdit
            ? "You've successfully submitted your lease listing!"
            : wasParked
              ? "Changes submitted for review."
              : "You've successfully updated your lease listing!"}
        </Text>
        <Text style={styles.successSmall}>
          {isEdit && wasParked
            ? "Your listing stays live until your changes are approved. Our team will review them and get back to you within 24-48 hours. We may reach out if any additional information is needed."
            : isEdit
              ? "Your updated listing is now under review. Our team will review it and get back to you within 24-48 hours. We may reach out if any additional information is needed."
              : "Your listing is now under review. Our team will review it and get back to you within 24-48 hours. We may reach out if any additional information is needed."}
        </Text>
        <Button title="Go to Profile" onPress={() => router.dismissTo("/profile")} style={{ alignSelf: "stretch", marginTop: 24 }} />
      </SafeAreaView>
    );
  }

  if (isEdit && (loadingEdit || loadError)) {
    return (
      <SafeAreaView style={[styles.safe, styles.successWrap]}>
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
          {step === 1 && <ChooseType form={form} setForm={setForm} token={token} />}
          {step === 2 && (
            <DescribeListing form={form} setForm={setForm} token={token} missing={showMissing ? missing : {}} />
          )}
          {step === 3 && <PreviewListing form={form} />}
        </ScrollView>

        <View style={styles.footer}>
          {step > (isEdit ? 2 : 1) ? (
            <Pressable onPress={() => goTo((step - 1) as 1 | 2)} hitSlop={8}>
              <Text style={styles.backText}>Previous Step</Text>
            </Pressable>
          ) : null}
          {step < 3 ? (
            <Button title="Save & Continue" onPress={next} disabled={step === 1 && !step1Valid} style={{ flex: 1 }} />
          ) : (
            <Button title={isEdit ? "Save Changes" : "Submit Listing"} onPress={submit} loading={submitting} style={{ flex: 1 }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---- Step 1: Choose type -------------------------------------------------------

const ROLE_CARDS: { key: Exclude<Role, "">; label: string; description: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "landlord", label: "Landlord Leasing", description: "List a property you own", icon: "home-outline" },
  { key: "sublease", label: "Subleasing", description: "Sublease a UniSova property", icon: "person-outline" },
  { key: "sublease_external", label: "External Sublease", description: "Sublease a property leased elsewhere", icon: "swap-horizontal-outline" },
];

function ChooseType({ form, setForm, token }: { form: LeaseForm; setForm: (f: Partial<LeaseForm>) => void; token: string | null }) {
  const [properties, setProperties] = useState<Application[] | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Approved tenancies that don't already have a sublease.
  useEffect(() => {
    if (form.role !== "sublease" || !token) return;
    setProperties(null);
    getApprovedTenantProperties(token)
      .then(async (apps) => {
        try {
          const taken = await getSubleasedLeaseIds(apps.map((a) => a.leaseId), token);
          setProperties(apps.filter((a) => !taken.includes(a.leaseId)));
        } catch {
          setProperties(apps);
        }
      })
      .catch(() => setProperties([]));
  }, [form.role, token]);

  const selectProperty = async (app: Application) => {
    setForm({ parentLeaseId: app.leaseId, parentApplication: app, subletPrice: String(app.lease?.monthlyRent ?? "") });
    setLoadingDetails(true);
    try {
      // Pre-fill the listing from the original lease.
      const l = (await getLeaseById(app.leaseId, token)) as unknown as Record<string, any>;
      setForm({
        description: l.description || "",
        unitType:
          l.bedroomType === "SHARED" && l.occupancyMode === "ROOMS" ? "Room in a Large Hall" : UNIT_FOR_BEDROOM[l.bedroomType] || "",
        universities: l.universities || [],
        universityDistances: l.universityDistances ?? null,
        address: l.address || "",
        city: l.city || "",
        state: l.state || "",
        zipCode: l.zipCode || "",
        lat: l.latitude,
        lng: l.longitude,
        nearby: (l.nearbyPlaces || []).map((p: { name: string }) => p.name),
        amenities: l.amenities || [],
        totalCapacity: l.maxOccupancy || 1,
        currentOccupied: l.roommates ?? 0,
        footage: l.squareFootage ? String(l.squareFootage) : "",
        renovated: l.renovated ?? null,
        billsIncluded: l.billsIncluded ?? false,
        leaseLengthOptions: l.leaseLengthOptions || [],
        smokingPolicy: l.smokingPolicy || "NO",
        alcoholPolicy: l.alcoholPolicy || "ANY",
        petsPolicy: l.petsPolicy || "NONE",
        tenantGenderPref: l.tenantGenderPref || "ANY",
        graduateOnly: l.graduateOnly === true,
        staffOnly: l.staffOnly === true,
        facultyOnly: l.facultyOnly === true,
        restrictedUniversities: l.restrictedUniversities || [],
        isStudentHousing: l.isStudentHousing === true,
        dietaryRestrictions: l.dietaryRestrictions || [],
        price: l.monthlyRent != null ? String(l.monthlyRent) : "",
        images: (l.images || []).map((url: string) => ({ url, publicId: "" })),
        leaseStart: l.leaseStartDate ? String(l.leaseStartDate).split("T")[0] : "",
        leaseEnd: l.leaseEndDate ? String(l.leaseEndDate).split("T")[0] : "",
      });
    } catch {
      // Keep going; the user can fill the details in.
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <>
      <Text style={styles.title}>Choose Your Type of Leasing</Text>
      <Text style={styles.subtitle}>Select how you want to list your property</Text>
      {ROLE_CARDS.map((c) => {
        const active = form.role === c.key;
        return (
          <Pressable
            key={c.key}
            onPress={() => setForm({ role: c.key, parentLeaseId: undefined, parentApplication: undefined })}
            style={[styles.bigOption, active && styles.bigOptionActive]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
          >
            <View style={styles.bigIcon}>
              <Ionicons name={c.icon} size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bigTitle}>{c.label}</Text>
              <Text style={styles.hint}>{c.description}</Text>
            </View>
            {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
          </Pressable>
        );
      })}

      {form.role === "" || form.role === "landlord" ? (
        <View style={styles.gap}>
          <Text style={[styles.cardTitle, { textAlign: "center" }]}>How many units are you listing?</Text>
          <ChipGroup
            options={[
              { value: "single", label: "Single unit" },
              { value: "bulk", label: "Multiple units" },
            ]}
            value={form.unitCount}
            onChange={(v: string) => v && setForm({ unitCount: v as "single" | "bulk", ...(v === "bulk" ? { role: "landlord" } : {}) })}
          />
          <Text style={[styles.hint, { textAlign: "center" }]}>
            Bulk lets you enter shared details once, then a row per unit for what differs.
          </Text>
        </View>
      ) : null}

      {form.role === "sublease_external" ? (
        <View style={[styles.card, styles.infoCard]}>
          <Text style={styles.cardTitle}>External Sublease</Text>
          <Text style={styles.body}>
            Use this option if you have a property leased outside of UniSova that you want to sublease. You&apos;ll fill out
            the property details just like a regular listing, but it will be marked as a sublease.
          </Text>
        </View>
      ) : null}

      {form.role === "sublease" ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Select Property to Sublease</Text>
          <Text style={[styles.hint, { marginBottom: 12 }]}>Choose from properties where you are an approved tenant</Text>
          {properties === null ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
          ) : properties.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="home-outline" size={36} color={colors.divider} />
              <Text style={styles.body}>No available properties to sublease</Text>
              <Text style={[styles.hint, { textAlign: "center" }]}>
                You need an approved application to sublease a property, or your properties may already have active
                subleases
              </Text>
            </View>
          ) : (
            properties.map((app) => {
              const active = form.parentLeaseId === app.leaseId;
              return (
                <Pressable
                  key={app.id}
                  onPress={() => selectProperty(app)}
                  style={[styles.propertyRow, active && styles.bigOptionActive]}
                >
                  {app.lease?.images?.[0] ? (
                    <Image source={{ uri: sizedImage(app.lease.images[0], 80) }} style={styles.propertyImage} />
                  ) : (
                    <View style={[styles.propertyImage, { alignItems: "center", justifyContent: "center" }]}>
                      <Ionicons name="home-outline" size={22} color={colors.placeholder} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bigTitle} numberOfLines={1}>
                      {app.lease?.title || app.lease?.address || "Property"}
                    </Text>
                    <Text style={styles.hint} numberOfLines={1}>
                      {app.lease?.address}, {app.lease?.city}
                    </Text>
                    <Text style={styles.priceText}>{money(app.lease?.monthlyRent)}/month</Text>
                  </View>
                  <Ionicons
                    name={active ? "radio-button-on" : "radio-button-off"}
                    size={22}
                    color={active ? colors.primary : colors.border}
                  />
                </Pressable>
              );
            })
          )}

          {form.parentLeaseId ? (
            <View style={styles.subletBox}>
              <FieldLabel
                label="Set Your Sublease Price"
                hint={`Original rent: ${money(form.parentApplication?.lease?.monthlyRent)}/month`}
              />
              <Field
                value={form.subletPrice}
                onChangeText={(v) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) && setForm({ subletPrice: v })}
                keyboardType="decimal-pad"
                placeholder="Enter monthly rent"
                containerStyle={{ marginBottom: 0 }}
              />
              <View style={styles.gap}>
                <FieldLabel label="Sublease Period" hint="Set the start and end dates for your sublease" />
                {loadingDetails ? <ActivityIndicator color={colors.primary} /> : null}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hint}>From</Text>
                    <DateField value={form.leaseStart} onChange={(v) => setForm({ leaseStart: v })} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hint}>To</Text>
                    <DateField
                      value={form.leaseEnd}
                      onChange={(v) => setForm({ leaseEnd: v })}
                      minimumDate={form.leaseStart ? new Date(form.leaseStart) : new Date()}
                    />
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

// ---- Step 2: Set up listing ---------------------------------------------------------

function DescribeListing({
  form,
  setForm,
  token,
  missing,
}: {
  form: LeaseForm;
  setForm: (f: Partial<LeaseForm>) => void;
  token: string | null;
  missing: Missing;
}) {
  const [uploading, setUploading] = useState(0);
  const [query, setQuery] = useState(form.address);
  const [matches, setMatches] = useState<AddressMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const isRoom = isRoomType(form.unitType);

  // Landmarks near every picked university, without duplicates.
  const allNearby = useMemo(() => {
    const seen = new Set<string>();
    for (const u of form.universities) for (const p of getProximityByUniversity(u)) seen.add(p);
    return Array.from(seen);
  }, [form.universities]);

  const toggleAmenity = (amenity: string) => {
    const nextAmenities = toggleWithExclusivity(form.amenities, amenity);
    const removed = form.amenities.filter((a) => PARKING_AMENITIES.includes(a) && !nextAmenities.includes(a));
    let parking = removed.length ? form.parkingDetails.filter((p) => !removed.includes(p.amenity)) : form.parkingDetails;
    // Newly added parking defaults to "included".
    const added = nextAmenities.filter((a) => PARKING_AMENITIES.includes(a) && !form.amenities.includes(a));
    if (added.length) {
      const have = new Set(parking.map((p) => p.amenity));
      parking = [...parking, ...added.filter((a) => !have.has(a)).map((a) => ({ amenity: a, pricing: "included" as const }))];
    }
    setForm({ amenities: nextAmenities, parkingDetails: parking });
  };

  const setParking = (amenity: string, pricing: "included" | "additional", additionalFee?: number) =>
    setForm({ parkingDetails: [...form.parkingDetails.filter((p) => p.amenity !== amenity), { amenity, pricing, additionalFee }] });

  const lookUp = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchAddress(query.trim());
      setMatches(found);
      if (!found.length) setSearchError("No matches. Check the address, or keep it as typed.");
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : "Address lookup failed.");
    } finally {
      setSearching(false);
    }
  };

  const addImages = async () => {
    if (!token) return;
    const room = MAX_IMAGES - form.images.length - uploading;
    if (room <= 0) {
      Alert.alert("Image Limit Reached", `Maximum ${MAX_IMAGES} images allowed. Please remove some before adding more.`);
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
    const uploaded: Photo[] = [];
    let failed = 0;
    await Promise.all(
      picked.map(async (a) => {
        try {
          uploaded.push(
            await uploadImageWithId({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }, "temp_lease_image", token)
          );
        } catch {
          failed++;
        } finally {
          setUploading((n) => n - 1);
        }
      })
    );
    if (failed) Alert.alert("Upload Failed", `Failed to upload ${failed} image${failed > 1 ? "s" : ""}.`);
    if (uploaded.length) setFormFn((prev) => ({ images: [...prev.images, ...uploaded] }));
  };
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const addVideo = async () => {
    if (!token) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos access needed", "Allow UniSova to access your photos and videos in Settings.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if ((a.fileSize ?? 0) > 500 * 1024 * 1024) {
      Alert.alert("File Too Large", "Video must be under 500MB");
      return;
    }
    setUploadingVideo(true);
    try {
      const v = await uploadImageWithId(
        { uri: a.uri, mimeType: a.mimeType ?? "video/mp4", fileName: a.fileName ?? "walkthrough.mp4" },
        "temp_lease_video",
        token
      );
      setForm({ video: v });
    } catch {
      Alert.alert("Upload Failed", "Failed to upload video. Please try again.");
    } finally {
      setUploadingVideo(false);
    }
  };

  // Functional update so parallel uploads don't overwrite each other.
  const formRef = useRef(form);
  formRef.current = form;
  const setFormFn = (fn: (prev: LeaseForm) => Partial<LeaseForm>) => setForm(fn(formRef.current));

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= form.images.length) return;
    const next = [...form.images];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setForm({ images: next });
  };

  const err = (k: string) => <FieldError message={missing[k]} />;

  return (
    <>
      <Text style={styles.title}>Set Up Your Listing</Text>
      <Text style={styles.subtitle}>Add photos and details about your property</Text>
      {Object.keys(missing).length ? <Message messages="Please fill in the highlighted fields." /> : null}

      {/* About */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>About Your Listing</Text>
        <FieldLabel label="Apartment Type" required />
        <Select
          value={form.unitType}
          placeholder="Select type"
          options={UNIT_TYPES.map((u) => ({ value: u, label: u }))}
          onChange={(v) => {
            const cap = CAPACITY_FOR_UNIT[v] ?? 1;
            setForm({ unitType: v as UnitType, totalCapacity: cap, currentOccupied: Math.min(form.currentOccupied, cap) });
          }}
        />
        {err("unitType")}
        <View style={styles.gap}>
          <FieldLabel label="Bathrooms" />
          <ChipGroup
            options={range(1, 5).map((n) => ({ value: String(n), label: String(n) }))}
            value={String(form.bathrooms)}
            onChange={(v: string) => v && setForm({ bathrooms: parseInt(v, 10) })}
          />
        </View>

        {isRoom ? (
          <View style={styles.gap}>
            <Text style={styles.hint}>How many people share this room? 1 = single occupancy, 2 = double (shared room).</Text>
            <View style={[styles.row, { marginTop: 8 }]}>
              <View style={{ flex: 1 }}>
                <FieldLabel label="Room Occupancy" />
                <Select
                  value={String(form.totalCapacity)}
                  options={range(1, 8).map((n) => ({
                    value: String(n),
                    label: `${n} ${n === 1 ? "person (Single)" : n === 2 ? "people (Double)" : n === 3 ? "people (Triple)" : "people"}`,
                  }))}
                  onChange={(v) => {
                    const cap = parseInt(v, 10);
                    setForm({ totalCapacity: cap, currentOccupied: Math.min(form.currentOccupied, cap) });
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldLabel label="Already in this Room" />
                <Select
                  value={String(form.currentOccupied)}
                  options={range(0, form.totalCapacity).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "person" : "people"}` }))}
                  onChange={(v) => setForm({ currentOccupied: parseInt(v, 10) })}
                />
              </View>
            </View>
            <Available form={form} />
          </View>
        ) : form.unitType ? (
          <View style={styles.gap}>
            <ToggleRow
              title="Roommates (Optional)"
              description="Track roommate availability for this property"
              value={form.roommateEnabled}
              onChange={(v) => setForm({ roommateEnabled: v })}
            />
            {form.roommateEnabled ? (
              <>
                <View style={[styles.row, { marginTop: 8 }]}>
                  <View style={{ flex: 1 }}>
                    <FieldLabel label="Total Roommate Capacity" />
                    <Select
                      value={String(form.totalCapacity)}
                      options={range(1, 8).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "person" : "people"}` }))}
                      onChange={(v) => {
                        const cap = parseInt(v, 10);
                        // Capacity nudges the bedroom count.
                        let unit = form.unitType;
                        if (cap >= 4) unit = "4+ Bedroom";
                        else if (cap === 1) unit = form.unitType === "Studio" ? "Studio" : "1 Bedroom";
                        else unit = cap === 2 ? "2 Bedroom" : "3 Bedroom";
                        setForm({ totalCapacity: cap, unitType: unit, currentOccupied: Math.min(form.currentOccupied, cap) });
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldLabel label="Current Roommates" />
                    <Select
                      value={String(form.currentOccupied)}
                      options={range(0, form.totalCapacity).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "person" : "people"}` }))}
                      onChange={(v) => setForm({ currentOccupied: parseInt(v, 10) })}
                    />
                  </View>
                </View>
                <Available form={form} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Size & price */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Size & Price</Text>
        <FieldLabel
          label="Apartment Size (sqft)"
          required={form.role !== "sublease"}
          optional={form.role === "sublease"}
        />
        <Field
          value={form.footage}
          onChangeText={(v) => (v === "" || /^\d+$/.test(v)) && setForm({ footage: v })}
          keyboardType="number-pad"
          placeholder="e.g. 750"
          containerStyle={{ marginBottom: 0 }}
        />
        {err("footage")}
        <View style={styles.gap}>
          <View style={styles.priceHead}>
            <FieldLabel label={form.isFixedPrice ? "Price ($)" : "Monthly Rent ($)"} required />
            <View style={styles.segment}>
              {(["Monthly", "Fixed"] as const).map((label) => {
                const active = (label === "Fixed") === form.isFixedPrice;
                return (
                  <Pressable
                    key={label}
                    onPress={() => setForm({ isFixedPrice: label === "Fixed" })}
                    style={[styles.segmentItem, active && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, active && { color: "#FFFFFF" }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Field
            value={form.price}
            onChangeText={(v) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) && setForm({ price: v })}
            keyboardType="decimal-pad"
            placeholder={form.isFixedPrice ? "2100" : "2100 / month"}
            containerStyle={{ marginBottom: 0 }}
          />
          {err("price")}
        </View>
      </View>

      {/* Lease length */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Lease Length</Text>
        <FieldLabel label="Lease Start Date" required />
        <DateField
          value={form.leaseStart}
          minimumDate={new Date()}
          onChange={(v) =>
            setForm(form.leaseLengthOptions[0] === "12_MONTHS" ? { leaseStart: v, leaseEnd: addDaysIso(v, 365) } : { leaseStart: v })
          }
          hasError={!!missing.leaseStart}
        />
        {err("leaseStart")}
        <View style={styles.gap}>
          <FieldLabel label="How long is the lease?" required hint="Pick one. Either set a specific end date, or choose a length category." />
          <Radio label="Specific end date" checked={!form.leaseLengthOptions.length} onPress={() => setForm({ leaseLengthOptions: [] })} />
          {!form.leaseLengthOptions.length ? (
            <View style={{ paddingLeft: 30, marginBottom: 6 }}>
              <DateField
                value={form.leaseEnd}
                onChange={(v) => setForm({ leaseEnd: v })}
                minimumDate={form.leaseStart ? new Date(form.leaseStart) : new Date()}
                hasError={!!missing.leaseEnd}
              />
            </View>
          ) : null}
          {LEASE_LENGTH_OPTIONS.map((opt) => (
            <Radio
              key={opt.value}
              label={opt.label}
              checked={form.leaseLengthOptions[0] === opt.value}
              onPress={() =>
                setForm({
                  leaseLengthOptions: [opt.value],
                  ...(opt.value === "12_MONTHS" && form.leaseStart ? { leaseEnd: addDaysIso(form.leaseStart, 365) } : {}),
                })
              }
            />
          ))}
          {err("leaseEnd")}
        </View>
      </View>

      {/* Description */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Description</Text>
        <FieldLabel label="Description" optional />
        <TextInput
          style={styles.textarea}
          multiline
          maxLength={3000}
          value={form.description}
          onChangeText={(v) => setForm({ description: v })}
          placeholder="Describe your apartment..."
          placeholderTextColor={colors.placeholder}
        />
        <Text style={[styles.hint, { textAlign: "right" }]}>{form.description.length}/3000</Text>
      </View>

      {/* Location */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Location and Proximity</Text>
        <FieldLabel label="Location" required />
        <View style={styles.row}>
          <Field
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              // Typing a new address clears the looked-up details.
              setForm({ address: v, streetAddress: undefined, city: "", state: "", zipCode: "", lat: undefined, lng: undefined });
            }}
            placeholder="Start typing an address..."
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            returnKeyType="search"
            onSubmitEditing={lookUp}
            containerStyle={{ flex: 1, marginBottom: 0 }}
          />
          <Button title="Find" variant="secondary" onPress={lookUp} loading={searching} style={{ paddingHorizontal: 16 }} />
        </View>
        {matches?.length ? (
          <View style={styles.matches}>
            {matches.map((m, i) => (
              <Pressable
                key={i}
                style={styles.match}
                onPress={() => {
                  setForm({
                    address: m.address,
                    streetAddress: m.street,
                    city: m.city,
                    state: m.state,
                    zipCode: m.zipCode,
                    country: m.country,
                    lat: m.lat,
                    lng: m.lng,
                  });
                  setQuery(m.address);
                  setMatches(null);
                }}
              >
                <Ionicons name="location-outline" size={16} color={colors.muted} />
                <Text style={styles.matchText} numberOfLines={2}>
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {form.lat ? (
          <Text style={[styles.hint, { color: colors.success }]}>
            <Ionicons name="checkmark-circle" size={12} /> Address found
            {form.city ? ` · ${form.city}, ${form.state} ${form.zipCode}` : ""}
          </Text>
        ) : (
          <Text style={styles.hint}>Tap Find and pick your address so it shows on the map.</Text>
        )}
        {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}
        {err("address")}

        <View style={styles.gap}>
          <FieldLabel label="Apartment / Unit Number" optional />
          <Field
            value={form.apartmentNumber}
            onChangeText={(v) => setForm({ apartmentNumber: v })}
            placeholder="e.g. Apt 4B, Unit 201"
            containerStyle={{ marginBottom: 0 }}
          />
        </View>

        <View style={styles.gap}>
          <FieldLabel label="Nearby Universities" required />
          <UniversityDistances
            universities={form.universities}
            distances={form.universityDistances}
            onChange={(unis, d) =>
              setForm({
                universities: unis,
                universityDistances: d,
                // Drop landmarks that no longer belong to a picked university.
                nearby: form.nearby.filter((p) => unis.some((u) => getProximityByUniversity(u).includes(p))),
              })
            }
          />
          {err("universities")}
        </View>

        <View style={styles.gap}>
          <FieldLabel label="In Close Proximity to" required />
          {!form.universities.length ? (
            <Text style={styles.emptyNote}>Select a university above to see nearby landmarks</Text>
          ) : !allNearby.length ? (
            <Text style={styles.emptyNote}>No proximity data available for the selected universities</Text>
          ) : (
            <ChipGroup options={allNearby} value={form.nearby} onChange={(v: string[]) => setForm({ nearby: v })} multiple />
          )}
          {err("nearby")}
        </View>
      </View>

      {/* Property details */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Property Details</Text>
        <FieldLabel label="Recently Renovated" />
        <ChipGroup
          options={[
            { value: "na", label: "N/A" },
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
          ]}
          value={form.renovated === null ? "na" : form.renovated ? "yes" : "no"}
          onChange={(v: string) => v && setForm({ renovated: v === "na" ? null : v === "yes" })}
        />
        <View style={styles.gap}>
          <ToggleRow title="Bills Included" value={form.billsIncluded} onChange={(v) => setForm({ billsIncluded: v })} />
        </View>
      </View>

      {/* Policies */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Preferences & Policies</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Smoking Policy" required />
            <Select value={form.smokingPolicy} options={[...SMOKING_POLICY_OPTIONS]} onChange={(v) => setForm({ smokingPolicy: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Alcohol Policy" required />
            <Select value={form.alcoholPolicy} options={[...ALCOHOL_POLICY_OPTIONS]} onChange={(v) => setForm({ alcoholPolicy: v })} />
          </View>
        </View>
        <View style={[styles.row, styles.gap]}>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Pets Policy" required />
            <Select value={form.petsPolicy} options={[...PETS_POLICY_OPTIONS]} onChange={(v) => setForm({ petsPolicy: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Tenant Gender Preference" required />
            <Select value={form.tenantGenderPref} options={[...GENDER_PREFERENCE_OPTIONS]} onChange={(v) => setForm({ tenantGenderPref: v })} />
          </View>
        </View>

        <View style={[styles.audience, styles.gap]}>
          <Text style={styles.audienceTitle}>Who can see & apply</Text>
          <Text style={styles.hint}>
            Leave everything blank to open the listing to everyone. Any restriction hides the listing from viewers who
            don&apos;t match, including anonymous visitors.
          </Text>
          <View style={styles.gap}>
            <FieldLabel
              label="Restrict to specific universities"
              optional
              hint="Only affiliates of the universities you list will see this post. Leave empty to accept applicants from any university."
            />
            <UniversityChips value={form.restrictedUniversities} onChange={(v) => setForm({ restrictedUniversities: v })} />
          </View>
          <View style={styles.gap}>
            <ToggleRow
              title="Rent to graduate students only"
              description="Undergraduates will not see this listing."
              value={form.graduateOnly}
              onChange={(v) => setForm({ graduateOnly: v })}
            />
            <ToggleRow
              title="Rent to staff only"
              description="Undergraduates will not see this listing."
              value={form.staffOnly}
              onChange={(v) => setForm({ staffOnly: v })}
            />
            <ToggleRow
              title="Rent to faculty only"
              description="Undergraduates will not see this listing."
              value={form.facultyOnly}
              onChange={(v) => setForm({ facultyOnly: v })}
            />
          </View>
        </View>

        <View style={styles.gap}>
          <ToggleRow
            title="Student Housing"
            description='Show a "Student Housing" badge on the listing card and detail page.'
            value={form.isStudentHousing}
            onChange={(v) => setForm({ isStudentHousing: v })}
          />
        </View>
        <View style={styles.gap}>
          <FieldLabel label="Dietary Preferences" optional />
          <ChipGroup
            options={DIETARY_OPTIONS}
            value={form.dietaryRestrictions}
            onChange={(v: string[]) => setForm({ dietaryRestrictions: v })}
            multiple
          />
        </View>
      </View>

      {/* Amenities */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Amenities</Text>
        {RADIO_GROUPS.map((rg) => (
          <View key={rg.key} style={{ marginBottom: 14 }}>
            <FieldLabel label={rg.label} />
            <ChipGroup
              options={rg.options}
              value={rg.options.find((o) => form.amenities.includes(o)) ?? ""}
              onChange={(v: string) => v && toggleAmenity(v)}
            />
          </View>
        ))}
        <View style={{ marginBottom: 14 }}>
          <FieldLabel label="Outdoor Spaces" optional />
          <AmenityChips list={OUTDOOR_SPACES} selected={form.amenities} onToggle={toggleAmenity} />
        </View>
        {AMENITY_CATEGORIES.map((cat) => (
          <View key={cat.key} style={{ marginBottom: 14 }}>
            <FieldLabel label={cat.label} optional />
            <AmenityChips list={cat.amenities} selected={form.amenities} onToggle={toggleAmenity} />
            {cat.key === "parking" && form.amenities.some((a) => PARKING_AMENITIES.includes(a)) ? (
              <View style={styles.parkingBox}>
                <Text style={styles.hint}>Parking pricing</Text>
                {PARKING_AMENITIES.filter((a) => form.amenities.includes(a)).map((a) => {
                  const d = form.parkingDetails.find((p) => p.amenity === a);
                  return (
                    <View key={a} style={{ marginTop: 8 }}>
                      <Text style={styles.parkingName}>{a}</Text>
                      <ChipGroup
                        options={[
                          { value: "included", label: "Included in rent" },
                          { value: "additional", label: "Additional fee" },
                        ]}
                        value={d?.pricing ?? "included"}
                        onChange={(v: string) => v && setParking(a, v as "included" | "additional", d?.additionalFee)}
                      />
                      {d?.pricing === "additional" ? (
                        <Field
                          value={d.additionalFee != null ? String(d.additionalFee) : ""}
                          onChangeText={(v) => setParking(a, "additional", v ? parseFloat(v.replace(/[^0-9.]/g, "")) : undefined)}
                          keyboardType="decimal-pad"
                          placeholder="Fee per month ($)"
                          containerStyle={{ marginTop: 6, marginBottom: 0 }}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ))}
      </View>

      {/* Images */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Property Images</Text>
        <FieldLabel
          label="Photos"
          required
          hint={`Upload at least 3 images of your property (Max ${MAX_IMAGES} images). ${form.images.length}/3 uploaded${form.images.length >= 3 ? " ✓" : ""}`}
        />
        <View style={styles.photoGrid}>
          {form.images.map((p, i) => (
            <View key={p.url} style={styles.photoTile}>
              <Image source={{ uri: sizedImage(p.url, 120) ?? p.url }} style={styles.photoImg} />
              {i === 0 ? (
                <View style={styles.coverTag}>
                  <Text style={styles.coverText}>Cover</Text>
                </View>
              ) : (
                <Pressable onPress={() => moveImage(i, 0)} style={styles.coverTag} accessibilityLabel="Make cover">
                  <Text style={styles.coverText}>Make cover</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setForm({ images: form.images.filter((_, j) => j !== i) })}
                style={styles.removePhoto}
                hitSlop={6}
                accessibilityLabel="Remove photo"
              >
                <Ionicons name="close" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {Array.from({ length: uploading }).map((_, i) => (
            <View key={`u${i}`} style={[styles.photoTile, styles.addTile]}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ))}
          {form.images.length + uploading < MAX_IMAGES ? (
            <Pressable onPress={addImages} style={[styles.photoTile, styles.addTile]} accessibilityLabel="Add photos">
              <Ionicons name="add" size={26} color={colors.muted} />
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          ) : null}
        </View>
        {err("images")}

        <View style={styles.gap}>
          <FieldLabel label="Property Video" optional hint="Upload a walkthrough video of your property (MP4, MOV, or WebM, max 500MB)" />
          {form.video ? (
            <View style={styles.videoRow}>
              <Pressable onPress={() => Linking.openURL(form.video!.url)} style={styles.videoTile} accessibilityLabel="Play video">
                <Ionicons name="play-circle" size={36} color="#FFFFFF" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.parkingName}>Walkthrough video</Text>
                <Text style={styles.hint}>Tap to play</Text>
              </View>
              <Pressable onPress={() => setForm({ video: null })} hitSlop={8} accessibilityLabel="Remove video">
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={addVideo} disabled={uploadingVideo} style={styles.videoAdd}>
              {uploadingVideo ? (
                <>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.hint}>Uploading video...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="videocam-outline" size={26} color={colors.muted} />
                  <Text style={styles.hint}>Tap to upload a video</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

function Available({ form }: { form: LeaseForm }) {
  const n = form.totalCapacity - form.currentOccupied;
  return (
    <View style={styles.availableBox}>
      <Text style={styles.body}>
        <Text style={{ fontWeight: "700" }}>Available:</Text> {n} {n === 1 ? "spot" : "spots"}
      </Text>
    </View>
  );
}

// ---- Step 3: Preview -------------------------------------------------------------

function PreviewListing({ form }: { form: LeaseForm }) {
  const rows: [string, string][] = [
    ["Type", form.role === "sublease" || form.role === "sublease_external" ? "Sublease" : "Lease"],
    ["Apartment", form.unitType],
    ["Bathrooms", String(form.bathrooms)],
    ["Size", form.footage ? `${form.footage} sqft` : "—"],
    [form.isFixedPrice ? "Price" : "Monthly rent", money(form.price)],
    ...(form.role === "sublease" ? ([["Sublease price", `${money(form.subletPrice)}/month`]] as [string, string][]) : []),
    ["Start", form.leaseStart],
    [
      "Length",
      form.leaseLengthOptions.length ? getOptionLabel([...LEASE_LENGTH_OPTIONS], form.leaseLengthOptions[0]) : `Until ${form.leaseEnd}`,
    ],
    ["Bills included", form.billsIncluded ? "Yes" : "No"],
    ["Smoking", getOptionLabel([...SMOKING_POLICY_OPTIONS], form.smokingPolicy)],
    ["Alcohol", getOptionLabel([...ALCOHOL_POLICY_OPTIONS], form.alcoholPolicy)],
    ["Pets", getOptionLabel([...PETS_POLICY_OPTIONS], form.petsPolicy)],
    ["Tenant gender", getOptionLabel([...GENDER_PREFERENCE_OPTIONS], form.tenantGenderPref)],
  ];
  return (
    <>
      <Text style={styles.title}>Preview & Submit</Text>
      <Text style={styles.subtitle}>This is how your listing will appear to potential tenants</Text>
      <View style={styles.card}>
        {form.images[0] ? <Image source={{ uri: form.images[0].url }} style={styles.previewImage} /> : null}
        <Text style={styles.previewTitle}>
          {form.apartmentNumber ? `${form.apartmentNumber}, ` : ""}
          {form.address}
        </Text>
        <Text style={styles.hint}>
          {form.images.length} photos · near {form.universities.join(", ")}
        </Text>
        {form.description ? <Text style={[styles.body, { marginTop: 10 }]}>{form.description}</Text> : null}
        <View style={{ marginTop: 14 }}>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.previewRow}>
              <Text style={styles.hint}>{k}</Text>
              <Text style={styles.previewValue}>{v}</Text>
            </View>
          ))}
        </View>
        {form.amenities.length ? (
          <View style={[styles.chips, { marginTop: 12 }]}>
            {form.amenities.map((a) => (
              <View key={a} style={[styles.chip, styles.chipOn]}>
                <Text style={[styles.chipText, styles.chipTextOn]}>{a}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={[styles.card, styles.infoCard]}>
        <Text style={styles.noteText}>
          <Text style={{ fontWeight: "700" }}>Please note:</Text> All listings are subject to review by our team. Your
          listing will be reviewed and published within 24-48 hours of submission. We may reach out if any additional
          information is needed.
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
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
  bigIcon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
  infoCard: { backgroundColor: colors.primarySoft, marginTop: 8 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 12 },
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  gap: { marginTop: 16 },
  row: { flexDirection: "row", gap: 10 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  errorText: { fontSize: 12, color: colors.error, marginTop: 4 },
  emptyBox: { alignItems: "center", gap: 6, paddingVertical: 20, backgroundColor: colors.background, borderRadius: radius.md },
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
  propertyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.divider,
    marginBottom: 10,
  },
  propertyImage: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.divider },
  priceText: { fontSize: 13, fontWeight: "600", color: colors.primary, marginTop: 2 },
  subletBox: { marginTop: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.divider },
  priceHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  segment: { flexDirection: "row", backgroundColor: colors.background, borderRadius: radius.sm, padding: 2, marginBottom: 6 },
  segmentItem: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
  segmentActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 12, fontWeight: "600", color: colors.muted },
  textarea: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
    textAlignVertical: "top",
  },
  matches: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, marginTop: 8, overflow: "hidden" },
  match: { flexDirection: "row", gap: 8, padding: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  matchText: { flex: 1, fontSize: 13, color: colors.text },
  availableBox: { backgroundColor: colors.background, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, marginTop: 10 },
  radioRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  radioText: { fontSize: 14, color: colors.text },
  audience: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.lg, padding: 14, backgroundColor: colors.background },
  audienceTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.textSecondary },
  chipTextOn: { color: colors.primary, fontWeight: "600" },
  parkingBox: { marginTop: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.background },
  parkingName: { fontSize: 14, fontWeight: "600", color: colors.text, flex: 1 },
  uniRow: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, padding: 10, marginBottom: 8 },
  uniHead: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 },
  photoTile: { width: 96, height: 96, borderRadius: radius.md, overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  addTile: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  addText: { fontSize: 12, color: colors.muted, marginTop: 2 },
  coverTag: { position: "absolute", left: 6, bottom: 6, backgroundColor: "rgba(1,12,43,0.7)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  coverText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  removePhoto: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(1,12,43,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  videoRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 6 },
  videoTile: { width: 96, height: 64, borderRadius: radius.md, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  videoAdd: {
    marginTop: 6,
    height: 90,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  previewImage: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, marginBottom: 14, backgroundColor: colors.divider },
  previewTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  previewRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  previewValue: { fontSize: 14, fontWeight: "600", color: colors.text, flexShrink: 1, textAlign: "right", marginLeft: 12 },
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
  backText: { color: colors.muted, fontWeight: "600", fontSize: 14 },
  successWrap: { alignItems: "center", justifyContent: "center", padding: 24 },
  successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  successTitle: { fontSize: 28, fontWeight: "700", color: colors.text, textAlign: "center" },
  successText: { fontSize: 17, color: colors.textSecondary, textAlign: "center", marginTop: 10 },
  successSmall: { fontSize: 13, color: colors.muted, textAlign: "center", marginTop: 10, lineHeight: 19 },
});
