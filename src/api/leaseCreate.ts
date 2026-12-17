import { type Application } from "@/api/account";
import { apiRequest } from "@/api/client";
import { type UniversityDistanceEntry } from "@/api/listings";
import { type ParkingDetail } from "@/constants/amenities";

type Envelope<T> = { success?: boolean; data?: T } & Record<string, unknown>;
const unwrap = <T,>(res: Envelope<T> | T): T =>
  res && typeof res === "object" && "data" in (res as object) ? ((res as Envelope<T>).data as T) : (res as T);

export type UniversityDistanceMap = Record<string, UniversityDistanceEntry | number>;

export interface CreateLeaseRequest {
  title: string;
  description: string;
  propertyType: string;
  bedroomType: string;
  bedrooms: number;
  bathrooms: number;
  maxOccupancy: number;
  occupancyMode: "ROOMMATES" | "ROOMS";
  address: string;
  apartmentNumber?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  latitude: number;
  longitude: number;
  universities: string[];
  universityDistances?: UniversityDistanceMap;
  monthlyRent: number;
  isFixedPrice: boolean;
  securityDeposit: number;
  billsIncluded: boolean;
  leaseStartDate: string;
  leaseEndDate: string;
  minLeaseTerm: number;
  availableFrom: string;
  furnished: boolean;
  petFriendly: boolean;
  parkingIncluded: boolean;
  utilitiesIncluded: boolean;
  smokingAllowed: boolean;
  amenities: string[];
  parkingDetails?: ParkingDetail[];
  squareFootage?: string;
  renovated: boolean | null;
  roommates: number;
  leaseLengthOptions?: string[];
  smokingPolicy: string;
  alcoholPolicy: string;
  petsPolicy: string;
  tenantGenderPref: string;
  graduateOnly: boolean;
  staffOnly: boolean;
  facultyOnly: boolean;
  restrictedUniversities?: string[];
  isStudentHousing: boolean;
  dietaryRestrictions?: string[];
  images: string[];
  tempImagePublicIds?: string[];
  /** Optional walkthrough video. */
  videoUrl?: string;
  tempVideoPublicId?: string;
  nearbyPlaces: { type: string; name: string; distance: number }[];
  status: "VACANT";
  isSublet?: boolean;
  subletRent?: number;
}

export async function createLease(data: CreateLeaseRequest, token: string) {
  return unwrap(await apiRequest<Envelope<{ id: string }>>("/api/lease", { method: "POST", body: data, token }));
}

/** My own listing (owner endpoint), including any edit waiting for review. */
export async function getMyLease(id: string, token: string): Promise<Record<string, any>> {
  return unwrap(await apiRequest<Envelope<Record<string, any>>>(`/api/lease/${encodeURIComponent(id)}`, { token }));
}

/** Saves an edit. Live listings stay live; the edit waits for review (pendingSubmittedAt). */
export async function updateLease(id: string, data: Partial<CreateLeaseRequest>, token: string) {
  return unwrap(
    await apiRequest<Envelope<{ id: string; pendingSubmittedAt?: string | null }>>(`/api/lease/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
      token,
    })
  );
}

/** Sublease a UniSova property I'm an approved tenant of (updates that lease). */
export async function subletLease(leaseId: string, data: Partial<CreateLeaseRequest>, token: string) {
  return unwrap(
    await apiRequest<Envelope<{ id: string }>>(`/api/lease/${leaseId}/sublease`, { method: "POST", body: data, token })
  );
}

/** Properties where my application was approved (candidates for subleasing). */
export async function getApprovedTenantProperties(token: string): Promise<Application[]> {
  const res = await apiRequest<Envelope<Application[]>>("/api/applications/my-applications?status=APPROVED", { token });
  return unwrap(res) ?? [];
}

/** Which of these leases already have an active sublease. */
export async function getSubleasedLeaseIds(leaseIds: string[], token: string): Promise<string[]> {
  if (!leaseIds.length) return [];
  const res = await apiRequest<Envelope<string[]>>(
    `/api/lease/subleased?leaseIds=${encodeURIComponent(leaseIds.join(","))}`,
    { token }
  );
  return unwrap(res) ?? [];
}

// ---- Lease length -----------------------------------------------------------

export function leaseEndDaysFor(category: string): number {
  switch (category) {
    case "LESS_THAN_6":
      return 180;
    case "MORE_THAN_1_YEAR":
      return 730;
    default:
      return 365;
  }
}

export function addDaysIso(startIso: string, days: number): string {
  if (!startIso) return "";
  const d = new Date(startIso);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

// ---- Address lookup ----------------------------------------------------------

export type AddressMatch = {
  label: string;
  /** Full one-line address, saved on create. */
  address: string;
  /** Street line only, saved on edit. */
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  lat: number;
  lng: number;
};

const US_STATES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
  Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL",
  Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
  Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT",
  Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
  "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA",
  "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
  Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
};

/**
 * Looks the address up on OpenStreetMap (free, one request per tap) to get
 * the city, state, ZIP and map position. The app has no Google Places key.
 */
export async function searchAddress(query: string): Promise<AddressMatch[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=us&limit=5&q=" +
    encodeURIComponent(query);
  const res = await fetch(url, { headers: { "User-Agent": "UniSova-mobile/1.0 (support@unisova.com)" } });
  if (!res.ok) throw new Error("Address lookup failed. Please try again.");
  const rows = (await res.json()) as {
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }[];
  return rows.map((r) => {
    const a = r.address ?? {};
    const street = [a.house_number, a.road].filter(Boolean).join(" ");
    const city = a.city || a.town || a.village || a.suburb || a.county || "";
    const state = US_STATES[a.state ?? ""] ?? a.state ?? "";
    const zipCode = a.postcode ?? "";
    const address = [street || r.display_name.split(",")[0], city, [state, zipCode].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", ");
    return {
      label: r.display_name,
      address,
      street: street || r.display_name.split(",")[0],
      city,
      state,
      zipCode,
      country: "US",
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
    };
  });
}
