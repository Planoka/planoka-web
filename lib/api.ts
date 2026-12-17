import axios, { AxiosError } from "axios";
import type {
  CreatePlanPayload,
  ReelsEventsBatchPayload,
  ReportReason,
  TrackEventPayload,
  UpdatePlanPayload,
  UpdateProfilePayload,
  UploadMediaResponse,
  UploadSignatureResponse,
} from "@/types";

const API_BASE_URL =
  process.env.NODE_ENV === "development" && typeof window !== "undefined"
    ? ""
    : process.env.NEXT_PUBLIC_API_URL || "https://planoka-api.vercel.app";

/** Interrupteur global Mock / Backend réel */
export const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "true";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

/** Passerelle alimentée par AuthSync (useAuth().getToken) pour disposer du JWT avant window.Clerk */
let clerkTokenGetter: (() => Promise<string | null>) | null = null;
let clerkSignedOutKnown = false;
let inFlightTokenPromise: Promise<string | null> | null = null;

const PUBLIC_NO_AUTH_PATHS = new Set(["/api/categories", "/api/feed/top"]);

export function setClerkTokenGetter(
  getter: (() => Promise<string | null>) | null
) {
  clerkTokenGetter = getter;
  inFlightTokenPromise = null;
}

export function setClerkAuthState(isLoaded: boolean, isSignedIn: boolean) {
  clerkSignedOutKnown = isLoaded && !isSignedIn;
  if (clerkSignedOutKnown) {
    inFlightTokenPromise = null;
  }
}

async function resolveClerkToken(): Promise<string | null> {
  if (clerkSignedOutKnown) return null;

  if (!inFlightTokenPromise) {
    const fetcher = clerkTokenGetter
      ? () => clerkTokenGetter!()
      : () => window.Clerk?.session?.getToken() ?? Promise.resolve(null);

    inFlightTokenPromise = Promise.resolve(fetcher())
      .catch(() => null)
      .finally(() => {
        inFlightTokenPromise = null;
      });
  }

  return inFlightTokenPromise;
}

/** Intercepteur pour ajouter le token Clerk automatiquement et gérer FormData */
apiClient.interceptors.request.use(
  async (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers["Content-Type"];
    }

    if (typeof window !== "undefined") {
      const urlPath = config.url?.split("?")[0] ?? "";
      if (!PUBLIC_NO_AUTH_PATHS.has(urlPath)) {
        try {
          const token = await resolveClerkToken();
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (err) {
          console.warn("Erreur lors de la récupération du token Clerk:", err);
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/** Intercepteur pour gérer les erreurs globalement */
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      console.warn("Session expirée ou non autorisée (401).");
    } else if (error.response?.status === 403) {
      console.warn("Accès refusé (403).");
    } else if (error.response?.status === 429) {
      console.warn("Rate limit atteint (429). Réessayez dans quelques instants.");
    }
    return Promise.reject(error);
  }
);

/** Extrait un message d'erreur réel retourné par l'API */
export function getApiErrorMessage(err: unknown, fallback = "Une erreur est survenue."): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: unknown; error?: unknown; detail?: unknown }
      | undefined;
    if (typeof data?.message === "string" && data.message.trim()) return data.message;
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return String(data.message[0]);
    }
    if (typeof data?.error === "string" && data.error.trim()) return data.error;
    if (typeof data?.detail === "string" && data.detail.trim()) return data.detail;
    if (err.message) return err.message;
  } else if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

/** Normalise les enveloppes API ({ success, data, timestamp } ou T direct) */
export function unwrapApiData<T>(payload: T | { data: T }): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as { data?: unknown }).data !== undefined
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

/** ---- API Functions ---- */

export const authApi = {
  sync: () => apiClient.post("/api/auth/sync"),
};

