"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IS_MOCK_MODE, notificationsApi, unwrapApiData } from "@/lib/api";
import { useStore } from "@/store/useStore";
import type { Notification, NotificationType } from "@/types";

interface ApiNotificationItem {
  id: string;
  userId: string;
  type: string;
  title?: string;
  message?: string;
  planId?: string | null;
  actorId?: string | null;
  actorName?: string;
  actorAvatarUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

function mapNotificationType(rawType: string): NotificationType {
  switch (rawType) {
    case "NEW_FOLLOWER":
    case "follow":
      return "follow";
    case "PLAN_BOOSTED":
    case "boost":
      return "boost";
    case "COMMENT":
    case "comment":
      return "comment";
    default:
      return "system";
  }
}

interface NotificationsPayload {
  items: Notification[];
  unreadCount: number;
  total: number;
}

const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

function normalizeNotification(raw: ApiNotificationItem): Notification {
  return {
    id: raw.id,
    user_id: raw.userId,
    type: mapNotificationType(raw.type),
    plan_id: raw.planId ?? undefined,
    sender_id: raw.actorId ?? undefined,
    content: raw.message || raw.title || "",
    is_read: Boolean(raw.isRead),
    created_at: raw.createdAt || new Date().toISOString(),
    sender: raw.actorName
      ? {
          id: raw.actorId || "",
          clerk_id: "",
          nom: raw.actorName,
          email: "",
          avatar_url: raw.actorAvatarUrl ?? "",
          role: "user",
          langue: "fr",
          theme: "system",
          ville: null,
          created_at: raw.createdAt || new Date().toISOString(),
          updated_at: raw.createdAt || new Date().toISOString(),
        }
      : undefined,
  };
}

export function useNotifications(limit = 30) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const mockNotifications = useStore((s) => s.notifications);
  const mockUnread = useStore((s) => s.unreadNotificationsCount);
  const markMockRead = useStore((s) => s.markNotificationAsRead);
  const markAllMockRead = useStore((s) => s.markAllNotificationsAsRead);
  const queryClient = useQueryClient();

  const query = useQuery<NotificationsPayload>({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, userId ?? "guest", limit],
    queryFn: async () => {
      const res = await notificationsApi.list({ page: 1, limit });
      const data = unwrapApiData<{
        items?: ApiNotificationItem[];
        unreadCount?: number;
        total?: number;
      }>(res.data);
      const items = Array.isArray(data?.items) ? data.items.map(normalizeNotification) : [];
      return {
        items,
        unreadCount: typeof data?.unreadCount === "number" ? data.unreadCount : items.filter((n) => !n.is_read).length,
        total: typeof data?.total === "number" ? data.total : items.length,
      };
    },
    enabled: !IS_MOCK_MODE && isLoaded && Boolean(isSignedIn),
    refetchInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "visible"
        ? 60_000
        : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(2000 * 2 ** attemptIndex, 60_000),
    staleTime: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      queryClient.setQueriesData<NotificationsPayload>({ queryKey: NOTIFICATIONS_QUERY_KEY }, (old) => {
        if (!old) return old;
        const items = old.items.map((n) => (n.id === id ? { ...n, is_read: true } : n));
        return {
          ...old,
          items,
          unreadCount: items.filter((n) => !n.is_read).length,
        };
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      queryClient.setQueriesData<NotificationsPayload>({ queryKey: NOTIFICATIONS_QUERY_KEY }, (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((n) => ({ ...n, is_read: true })),
          unreadCount: 0,
        };
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });

  if (IS_MOCK_MODE) {
    return {
      notifications: mockNotifications,
      unreadCount: mockUnread,
      isLoading: false,
      markAsRead: markMockRead,
      markAllAsRead: markAllMockRead,
    };
  }

  return {
    notifications: query.data?.items ?? [],
    unreadCount: query.data?.unreadCount ?? 0,
    isLoading: query.isLoading,
    markAsRead: (id: string) => markReadMutation.mutate(id),
    markAllAsRead: () => markAllReadMutation.mutate(),
  };
}
