import { ApiError, apiRequest } from "./client";
import type {
  AuthUser,
  LoginResult,
  Session,
  UniversityAffiliation,
  UserRole,
} from "@/types/auth";

// Every backend response is wrapped like this.
type Envelope<T> = { success: boolean; message?: string; data?: T };

// Login can succeed without a token: the backend uses success:true to say
// "verify your email first" or "this account is deactivated".
type LoginData = {
  user?: Partial<AuthUser> & { email?: string; firstName?: string };
  token?: string;
  emailVerificationRequired?: boolean;
  accountDeactivated?: boolean;
  adminDeactivated?: boolean;
};

export async function login(email: string, password: string): Promise<LoginResult> {
  const res = await apiRequest<Envelope<LoginData>>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  const data = res.data ?? {};

  if (data.emailVerificationRequired) {
    return { kind: "verifyEmail", email: data.user?.email ?? email };
  }
  if (data.accountDeactivated) {
    return {
      kind: "deactivated",
      email: data.user?.email ?? email,
      firstName: data.user?.firstName ?? "",
      byAdmin: !!data.adminDeactivated,
    };
  }
  if (data.token && data.user) {
    return { kind: "signedIn", session: { user: data.user as AuthUser, token: data.token } };
  }
  throw new ApiError("Login failed. Please try again.", 200);
}

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  onboardingType: UserRole;
  universityAffiliation?: UniversityAffiliation;
};

/** Creates the account. The backend then emails a 6-digit code. */
export async function register(
  input: RegisterInput
): Promise<{ kind: "verifyEmail"; email: string } | { kind: "signedIn"; session: Session }> {
  const res = await apiRequest<Envelope<LoginData>>("/auth/register", {
    method: "POST",
    body: input,
  });
  const data = res.data ?? {};
  if (data.token && data.user) {
    return { kind: "signedIn", session: { user: data.user as AuthUser, token: data.token } };
  }
  return { kind: "verifyEmail", email: data.user?.email ?? input.email };
}

/**
 * Checks the emailed code. Usually signs the user straight in; if the
 * backend couldn't create a session it returns no token and the user
 * logs in normally.
 */
export async function verifyEmail(
  email: string,
  code: string
): Promise<{ kind: "signedIn"; session: Session } | { kind: "verified" }> {
  const res = await apiRequest<Envelope<LoginData>>("/auth/verify-email", {
    method: "POST",
    body: { email, code },
  });
  if (res.data?.token && res.data.user) {
    return {
      kind: "signedIn",
      session: { user: res.data.user as AuthUser, token: res.data.token },
    };
  }
  return { kind: "verified" };
}

export async function resendVerification(email: string): Promise<void> {
  await apiRequest<Envelope<unknown>>("/auth/resend-verification", {
    method: "POST",
    body: { email },
  });
}

export async function forgotPassword(email: string): Promise<void> {
  await apiRequest<Envelope<unknown>>("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export async function resetPassword(
  email: string,
  code: string,
  password: string
): Promise<void> {
  await apiRequest<Envelope<unknown>>("/auth/reset-password", {
    method: "POST",
    body: { email, code, password },
  });
}

/** Reactivates a self-deactivated account and signs the user in. */
export async function reactivate(email: string, password: string): Promise<Session> {
  const res = await apiRequest<Envelope<{ user: Partial<AuthUser>; token: string }>>(
    "/auth/reactivate",
    { method: "POST", body: { email, password } }
  );
  if (!res.data?.token) throw new ApiError("Reactivation failed. Please try again.", 200);

  // This endpoint returns only a few user fields, so load the full profile.
  const full = await getMe(res.data.token).catch(() => null);
  return { user: full ?? (res.data.user as AuthUser), token: res.data.token };
}

/** Latest profile for a token. Throws ApiError(401) if the token is no longer valid. */
export async function getMe(token: string): Promise<AuthUser | null> {
  const res = await apiRequest<Envelope<{ user: AuthUser } | null>>("/auth/me", { token });
  return res.data?.user ?? null;
}

export async function logout(token: string): Promise<void> {
  await apiRequest<Envelope<unknown>>("/auth/logout", { method: "POST", token });
}
