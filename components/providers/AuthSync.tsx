"use client";

import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { authApi, setClerkTokenGetter, unwrapApiData, usersApi } from "@/lib/api";
import { normalizeUser } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";

/** Synchronise la session Clerk avec la BD backend et le store Zustand. */
export function AuthSync() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const queryClient = useQueryClient();
  const setCurrentUser = useStore((state) => state.setCurrentUser);
  const syncedUserIdRef = useRef<string | null>(null);

  // Enregistre la passerelle getToken pour l'intercepteur Axios
  useEffect(() => {
    setClerkTokenGetter(() => getToken());
    return () => setClerkTokenGetter(null);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      syncedUserIdRef.current = null;
      setCurrentUser(null);
      queryClient.removeQueries({ queryKey: queryKeys.auth.me });
      return;
    }

    let cancelled = false;

    async function syncAndLoadProfile() {
      try {
        if (syncedUserIdRef.current !== userId) {
          await authApi.sync();
          syncedUserIdRef.current = userId ?? null;
        }
      } catch (err) {
        console.warn("Erreur lors de POST /api/auth/sync:", err);
      }

      try {
        const response = await usersApi.getMe();
        if (!cancelled) {
          const user = normalizeUser(unwrapApiData(response.data));
          setCurrentUser(user);
          queryClient.setQueryData(queryKeys.auth.me, user);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Erreur lors de GET /api/users/me:", err);
          setCurrentUser(null);
        }
      }
    }

    syncAndLoadProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, queryClient, setCurrentUser]);

  return null;
}
