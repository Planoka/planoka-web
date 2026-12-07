"use client";

import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useEffect, useLayoutEffect, useRef } from "react";
import { authApi, IS_MOCK_MODE, setClerkTokenGetter, unwrapApiData, usersApi } from "@/lib/api";
import { extractFavoritePlans, normalizeUser } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";

/** Synchronise la session Clerk avec la BD backend, les préférences et le store Zustand. */
export function AuthSync() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const setCurrentUser = useStore((state) => state.setCurrentUser);
  const setFavorites = useStore((state) => state.setFavorites);
  const clearFavorites = useStore((state) => state.clearFavorites);
  const syncedUserIdRef = useRef<string | null>(null);
  const appliedThemeForUserRef = useRef<string | null>(null);

  // Enregistre la passerelle getToken avant les effets enfants
  useLayoutEffect(() => {
    setClerkTokenGetter(() => getToken());
    return () => setClerkTokenGetter(null);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      syncedUserIdRef.current = null;
      appliedThemeForUserRef.current = null;
      setCurrentUser(null);
      if (!IS_MOCK_MODE) {
        clearFavorites();
      }
      queryClient.removeQueries({ queryKey: queryKeys.auth.me });
      queryClient.removeQueries({ queryKey: queryKeys.auth.favorites });
      queryClient.removeQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.removeQueries({ queryKey: queryKeys.users.all });
      return;
    }

    if (IS_MOCK_MODE) return;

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
        const [meRes, favRes] = await Promise.allSettled([
          usersApi.getMe(),
          usersApi.getMyFavorites(),
        ]);

        if (!cancelled && meRes.status === "fulfilled") {
          const user = normalizeUser(unwrapApiData(meRes.value.data));
          setCurrentUser(user);
          queryClient.setQueryData(queryKeys.auth.me, user);
          queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });

          if (appliedThemeForUserRef.current !== user.id && user.theme) {
            appliedThemeForUserRef.current = user.id;
            setTheme(user.theme);
          }
        } else if (!cancelled && meRes.status === "rejected") {
          console.warn("Erreur lors de GET /api/users/me:", meRes.reason);
          setCurrentUser(null);
        }

        if (!cancelled && favRes.status === "fulfilled") {
          const favPlans = extractFavoritePlans(favRes.value.data);
          queryClient.setQueryData(queryKeys.auth.favorites, favPlans);
          setFavorites(favPlans.map((p) => p.id));
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Erreur synchronisation profil:", err);
        }
      }
    }

    syncAndLoadProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, queryClient, setCurrentUser, setFavorites, clearFavorites, setTheme]);

  return null;
}
