import { apiRequest } from "./client";

export type ServiceCategory = "TUTORING_COACHING" | "CREATIVE_PROFESSIONAL" | "COMMUNITY_EVERYDAY";
export type PricingType = "HOURLY" | "FIXED" | "BOTH";
export type ServiceType = "OFFER" | "REQUEST";

export interface ServiceUser {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  university?: string | null;
  school?: string | null;
  degree?: string | null;
  universityAffiliation?: "STUDENT" | "STAFF" | "FACULTY" | null;
  position?: string | null;
  department?: string | null;
}

export interface Service {
  id: string;
  userId: string;
  type: ServiceType;
  title: string;
  description: string;
  category: ServiceCategory;
  subcategory?: string | null;
  pricingType: PricingType;
  // Prices are database decimals and arrive as strings, e.g. "30".
  hourlyRate?: number | string | null;
  fixedPrice?: number | string | null;
  budgetMin?: number | string | null;
  budgetMax?: number | string | null;
  neededBy?: string | null;
  availability: string[];
  availabilityNote?: string | null;
  isRemote: boolean;
  isInPerson: boolean;
  location?: string | null;
  portfolioImages: string[];
  portfolioLinks: string[];
  certifications: string[];
  experience?: string | null;
  thumbnailUrl?: string | null;
  universities?: string[];
  university?: string | null;
  city?: string | null;
  status: string;
  featured: boolean;
  views: number;
  publishedAt?: string | null;
  createdAt: string;
  user?: ServiceUser;
  /** Edits to a live service wait here until an admin approves them. */
  pendingChanges?: Partial<Service> | null;
  pendingSubmittedAt?: string | null;
}

export const SERVICE_CATEGORIES: { value: ServiceCategory; label: string }[] = [
  { value: "TUTORING_COACHING", label: "Tutoring & Coaching" },
  { value: "CREATIVE_PROFESSIONAL", label: "Creative & Professional" },
  { value: "COMMUNITY_EVERYDAY", label: "Community & Everyday Help" },
];

export function getCategoryLabel(category: ServiceCategory): string {
  return SERVICE_CATEGORIES.find((c) => c.value === category)?.label ?? category;
}

export type ServiceFilters = {
  type?: ServiceType;
  category?: ServiceCategory;
  search?: string;
  page?: number;
  limit?: number;
};

export type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
};

export async function getServices(
  filters: ServiceFilters,
  token?: string | null
): Promise<{ data: Service[]; pagination: Pagination }> {
  const params: string[] = [];
  const add = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== "") params.push(`${k}=${encodeURIComponent(String(v))}`);
  };
  add("type", filters.type);
  add("category", filters.category);
  add("search", filters.search);
  add("page", filters.page);
  add("limit", filters.limit);

  const res = await apiRequest<{ data?: Service[]; pagination?: Partial<Pagination> }>(
    `/api/services${params.length ? `?${params.join("&")}` : ""}`,
    { token }
  );
  const p = res.pagination ?? {};
  const page = p.page ?? filters.page ?? 1;
  const totalPages = p.totalPages ?? 1;
  return {
    data: res.data ?? [],
    pagination: {
      total: p.total ?? 0,
      page,
      limit: p.limit ?? filters.limit ?? 20,
      totalPages,
      hasNext: p.hasNext ?? page < totalPages,
    },
  };
}

export async function getServiceById(id: string, token?: string | null): Promise<Service> {
  const res = await apiRequest<{ data: Service }>(`/api/services/${id}`, { token });
  return res.data;
}

export type HireRequest = {
  serviceId: string;
  description: string;
  preferredDate?: string;
  preferredTime?: string;
  budget?: string;
  requirements?: string;
};

export async function submitHireRequest(data: HireRequest, token: string): Promise<void> {
  await apiRequest("/api/services/requests", { method: "POST", body: data, token });
}

// ---- Display helpers ------------------------------------------------------

export function priceText(s: Service): string {
  const n = (v: number | string | null | undefined) => `$${Number(v).toFixed(0)}`;
  if (s.pricingType === "HOURLY" && s.hourlyRate) return `${n(s.hourlyRate)}/hr`;
  if (s.pricingType === "FIXED" && s.fixedPrice) return n(s.fixedPrice);
  if (s.pricingType === "BOTH") {
    if (s.hourlyRate) return `From ${n(s.hourlyRate)}/hr`;
    if (s.fixedPrice) return n(s.fixedPrice);
  }
  return "Contact";
}

export function budgetText(s: Service): string {
  const has = (v: number | string | null | undefined) => v !== null && v !== undefined;
  const n = (v: number | string | null | undefined) => `$${Number(v).toFixed(0)}`;
  if (has(s.budgetMin) && has(s.budgetMax)) return `${n(s.budgetMin)} - ${n(s.budgetMax)}`;
  if (has(s.budgetMin)) return n(s.budgetMin);
  if (has(s.budgetMax)) return n(s.budgetMax);
  return "open";
}

