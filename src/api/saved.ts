import { apiRequest } from "./client";

// Services can't be saved.

export type SavedItemType = "accommodation" | "marketplace" | "roommate";

export interface SavedItem {
  id: string;
  title: string;
  description?: string;
  price?: number;
  image?: string;
  bedrooms?: number;
  bathrooms?: number;
  propertyType?: string;
  location?: string;
  roommates?: number;
  university?: string;
  condition?: string;
  brand?: string;
  category?: string;
  type: SavedItemType;
  savedAt: string;
}

type Envelope<T> = { success: boolean; data: T };

export async function saveItem(itemId: string, itemType: SavedItemType, token: string) {
  await apiRequest("/api/saved", { method: "POST", body: { itemId, itemType }, token });
}

export async function unsaveItem(itemId: string, itemType: SavedItemType, token: string) {
  await apiRequest(`/api/saved/${encodeURIComponent(itemId)}?itemType=${itemType}`, {
    method: "DELETE",
    token,
  });
}

export async function getSavedItems(token: string, itemType?: SavedItemType): Promise<SavedItem[]> {
  const res = await apiRequest<Envelope<{ items: SavedItem[] }>>(
    `/api/saved${itemType ? `?itemType=${itemType}` : ""}`,
    { token }
  );
  return res.data?.items ?? [];
}

export async function getSavedItemIds(token: string): Promise<string[]> {
  const res = await apiRequest<Envelope<{ ids: string[] }>>("/api/saved/ids", { token });
  return res.data?.ids ?? [];
}

export async function clearAllSaved(token: string) {
  await apiRequest("/api/saved", { method: "DELETE", token });
}
