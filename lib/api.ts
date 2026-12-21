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
  typeof window !== "undefined"
    ? ""
    : process.env.PLANOKA_API_URL || process.env.NEXT_PUBLIC_API_URL || "https://planoka-api.vercel.app";

/** Interrupteur global Mock / Backend réel */
export const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "true";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

export function setClerkTokenGetter(
  _getter: (() => Promise<string | null>) | null
) {
  void _getter;
}

export function setClerkAuthState(_isLoaded: boolean, _isSignedIn: boolean) {
  void _isLoaded;
  void _isSignedIn;
}

/** Intercepteur pour gérer FormData (le JWT reste côté serveur via le proxy BFF /api/* et le cookie HttpOnly Clerk) */
apiClient.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers["Content-Type"];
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

export function isInvalidCursorError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const data = err.response?.data as { code?: string } | undefined;
  return err.response?.status === 400 && data?.code === "INVALID_CURSOR";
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

  create: (data: CreatePlanPayload) =>
    apiClient.post("/api/plans", data, { timeout: 45000 }),

  update: (id: string, data: UpdatePlanPayload) =>
    apiClient.patch(`/api/plans/${id}`, data),

  delete: (id: string) => apiClient.delete(`/api/plans/${id}`),

  boost: (id: string) => apiClient.post(`/api/plans/${id}/boost`),

  favorite: (id: string) => apiClient.post(`/api/plans/${id}/favorite`),

  share: (id: string) => apiClient.post(`/api/plans/${id}/share`),

  getComments: (planId: string, params?: { cursor?: string; limit?: number }) =>
    apiClient.get(`/api/plans/${planId}/comments`, { params }),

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
  getTop: (params?: { cursor?: string; page?: number; limit?: number }) =>
    apiClient.get("/api/feed/top", { params }),
  getRecommended: (params?: {
    cursor?: string;
    page?: number;
    limit?: number;
    sessionId?: string;
    refresh?: boolean;
  }) => apiClient.get("/api/feed/recommended", { params }),
  getReels: (params?: { cursor?: string; page?: number; limit?: number; sessionId?: string }) =>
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
      ...(data.onboardingCompleted !== undefined
        ? { onboardingCompleted: data.onboardingCompleted }
        : {}),
    };
    return apiClient.patch("/api/users/me", payload);
  },
  recordConsent: (data: {
    termsVersion: string;
    privacyVersion: string;
    rulesVersion: string;
    acceptedAt?: string;
  }) => apiClient.post("/api/me/consent", data),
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

type CachedSignaturePayload = UploadSignatureResponse & {
  allowedFormats?: string;
  context?: string;
  eager?: string;
  eagerAsync?: boolean;
  notificationUrl?: string;
};

const SIGNATURE_CACHE_TTL_MS = 60_000;
const signatureCache = new Map<
  "image" | "video",
  { data: CachedSignaturePayload; expiresAt: number }
>();

function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith("video/") ||
    /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(file.name)
  );
}

