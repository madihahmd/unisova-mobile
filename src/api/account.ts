import { apiRequest } from "./client";
import type { Lease, Money } from "./listings";
import type { MarketplaceItem } from "./marketplace";
import type { Service } from "./services";

type Envelope<T> = { success?: boolean; data?: T } & Record<string, unknown>;
const unwrap = <T,>(res: Envelope<T> | T): T =>
  res && typeof res === "object" && "data" in (res as object) ? ((res as Envelope<T>).data as T) : (res as T);

// ---- My listings ------------------------------------------------------------

export async function getMyServices(token: string): Promise<Service[]> {
  const res = await apiRequest<Envelope<Service[]>>("/api/services/me/listings", { token });
  return unwrap(res) ?? [];
}
export const unlistService = (id: string, token: string) =>
  apiRequest(`/api/services/${id}/unlist`, { method: "PATCH", body: {}, token });
export const resubmitService = (id: string, token: string) =>
  apiRequest(`/api/services/${id}/resubmit`, { method: "POST", body: {}, token });
export const deleteService = (id: string, token: string) =>
  apiRequest(`/api/services/${id}`, { method: "DELETE", token });

export async function getMyItems(token: string): Promise<MarketplaceItem[]> {
  const res = await apiRequest<Envelope<{ items: MarketplaceItem[] }>>("/api/marketplace/my-items", { token });
  return unwrap(res)?.items ?? [];
}
export const setItemSold = (id: string, sold: boolean, token: string) =>
  apiRequest(`/api/marketplace/${id}/sold`, { method: "PATCH", body: { sold }, token });
export const unlistItem = (id: string, token: string) =>
  apiRequest(`/api/marketplace/${id}/unlist`, { method: "PATCH", body: {}, token });
export const resubmitItem = (id: string, token: string) =>
  apiRequest(`/api/marketplace/${id}/resubmit`, { method: "POST", body: {}, token });
export const deleteItem = (id: string, token: string) =>
  apiRequest(`/api/marketplace/${id}`, { method: "DELETE", token });

export async function getMyLeases(token: string): Promise<Lease[]> {
  const res = await apiRequest<Envelope<{ leases: Lease[] } | Lease[]>>("/api/lease/my-listings", { token });
  const d = unwrap(res);
  return Array.isArray(d) ? d : d?.leases ?? [];
}
export const unlistLease = (id: string, token: string) =>
  apiRequest(`/api/lease/${id}/unlist`, { method: "PATCH", body: {}, token });
export const resubmitLease = (id: string, token: string) =>
  apiRequest(`/api/lease/${id}/resubmit`, { method: "POST", body: {}, token });

// ---- Housing applications --------------------------------------------------

export type ApplicationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type IDDocumentType = "DRIVERS_LICENSE" | "PASSPORT" | "STATE_ID" | "NATIONAL_ID";
export type AffiliationDocType = "UNIVERSITY_ID" | "ENROLLMENT_LETTER" | "STUDENT_VISA" | "EMPLOYMENT_LETTER";

export interface Application {
  id: string;
  leaseId: string;
  applicantId: string;
  fullName: string;
  email: string;
  phone: string | null;
  city?: string;
  state?: string;
  status: ApplicationStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: string;
  idDocumentType?: IDDocumentType;
  idFrontUrl?: string | null;
  idBackUrl?: string | null;
  affiliationDocType?: AffiliationDocType;
  affiliationDocUrl?: string | null;
  isSubmittingForSelf?: boolean;
  lease: {
    id: string;
    title: string;
    address: string;
    city: string;
    state: string;
    monthlyRent: Money;
    images: string[];
    user: { id: string; firstName: string; lastName: string; email: string };
  };
  roommates?: { id: string; fullName: string; email: string; verificationStatus: string }[];
}

export async function getMyApplications(token: string): Promise<Application[]> {
  const res = await apiRequest<Envelope<Application[]>>("/api/applications/my-applications", { token });
  return unwrap(res) ?? [];
}

/** My application for one listing, or null if I haven't applied. */
export async function getMyApplicationForLease(leaseId: string, token: string): Promise<Application | null> {
  const res = await apiRequest<Envelope<Application | null>>(`/api/applications/lease/${leaseId}/mine`, { token });
  return unwrap(res) ?? null;
}

/** Applications sent to one of my listings (landlord side). */
export async function getLeaseApplications(leaseId: string, token: string): Promise<Application[]> {
  const res = await apiRequest<Envelope<Application[]>>(`/api/applications/lease/${leaseId}`, { token });
  return unwrap(res) ?? [];
}

export const updateApplicationStatus = (
  id: string,
  data: { status: "APPROVED" | "REJECTED" | "UNDER_REVIEW"; rejectionReason?: string; notes?: string },
  token: string
) => apiRequest(`/api/applications/${id}/status`, { method: "PUT", body: data, token });

export type SubmitApplicationRequest = {
  leaseId: string;
  fullName: string;
  email: string;
  idDocumentType: IDDocumentType;
  idFrontUrl?: string;
  idBackUrl?: string;
  affiliationDocType: AffiliationDocType;
  affiliationDocUrl?: string;
  isSubmittingForSelf?: boolean;
  roommates?: { fullName: string; email: string }[];
  agreedToTerms: boolean;
  signatureUrl?: string;
};

