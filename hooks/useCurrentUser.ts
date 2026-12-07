"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IS_MOCK_MODE, unwrapApiData, usersApi } from "@/lib/api";
import { normalizeUser } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { Plan, PublicUserProfile, UpdateProfilePayload, User } from "@/types";

export function useCurrentUser() {
  const { isLoaded, isSignedIn } = useAuth();
  const setCurrentUser = useStore((s) => s.setCurrentUser);

  return useQuery<User | null>({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        return useStore.getState().currentUser;
      }
      const { data } = await usersApi.getMe();
      const user = normalizeUser(unwrapApiData(data));
      setCurrentUser(user);
      return user;
    },
    enabled: isLoaded && Boolean(isSignedIn),
    staleTime: 1000 * 30,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setCurrentUser = useStore((s) => s.setCurrentUser);

  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 400));
        return null;
      }
      const { data } = await usersApi.updateMe(payload);
      return normalizeUser(unwrapApiData(data));
    },
    onSuccess: (updatedUser) => {
      if (updatedUser && updatedUser.id) {
        setCurrentUser(updatedUser);
        queryClient.setQueryData(queryKeys.auth.me, updatedUser);
        queryClient.setQueryData<PublicUserProfile>(
          queryKeys.users.profile(updatedUser.id),
          (old) => (old ? { ...old, ...updatedUser } : old)
        );
        const patchAuthor = (list: Plan[] | undefined) =>
          Array.isArray(list)
            ? list.map((p) => (p.user_id === updatedUser.id ? { ...p, author: updatedUser } : p))
            : list;
        queryClient.setQueriesData<Plan[]>({ queryKey: queryKeys.plans.lists }, patchAuthor);
        queryClient.setQueryData<Plan[]>(queryKeys.feed.top, patchAuthor);
        queryClient.setQueryData<Plan[]>(queryKeys.feed.recommended, patchAuthor);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended, refetchType: "all" });
    },
  });
}

export function useUpdateInterests() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (categoryIds: string[]) => {
      if (IS_MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 400));
        return { success: true };
      }
      const { data } = await usersApi.updateInterests(categoryIds);
      return unwrapApiData(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me, refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended, refetchType: "all" });
    },
  });
}