export const plansApi = {
  getAll: (filters?: Record<string, string | number | undefined>) =>
    apiClient.get("/api/plans", { params: filters }),

  mapSearch: (params: { ville?: string; categoryId?: string; q?: string }) =>
    apiClient.get("/api/plans/map-search", { params }),

  getById: (id: string) => apiClient.get(`/api/plans/${id}`),

  create: (data: CreatePlanPayload) => apiClient.post("/api/plans", data),

  update: (id: string, data: UpdatePlanPayload) =>
    apiClient.patch(`/api/plans/${id}`, data),

  delete: (id: string) => apiClient.delete(`/api/plans/${id}`),

  boost: (id: string) => apiClient.post(`/api/plans/${id}/boost`),

  favorite: (id: string) => apiClient.post(`/api/plans/${id}/favorite`),

  share: (id: string) => apiClient.post(`/api/plans/${id}/share`),

  getComments: (planId: string) =>
    apiClient.get(`/api/plans/${planId}/comments`),

  addComment: (planId: string, contenu: string, parent_id?: string | null) =>
    apiClient.post(`/api/plans/${planId}/comments`, {
      contenu,
      ...(parent_id ? { parentId: parent_id } : {}),
    }),

  deleteComment: (planId: string, commentId: string) =>
    apiClient.delete(`/api/plans/${planId}/comments/${commentId}`),

  report: (id: string, raison: ReportReason, description?: string) =>
    apiClient.post(`/api/plans/${id}/report`, {
      raison,
      ...(description ? { description } : {}),
    }),
};

export const feedApi = {
  getTop: () => apiClient.get("/api/feed/top"),
  getRecommended: (params?: {
    page?: number;
    limit?: number;
    sessionId?: string;
    refresh?: boolean;
  }) => apiClient.get("/api/feed/recommended", { params }),
  getReels: (params?: { page?: number; limit?: number; sessionId?: string }) =>
    apiClient.get("/api/reels/feed", { params }),
  trackReelEvents: (payload: ReelsEventsBatchPayload) =>
    apiClient.post("/api/reels/events", payload),
};

export const usersApi = {
  getMe: () => apiClient.get("/api/users/me"),
  updateMe: (data: UpdateProfilePayload) => {
    const payload: UpdateProfilePayload = {
      ...(data.nom !== undefined ? { nom: data.nom } : {}),
      ...(data.ville !== undefined ? { ville: data.ville } : {}),
      ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      ...(data.langue !== undefined ? { langue: data.langue } : {}),
      ...(data.theme !== undefined ? { theme: data.theme } : {}),
    };
    return apiClient.patch("/api/users/me", payload);
  },
  getById: (id: string) => apiClient.get(`/api/users/${id}`),
  follow: (id: string) => apiClient.post(`/api/users/${id}/follow`),
  getMyFavorites: () => apiClient.get("/api/users/me/favorites"),
  updateInterests: (categoryIds: string[]) =>
    apiClient.post("/api/users/me/interests", { categoryIds }),
  setCategoryHidden: (categoryId: string, hidden: boolean) =>
    apiClient.patch(`/api/users/me/categories/${categoryId}/hidden`, { hidden }),
};

export const categoriesApi = {
  getAll: () => apiClient.get("/api/categories"),
};

export const uploadApi = {
  uploadMedia: (file: File, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post<UploadMediaResponse>("/api/upload", formData, {
      timeout: 300000, // 5 min pour les vidéos
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
        }
      },
    });
  },
  getUploadSignature: (resourceType: "image" | "video") =>
    apiClient.post<UploadSignatureResponse>("/api/upload/signature", { resourceType }),

  uploadDirectToCloudinary: async (
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<UploadMediaResponse> => {
    const resourceType = file.type.startsWith("video/") ? "video" : "image";
    const sigResponse = await uploadApi.getUploadSignature(resourceType);
    const sig = unwrapApiData<UploadSignatureResponse>(sigResponse.data);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", sig.apiKey);
    formData.append("timestamp", String(sig.timestamp));
    formData.append("signature", sig.signature);
    formData.append("folder", sig.folder);

    const { data } = await axios.post<{
      secure_url: string;
      public_id: string;
      resource_type: string;
      width?: number;
      height?: number;
      duration?: number;
    }>(`https://api.cloudinary.com/v1_1/${sig.cloudName}/${resourceType}/upload`, formData, {
      timeout: 300000,
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
        }
      },
    });

    return {
      url: data.secure_url,
      publicId: data.public_id,
      resourceType: data.resource_type,
      ...(typeof data.width === "number" ? { width: data.width } : {}),
      ...(typeof data.height === "number" ? { height: data.height } : {}),
      ...(typeof data.duration === "number" ? { durationMs: Math.round(data.duration * 1000) } : {}),
    };
  },
  deleteMedia: (publicIds: string[]) =>
    apiClient.post("/api/upload/delete", { publicIds }),
};

export const searchApi = {
  search: (q: string) => apiClient.get("/api/search", { params: { q } }),
};

export const eventsApi = {
  track: (payload: TrackEventPayload) => apiClient.post("/api/events", payload),
};
