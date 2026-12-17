import type { Pagination } from "./services";

type QueryValue = string | number | boolean | null | undefined;

/** Builds "?a=1&b=two", skipping empty values. */
export function toQuery(params: Record<string, QueryValue>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

/** Fills in pagination fields the backend sometimes leaves out. */
export function normalisePagination(
  p: Partial<Pagination> | undefined,
  page: number,
  limit: number
): Pagination {
  const totalPages = p?.totalPages ?? 1;
  const current = p?.page ?? page;
  return {
    total: p?.total ?? 0,
    page: current,
    limit: p?.limit ?? limit,
    totalPages,
    hasNext: p?.hasNext ?? current < totalPages,
  };
}

export type Paged<T> = { data: T[]; pagination: Pagination };
