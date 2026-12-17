import { apiRequest } from "@/api/client";

export async function submitSupportQuery(
  data: { name: string; email: string; subject?: string; message: string },
  token?: string | null
) {
  return apiRequest<{ data?: { id: string } }>("/api/support", { method: "POST", body: data, token });
}

export type ConciergeRequest = {
  name: string;
  email: string;
  phone: string;
  school: string;
  moveInMonth?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  groupSize?: number | null;
  message?: string | null;
  calendlySlot?: string | null;
  source?: "landing" | "footer" | "welcome-email" | null;
  kind?: "ACCOMMODATION" | "SERVICE" | null;
  serviceCategory?: string | null;
  timeframe?: string | null;
};

const CONCIERGE_ERROR = "Couldn't send your request right now. Please try again or email hello@unisova.com.";

export async function submitConciergeRequest(data: ConciergeRequest, token?: string | null) {
  try {
    return await apiRequest<{ data?: { id: string } }>("/api/concierge/requests", { method: "POST", body: data, token });
  } catch (e) {
    throw new Error(e instanceof Error && e.message ? e.message : CONCIERGE_ERROR);
  }
}

/** Calendly booking link with the form's name, email and note filled in. */
export function calendlyUrl(name: string, email: string, note: string) {
  const q = [
    name && `name=${encodeURIComponent(name)}`,
    email && `email=${encodeURIComponent(email)}`,
    note && `a1=${encodeURIComponent(note)}`,
  ]
    .filter(Boolean)
    .join("&");
  return `https://calendly.com/mohammad-shwiqi/new-meeting${q ? `?${q}` : ""}`;
}
