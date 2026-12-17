import { apiRequest } from "./client";
import { normalisePagination, type Paged } from "./query";

// GET /api/user with the roommate filters. Needs a signed-in, verified caller.

export type UserRole = "landlord" | "tenant" | "both" | "none";

export interface UserListItem {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  university?: string;
  universityAffiliation?: "STUDENT" | "STAFF" | "FACULTY" | null;
  position?: string | null;
  department?: string | null;
  hobbies: string[];
  lifestyle: string[];
  languages: string[];
  role: UserRole;
  isLookingForRoommate: boolean;
  vacantPropertiesCount: number;
  occupiedPropertiesCount: number;
  availableFrom?: string | null;
}

export type RoommateFilters = {
  university?: string;
  city?: string;
  search?: string;
  school?: string;
  degree?: string;
  proximity?: string[];
  neighborhood?: string[];
  hobbies?: string[];
  languages?: string[];
  sleepSchedule?: string;
  workStudyStyle?: string;
  cleanlinessLevel?: string;
  socialLevel?: string;
  guestsFrequency?: string;
  partiesPreference?: string;
  smokingPreference?: string;
  alcoholPreference?: string;
  petsPreference?: string;
  roommateGenderPreference?: string;
  dietaryPreferences?: string[];
  programLevel?: string;
  internationalStatus?: string;
  page?: number;
  limit?: number;
};

type UsersResponse = {
  users: UserListItem[];
  pagination?: { total: number; page: number; limit: number; totalPages: number; hasNext: boolean };
};

export async function getRoommates(f: RoommateFilters, token?: string | null): Promise<Paged<UserListItem>> {
  const q: string[] = [];
  const add = (k: string, v: string | number | undefined) => {
    if (v === undefined || v === "") return;
    q.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  };
  const list = (k: string, v?: string[]) => {
    if (v && v.length > 0) add(k, v.join(","));
  };
  add("university", f.university);
  add("city", f.city);
  add("search", f.search);
  add("school", f.school);
  add("degree", f.degree);
  list("proximity", f.proximity);
  list("neighborhood", f.neighborhood);
  list("hobbies", f.hobbies);
  list("languages", f.languages);
  add("sleepSchedule", f.sleepSchedule);
  add("workStudyStyle", f.workStudyStyle);
  add("cleanlinessLevel", f.cleanlinessLevel);
  add("socialLevel", f.socialLevel);
  add("guestsFrequency", f.guestsFrequency);
  add("partiesPreference", f.partiesPreference);
  add("smokingPreference", f.smokingPreference);
  add("alcoholPreference", f.alcoholPreference);
  add("petsPreference", f.petsPreference);
  add("roommateGenderPreference", f.roommateGenderPreference);
  // Each dietary preference is sent as its own parameter.
  for (const d of f.dietaryPreferences ?? []) add("dietaryPreferences", d);
  add("programLevel", f.programLevel);
  add("internationalStatus", f.internationalStatus);
  const page = f.page ?? 1;
  const limit = f.limit ?? 20;
  add("page", page);
  add("limit", limit);

  const res = await apiRequest<{ data?: UsersResponse } & Partial<UsersResponse>>(
    `/api/user${q.length ? `?${q.join("&")}` : ""}`,
    { token }
  );
  const body: UsersResponse = (res.data ?? (res as UsersResponse)) || { users: [] };
  // Only people still looking for a place (role "none"); landlords and
  // current tenants are left out.
  const users = (body.users ?? []).filter((u) => u.role === "none");
  return { data: users, pagination: normalisePagination(body.pagination, page, limit) };
}

/** Card lines: university or role, then a short description. */
export function roommateLines(u: UserListItem): { universityLine: string | null; flavorLine: string | null } {
  const isStaffOrFaculty = u.universityAffiliation === "STAFF" || u.universityAffiliation === "FACULTY";
  let universityLine: string | null = null;
  if (isStaffOrFaculty) {
    const parts = [u.position, u.department, u.university].filter((v): v is string => !!v && v.trim().length > 0);
    universityLine = parts.length > 0 ? parts.join(" · ") : null;
  } else if (u.university) {
    universityLine = u.university;
  }
  let flavorLine: string | null = null;
  if (u.isLookingForRoommate) {
    flavorLine = "Looking for roommates to share their current place";
  } else if (u.role === "landlord" && u.vacantPropertiesCount > 0) {
    flavorLine = `Has ${u.vacantPropertiesCount} propert${u.vacantPropertiesCount > 1 ? "ies" : "y"} available for rent`;
  } else if (u.hobbies?.length > 0) {
    flavorLine = `Interested in ${u.hobbies.slice(0, 3).join(", ")}`;
  }
  return { universityLine, flavorLine };
}
