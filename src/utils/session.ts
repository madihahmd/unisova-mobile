import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type { AuthUser, Session } from "@/types/auth";

// The token lives in the device keychain (iOS) / keystore (Android).
// Web has no secure store, so it falls back to localStorage there.
const TOKEN_KEY = "unisova.token";
const USER_KEY = "unisova.user";

const isWeb = Platform.OS === "web";

async function getItem(key: string): Promise<string | null> {
  if (isWeb) return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    globalThis.localStorage?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (isWeb) {
    globalThis.localStorage?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function loadSession(): Promise<Session | null> {
  try {
    const [token, userJson] = await Promise.all([getItem(TOKEN_KEY), getItem(USER_KEY)]);
    if (!token || !userJson) return null;
    return { token, user: JSON.parse(userJson) as AuthUser };
  } catch {
    return null;
  }
}

export async function saveSession({ token, user }: Session): Promise<void> {
  await Promise.all([setItem(TOKEN_KEY, token), setItem(USER_KEY, JSON.stringify(user))]);
}

export async function saveUser(user: AuthUser): Promise<void> {
  await setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession(): Promise<void> {
  await Promise.all([deleteItem(TOKEN_KEY), deleteItem(USER_KEY)]);
}

// ---- Token expiry -------------------------------------------------------

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64UrlDecode(input: string): string {
  const str = input.replace(/-/g, "+").replace(/_/g, "/");
  let out = "";
  let buffer = 0;
  let bits = 0;
  for (const ch of str) {
    if (ch === "=") break;
    const val = B64.indexOf(ch);
    if (val < 0) continue;
    buffer = (buffer << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }
  return out;
}

/** Seconds-since-epoch expiry from a JWT, or null if it can't be read. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(base64UrlDecode(token.split(".")[1] ?? ""));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

/** True if the token has expired (or will within `skewSeconds`). */
export function isTokenExpired(token: string, skewSeconds = 30): boolean {
  const exp = tokenExpiry(token);
  if (exp === null) return true;
  return Date.now() / 1000 >= exp - skewSeconds;
}
