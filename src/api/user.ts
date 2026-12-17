import { apiRequest } from "./client";

export interface OnboardingRequest {
  firstName?: string;
  lastName?: string;
  gender?: string;
  birthDate?: string; // yyyy-mm-dd
  avatarUrl?: string;
  description?: string;
  profileImages?: string[];
  phone?: string;
  phoneVisible?: boolean;

  wantsToBeRoommate?: boolean;
  roommateGenderPreference?: "MALE" | "FEMALE" | "ANY";
  availableFrom?: string; // yyyy-mm-dd

  onboardingType?: "university" | "landlord";

  university?: string;
  school?: string;
  degree?: string;
  preferredProximity?: string[];
  preferredNeighborhood?: string[];

  hobbies?: string[];
  cuisines?: string[];
  lifestyle?: string[];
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
  dietaryPreferences?: string[];

  programLevel?: string;
  internationalStatus?: string;
  position?: string;
  department?: string;

  budgetMin?: number;
  budgetMax?: number;
  profilePhotoRequired?: boolean;
}

/** Saves the onboarding answers and marks onboarding as complete. */
export async function completeOnboarding(data: OnboardingRequest, token: string): Promise<void> {
  await apiRequest<{ success: boolean }>("/api/user/onboarding", {
    method: "PATCH",
    body: data,
    token,
  });
}
