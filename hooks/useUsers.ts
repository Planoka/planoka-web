"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IS_MOCK_MODE, unwrapApiData, usersApi } from "@/lib/api";
import { extractFavoritePlans, normalizePublicUser } from "@/lib/api-adapters";
import { getPlansWithDetails, mockUsers } from "@/lib/mock-data";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { Plan, PublicUserProfile } from "@/types";

export function usePublicUser(userId?: string | null) {
  const { isLoaded } = useAuth();

  return useQuery<PublicUserProfile>({
    queryKey: queryKeys.users.profile(userId ?? ""),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const user = mockUsers.find((u) => u.id === userId) ?? mockUsers[0];
        const plans = getPlansWithDetails().filter((p) => p.user_id === user.id);
        return {
          ...user,
          followers_count: 482,
          following_count: 96,
          plans_count: plans.length,
          is_following: false,
          plans,
        };
      }
      const { data } = await usersApi.getById(userId!);
      return normalizePublicUser(unwrapApiData(data));
    },
    enabled: Boolean(userId) && (IS_MOCK_MODE || isLoaded),
    staleTime: 1000 * 30,
  });
}

export function useFollowUser(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error("Identifiant utilisateur manquant");
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 250));
        return { success: true };
      }
      const { data } = await usersApi.follow(userId);
      return unwrapApiData(data);
    },
    onMutate: async () => {
      if (!userId) return;
      await queryClient.cancelQueries({ queryKey: queryKeys.users.profile(userId) });
      const prev = queryClient.getQueryData<PublicUserProfile>(queryKeys.users.profile(userId));
      const meId = useStore.getState().currentUser?.id;
      const prevMe = meId
        ? queryClient.getQueryData<PublicUserProfile>(queryKeys.users.profile(meId))
        : undefined;

      if (prev) {
        const nextFollow = !prev.is_following;
        queryClient.setQueryData<PublicUserProfile>(queryKeys.users.profile(userId), {
          ...prev,
          is_following: nextFollow,
          followers_count: Math.max(0, (prev.followers_count ?? 0) + (nextFollow ? 1 : -1)),
        });
        if (prevMe && meId) {
          queryClient.setQueryData<PublicUserProfile>(queryKeys.users.profile(meId), {
            ...prevMe,
            following_count: Math.max(0, (prevMe.following_count ?? 0) + (nextFollow ? 1 : -1)),
          });
        }
      }
      return { prev, prevMe, meId };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev && userId) {
        queryClient.setQueryData(queryKeys.users.profile(userId), ctx.prev);
      }
      if (ctx?.prevMe && ctx.meId) {
        queryClient.setQueryData(queryKeys.users.profile(ctx.meId), ctx.prevMe);
      }
      toast.error("Impossible de modifier l'abonnement.");
    },
    onSettled: () => {
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.users.profile(userId),
          refetchType: "all",
        });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me, refetchType: "all" });
    },
  });
}

export function useMyFavorites() {
  const { isLoaded, isSignedIn } = useAuth();
  const storeFavoriteIds = useStore((s) => s.favorites);

  return useQuery<Plan[]>({
    queryKey: queryKeys.auth.favorites,
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        return getPlansWithDetails().filter((p) => storeFavoriteIds.includes(p.id));
      }
      const { data } = await usersApi.getMyFavorites();
      const favPlans = extractFavoritePlans(data);
      useStore.getState().setFavorites(favPlans.map((p) => p.id));
      return favPlans;
    },
    enabled: IS_MOCK_MODE || (isLoaded && Boolean(isSignedIn)),
    staleTime: 1000 * 30,
  });
}
