import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";

import { apiRequest } from "@/api/client";
import type { AuthUser } from "@/types/auth";

// Google / Apple sign-in:
// 1. ask the backend for the provider's sign-in page (/auth/social/login),
//    telling it to come back to this app;
// 2. the browser returns to /auth/callback with the tokens in the URL;
// 3. /auth/social/verify turns them into a UniSova session.

export type SocialProvider = "google" | "apple";
export type SocialRequest = {
  provider: SocialProvider;
  mode: "login" | "register";
  onboardingType?: "university" | "landlord";
  universityAffiliation?: "STUDENT" | "STAFF" | "FACULTY";
};

const PENDING_KEY = "unisova.oauth.pending";

/** Where the provider sends the user back to (exp://… in Expo Go, unisova://… in a build). */
export const socialRedirectUrl = () => Linking.createURL("auth/callback");

export async function startSocialAuth(req: SocialRequest): Promise<void> {
  // Remembered across the trip to the browser.
  await SecureStore.setItemAsync(PENDING_KEY, JSON.stringify(req));
  const res = await apiRequest<{ data: { url: string } }>("/auth/social/login", {
    method: "POST",
    body: { provider: req.provider, redirectTo: socialRedirectUrl() },
  });
  await Linking.openURL(res.data.url);
}

export async function takePendingSocial(): Promise<SocialRequest> {
  const raw = await SecureStore.getItemAsync(PENDING_KEY);
  await SecureStore.deleteItemAsync(PENDING_KEY).catch(() => {});
  try {
    return raw ? (JSON.parse(raw) as SocialRequest) : { provider: "google", mode: "login" };
  } catch {
    return { provider: "google", mode: "login" };
  }
}

/** Tokens come back in the URL fragment: #access_token=…&refresh_token=… */
export function readTokens(url: string): { accessToken?: string; refreshToken?: string; error?: string } {
  const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
  const query = url.includes("?") ? url.slice(url.indexOf("?") + 1).split("#")[0] : "";
  const params = new URLSearchParams(hash || query);
  return {
    accessToken: params.get("access_token") ?? undefined,
    refreshToken: params.get("refresh_token") ?? undefined,
    error: params.get("error_description") ?? params.get("error") ?? undefined,
  };
}

export type SocialResult =
  | { kind: "ok"; user: AuthUser; token: string }
  | { kind: "deactivated"; email: string; firstName: string };

export async function verifySocial(req: SocialRequest, accessToken: string, refreshToken?: string): Promise<SocialResult> {
  const res = await apiRequest<{
    data: { user: AuthUser & { email: string; firstName: string }; token: string; accountDeactivated?: boolean };
  }>("/auth/social/verify", {
    method: "POST",
    body: {
      access_token: accessToken,
      refresh_token: refreshToken,
      provider: req.provider,
      mode: req.mode,
      ...(req.onboardingType ? { onboardingType: req.onboardingType } : {}),
      ...(req.universityAffiliation ? { universityAffiliation: req.universityAffiliation } : {}),
    },
  });
  const d = res.data;
  if (d.accountDeactivated) return { kind: "deactivated", email: d.user.email, firstName: d.user.firstName };
  return { kind: "ok", user: d.user, token: d.token };
}
