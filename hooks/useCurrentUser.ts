"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IS_MOCK_MODE, unwrapApiData, usersApi } from "@/lib/api";
import { normalizeUser } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { useStore } from "@/store/useStore";
import type { UpdateProfilePayload, User } from "@/types";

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
    staleTime: 1000 * 60 * 5,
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
      if (updatedUser) {
        setCurrentUser(updatedUser);
        queryClient.setQueryData(queryKeys.auth.me, updatedUser);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.plans.lists });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.top });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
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
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.recommended });
    },
  });
}

