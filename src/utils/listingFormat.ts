import { PixelRatio } from "react-native";

import type { Money, UniversityDistanceEntry } from "@/api/listings";

// Display helpers for housing, roommate and marketplace screens.

export function toNumber(value: Money): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function money(value: Money): string {
  const n = toNumber(value);
  if (n === null) return "";
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
}

/** "$1,200" + "/mo", or just the amount for one-time prices. */
export function rentParts(rent: Money, isFixedPrice?: boolean): { amount: string; unit: string } {
  const amount = money(rent);
  if (!amount) return { amount: "Price on request", unit: "" };
  return { amount, unit: isFixedPrice ? "" : "/mo" };
}

const BEDROOMS: Record<string, string> = {
  STUDIO: "Studio",
  ONE_BED: "1 bed",
  TWO_BED: "2 beds",
  THREE_BED: "3 beds",
  FOUR_PLUS_BED: "4+ beds",
  SHARED: "Shared room",
};

const PROPERTY_TYPES: Record<string, string> = {
  APARTMENT: "Apartment",
  HOUSE: "House",
  CONDO: "Condo",
  STUDIO: "Studio",
  TOWNHOUSE: "Townhouse",
  SHARED_ROOM: "Shared room",
  PRIVATE_ROOM: "Private room",
};

export function bedroomLabel(bedroomType?: string | null, bedrooms?: number | null): string {
  if (bedroomType && BEDROOMS[bedroomType]) return BEDROOMS[bedroomType];
  if (bedrooms === 0) return "Studio";
  if (bedrooms) return `${bedrooms} bed${bedrooms === 1 ? "" : "s"}`;
  return "";
}

export function bathLabel(bathrooms?: number | null): string {
  if (bathrooms === null || bathrooms === undefined) return "";
  return `${bathrooms} bath${bathrooms === 1 ? "" : "s"}`;
}

export function propertyLabel(propertyType?: string | null): string {
  if (!propertyType) return "";
  return PROPERTY_TYPES[propertyType] ?? titleCase(propertyType);
}

/** Distances are legacy miles (number) or { mode, minutes } picked by the landlord. */
export function distanceLabel(entry: UniversityDistanceEntry | number | undefined): string {
  if (entry === undefined || entry === null) return "";
  if (typeof entry === "number") return `${entry.toFixed(1)} mi`;
  if (entry.minutes) return `${entry.minutes} min ${entry.mode === "commute" ? "commute" : "walk"}`;
  if (entry.walkMinutes) return `${entry.walkMinutes} min walk`;
  if (entry.miles) return `${entry.miles.toFixed(1)} mi`;
  return "";
}

export function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function shortDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function availableLabel(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.getTime() <= Date.now() ? "Available now" : `Available ${shortDate(iso)}`;
}

const CLOUDINARY_UPLOAD = "/image/upload/";

/** Asks Cloudinary for a resized copy so phones don't download full-size uploads. */
export function sizedImage(url: string | null | undefined, displayWidth: number): string | undefined {
  if (!url) return undefined;
  if (!url.includes("res.cloudinary.com") || !url.includes(CLOUDINARY_UPLOAD)) return url;
  const px = Math.min(1600, Math.max(200, Math.ceil(PixelRatio.getPixelSizeForLayoutSize(displayWidth) / 100) * 100));
  const [prefix, suffix] = url.split(CLOUDINARY_UPLOAD);
  return `${prefix}${CLOUDINARY_UPLOAD}w_${px},c_limit,q_auto,f_auto/${suffix}`;
}
