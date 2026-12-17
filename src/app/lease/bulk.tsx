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
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { unlistLease } from "@/api/account";
import { apiRequest } from "@/api/client";
import { type AddressMatch, addDaysIso, leaseEndDaysFor, searchAddress, type UniversityDistanceMap } from "@/api/leaseCreate";
import { ChipGroup, DateField, FieldError, FieldLabel, Select, ToggleRow } from "@/components/form";
import {
  AmenityChips,
  Radio,
  range,
  universityError,
  UniversityChips,
  UniversityDistances,
} from "@/components/lease/LeaseFormParts";
import { Button, Field, Message } from "@/components/ui";
import {
  AMENITY_CATEGORIES,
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
  LEASE_LENGTH_OPTIONS,
  PETS_POLICY_OPTIONS,
  SMOKING_POLICY_OPTIONS,
} from "@/constants/filterOptions";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { getProximityByUniversity } from "@/data/universityProximity";
import { money, sizedImage } from "@/utils/listingFormat";
import { uploadImageWithId } from "@/utils/upload";

// Building details once, shared defaults once, then one card per unit.
// With ?groupId it edits an existing building.

type UnitType = "STUDIO" | "ONE_BED" | "TWO_BED" | "THREE_BED" | "FOUR_PLUS_BED" | "SHARED_APARTMENT" | "SHARED_HALL";
type Photo = { url: string; publicId: string };

const BEDROOM_TYPES: { value: UnitType; label: string; bedrooms: number }[] = [
  { value: "STUDIO", label: "Studio", bedrooms: 0 },
  { value: "ONE_BED", label: "1 Bedroom", bedrooms: 1 },
  { value: "TWO_BED", label: "2 Bedroom", bedrooms: 2 },
  { value: "THREE_BED", label: "3 Bedroom", bedrooms: 3 },
  { value: "FOUR_PLUS_BED", label: "4+ Bedroom", bedrooms: 4 },
  { value: "SHARED_APARTMENT", label: "Room in Shared Apartment", bedrooms: 1 },
  { value: "SHARED_HALL", label: "Room in a Large Hall", bedrooms: 1 },
];
const isShared = (t: UnitType) => t === "SHARED_APARTMENT" || t === "SHARED_HALL";

// Building amenities are shared by every unit; everything else is per unit.
const BUILDING_AMENITIES = AMENITY_CATEGORIES.find((c) => c.key === "building")?.amenities ?? [];
const UNIT_CATEGORIES = AMENITY_CATEGORIES.filter((c) => c.key !== "building");

type UnitRow = {
  id: string;
  /** Set for units that already exist (edit mode). */
  existingId?: string;
  /** Edit mode only sends rows that changed. */
  dirty: boolean;
  open: boolean;
  errors: Record<string, string>;
  apartmentNumber: string;
  bedroomType: UnitType;
  bathrooms: number;
  maxOccupancy: number;
  roommates: number;
  roommateEnabled: boolean;
  monthlyRent: string;
  isFixedPrice: boolean;
  squareFootage: string;
  customImages: Photo[];
  customVideo: Photo | null;
  /** null = use the shared unit amenities. */
  amenities: string[] | null;
  // Per-unit overrides kept from an existing listing (not edited here).
  overrides: Partial<Record<string, unknown>>;
};

type Shared = {
  description: string;
  leaseStart: string;
  leaseEnd: string;
  leaseLengthOptions: string[];
  billsIncluded: boolean;
  renovated: boolean | null;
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
  buildingAmenities: string[];
  unitAmenities: string[];
  parkingDetails: ParkingDetail[];
  images: Photo[];
  video: Photo | null;
  // Defaults for new unit cards.
  defType: UnitType;
  defBathrooms: number;
  defRent: string;
  defFixed: boolean;
  defSqft: string;
};

const DEFAULT_SHARED: Shared = {
  description: "",
  leaseStart: "",
  leaseEnd: "",
  leaseLengthOptions: [],
  billsIncluded: false,
  renovated: null,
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
  buildingAmenities: [],
  unitAmenities: ["Furnished", "Private bathroom", "Private kitchen"],
  parkingDetails: [],
  images: [],
  video: null,
  defType: "ONE_BED",
  defBathrooms: 1,
  defRent: "",
  defFixed: false,
  defSqft: "",
};

const STEP_TITLES = ["Building", "Shared Details", "Units"];
const MAX_IMAGES = 20;
let rowSeq = 0;
const newRowId = () => `row-${Date.now()}-${rowSeq++}`;

function newRow(s: Shared): UnitRow {
  return {
    id: newRowId(),
    dirty: true,
    open: true,
    errors: {},
    apartmentNumber: "",
    bedroomType: s.defType,
    bathrooms: s.defBathrooms,
    maxOccupancy: 1,
    roommates: 0,
    roommateEnabled: false,
    monthlyRent: s.defRent,
    isFixedPrice: s.defFixed,
    squareFootage: s.defSqft,
    customImages: [],
    customVideo: null,
    amenities: null,
    overrides: {},
  };
}

const dedupe = (xs: string[]) => Array.from(new Set(xs));
const sameList = (a?: string[] | null, b?: string[] | null) =>
  (a ?? []).length === (b ?? []).length && (a ?? []).every((x, i) => x === (b ?? [])[i]);

