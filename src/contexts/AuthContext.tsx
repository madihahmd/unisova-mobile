import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";

import { getMe, logout as logoutRequest } from "@/api/auth";
import { ApiError } from "@/api/client";
import type { AuthUser, Session } from "@/types/auth";
import {
  clearSession,
  isTokenExpired,
  loadSession,
  saveSession,
  saveUser,
} from "@/utils/session";

type AuthStatus = "loading" | "signedOut" | "signedIn";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  token: string | null;
  /** Message to show on the login screen after an automatic sign-out. */
  signOutReason: string | null;
  signIn: (session: Session) => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Patch the cached user locally (e.g. right after saving a profile). */
  updateUser: (changes: Partial<AuthUser>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EXPIRED_MESSAGE = "Your session expired. Please log in again.";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);

  // Lets AppState / timers read the current token without re-subscribing.
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;

  const signOut = useCallback(async (reason?: string) => {
    const current = tokenRef.current;
    await clearSession();
    setUser(null);
    setToken(null);
    setSignOutReason(reason ?? null);
    setStatus("signedOut");
    // Tell the backend too, but don't make the user wait for it.
    if (current && !reason) logoutRequest(current).catch(() => {});
  }, []);

  const signIn = useCallback(async ({ user: u, token: t }: Session) => {
    await saveSession({ user: u, token: t });
    setUser(u);
    setToken(t);
    setSignOutReason(null);
    setStatus("signedIn");
  }, []);

  const refreshUser = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    try {
      const fresh = await getMe(t);
      if (fresh) {
        setUser(fresh);
        await saveUser(fresh);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await signOut(EXPIRED_MESSAGE);
      // Network errors: keep the cached user.
    }
  }, [signOut]);

  // Restore a saved session when the app opens.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSession();
      if (cancelled) return;
      if (!saved || isTokenExpired(saved.token)) {
        if (saved) await clearSession();
        setStatus("signedOut");
        return;
      }
      // Show the app immediately with the cached profile, then refresh it.
      tokenRef.current = saved.token;
      setUser(saved.user);
      setToken(saved.token);
      setStatus("signedIn");
      await refreshUser();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  // The backend doesn't support refreshing tokens for mobile yet, so when
  // the token expires the user has to log in again. Check whenever the app
  // comes back to the foreground, and set a timer while it's open.
  useEffect(() => {
    if (status !== "signedIn" || !token) return;

    const check = () => {
      const t = tokenRef.current;
      if (t && isTokenExpired(t)) signOut(EXPIRED_MESSAGE);
    };
    check();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    const interval = setInterval(check, 60 * 1000);
    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, [status, token, signOut]);

  const updateUser = useCallback(async (changes: Partial<AuthUser>) => {
    const current = userRef.current;
    if (!current) return;
    const next = { ...current, ...changes };
    userRef.current = next;
    setUser(next);
    await saveUser(next);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      token,
      signOutReason,
      signIn,
      signOut,
      refreshUser,
      updateUser,
    }),
    [
      status,
      user,
      token,
      signOutReason,
      signIn,
      signOut,
      refreshUser,
      updateUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