export function formatShortDate(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "Maya R. · M.S. Computer Science · Northeastern" (staff show position/department). */
export function providerByline(user?: ServiceUser): string {
  if (!user) return "";
  const parts = [`${user.firstName} ${user.lastName?.charAt(0) ?? ""}.`.trim()];
  if (user.universityAffiliation === "STAFF" || user.universityAffiliation === "FACULTY") {
    if (user.position) parts.push(user.position);
    if (user.department) parts.push(user.department);
  } else if (user.degree) {
    parts.push(user.degree);
  }
  if (user.university) parts.push(user.university);
  return parts.join(" · ");
}

/** Provider's school, shown as a chip. */
export function audienceLabel(s: Service): string | null {
  if (s.universities && s.universities.length > 0) return s.universities.join(", ");
  return s.city || null;
}

// ---- Create ---------------------------------------------------------------

export type CreateServiceRequest = {
  type?: ServiceType;
  title: string;
  description: string;
  category: ServiceCategory;
  subcategory?: string;
  pricingType?: PricingType;
  hourlyRate?: number;
  fixedPrice?: number;
  budgetMin?: number;
  budgetMax?: number;
  neededBy?: string;
  availability?: string[];
  availabilityNote?: string;
  isRemote?: boolean;
  isInPerson?: boolean;
  location?: string;
  portfolioLinks?: string[];
  certifications?: string[];
  experience?: string;
  tempPublicIds?: string[];
  thumbnailUrl?: string | null;
};

/**
 * Updates my service. When it's already live, the backend keeps it live and
 * parks the edit for review (pendingSubmittedAt is set on the result).
 */
export async function updateService(
  id: string,
  data: Partial<CreateServiceRequest>,
  token: string
): Promise<Service> {
  const res = await apiRequest<{ data: Service }>(`/api/services/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: data,
    token,
  });
  return res.data;
}

/** Creates an offer or request. It goes to admin review before it's public. */
export async function createService(data: CreateServiceRequest, token: string): Promise<Service> {
  const res = await apiRequest<{ data: Service }>("/api/services", {
    method: "POST",
    body: data,
    token,
  });
  return res.data;
}

export const SUBCATEGORIES: Record<ServiceCategory, string[]> = {
  TUTORING_COACHING: [
    "Mathematics", "Science", "Economics", "Finance", "Accounting", "Statistics",
    "Computer Science", "Engineering", "Architecture", "Real Estate", "Language Tutoring",
    "Test Preparation (GMAT, GRE, TOEFL, IELTS, SAT)", "Essay Review", "Research Assistance",
    "Thesis Support", "Public Speaking", "Presentation Skills", "Leadership Coaching",
    "Entrepreneurship", "Career Mentoring", "Interview Preparation", "Productivity Coaching",
    "Language Lessons", "Excel Training", "Financial Modeling", "Personal Training",
    "Gym Coaching", "Tennis Lessons", "Tennis Hitting Partner", "Golf", "Chess Coaching",
    "Swimming Lessons", "Soccer Coaching", "Basketball Coaching", "Rowing Lessons", "Yoga",
    "Pilates", "Martial Arts", "Dietician", "Other",
  ],
  CREATIVE_PROFESSIONAL: [
    "Graphic Design", "Branding", "Logo Design", "Content Creation", "Social Media Management",
    "Photography", "Graduation Photography", "Headshots", "Videography", "Video Editing",
    "Marketing Services", "Architecture", "Interior Design", "Urban Design", "Landscape Design",
    "AutoCAD", "Revit", "SketchUp", "3D Rendering", "Portfolio Design", "Presentation Design",
    "Programming & Software Development", "Web Development", "Mobile App Development",
    "AI & Automation", "Data Analysis", "UX/UI Design", "Cybersecurity", "IT Support",
    "Database Development", "Technical Consulting", "Resume Review", "CV Writing",
    "LinkedIn Review", "Mock Interviews", "Career Coaching", "Internship Guidance",
    "Job Search Support", "Cover Letter Review", "Tax Filing Assistance", "Accounting Support",
    "Bookkeeping", "Translation Services", "Startup Consulting", "Business Plans",
    "Market Research", "Pitch Deck Design", "Financial Modeling", "Fundraising Support",
    "Investing", "Stock Market Investing", "ETF & Index Fund Investing", "Portfolio Review",
    "Personal Finance", "Budgeting", "Other",
  ],
  COMMUNITY_EVERYDAY: [
    "Pet Care", "Dog Walking", "Pet Sitting", "Pet Boarding", "Babysitting", "House Sitting",
    "Airport Pickup", "Moving Assistance", "Furniture Assembly", "Apartment Cleaning",
    "Errands & Deliveries", "Event Assistance", "Other",
  ],
};

export const AVAILABILITY_OPTIONS = [
  "Monday Morning", "Monday Afternoon", "Monday Evening",
  "Tuesday Morning", "Tuesday Afternoon", "Tuesday Evening",
  "Wednesday Morning", "Wednesday Afternoon", "Wednesday Evening",
  "Thursday Morning", "Thursday Afternoon", "Thursday Evening",
  "Friday Morning", "Friday Afternoon", "Friday Evening",
  "Saturday", "Sunday", "Flexible",
];