export default function BulkLeaseScreen() {
  const { token } = useAuth();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const isEdit = !!groupId;

  const [step, setStep] = useState<1 | 2 | 3>(isEdit ? 2 : 1);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [buildingName, setBuildingName] = useState("");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<AddressMatch | null>(null);
  const [matches, setMatches] = useState<AddressMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [universities, setUniversities] = useState<string[]>([]);
  const [distances, setDistances] = useState<UniversityDistanceMap | null>(null);
  const [nearby, setNearby] = useState<string[]>([]);

  const [shared, setSharedState] = useState<Shared>({ ...DEFAULT_SHARED });
  const [sharedTouched, setSharedTouched] = useState(false);
  const setShared = (p: Partial<Shared>) => {
    setSharedState((prev) => ({ ...prev, ...p }));
    setSharedTouched(true);
  };
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Edit mode: load the building and its units.
  useEffect(() => {
    if (!isEdit || !token) return;
    let cancelled = false;
    apiRequest<{ data: { group: Record<string, any>; units: Record<string, any>[] } }>(
      `/api/lease/bulk/${encodeURIComponent(groupId)}`,
      { token }
    )
      .then(({ data }) => {
        if (cancelled) return;
        const g = data.group;
        const first = data.units[0] ?? {};
        setBuildingName(g.name ?? "");
        setPlace({
          label: g.name,
          address: g.address,
          street: g.address,
          city: g.city,
          state: g.state,
          zipCode: g.zipCode,
          country: g.country ?? "US",
          lat: Number(g.latitude),
          lng: Number(g.longitude),
        });
        setUniversities(g.universities ?? []);
        setDistances((g.universityDistances as UniversityDistanceMap) ?? null);
        setNearby((first.nearbyPlaces ?? []).map((p: { name: string }) => p.name));
        const firstAmenities: string[] = first.amenities ?? [];
        const sharedImages: Photo[] = (first.images ?? []).map((url: string) => ({ url, publicId: "" }));
        const s: Shared = {
          ...DEFAULT_SHARED,
          description: first.description ?? "",
          leaseStart: first.leaseStartDate ? String(first.leaseStartDate).split("T")[0] : "",
          leaseEnd: first.leaseEndDate ? String(first.leaseEndDate).split("T")[0] : "",
          leaseLengthOptions: first.leaseLengthOptions ?? [],
          billsIncluded: !!first.billsIncluded,
          renovated: first.renovated ?? null,
          smokingPolicy: first.smokingPolicy || "NO",
          alcoholPolicy: first.alcoholPolicy || "ANY",
          petsPolicy: first.petsPolicy || "NONE",
          tenantGenderPref: first.tenantGenderPref || "ANY",
          graduateOnly: !!first.graduateOnly,
          staffOnly: !!first.staffOnly,
          facultyOnly: !!first.facultyOnly,
          restrictedUniversities: first.restrictedUniversities ?? [],
          isStudentHousing: !!first.isStudentHousing,
          dietaryRestrictions: first.dietaryRestrictions ?? [],
          buildingAmenities: firstAmenities.filter((a) => BUILDING_AMENITIES.includes(a)),
          unitAmenities: firstAmenities.filter((a) => !BUILDING_AMENITIES.includes(a)),
          parkingDetails: first.parkingDetails ?? [],
          images: sharedImages,
          video: first.videoUrl ? { url: first.videoUrl, publicId: "" } : null,
        };
        setSharedState(s);
        // Fields that differ from the first unit stay as that unit's own value.
        const POLICY_KEYS = [
          "description",
          "smokingPolicy",
          "alcoholPolicy",
          "petsPolicy",
          "tenantGenderPref",
          "graduateOnly",
          "staffOnly",
          "facultyOnly",
          "isStudentHousing",
          "billsIncluded",
          "renovated",
        ];
        setUnits(
          data.units.map((u) => {
            const type: UnitType =
              u.bedroomType === "SHARED"
                ? u.occupancyMode === "ROOMS"
                  ? "SHARED_HALL"
                  : "SHARED_APARTMENT"
                : BEDROOM_TYPES.some((b) => b.value === u.bedroomType)
                  ? u.bedroomType
                  : "ONE_BED";
            const overrides: Record<string, unknown> = {};
            for (const k of POLICY_KEYS) if (u[k] !== first[k]) overrides[k] = u[k];
            if (u.leaseStartDate !== first.leaseStartDate) overrides.leaseStartDate = u.leaseStartDate;
            if (u.leaseEndDate !== first.leaseEndDate) overrides.leaseEndDate = u.leaseEndDate;
            if (!sameList(u.leaseLengthOptions, first.leaseLengthOptions)) overrides.leaseLengthOptions = u.leaseLengthOptions;
            if (!sameList(u.dietaryRestrictions, first.dietaryRestrictions)) overrides.dietaryRestrictions = u.dietaryRestrictions;
            const unitAm = (u.amenities ?? []).filter((a: string) => !BUILDING_AMENITIES.includes(a));
            return {
              id: newRowId(),
              existingId: u.id,
              dirty: false,
              open: false,
              errors: {},
              apartmentNumber: u.apartmentNumber ?? "",
              bedroomType: type,
              bathrooms: u.bathrooms ?? 1,
              maxOccupancy: u.maxOccupancy || 1,
              roommates: u.roommates ?? 0,
              roommateEnabled: !isShared(type) && (u.maxOccupancy ?? 0) > 0,
              monthlyRent: u.monthlyRent != null ? String(u.monthlyRent) : "",
              isFixedPrice: !!u.isFixedPrice,
              squareFootage: u.squareFootage ? String(u.squareFootage) : "",
              customImages: sameList(u.images, first.images) ? [] : (u.images ?? []).map((url: string) => ({ url, publicId: "" })),
              customVideo: u.videoUrl && u.videoUrl !== first.videoUrl ? { url: u.videoUrl, publicId: "" } : null,
              amenities: sameList(unitAm, s.unitAmenities) ? null : unitAm,
              overrides,
            } satisfies UnitRow;
          })
        );
      })
      .catch(() => !cancelled && setLoadError("Couldn't load this building. You may not have permission to edit it."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isEdit, groupId, token]);

  const allNearby = useMemo(() => {
    const seen = new Set<string>();
    for (const u of universities) for (const p of getProximityByUniversity(u)) seen.add(p);
    return Array.from(seen);
  }, [universities]);

  const goTo = (s: 1 | 2 | 3) => {
    setStep(s);
    setStepError(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // ---- validation --------------------------------------------
  const buildingProblem = (): string | null => {
    if (isEdit) return null;
    if (!buildingName.trim()) return "Building name is required.";
    if (!place || !place.city || !place.state || !place.zipCode || !place.lat) return "Address is incomplete. Tap Find and pick your address.";
    return universityError(universities, distances);
  };
  const sharedProblem = (): string | null => {
    if (!shared.description.trim()) return "Description is required.";
    if (!shared.leaseStart) return "Lease start date is required.";
    if (!shared.leaseLengthOptions.length && !shared.leaseEnd) return "Pick a specific end date or a length category.";
    return null;
  };
  const validateUnit = (u: UnitRow, taken: Set<string>): Record<string, string> => {
    const e: Record<string, string> = {};
    const apt = u.apartmentNumber.trim();
    if (!apt) e.apartmentNumber = "Apartment / Unit Number is required.";
    else if (taken.has(apt.toLowerCase())) e.apartmentNumber = "Duplicate. Each unit needs a unique Apartment / Unit Number.";
    const rent = Number(u.monthlyRent);
    if (!u.monthlyRent || Number.isNaN(rent) || rent <= 0) e.monthlyRent = "A valid monthly rent is required.";
    if (!u.squareFootage) e.squareFootage = "Apartment size (sqft) is required.";
    else if (!/^\d+$/.test(u.squareFootage)) e.squareFootage = "Square footage must be a number.";
    if ((u.customImages.length ? u.customImages : shared.images).length < 3)
      e.images = "At least 3 photos are required (shared or per-unit).";
    return e;
  };

  const next = () => {
    const problem = step === 1 ? buildingProblem() : step === 2 ? sharedProblem() : null;
    if (problem) {
      setStepError(problem);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (step === 2 && units.length === 0) setUnits([newRow(shared)]);
    goTo((step + 1) as 2 | 3);
  };

  const updateUnit = (id: string, patch: Partial<UnitRow>) =>
    setUnits((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch, dirty: true, errors: {} } : u)));

  const removeUnit = (row: UnitRow) => {
    if (!row.existingId) {
      setUnits((prev) => prev.filter((u) => u.id !== row.id));
      return;
    }
    Alert.alert("Unlist this unit?", `Unit ${row.apartmentNumber || ""} will be hidden from students. You can resubmit it later from your profile.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unlist",
        style: "destructive",
        onPress: async () => {
          try {
            await unlistLease(row.existingId!, token!);
            setUnits((prev) => prev.filter((u) => u.id !== row.id));
          } catch (e) {
            Alert.alert("Couldn't unlist", e instanceof Error ? e.message : "Please try again.");
          }
        },
      },
    ]);
  };

  const submit = async () => {
    if (!token) return;
    const problem = buildingProblem() ?? sharedProblem();
    if (problem) return setStepError(problem);
    if (!units.length) return setStepError("At least one unit is required.");

    // Validate every card; duplicates are checked in order.
    const taken = new Set<string>();
    let failed = 0;
    const checked = units.map((u) => {
      const errors = validateUnit(u, taken);
      taken.add(u.apartmentNumber.trim().toLowerCase());
      if (Object.keys(errors).length) failed++;
      return { ...u, errors, open: Object.keys(errors).length ? true : u.open };
    });
    setUnits(checked);
    if (failed) return setStepError(`${failed} unit${failed === 1 ? " needs" : "s need"} attention. Check the highlighted cards.`);

    const toSend = isEdit && !sharedTouched ? checked.filter((u) => u.dirty || !u.existingId) : checked;
    if (isEdit && !toSend.length) {
      Alert.alert("No changes", "No changes to submit.");
      return;
    }

    const s = shared;
    const payload = {
      ...(isEdit ? {} : { groupName: buildingName.trim() }),
      shared: {
        address: place!.street || place!.address,
        city: place!.city,
        state: place!.state,
        zipCode: place!.zipCode,
        country: place!.country || "US",
        latitude: place!.lat,
        longitude: place!.lng,
        universities,
        universityDistances: distances ?? undefined,
        nearbyPlaces: nearby.map((n) => ({ type: "landmark", name: n, distance: 1 })),
      },
      units: toSend.map((u) => {
        const o = u.overrides as Record<string, any>;
        const rent = Number(u.monthlyRent);
        const start = o.leaseStartDate ? String(o.leaseStartDate).split("T")[0] : s.leaseStart;
        const lenOpts: string[] = o.leaseLengthOptions ?? s.leaseLengthOptions;
        const end =
          (o.leaseEndDate ? String(o.leaseEndDate).split("T")[0] : s.leaseEnd) ||
          (start && lenOpts[0] ? addDaysIso(start, leaseEndDaysFor(lenOpts[0])) : addDaysIso(new Date().toISOString(), 365));
        const amenities = dedupe([...s.buildingAmenities, ...(u.amenities ?? s.unitAmenities)]);
        const images = u.customImages.length ? u.customImages : s.images;
        const video = u.customVideo ?? s.video;
        const room = isShared(u.bedroomType);
        const track = room || u.roommateEnabled;
        const pick = <T,>(k: string, v: T): T => (k in o ? (o[k] as T) : v);
        return {
          ...(isEdit && u.existingId ? { id: u.existingId } : {}),
          apartmentNumber: u.apartmentNumber.trim(),
          description: pick("description", s.description).trim(),
          propertyType: room ? "SHARED_ROOM" : u.bedroomType === "STUDIO" ? "STUDIO" : "APARTMENT",
          bedroomType: room ? "SHARED" : u.bedroomType,
          bedrooms: BEDROOM_TYPES.find((b) => b.value === u.bedroomType)?.bedrooms ?? 1,
          bathrooms: u.bathrooms,
          maxOccupancy: track ? u.maxOccupancy : 0,
          roommates: track ? u.roommates : 0,
          occupancyMode: u.bedroomType === "SHARED_HALL" ? "ROOMS" : "ROOMMATES",
          monthlyRent: rent,
          isFixedPrice: u.isFixedPrice,
          securityDeposit: rent,
          squareFootage: u.squareFootage || undefined,
          utilitiesIncluded: amenities.includes("Utilities included"),
          billsIncluded: pick("billsIncluded", s.billsIncluded),
          availableFrom: start,
          leaseStartDate: start,
          leaseEndDate: end,
          minLeaseTerm: 6,
          leaseLengthOptions: lenOpts,
          furnished: amenities.includes("Furnished"),
          petFriendly: amenities.includes("Pet friendly"),
          smokingAllowed: pick("smokingPolicy", s.smokingPolicy) !== "NO",
          parkingIncluded: amenities.some((a) => PARKING_AMENITIES.includes(a)),
          renovated: pick("renovated", s.renovated),
          amenities,
          parkingDetails: s.parkingDetails.length ? s.parkingDetails : undefined,
          images: images.map((i) => i.url),
          tempImagePublicIds: images.map((i) => i.publicId).filter((p) => p.startsWith("temp/")),
          videoUrl: video?.url ?? null,
          tempVideoPublicId: video?.publicId?.startsWith("temp/") ? video.publicId : undefined,
          smokingPolicy: pick("smokingPolicy", s.smokingPolicy),
          alcoholPolicy: pick("alcoholPolicy", s.alcoholPolicy),
          petsPolicy: pick("petsPolicy", s.petsPolicy),
          tenantGenderPref: pick("tenantGenderPref", s.tenantGenderPref),
          graduateOnly: pick("graduateOnly", s.graduateOnly) === true,
          staffOnly: pick("staffOnly", s.staffOnly) === true,
          facultyOnly: pick("facultyOnly", s.facultyOnly) === true,
          restrictedUniversities: s.restrictedUniversities,
          isStudentHousing: pick("isStudentHousing", s.isStudentHousing) === true,
          dietaryRestrictions: pick("dietaryRestrictions", s.dietaryRestrictions),
        };
      }),
    };

    setSubmitting(true);
    setStepError(null);
    try {
      const res = await apiRequest<{
        data: { leaseIds?: string[]; updatedLeaseIds?: string[]; createdLeaseIds?: string[] };
      }>(isEdit ? `/api/lease/bulk/${encodeURIComponent(groupId)}` : "/api/lease/bulk", {
        method: isEdit ? "PATCH" : "POST",
        body: payload,
        token,
      });
      const d = res.data ?? {};
      setDone(isEdit ? (d.updatedLeaseIds?.length ?? 0) + (d.createdLeaseIds?.length ?? 0) : d.leaseIds?.length ?? toSend.length);
    } catch (e) {
      const raw = e instanceof Error ? e.message.trim() : "";
      setStepError(
        raw && !/prisma|transaction|internal server|failed to fetch|network/i.test(raw)
          ? raw
          : "We couldn't submit your listings right now. Nothing was published — please try again in a moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ---- screens ----
  if (done != null) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={44} color="#FFFFFF" />
        </View>
        <Text style={styles.successTitle}>
          Submitted {done} unit{done === 1 ? "" : "s"} for review.
        </Text>
        <Text style={styles.successText}>
          Our team will review your listings and get back to you within 24-48 hours. We may reach out if any additional
          information is needed.
        </Text>
        <Button title="Go to Profile" onPress={() => router.dismissTo("/profile")} style={{ alignSelf: "stretch", marginTop: 24 }} />
      </SafeAreaView>
    );
  }
  if (loading || loadError) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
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

  const lookUp = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchAddress(query.trim());
      setMatches(found);
      if (!found.length) setSearchError("No matches. Check the address and try again.");
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : "Address lookup failed.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          <Text style={styles.stepCount} numberOfLines={1}>
            {isEdit ? "Edit building · " : ""}Step {step} of 3 · {STEP_TITLES[step - 1]}
          </Text>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(step / 3) * 100}%` }]} />
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Message messages={stepError} />

          {step === 1 ? (
            <>
              <Text style={styles.title}>List Multiple Units</Text>
              <Text style={styles.subtitle}>Enter the building once, then add a card for each unit.</Text>
              <View style={styles.card}>
                <FieldLabel label="Building name" required />
                <Field value={buildingName} onChangeText={setBuildingName} placeholder="e.g. The Mission Residences" containerStyle={styles.noGap} />
                <View style={styles.gap}>
                  <FieldLabel label="Address" required />
                  <View style={styles.row}>
                    <Field
                      value={query}
                      onChangeText={(v) => {
                        setQuery(v);
                        setPlace(null);
                      }}
                      placeholder="Start typing an address..."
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
                            setPlace(m);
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
                  {place ? (
                    <Text style={[styles.hint, { color: colors.success }]}>
                      <Ionicons name="checkmark-circle" size={12} /> {place.city}, {place.state} {place.zipCode}
                    </Text>
                  ) : (
                    <Text style={styles.hint}>Tap Find and pick your address.</Text>
                  )}
                  {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}
                </View>
                <View style={styles.gap}>
                  <FieldLabel label="Nearby Universities" required />
                  <UniversityDistances
                    universities={universities}
                    distances={distances}
                    onChange={(u, d) => {
                      setUniversities(u);
                      setDistances(d);
                      setNearby((prev) => prev.filter((p) => u.some((x) => getProximityByUniversity(x).includes(p))));
                    }}
                  />
                </View>
                <View style={styles.gap}>
                  <FieldLabel label="In Close Proximity to" optional />
                  {allNearby.length ? (
                    <ChipGroup options={allNearby} value={nearby} onChange={(v: string[]) => setNearby(v)} multiple />
                  ) : (
                    <Text style={styles.emptyNote}>Select a university above to see nearby landmarks</Text>
                  )}
                </View>
              </View>
            </>
          ) : null}

          {step === 2 ? (
            <SharedStep
              shared={shared}
              setShared={setShared}
              token={token}
              isEdit={isEdit}
              buildingLabel={isEdit ? `${buildingName} · ${place?.address ?? ""}` : undefined}
            />
          ) : null}

          {step === 3 ? (
            <>
              <Text style={styles.title}>Units</Text>
              <Text style={styles.subtitle}>
                Each unit uses the shared details. Change what&apos;s different for each one.
              </Text>
              {units.map((u, i) => (
                <UnitCard
                  key={u.id}
                  index={i}
                  row={u}
                  shared={shared}
                  token={token}
                  onChange={(p) => updateUnit(u.id, p)}
                  onToggle={() => setUnits((prev) => prev.map((x) => (x.id === u.id ? { ...x, open: !x.open } : x)))}
                  onRemove={() => removeUnit(u)}
                  onDuplicate={() =>
                    setUnits((prev) => {
                      const at = prev.findIndex((x) => x.id === u.id);
                      const copy: UnitRow = { ...u, id: newRowId(), existingId: undefined, dirty: true, open: true, apartmentNumber: "", errors: {} };
                      return [...prev.slice(0, at + 1), copy, ...prev.slice(at + 1)];
                    })
                  }
                />
              ))}
              <Button
                title="Add unit"
                variant="secondary"
                onPress={() => setUnits((prev) => [...prev.map((x) => ({ ...x, open: false })), newRow(shared)])}
              />
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {step > (isEdit ? 2 : 1) ? (
            <Pressable onPress={() => goTo((step - 1) as 1 | 2)} hitSlop={8}>
              <Text style={styles.backText}>Previous Step</Text>
            </Pressable>
          ) : null}
          {step < 3 ? (
            <Button title="Save & Continue" onPress={next} style={{ flex: 1 }} />
          ) : (
            <Button
              title={isEdit ? "Save changes" : `Submit ${units.length} unit${units.length === 1 ? "" : "s"}`}
              onPress={submit}
              loading={submitting}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---- Step 2: shared details -----------------------------------------------------

function SharedStep({
  shared: s,
  setShared,
  token,
  isEdit,
  buildingLabel,
}: {
  shared: Shared;
  setShared: (p: Partial<Shared>) => void;
  token: string | null;
  isEdit: boolean;
  buildingLabel?: string;
}) {
  const toggleUnitAmenity = (a: string) => {
    const next = toggleWithExclusivity(s.unitAmenities, a);
    const keep = s.parkingDetails.filter((p) => next.includes(p.amenity));
    const added = next.filter((x) => PARKING_AMENITIES.includes(x) && !keep.some((p) => p.amenity === x));
    setShared({ unitAmenities: next, parkingDetails: [...keep, ...added.map((x) => ({ amenity: x, pricing: "included" as const }))] });
  };
  const setParking = (amenity: string, pricing: "included" | "additional", fee?: number) =>
    setShared({ parkingDetails: [...s.parkingDetails.filter((p) => p.amenity !== amenity), { amenity, pricing, additionalFee: fee }] });

  return (
    <>
      <Text style={styles.title}>Shared Details</Text>
      <Text style={styles.subtitle}>These apply to every unit unless you change a unit on the next step.</Text>
      {buildingLabel ? (
        <View style={[styles.card, styles.row, { alignItems: "center" }]}>
          <Ionicons name="business-outline" size={20} color={colors.primary} />
          <Text style={[styles.body, { flex: 1 }]}>{buildingLabel}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Description</Text>
        <TextInput
          style={styles.textarea}
          multiline
          maxLength={3000}
          value={s.description}
          onChangeText={(v) => setShared({ description: v })}
          placeholder="Describe the building and its units..."
          placeholderTextColor={colors.placeholder}
          textAlignVertical="top"
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Lease Length</Text>
        <FieldLabel label="Lease Start Date" required />
        <DateField value={s.leaseStart} minimumDate={isEdit ? undefined : new Date()} onChange={(v) => setShared({ leaseStart: v })} />
        <View style={styles.gap}>
          <FieldLabel label="How long is the lease?" required />
          <Radio label="Specific end date" checked={!s.leaseLengthOptions.length} onPress={() => setShared({ leaseLengthOptions: [] })} />
          {!s.leaseLengthOptions.length ? (
            <View style={{ paddingLeft: 30, marginBottom: 6 }}>
              <DateField
                value={s.leaseEnd}
                onChange={(v) => setShared({ leaseEnd: v })}
                minimumDate={s.leaseStart ? new Date(s.leaseStart) : new Date()}
              />
            </View>
          ) : null}
          {LEASE_LENGTH_OPTIONS.map((o) => (
            <Radio key={o.value} label={o.label} checked={s.leaseLengthOptions[0] === o.value} onPress={() => setShared({ leaseLengthOptions: [o.value] })} />
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Defaults for new units</Text>
        <FieldLabel label="Apartment Type" />
        <Select value={s.defType} options={BEDROOM_TYPES} onChange={(v) => setShared({ defType: v as UnitType })} />
        <View style={[styles.row, styles.gap]}>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Rent ($)" />
            <Field
              value={s.defRent}
              onChangeText={(v) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) && setShared({ defRent: v })}
              keyboardType="decimal-pad"
              containerStyle={styles.noGap}
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Size (sqft)" />
            <Field
              value={s.defSqft}
              onChangeText={(v) => (v === "" || /^\d+$/.test(v)) && setShared({ defSqft: v })}
              keyboardType="number-pad"
              containerStyle={styles.noGap}
            />
          </View>
        </View>
        <View style={styles.gap}>
          <FieldLabel label="Bathrooms" />
          <ChipGroup
            options={range(1, 5).map((n) => ({ value: String(n), label: String(n) }))}
            value={String(s.defBathrooms)}
            onChange={(v: string) => v && setShared({ defBathrooms: parseInt(v, 10) })}
          />
        </View>
        <View style={styles.gap}>
          <ToggleRow title="One-time price" description="Off = monthly rent" value={s.defFixed} onChange={(v) => setShared({ defFixed: v })} />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Preferences & Policies</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Smoking" />
            <Select value={s.smokingPolicy} options={[...SMOKING_POLICY_OPTIONS]} onChange={(v) => setShared({ smokingPolicy: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Alcohol" />
            <Select value={s.alcoholPolicy} options={[...ALCOHOL_POLICY_OPTIONS]} onChange={(v) => setShared({ alcoholPolicy: v })} />
          </View>
        </View>
        <View style={[styles.row, styles.gap]}>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Pets" />
            <Select value={s.petsPolicy} options={[...PETS_POLICY_OPTIONS]} onChange={(v) => setShared({ petsPolicy: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel label="Tenant Gender" />
            <Select value={s.tenantGenderPref} options={[...GENDER_PREFERENCE_OPTIONS]} onChange={(v) => setShared({ tenantGenderPref: v })} />
          </View>
        </View>
        <View style={styles.gap}>
          <FieldLabel label="Restrict to specific universities" optional />
          <UniversityChips value={s.restrictedUniversities} onChange={(v) => setShared({ restrictedUniversities: v })} />
        </View>
        <View style={styles.gap}>
          <ToggleRow title="Rent to graduate students only" value={s.graduateOnly} onChange={(v) => setShared({ graduateOnly: v })} />
          <ToggleRow title="Rent to staff only" value={s.staffOnly} onChange={(v) => setShared({ staffOnly: v })} />
          <ToggleRow title="Rent to faculty only" value={s.facultyOnly} onChange={(v) => setShared({ facultyOnly: v })} />
          <ToggleRow title="Student Housing" value={s.isStudentHousing} onChange={(v) => setShared({ isStudentHousing: v })} />
          <ToggleRow title="Bills Included" value={s.billsIncluded} onChange={(v) => setShared({ billsIncluded: v })} />
        </View>
        <View style={styles.gap}>
          <FieldLabel label="Recently Renovated" />
          <ChipGroup
            options={[
              { value: "na", label: "N/A" },
              { value: "no", label: "No" },
              { value: "yes", label: "Yes" },
            ]}
            value={s.renovated === null ? "na" : s.renovated ? "yes" : "no"}
            onChange={(v: string) => v && setShared({ renovated: v === "na" ? null : v === "yes" })}
          />
        </View>
        <View style={styles.gap}>
          <FieldLabel label="Dietary Preferences" optional />
          <ChipGroup options={DIETARY_OPTIONS} value={s.dietaryRestrictions} onChange={(v: string[]) => setShared({ dietaryRestrictions: v })} multiple />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Building Amenities</Text>
        <Text style={[styles.hint, { marginBottom: 8 }]}>Shared by every unit (gym, elevator, concierge…).</Text>
        <AmenityChips
          list={BUILDING_AMENITIES}
          selected={s.buildingAmenities}
          onToggle={(a) =>
            setShared({ buildingAmenities: s.buildingAmenities.includes(a) ? s.buildingAmenities.filter((x) => x !== a) : [...s.buildingAmenities, a] })
          }
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Unit Amenities</Text>
        <Text style={[styles.hint, { marginBottom: 8 }]}>Default for every unit. You can change them per unit.</Text>
        {RADIO_GROUPS.map((rg) => (
          <View key={rg.key} style={{ marginBottom: 12 }}>
            <FieldLabel label={rg.label} />
            <ChipGroup options={rg.options} value={rg.options.find((o) => s.unitAmenities.includes(o)) ?? ""} onChange={(v: string) => v && toggleUnitAmenity(v)} />
          </View>
        ))}
        <View style={{ marginBottom: 12 }}>
          <FieldLabel label="Outdoor Spaces" optional />
          <AmenityChips list={OUTDOOR_SPACES} selected={s.unitAmenities} onToggle={toggleUnitAmenity} />
        </View>
        {UNIT_CATEGORIES.map((cat) => (
          <View key={cat.key} style={{ marginBottom: 12 }}>
            <FieldLabel label={cat.label} optional />
            <AmenityChips list={cat.amenities} selected={s.unitAmenities} onToggle={toggleUnitAmenity} />
            {cat.key === "parking"
              ? PARKING_AMENITIES.filter((a) => s.unitAmenities.includes(a)).map((a) => {
                  const d = s.parkingDetails.find((p) => p.amenity === a);
                  return (
                    <View key={a} style={styles.parkingBox}>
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
                })
              : null}
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Shared Photos & Video</Text>
        <Text style={[styles.hint, { marginBottom: 8 }]}>
          Used by every unit that doesn&apos;t have its own photos. Each unit needs at least 3.
        </Text>
        <MediaPicker images={s.images} video={s.video} token={token} onImages={(images) => setShared({ images })} onVideo={(video) => setShared({ video })} />
      </View>
    </>
  );
}

// ---- Step 3: one card per unit ----------------------------------------------------

function UnitCard({
  index,
  row: u,
  shared,
  token,
  onChange,
  onToggle,
  onRemove,
  onDuplicate,
}: {
  index: number;
  row: UnitRow;
  shared: Shared;
  token: string | null;
  onChange: (p: Partial<UnitRow>) => void;
  onToggle: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
}) {
  const room = isShared(u.bedroomType);
  const hasErrors = Object.keys(u.errors).length > 0;
  const label = BEDROOM_TYPES.find((b) => b.value === u.bedroomType)?.label;
  const unitAmenities = u.amenities ?? shared.unitAmenities;

  return (
    <View style={[styles.card, hasErrors && { borderColor: colors.error }]}>
      <Pressable onPress={onToggle} style={styles.unitHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.unitTitle}>{u.apartmentNumber ? `Unit ${u.apartmentNumber}` : `Unit ${index + 1}`}</Text>
          <Text style={styles.hint}>
            {label}
            {u.monthlyRent ? ` · ${money(u.monthlyRent)}${u.isFixedPrice ? "" : "/mo"}` : ""}
            {u.squareFootage ? ` · ${u.squareFootage} sqft` : ""}
            {u.existingId ? (u.dirty ? " · edited" : "") : " · new"}
          </Text>
        </View>
        {hasErrors ? <Ionicons name="alert-circle" size={20} color={colors.error} /> : null}
        <Ionicons name={u.open ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
      </Pressable>

      {u.open ? (
        <View style={{ marginTop: 12 }}>
          <FieldLabel label="Apartment / Unit Number" required />
          <Field value={u.apartmentNumber} onChangeText={(v) => onChange({ apartmentNumber: v })} placeholder="e.g. 4B" containerStyle={styles.noGap} />
          <FieldError message={u.errors.apartmentNumber} />

          <View style={styles.gap}>
            <FieldLabel label="Apartment Type" />
            <Select
              value={u.bedroomType}
              options={BEDROOM_TYPES}
              onChange={(v) => onChange({ bedroomType: v as UnitType, ...(isShared(v as UnitType) ? {} : { roommateEnabled: false }) })}
            />
          </View>

          <View style={[styles.row, styles.gap]}>
            <View style={{ flex: 1 }}>
              <FieldLabel label={u.isFixedPrice ? "Price ($)" : "Monthly Rent ($)"} required />
              <Field
                value={u.monthlyRent}
                onChangeText={(v) => (v === "" || /^[0-9]*\.?[0-9]*$/.test(v)) && onChange({ monthlyRent: v })}
                keyboardType="decimal-pad"
                containerStyle={styles.noGap}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel label="Size (sqft)" required />
              <Field
                value={u.squareFootage}
                onChangeText={(v) => (v === "" || /^\d+$/.test(v)) && onChange({ squareFootage: v })}
                keyboardType="number-pad"
                containerStyle={styles.noGap}
              />
            </View>
          </View>
          <FieldError message={u.errors.monthlyRent || u.errors.squareFootage} />
          <ToggleRow title="One-time price" value={u.isFixedPrice} onChange={(v) => onChange({ isFixedPrice: v })} />

          <View style={styles.gap}>
            <FieldLabel label="Bathrooms" />
            <ChipGroup
              options={range(1, 5).map((n) => ({ value: String(n), label: String(n) }))}
              value={String(u.bathrooms)}
              onChange={(v: string) => v && onChange({ bathrooms: parseInt(v, 10) })}
            />
          </View>

          <View style={styles.gap}>
            {!room ? (
              <ToggleRow
                title="Roommates (Optional)"
                description="Track roommate availability for this unit"
                value={u.roommateEnabled}
                onChange={(v) => onChange({ roommateEnabled: v })}
              />
            ) : null}
            {room || u.roommateEnabled ? (
              <View style={[styles.row, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <FieldLabel label={room ? "Room Occupancy" : "Total Capacity"} />
                  <Select
                    value={String(u.maxOccupancy)}
                    options={range(1, 8).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "person" : "people"}` }))}
                    onChange={(v) => {
                      const cap = parseInt(v, 10);
                      onChange({ maxOccupancy: cap, roommates: Math.min(u.roommates, cap) });
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldLabel label={room ? "Already in Room" : "Current Roommates"} />
                  <Select
                    value={String(u.roommates)}
                    options={range(0, u.maxOccupancy).map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "person" : "people"}` }))}
                    onChange={(v) => onChange({ roommates: parseInt(v, 10) })}
                  />
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.gap}>
            <ToggleRow
              title="Own amenities for this unit"
              description="Off = use the shared unit amenities"
              value={u.amenities !== null}
              onChange={(v) => onChange({ amenities: v ? [...shared.unitAmenities] : null })}
            />
            {u.amenities !== null ? (
              <View style={{ marginTop: 8 }}>
                {RADIO_GROUPS.map((rg) => (
                  <View key={rg.key} style={{ marginBottom: 10 }}>
                    <FieldLabel label={rg.label} />
                    <ChipGroup
                      options={rg.options}
                      value={rg.options.find((o) => unitAmenities.includes(o)) ?? ""}
                      onChange={(v: string) => v && onChange({ amenities: toggleWithExclusivity(unitAmenities, v) })}
                    />
                  </View>
                ))}
                <AmenityChips
                  list={UNIT_CATEGORIES.flatMap((c) => c.amenities).concat(OUTDOOR_SPACES)}
                  selected={unitAmenities}
                  onToggle={(a) => onChange({ amenities: toggleWithExclusivity(unitAmenities, a) })}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.gap}>
            <ToggleRow
              title="Own photos for this unit"
              description={`Off = use the ${shared.images.length} shared photos`}
              value={u.customImages.length > 0 || u.customVideo !== null}
              onChange={(v) => !v && onChange({ customImages: [], customVideo: null })}
            />
            <MediaPicker
              images={u.customImages}
              video={u.customVideo}
              token={token}
              compact
              onImages={(customImages) => onChange({ customImages })}
              onVideo={(customVideo) => onChange({ customVideo })}
            />
            <FieldError message={u.errors.images} />
          </View>

          <View style={[styles.row, { marginTop: 16, justifyContent: "space-between" }]}>
            <Pressable onPress={onDuplicate} style={styles.linkBtn}>
              <Ionicons name="copy-outline" size={16} color={colors.primary} />
              <Text style={styles.linkText}>Duplicate</Text>
            </Pressable>
            <Pressable onPress={onRemove} style={styles.linkBtn}>
              <Ionicons name={u.existingId ? "eye-off-outline" : "trash-outline"} size={16} color={colors.error} />
              <Text style={[styles.linkText, { color: colors.error }]}>{u.existingId ? "Unlist" : "Remove"}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Photo grid + optional video; uploads go to the temp lease folders. */
function MediaPicker({
  images,
  video,
  token,
  compact,
  onImages,
  onVideo,
}: {
  images: Photo[];
  video: Photo | null;
  token: string | null;
  compact?: boolean;
  onImages: (p: Photo[]) => void;
  onVideo: (v: Photo | null) => void;
}) {
  const [uploading, setUploading] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const latest = useRef(images);
  latest.current = images;

  const ask = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) Alert.alert("Photos access needed", "Allow UniSova to access your photos in Settings.");
    return perm.granted;
  };

  const addImages = async () => {
    if (!token || !(await ask())) return;
    const room = MAX_IMAGES - images.length - uploading;
    if (room <= 0) return Alert.alert("Image Limit Reached", `Maximum ${MAX_IMAGES} images allowed.`);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: room, quality: 0.8 });
    if (res.canceled || !res.assets?.length) return;
    const picked = res.assets.slice(0, room);
    setUploading((n) => n + picked.length);
    let failed = 0;
    for (const a of picked) {
      try {
        const p = await uploadImageWithId({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }, "temp_lease_image", token);
        onImages([...latest.current, p]);
        latest.current = [...latest.current, p];
      } catch {
        failed++;
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (failed) Alert.alert("Upload Failed", `Failed to upload ${failed} image${failed > 1 ? "s" : ""}.`);
  };

  const addVideo = async () => {
    if (!token || !(await ask())) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if ((a.fileSize ?? 0) > 500 * 1024 * 1024) return Alert.alert("File Too Large", "Video must be under 500MB");
    setUploadingVideo(true);
    try {
      onVideo(await uploadImageWithId({ uri: a.uri, mimeType: a.mimeType ?? "video/mp4", fileName: a.fileName ?? "walkthrough.mp4" }, "temp_lease_video", token));
    } catch {
      Alert.alert("Upload Failed", "Failed to upload video. Please try again.");
    } finally {
      setUploadingVideo(false);
    }
  };

  const size = compact ? 72 : 92;
  return (
    <View style={{ marginTop: 8 }}>
      <View style={styles.photoGrid}>
        {images.map((p, i) => (
          <View key={p.url} style={[styles.photoTile, { width: size, height: size }]}>
            <Image source={{ uri: sizedImage(p.url, 120) ?? p.url }} style={{ width: "100%", height: "100%" }} />
            {i === 0 ? (
              <View style={styles.coverTag}>
                <Text style={styles.coverText}>Cover</Text>
              </View>
            ) : null}
            <Pressable onPress={() => onImages(images.filter((_, j) => j !== i))} style={styles.removePhoto} hitSlop={6} accessibilityLabel="Remove photo">
              <Ionicons name="close" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        ))}
        {Array.from({ length: uploading }).map((_, i) => (
          <View key={`u${i}`} style={[styles.photoTile, styles.addTile, { width: size, height: size }]}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ))}
        <Pressable onPress={addImages} style={[styles.photoTile, styles.addTile, { width: size, height: size }]} accessibilityLabel="Add photos">
          <Ionicons name="images-outline" size={22} color={colors.muted} />
          <Text style={styles.addText}>Photos</Text>
        </Pressable>
        {video ? (
          <Pressable onPress={() => onVideo(null)} style={[styles.photoTile, styles.videoTile, { width: size, height: size }]} accessibilityLabel="Remove video">
            <Ionicons name="videocam" size={22} color="#FFFFFF" />
            <Text style={[styles.addText, { color: "#FFFFFF" }]}>Remove</Text>
          </Pressable>
        ) : (
          <Pressable onPress={addVideo} disabled={uploadingVideo} style={[styles.photoTile, styles.addTile, { width: size, height: size }]} accessibilityLabel="Add video">
            {uploadingVideo ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="videocam-outline" size={22} color={colors.muted} />}
            <Text style={styles.addText}>Video</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 },
  stepCount: { fontSize: 13, fontWeight: "600", color: colors.muted, flex: 1, marginRight: 12 },
  progressTrack: { height: 4, backgroundColor: colors.divider, marginHorizontal: 16, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: colors.primary, borderRadius: 2 },
  scroll: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 24, fontWeight: "700", color: colors.text, textAlign: "center", marginTop: 8 },
  subtitle: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 6, marginBottom: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
  cardTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 12 },
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  gap: { marginTop: 16 },
  noGap: { marginBottom: 0 },
  row: { flexDirection: "row", gap: 10 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  errorText: { fontSize: 12, color: colors.error, marginTop: 4 },
  emptyNote: { fontSize: 13, color: colors.muted, fontStyle: "italic", padding: 12, backgroundColor: colors.background, borderRadius: radius.md },
  textarea: { minHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 12, fontSize: 15, color: colors.text },
  matches: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, marginTop: 8, overflow: "hidden" },
  match: { flexDirection: "row", gap: 8, padding: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  matchText: { flex: 1, fontSize: 13, color: colors.text },
  parkingBox: { marginTop: 8, padding: 10, borderRadius: radius.md, backgroundColor: colors.background },
  parkingName: { fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 6 },
  unitHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  unitTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  linkText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photoTile: { borderRadius: radius.md, overflow: "hidden" },
  addTile: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  videoTile: { backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  addText: { fontSize: 11, color: colors.muted, marginTop: 2 },
  coverTag: { position: "absolute", left: 4, bottom: 4, backgroundColor: "rgba(1,12,43,0.7)", borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  coverText: { color: "#FFFFFF", fontSize: 9, fontWeight: "700" },
  removePhoto: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(1,12,43,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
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
  successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  successTitle: { fontSize: 22, fontWeight: "700", color: colors.text, textAlign: "center" },
  successText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 10, lineHeight: 20 },
});
