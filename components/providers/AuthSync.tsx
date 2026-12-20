"use client";

import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { usePathname, useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  authApi,
  IS_MOCK_MODE,
  setClerkAuthState,
  setClerkTokenGetter,
  unwrapApiData,
  usersApi,
} from "@/lib/api";
import { extractFavoritePlans, normalizeUser } from "@/lib/api-adapters";
import { hasAcceptedCurrentLegal, LEGAL_VERSIONS } from "@/lib/legal-config";
import { PENDING_CONSENT_KEY } from "@/components/auth/SignUpConsentGate";
import { clearAllClientCaches } from "@/lib/logout-cleanup";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";

const AUTH_SYNC_STORAGE_KEY = "planoka_auth_synced_uid_v1";

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Erreur inconnue";
}

/** Synchronise la session Clerk avec la BD backend, les préférences et le store Zustand. */
export function AuthSync() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const setCurrentUser = useStore((state) => state.setCurrentUser);
  const setFavorites = useStore((state) => state.setFavorites);
  const clearFavorites = useStore((state) => state.clearFavorites);
  const syncedUserIdRef = useRef<string | null>(null);
  const appliedThemeForUserRef = useRef<string | null>(null);

  // Enregistre la passerelle getToken et l'état de session avant les effets enfants
  useLayoutEffect(() => {
    setClerkTokenGetter(() => getToken());
    setClerkAuthState(isLoaded, Boolean(isSignedIn));
    return () => {
      setClerkTokenGetter(null);
      setClerkAuthState(false, false);
    };
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      syncedUserIdRef.current = null;
      appliedThemeForUserRef.current = null;
      try {
        sessionStorage.removeItem(AUTH_SYNC_STORAGE_KEY);
      } catch {
        // Ignorer stockage indisponible
      }
      setCurrentUser(null);
      if (!IS_MOCK_MODE) {
        clearFavorites();
        void clearAllClientCaches(queryClient);
      }
      queryClient.removeQueries({ queryKey: queryKeys.auth.me });
      queryClient.removeQueries({ queryKey: queryKeys.auth.favorites });
      queryClient.removeQueries({ queryKey: queryKeys.feed.recommended });
      queryClient.removeQueries({ queryKey: queryKeys.feed.reels });
      queryClient.removeQueries({ queryKey: queryKeys.users.all });
      return;
    }

    if (IS_MOCK_MODE) return;

    let cancelled = false;

    async function syncAndLoadProfile() {
      let didInitialSync = false;
      try {
        const alreadySyncedSession =
          syncedUserIdRef.current === userId ||
          (() => {
            try {
              return sessionStorage.getItem(AUTH_SYNC_STORAGE_KEY) === userId;
            } catch {
              return false;
            }
          })();

        if (!alreadySyncedSession) {
          await authApi.sync();
          didInitialSync = true;
          syncedUserIdRef.current = userId ?? null;
          try {
            sessionStorage.setItem(AUTH_SYNC_STORAGE_KEY, userId!);
          } catch {
            // Ignorer stockage indisponible
          }
        } else {
          syncedUserIdRef.current = userId ?? null;
        }
      } catch (err) {
        console.warn("Erreur lors de POST /api/auth/sync:", getSafeErrorMessage(err));
      }

      if (cancelled) return;

      try {
        // Réutilise/déduplique les requêtes React Query actives (pas de double appel HTTP)
        const [meResult, favResult] = await Promise.allSettled([
          queryClient.ensureQueryData({
            queryKey: queryKeys.auth.me,
            queryFn: async () => {
              const { data } = await usersApi.getMe();
              const raw = unwrapApiData<Record<string, unknown>>(data);
              let normalized = normalizeUser(raw);
              if (!hasAcceptedCurrentLegal(normalized) && typeof window !== "undefined") {
                try {
                  const pendingRaw = window.localStorage.getItem(PENDING_CONSENT_KEY);
                  if (pendingRaw) {
                    const pending = JSON.parse(pendingRaw) as {
                      termsVersion?: string;
                      privacyVersion?: string;
                      rulesVersion?: string;
                      acceptedAt?: string;
                    };
                    if (
                      pending.termsVersion === LEGAL_VERSIONS.terms &&
                      pending.privacyVersion === LEGAL_VERSIONS.privacy &&
                      pending.rulesVersion === LEGAL_VERSIONS.rules
                    ) {
                      const consentRes = await usersApi.recordConsent({
                        termsVersion: pending.termsVersion,
                        privacyVersion: pending.privacyVersion,
                        rulesVersion: pending.rulesVersion,
                        acceptedAt: pending.acceptedAt,
                      });
                      normalized = normalizeUser(unwrapApiData<Record<string, unknown>>(consentRes.data));
                      window.localStorage.removeItem(PENDING_CONSENT_KEY);
                    }
                  }
                } catch {
                  // ConsentGateModal will prompt if recording failed
                }
              }
              if (
                !normalized.onboardingCompletedAt &&
                !pathname.includes("/onboarding") &&
                !pathname.includes("/sign-in") &&
                !pathname.includes("/sign-up")
              ) {
                router.replace(`/${locale}/onboarding`);
              } else if (normalized.onboardingCompletedAt && pathname.includes("/onboarding")) {
                router.replace(`/${locale}/plans`);
              }
              return normalized;
            },
            staleTime: 1000 * 60 * 5,
          }),
          queryClient.ensureQueryData({
            queryKey: queryKeys.auth.favorites,
            queryFn: async () => {
              const { data } = await usersApi.getMyFavorites();
              return extractFavoritePlans(data);
            },
            staleTime: 1000 * 60 * 2,
          }),
        ]);

        if (!cancelled && meResult.status === "fulfilled" && meResult.value) {
          const user = meResult.value;
          setCurrentUser(user);
          if (didInitialSync) {
            queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
          }

          if (appliedThemeForUserRef.current !== user.id && user.theme) {
            appliedThemeForUserRef.current = user.id;
            setTheme(user.theme);
          }
        } else if (!cancelled && meResult.status === "rejected") {
          console.warn(
            "Erreur lors de GET /api/users/me:",
            getSafeErrorMessage(meResult.reason),
          );
          setCurrentUser(null);
        }

        if (!cancelled && favResult.status === "fulfilled" && Array.isArray(favResult.value)) {
          setFavorites(favResult.value.map((p) => p.id));
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Erreur synchronisation profil:", getSafeErrorMessage(err));
        }
      }
    }

    syncAndLoadProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, queryClient, setCurrentUser, setFavorites, clearFavorites, setTheme, locale, pathname, router]);

  return null;
}
