export const queryKeys = {
  auth: {
    me: ["users", "me"] as const,
    favorites: ["users", "me", "favorites"] as const,
  },
  users: {
    profile: (id: string) => ["users", id] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
  feed: {
    top: ["feed", "top"] as const,
    recommended: ["feed", "recommended"] as const,
  },
  plans: {
    all: (filters?: Record<string, unknown>) => ["plans", "list", filters] as const,
    mapSearch: (params?: Record<string, unknown>) => ["plans", "map-search", params] as const,
    detail: (id: string) => ["plans", "detail", id] as const,
    comments: (planId: string) => ["plans", planId, "comments"] as const,
  },
  search: (query: string) => ["search", query] as const,
};
