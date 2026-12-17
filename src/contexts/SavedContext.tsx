import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import { getSavedItemIds, saveItem, type SavedItemType, unsaveItem } from "@/api/saved";
import { useAuth } from "@/contexts/AuthContext";

// Which listings the user has saved, shared by every heart button.
// Loaded once after sign-in.

type SavedContextValue = {
  isSaved: (id: string) => boolean;
  /** How many things are saved. */
  count: number;
  toggle: (id: string, type: SavedItemType) => Promise<void>;
  /** Forget an id locally after it was removed elsewhere (e.g. the Saved screen). */
  forget: (id: string) => void;
  forgetAll: () => void;
};

const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { token, status } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (status !== "signedIn" || !token) {
      setIds(new Set());
      return;
    }
    getSavedItemIds(token)
      .then((list) => setIds(new Set(list)))
      .catch(() => {});
  }, [status, token]);

  const isSaved = useCallback((id: string) => ids.has(id), [ids]);

  const toggle = useCallback(
    async (id: string, type: SavedItemType) => {
      if (!token) return;
      const wasSaved = ids.has(id);
      // Update the heart right away; undo if the request fails.
      const flip = (save: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (save) next.add(id);
          else next.delete(id);
          return next;
        });
      flip(!wasSaved);
      try {
        if (wasSaved) await unsaveItem(id, type, token);
        else await saveItem(id, type, token);
      } catch (e) {
        flip(wasSaved);
        Alert.alert("Couldn't update saved items", e instanceof Error ? e.message : "Please try again.");
      }
    },
    [ids, token]
  );

  const forget = useCallback((id: string) => {
    setIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const forgetAll = useCallback(() => setIds(new Set()), []);

  const value = useMemo(
    () => ({ isSaved, count: ids.size, toggle, forget, forgetAll }),
    [isSaved, ids, toggle, forget, forgetAll]
  );
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside <SavedProvider>");
  return ctx;
}
