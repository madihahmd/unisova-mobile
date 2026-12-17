import { router, usePathname } from "expo-router";
import { useEffect } from "react";

import { useAuth } from "@/contexts/AuthContext";

// A signed-in account that isn't APPROVED may browse; any other screen
// sends it to /verify. The Profile tab stays open because it is the only
// place to log out.
const ALLOWED_PREFIXES = [
  "/lease", // Housing tab (website /accommodation)
  "/roommate",
  "/market", // Marketplace tab, item pages and Sell (website /marketplace/*)
  "/services", // incl. services/create (website /services/*)
  "/user",
  "/listings",
  "/building", // website /listings/building/*
  "/verify",
  "/profile", // app-only, see above (the tab; profile/edit is blocked below)
];

const BLOCKED = ["/profile/edit"];

function isAllowed(pathname: string): boolean {
  if (pathname === "/") return true; // Services tab (website home)
  if (BLOCKED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return false;
  // "/lease" alone is the Housing tab; /lease/create and /lease/bulk are not browsing.
  if (pathname.startsWith("/lease/")) return false;
  return ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export default function VerifiedGate() {
  const { status, user } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "signedIn" || !user) return;
    const s = user.accountVerificationStatus;
    // A missing status (older sessions) counts as approved.
    if (!s || s.toUpperCase() === "APPROVED") return;
    if (!user.onboardingCompleted) return;
    if (isAllowed(pathname)) return;
    router.replace("/verify");
  }, [status, user, pathname]);

  return null;
}
