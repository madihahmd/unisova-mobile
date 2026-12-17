import { apiRequest } from "./client";
import { normalisePagination, toQuery, type Paged } from "./query";
import type { Pagination } from "./services";

// Money columns can arrive as numbers or decimal strings.

export type Money = number | string | null | undefined;

export interface PersonSummary {
  id: string;
  firstName: string;
  lastName?: string;
}

export interface UniversityDistanceEntry {
  miles?: number;
  walkMinutes?: number;
  mode?: "walk" | "commute";
  minutes?: number;
}

export interface Lease {
  id: string;
  userId?: string;
  title: string;
  description: string;
  propertyType: string;
  bedroomType: string;
  bedrooms: number;
  bathrooms: number;
  address: string;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  monthlyRent: Money;
  // When true, monthlyRent is a one-time price (no "/mo").
  isFixedPrice?: boolean;
  securityDeposit?: Money;
  utilitiesIncluded?: boolean;
  billsIncluded?: boolean;
  leaseStartDate?: string | null;
  leaseEndDate?: string | null;
  availableFrom?: string | null;
  minLeaseTerm?: number | null;
  images: string[];
  status: string;
  createdAt: string;
  amenities?: string[];
  furnished?: boolean;
  squareFootage?: string | null;
  universities?: string[];
  university?: string | null;
  universityDistances?: Record<string, UniversityDistanceEntry | number> | null;
  nearbyPlaces?: { name: string; type?: string; distance?: number }[];
  leaseLengthOptions?: string[];
  smokingPolicy?: string | null;
  alcoholPolicy?: string | null;
  petsPolicy?: string | null;
  tenantGenderPref?: string | null;
  graduateOnly?: boolean;
  isSublet?: boolean;
  subletRent?: Money;
  isAvailable?: boolean;
  /** For the signed-in viewer: true once they have an active application. */
  hasApplied?: boolean;
  /** Set when this unit belongs to a building with other listed units. */
  buildingGroupId?: string | null;
  applicationStatus?: string | null;
  unavailableReason?: string | null;
  // Only sent to signed-in viewers.
  user?: PersonSummary;
  landlord?: PersonSummary;
  views?: number;
  apartmentNumber?: string | null;
  approvedTenants?: { id: string; applicationId?: string; fullName: string; email?: string }[];
  parentLease?: { id: string; title: string; landlord?: PersonSummary } | null;
  reviewCount?: number;
  averageRating?: number;
}

export interface RoommateListing extends Lease {
  roommateDescription?: string | null;
  preferredGender?: string | null;
  moveInDate?: string | null;
  currentTenants?: number;
  availableSpots?: number;
}

export type LeaseSort = "newest" | "price_asc" | "price_desc" | "availableSoon";

export type LeaseFilters = {
  university?: string; // campus short name, e.g. "MIT"
  sortBy?: LeaseSort;
  furnished?: boolean;
  minPrice?: number;
  maxPrice?: number;
  bedroomType?: string;
  amenities?: string[];
  proximity?: string[];
  neighborhood?: string;
  roommates?: number;
  renovated?: boolean;
  rating?: number;
  billsIncluded?: boolean;
  utilitiesIncluded?: boolean;
  leaseLengthOptions?: string[];
  smokingPolicy?: string;
  alcoholPolicy?: string;
  petsPolicy?: string;
  tenantGenderPref?: string;
  dietaryRestrictions?: string[];
  availableFrom?: string;
  page?: number;
  limit?: number;
};

// Lists are joined with commas, except leaseLengthOptions and
// dietaryRestrictions, which repeat the parameter.
function leaseQuery(f: LeaseFilters, page: number, limit: number): string {
  const b = (v?: boolean) => (v === undefined ? undefined : String(v));
  const base = toQuery({
    university: f.university,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    bedroomType: f.bedroomType,
    furnished: b(f.furnished),
    amenities: f.amenities?.length ? f.amenities.join(",") : undefined,
    proximity: f.proximity?.length ? f.proximity.join(",") : undefined,
    neighborhood: f.neighborhood,
    roommates: f.roommates,
    renovated: b(f.renovated),
    rating: f.rating,
    billsIncluded: b(f.billsIncluded),
    utilitiesIncluded: b(f.utilitiesIncluded),
    smokingPolicy: f.smokingPolicy,
    alcoholPolicy: f.alcoholPolicy,
    petsPolicy: f.petsPolicy,
    tenantGenderPref: f.tenantGenderPref,
    availableFrom: f.availableFrom,
    sortBy: f.sortBy,
    page,
    limit,
  });
  const repeat = [
    ...(f.leaseLengthOptions ?? []).map((v) => `leaseLengthOptions=${encodeURIComponent(v)}`),
    ...(f.dietaryRestrictions ?? []).map((v) => `dietaryRestrictions=${encodeURIComponent(v)}`),
  ];
  if (!repeat.length) return base;
  return base ? `${base}&${repeat.join("&")}` : `?${repeat.join("&")}`;
}

type LeasePageResponse<T> = { data?: { leases?: T[]; pagination?: Partial<Pagination> } };

async function fetchLeasePage<T>(
  path: string,
  filters: LeaseFilters,
  token?: string | null
): Promise<Paged<T>> {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const res = await apiRequest<LeasePageResponse<T>>(
    `${path}${leaseQuery(filters, page, limit)}`,
    // The token matters: campus-only listings are returned only to students
    // from that campus.
    { token }
  );
  return {
    data: res.data?.leases ?? [],
    pagination: normalisePagination(res.data?.pagination, page, limit),
  };
}

/** GET /api/lease */
export function getLeases(filters: LeaseFilters, token?: string | null) {
  return fetchLeasePage<Lease>("/api/lease", filters, token);
}

/** GET /api/lease/roommates — places whose tenants want a roommate. */
export function getRoommateListings(filters: LeaseFilters, token?: string | null) {
  return fetchLeasePage<RoommateListing>("/api/lease/roommates", filters, token);
}

/** GET /api/lease/:id/public — detail for both housing and roommate listings. */
export async function getLeaseById(id: string, token?: string | null): Promise<RoommateListing> {
  const res = await apiRequest<{ data: RoommateListing }>(
    `/api/lease/${encodeURIComponent(id)}/public`,
    { token }
  );
  return res.data;
}
