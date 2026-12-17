export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
    favorites: ["auth", "favorites"] as const,
  },
  users: {
    all: ["users"] as const,
    profile: (id: string) => ["users", id] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
  feed: {
    top: ["feed", "top"] as const,
    topInfinite: ["feed", "top", "infinite"] as const,
    recommended: ["feed", "recommended"] as const,
    recommendedInfinite: ["feed", "recommended", "infinite"] as const,
    reels: ["feed", "reels"] as const,
  },
  plans: {
    lists: ["plans", "list"] as const,
    all: (filters?: Record<string, unknown>) => ["plans", "list", filters] as const,
    mapSearches: ["plans", "map-search"] as const,
    mapSearch: (params?: Record<string, unknown>) => ["plans", "map-search", params] as const,
    detail: (id: string) => ["plans", "detail", id] as const,
    comments: (planId: string) => ["plans", planId, "comments"] as const,
  },
  search: (query: string) => ["search", query] as const,
};
