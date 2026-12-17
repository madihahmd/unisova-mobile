import type Ionicons from "@expo/vector-icons/Ionicons";
import type React from "react";

import { apiRequest } from "./client";
import type { Money, PersonSummary } from "./listings";
import { normalisePagination, toQuery, type Paged } from "./query";
import type { Pagination } from "./services";

export interface MarketplaceItem {
  id: string;
  userId?: string;
  title: string;
  description: string;
  category: string;
  itemType?: string;
  condition: string;
  brand?: string | null;
  specifications?: Record<string, string | number | boolean>;
  price: Money;
  acceptsOffers?: boolean;
  deliveryOnDemand?: boolean;
  shippingPrice?: Money;
  images: string[];
  universities?: string[];
  sold?: boolean;
  status?: string;
  createdAt: string;
  lastListedAt?: string | null;
  isAvailable?: boolean;
  unavailableReason?: string | null;
  user?: PersonSummary & { avatarUrl?: string | null };
  views?: number;
  latitude?: number;
  longitude?: number;
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// Category keys the backend expects (note the "stationary" spelling).
export const MARKET_CATEGORIES: { value: string; label: string; icon: IconName }[] = [
  { value: "furniture", label: "Furniture", icon: "bed-outline" },
  { value: "stationary", label: "Stationery", icon: "pencil-outline" },
  { value: "bikes/e-bikes", label: "Bikes/E-bikes", icon: "bicycle-outline" },
  { value: "electronics", label: "Electronics", icon: "laptop-outline" },
  { value: "other", label: "Other", icon: "ellipsis-horizontal-circle-outline" },
];

// Item types per category. The filter uses the same lists without "Others".
export const MARKET_ITEM_TYPES: Record<string, string[]> = {
  furniture: [
    "Sofas & Couches", "Beds (frames, mattresses)",
    "Desks & Tables (study desks, coffee tables, side tables)", "Desk Chairs",
    "Armchairs & Stools", "Dressers & Cabinets", "Bookshelves & Shelving Units",
    "Storage Bins & Organizers", "Nightstands", "TV Stands", "Dining Sets", "Rugs & Carpets", "Others",
  ],
  stationary: [
    "Notebooks & Binders", "Pens, Pencils & Markers", "Calculators", "Desk Lamps",
    "Planners & Calendars", "Whiteboards & Corkboards",
    "Books & Course Materials (textbooks, novels, exam prep)", "Art Supplies",
    "File Holders & Desk Organizers", "Folders & Paper Packs", "Backpacks & Laptop Bags", "Others",
  ],
  "bikes/e-bikes": [
    "Road Bikes", "Mountain Bikes", "Electric Bikes / e-Bikes", "Scooters (manual & electric)",
    "Skateboards / Longboards", "Bike Locks", "Helmets", "Bike Lights",
    "Bike Accessories (racks, baskets, pumps)", "Protective Gear", "Others",
  ],
  electronics: [
    "Laptops & Tablets", "Monitors & Computer Accessories", "Printers & Scanners",
    "Headphones & Earbuds", "Keyboards & Mice", "Speakers", "TVs & Projectors",
    "Entertainment (board games, instruments)", "Gaming Consoles & Controllers", "Cables & Chargers",
    "Desk Lamps (if not under furniture)", "Smart Home Devices (Alexa, Google Home)", "Iron", "Others",
  ],
  other: [
    "Kitchenware (pots, pans, utensils, plates, mugs)",
    "Small Appliances (microwaves, toasters, blenders, kettles)",
    "Cleaning Supplies (vacuums, brooms, detergents)", "Décor (plants, posters, wall art, mirrors)",
    "Bedding (pillows, blankets, sheets)", "Toiletries & Bathroom Storage",
    "Clothing & Accessories (jackets, winter gear)",
    "Miscellaneous (toolkits, extension cords, adapters)",
    "Apparel & Accessories (winter coats, graduation robes)",
    "Home Essentials (fans, heaters, lamps, curtains)", "Others",
  ],
};

export const MARKET_CONDITIONS = ["Mint condition", "Good", "Fair"];

export type MarketSort = "newest" | "price_asc" | "price_desc";

const SORT_PARAMS: Record<MarketSort, { sortBy: string; sortOrder: string }> = {
  newest: { sortBy: "createdAt", sortOrder: "desc" },
  price_asc: { sortBy: "price", sortOrder: "asc" },
  price_desc: { sortBy: "price", sortOrder: "desc" },
};

export type MarketFilters = {
  q?: string;
  category?: string;
  itemType?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: string;
  university?: string;
  city?: string;
  sort?: MarketSort;
  page?: number;
  limit?: number;
};

/** GET /api/marketplace */
export async function getMarketItems(
  filters: MarketFilters,
  token?: string | null
): Promise<Paged<MarketplaceItem>> {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const sort = filters.sort ? SORT_PARAMS[filters.sort] : undefined;
  const res = await apiRequest<{
    data?: { items?: MarketplaceItem[]; pagination?: Partial<Pagination> };
  }>(
    `/api/marketplace${toQuery({
      q: filters.q,
      category: filters.category,
      itemType: filters.itemType,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      condition: filters.condition,
      university: filters.university,
      city: filters.city,
      sortBy: sort?.sortBy,
      sortOrder: sort?.sortOrder,
      page,
      limit,
    })}`,
    { token }
  );
  return {
    data: res.data?.items ?? [],
    pagination: normalisePagination(res.data?.pagination, page, limit),
  };
}

/** GET /api/marketplace/:id/public */
export async function getMarketItemById(id: string, token?: string | null): Promise<MarketplaceItem> {
  const res = await apiRequest<{ data: MarketplaceItem }>(
    `/api/marketplace/${encodeURIComponent(id)}/public`,
    { token }
  );
  return res.data;
}

// ---- Selling --------------------------------------------------------------

export type CreateMarketItemRequest = {
  title: string;
  description: string;
  category: string;
  itemType: string;
  condition: string;
  brand?: string;
  specifications?: Record<string, string | number | boolean>;
  price: number;
  address: string;
  latitude?: number;
  longitude?: number;
  images: string[];
  tempPublicIds?: string[];
  status?: "ACTIVE";
  universities?: string[];
};

/** POST /api/marketplace */
/** My own item (owner endpoint), including any edit waiting for review. */
export async function getMyMarketItem(
  id: string,
  token: string
): Promise<MarketplaceItem & { address?: string; latitude?: number; longitude?: number; pendingChanges?: Partial<MarketplaceItem & { address: string }> | null }> {
  const res = await apiRequest<{ data: MarketplaceItem }>(`/api/marketplace/${encodeURIComponent(id)}`, { token });
  return res.data;
}

/** Saves an edit. Live items stay live; the edit waits for review (pendingSubmittedAt). */
export async function updateMarketItem(
  id: string,
  data: Partial<CreateMarketItemRequest> & { latitude?: number; longitude?: number },
  token: string
): Promise<MarketplaceItem & { pendingSubmittedAt?: string | null }> {
  const res = await apiRequest<{ data: MarketplaceItem & { pendingSubmittedAt?: string | null } }>(
    `/api/marketplace/${encodeURIComponent(id)}`,
    { method: "PUT", body: data, token }
  );
  return res.data;
}

export async function createMarketItem(
  data: CreateMarketItemRequest,
  token: string
): Promise<MarketplaceItem> {
  const res = await apiRequest<{ data: MarketplaceItem }>("/api/marketplace", {
    method: "POST",
    body: data,
    token,
  });
  return res.data;
}

/** GET /api/marketplace/:id/similar */
export async function getSimilarMarketItems(id: string, limit = 10, token?: string | null): Promise<MarketplaceItem[]> {
  const res = await apiRequest<{ data?: MarketplaceItem[] }>(`/api/marketplace/${id}/similar?limit=${limit}`, { token });
  return Array.isArray(res.data) ? res.data : [];
}

/** "Today", "Yesterday", "3 days ago", … */
export function postedAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const plural = (n: number, unit: string) => `${n} ${unit}${n > 1 ? "s" : ""} ago`;
  if (days < 30) return plural(Math.floor(days / 7), "week");
  if (days < 365) return plural(Math.floor(days / 30), "month");
  return plural(Math.floor(days / 365), "year");
}