export async function submitApplication(data: SubmitApplicationRequest, token: string): Promise<Application> {
  const res = await apiRequest<Envelope<Application>>("/api/applications/submit", { method: "POST", body: data, token });
  return unwrap(res);
}

// ---- Profile -------------------------------------------------------------------

export interface EditableProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string | null;
  gender?: string | null;
  birthDate?: string | null;
  university?: string | null;
  school?: string | null;
  degree?: string | null;
  preferredProximity?: string[];
  preferredNeighborhood?: string[];
  hobbies?: string[];
  cuisines?: string[];
  lifestyle?: string[];
  languages?: string[];
  onboardingType?: string | null;
  universityAffiliation?: string | null;
  verificationStatus?: string | null;
  wantsToBeRoommate?: boolean;
  roommateGenderPreference?: "MALE" | "FEMALE" | "ANY" | null;
  availableFrom?: string | null;
  sleepSchedule?: string | null;
  workStudyStyle?: string | null;
  cleanlinessLevel?: string | null;
  socialLevel?: string | null;
  guestsFrequency?: string | null;
  partiesPreference?: string | null;
  smokingPreference?: string | null;
  alcoholPreference?: string | null;
  petsPreference?: string | null;
  dietaryPreferences?: string[];
  programLevel?: string | null;
  internationalStatus?: string | null;
  position?: string | null;
  department?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  profilePhotoRequired?: boolean;
  phone?: string | null;
  phoneVisible?: boolean;
  description?: string | null;
  profileImages?: string[];
}

export async function getEditableProfile(token: string): Promise<EditableProfile> {
  return unwrap(await apiRequest<Envelope<EditableProfile>>("/api/user/profile", { token }));
}

export async function updateProfile(data: Partial<EditableProfile>, token: string): Promise<EditableProfile> {
  return unwrap(
    await apiRequest<Envelope<EditableProfile>>("/api/user/profile", { method: "PATCH", body: data, token })
  );
}

export interface PublicProfile {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  university?: string;
  school?: string | null;
  degree?: string | null;
  programLevel?: string | null;
  position?: string | null;
  department?: string | null;
  universityAffiliation?: string | null;
  onboardingType?: string | null;
  verified?: boolean;
  memberSince: string;
  gender?: string | null;
  description?: string | null;
  profileImages?: string[];
  hobbies: string[];
  lifestyle: string[];
  cuisines: string[];
  languages: string[];
  sleepSchedule?: string | null;
  workStudyStyle?: string | null;
  cleanlinessLevel?: string | null;
  socialLevel?: string | null;
  guestsFrequency?: string | null;
  partiesPreference?: string | null;
  smokingPreference?: string | null;
  alcoholPreference?: string | null;
  petsPreference?: string | null;
  availableFrom?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  role?: string;
  birthDate?: string | null;
  internationalStatus?: string | null;
  dietaryPreferences?: string[];
  /** Only sent when the owner opted into phone visibility. */
  phone?: string | null;
  vacantProperties?: PublicProperty[];
  currentRental?: PublicProperty;
  marketplaceItems?: { id: string; title: string; price: Money; images: string[]; condition: string; status?: string }[];
}

export interface PublicProperty {
  id: string;
  title: string;
  address: string;
  city: string;
  state?: string;
  monthlyRent: Money;
  isFixedPrice?: boolean;
  bedrooms?: number;
  bathrooms?: number;
  images: string[];
  status?: string;
  maxOccupancy?: number;
  lookingForRoommate?: boolean;
  currentTenants?: number;
  availableSpots?: number;
}

export async function getPublicProfile(userId: string, token?: string | null): Promise<PublicProfile> {
  return unwrap(await apiRequest<Envelope<PublicProfile>>(`/api/user/${encodeURIComponent(userId)}`, { token }));
}

// ---- Status labels ---------------------------------------------------------

export type StatusTone = "green" | "amber" | "red" | "gray" | "blue";

export function applicationStatus(status: ApplicationStatus): { label: string; tone: StatusTone } {
  switch (status) {
    case "SUBMITTED":
    case "UNDER_REVIEW":
      return { label: "Under Review", tone: "amber" };
    case "APPROVED":
      return { label: "Approved", tone: "green" };
    case "REJECTED":
      return { label: "Rejected", tone: "red" };
    case "WITHDRAWN":
      return { label: "Withdrawn", tone: "gray" };
    case "EXPIRED":
      return { label: "Expired", tone: "gray" };
    default:
      return { label: "Draft", tone: "gray" };
  }
}

// ---- Account ---------------------------------------------------------------------

export const changePassword = (currentPassword: string, newPassword: string, token: string) =>
  apiRequest("/auth/change-password", { method: "POST", body: { currentPassword, newPassword }, token });

export const deactivateAccount = (token: string) =>
  apiRequest("/api/user/deactivate", { method: "POST", body: {}, token });
