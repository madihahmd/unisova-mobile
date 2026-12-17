// Shape of AuthUser from the backend (src/core/auth/serializeAuthUser.ts).
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  country?: string;
  university?: string;
  school?: string;
  programLevel?: string;
  gender?: string;
  avatarUrl?: string;
  onboardingCompleted?: boolean;
  onboardingType?: "university" | "landlord" | string;
  universityAffiliation?: "STUDENT" | "STAFF" | "FACULTY" | string;
  position?: string;
  department?: string;
  preferredUniversityId?: string;
  role?: "USER" | "ADMIN" | "SUPER_ADMIN";
  accountVerificationStatus?: string;
}

export type UserRole = "university" | "landlord";
export type UniversityAffiliation = "STUDENT" | "STAFF" | "FACULTY";

/** A successful sign-in: store these and the user is logged in. */
export type Session = { user: AuthUser; token: string };

export type LoginResult =
  | { kind: "signedIn"; session: Session }
  | { kind: "verifyEmail"; email: string }
  | { kind: "deactivated"; email: string; firstName: string; byAdmin: boolean };