async function getCachedUploadSignature(
  resourceType: "image" | "video",
): Promise<CachedSignaturePayload> {
  const cached = signatureCache.get(resourceType);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const sigResponse = await apiClient.post<UploadSignatureResponse>(
    "/api/upload/signature",
    { resourceType },
  );
  const sig = unwrapApiData<CachedSignaturePayload>(sigResponse.data);
  signatureCache.set(resourceType, {
    data: sig,
    expiresAt: Date.now() + SIGNATURE_CACHE_TTL_MS,
  });
  return sig;
}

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

  prefetchSignature: (resourceType: "image" | "video") => {
    void getCachedUploadSignature(resourceType).catch(() => undefined);
  },

  uploadDirectToCloudinary: async (
    file: File,
    onProgress?: (percent: number) => void,
    options?: { signal?: AbortSignal }
  ): Promise<UploadMediaResponse> => {
    const resourceType = isVideoFile(file) ? "video" : "image";
    const SINGLE_REQUEST_MAX_BYTES = 12 * 1024 * 1024; // Avoid chunk boundary overhead up to 12 MB
    const CHUNK_SIZE = 6 * 1024 * 1024; // 6 MB chunks for larger files

    const sig = await getCachedUploadSignature(resourceType);

    const buildBaseForm = (blob: Blob, fileName: string) => {
      const formData = new FormData();
      formData.append("file", blob, fileName);
      formData.append("api_key", sig.apiKey);
      formData.append("timestamp", String(sig.timestamp));
      formData.append("signature", sig.signature);
      formData.append("folder", sig.folder);
      if (sig.allowedFormats) formData.append("allowed_formats", sig.allowedFormats);
      if (sig.context) formData.append("context", sig.context);
      if (sig.eager) formData.append("eager", sig.eager);
      if (sig.eagerAsync) formData.append("eager_async", "true");
      if (sig.notificationUrl) formData.append("notification_url", sig.notificationUrl);
      return formData;
    };

    const endpoint = `https://api.cloudinary.com/v1_1/${sig.cloudName}/${resourceType}/upload`;

    // Chunked upload for large files (> 12 MB) with per-chunk retry/resume
    if (file.size > SINGLE_REQUEST_MAX_BYTES) {
      const uniqueUploadId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const totalBytes = file.size;
      let start = 0;
      let lastData: {
        secure_url: string;
        public_id: string;
        resource_type: string;
        width?: number;
        height?: number;
        duration?: number;
      } | null = null;

      while (start < totalBytes) {
        const end = Math.min(start + CHUNK_SIZE, totalBytes);
        const chunk = file.slice(start, end);
        const contentRange = `bytes ${start}-${end - 1}/${totalBytes}`;

        let attempt = 0;
        while (attempt < 3) {
          try {
            const { data } = await axios.post(endpoint, buildBaseForm(chunk, file.name), {
              timeout: 300000,
              signal: options?.signal,
              headers: {
                "X-Unique-Upload-Id": uniqueUploadId,
                "Content-Range": contentRange,
              },
              onUploadProgress: (evt) => {
                if (onProgress && evt.total) {
                  const chunkUploaded = (evt.loaded / evt.total) * (end - start);
                  const pct = Math.min(95, Math.round(((start + chunkUploaded) * 95) / totalBytes));
                  onProgress(pct);
                }
              },
            });
            lastData = data;
            break;
          } catch (err) {
            attempt += 1;
            const isTransient =
              axios.isAxiosError(err) &&
              (!err.response || err.code === "ECONNABORTED" || err.response.status >= 500);
            if (!isTransient || attempt >= 3) throw err;
            await new Promise((r) => setTimeout(r, 800 * attempt));
          }
        }
        start = end;
      }

      onProgress?.(99);
      if (!lastData) throw new Error("Upload chunked incomplet");
      return {
        url: lastData.secure_url,
        publicId: lastData.public_id,
        resourceType: lastData.resource_type,
        ...(typeof lastData.width === "number" ? { width: lastData.width } : {}),
        ...(typeof lastData.height === "number" ? { height: lastData.height } : {}),
        ...(typeof lastData.duration === "number"
          ? { durationMs: Math.round(lastData.duration * 1000) }
          : {}),
      };
    }

    const attemptUpload = async (): Promise<UploadMediaResponse> => {
      const { data } = await axios.post<{
        secure_url: string;
        public_id: string;
        resource_type: string;
        width?: number;
        height?: number;
        duration?: number;
      }>(endpoint, buildBaseForm(file, file.name), {
        timeout: 600000,
        signal: options?.signal,
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.min(95, Math.round((evt.loaded * 95) / evt.total)));
          }
        },
      });

      onProgress?.(99);
      return {
        url: data.secure_url,
        publicId: data.public_id,
        resourceType: data.resource_type,
        ...(typeof data.width === "number" ? { width: data.width } : {}),
        ...(typeof data.height === "number" ? { height: data.height } : {}),
        ...(typeof data.duration === "number" ? { durationMs: Math.round(data.duration * 1000) } : {}),
      };
    };

    try {
      return await attemptUpload();
    } catch (err) {
      const isTransient =
        axios.isAxiosError(err) &&
        (!err.response || err.code === "ECONNABORTED" || err.response.status >= 500);
      if (!isTransient) throw err;
      onProgress?.(0);
      return await attemptUpload();
    }
  },
  deleteMedia: (publicIds: string[]) =>
    apiClient.post("/api/upload/delete", { publicIds }),
};

export const musicApi = {
  getTrending: (params?: { limit?: number; genre?: string }) =>
    apiClient.get("/api/music/trending", { params }),
  search: (q: string, params?: { limit?: number }) =>
    apiClient.get("/api/music/search", { params: { q, ...params } }),
  getStreamUrl: (trackId: string) =>
    `/api/music/stream/${encodeURIComponent(trackId)}`,
};

export const searchApi = {
  search: (q: string, params?: { cursor?: string; limit?: number }) =>
    apiClient.get("/api/search", { params: { q, ...params } }),
};

export const eventsApi = {
  track: (payload: TrackEventPayload) => apiClient.post("/api/events", payload),
};

export const notificationsApi = {
  list: (params: { cursor?: string; page?: number; limit?: number } = {}) =>
    apiClient.get("/api/notifications", { params }),
  getUnreadCount: () =>
    apiClient.get<{ unreadCount: number }>("/api/notifications/unread-count"),
  markRead: (body: { ids?: string[]; all?: boolean }) =>
    apiClient.patch("/api/notifications/read", body),
  markAsRead: (id: string) =>
    apiClient.patch("/api/notifications/read", { ids: [id] }),
  markAllAsRead: () =>
    apiClient.patch("/api/notifications/read", { all: true }),
  getPreferences: () =>
    apiClient.get("/api/notifications/preferences"),
  updatePreferences: (data: {
    pushEnabled?: boolean;
    newFollower?: boolean;
    boost?: boolean;
    categoryPlans?: boolean;
    planStatus?: boolean;
    commentsInApp?: boolean;
  }) => apiClient.patch("/api/notifications/preferences", data),
  sendTestPush: () =>
    apiClient.post<{ success: boolean; delivered: number }>("/api/notifications/test"),
  getVapidPublicKey: () =>
    apiClient.get<{ publicKey: string | null; enabled: boolean }>("/api/notifications/vapid-public-key"),
  subscribePush: (subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userAgent?: string;
    locale?: "fr" | "en";
  }) => apiClient.post("/api/push/subscription", subscription),
  unsubscribePush: (endpoint: string) =>
    apiClient.delete("/api/push/subscription", { data: { endpoint } }),
};
