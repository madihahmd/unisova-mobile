import { apiRequest } from "@/api/client";

export type ReportContextType = "PROFILE" | "LEASE" | "MARKETPLACE" | "SERVICE" | "ROOMMATE" | "CHAT";

export type UserReport = {
  reportedUserId: string;
  conversationId?: string | null;
  contextType?: ReportContextType | null;
  contextId?: string | null;
  contextUrl?: string | null;
  reason: string;
};

export function submitUserReport(data: UserReport, token: string) {
  return apiRequest<{ data?: { id: string } }>("/api/reports", { method: "POST", body: data, token });
}
