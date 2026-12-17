import { useCallback, useEffect, useRef, useState } from "react";

import type { Paged } from "@/api/query";

/**
 * Loads page 1 whenever `key` changes (e.g. JSON of the filters), and
 * appends later pages on scroll. Same approach as the Services tab:
 * responses from older requests are ignored when filters change quickly.
 */
export function usePagedList<T extends { id: string }>(
  key: string,
  fetchPage: (page: number) => Promise<Paged<T>>
) {
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  // Returns true if this was still the latest request when it finished.
  const load = useCallback(async (nextPage: number, mode: "replace" | "append") => {
    const id = ++requestId.current;
    setError(null);
    try {
      const res = await fetchRef.current(nextPage);
      if (id !== requestId.current) return false;
      setItems((prev) => {
        if (mode === "replace") return res.data;
        // A listing can shift between pages while scrolling; skip repeats.
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...res.data.filter((i) => !seen.has(i.id))];
      });
      setTotal(res.pagination.total);
      setPage(nextPage);
      setHasNext(res.pagination.hasNext);
    } catch (e) {
      if (id !== requestId.current) return false;
      setError(e instanceof Error ? e.message : "Couldn't load. Please try again.");
    }
    return id === requestId.current;
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    setItems([]);
    load(1, "replace").then((latest) => {
      if (latest) setLoading(false);
    });
  }, [load]);

  useEffect(reload, [key, reload]);

  const refresh = async () => {
    setRefreshing(true);
    await load(1, "replace");
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (!hasNext || loadingMore || loading) return;
    setLoadingMore(true);
    await load(page + 1, "append");
    setLoadingMore(false);
  };

  return { items, total, hasNext, loading, loadingMore, refreshing, error, refresh, loadMore, reload };
}
