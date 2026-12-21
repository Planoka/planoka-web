"use client";

import { create } from "zustand";
import { uploadApi, getApiErrorMessage } from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import type { UploadedMediaDraft } from "@/lib/media-builder";

export type UploadItemStatus = "uploading" | "ready" | "error";

export interface ManagedUploadItem {
  id: string;
  kind: "image" | "video";
  file: File;
  progress: number;
  status: UploadItemStatus;
  error?: string;
  result?: UploadedMediaDraft;
  promise?: Promise<UploadedMediaDraft>;
  controller?: AbortController;
}

export interface DetachedUploadBatch {
  hasItems: boolean;
  getCurrentProgress: () => number;
  subscribeProgress: (cb: (percent: number) => void) => () => void;
  awaitAllReady: () => Promise<{
    photos: UploadedMediaDraft[];
    video: UploadedMediaDraft | null;
  }>;
  cleanup: () => void;
  abort: () => void;
}

interface UploadManagerState {
  items: ManagedUploadItem[];
  startPhotoUploads: (files: File[]) => void;
  startVideoUpload: (
    file: File,
    meta?: { width?: number; height?: number; durationMs?: number }
  ) => void;
  retryItem: (id: string) => void;
  removeItem: (id: string) => void;
  clearAll: () => void;
  awaitAllReady: () => Promise<{
    photos: UploadedMediaDraft[];
    video: UploadedMediaDraft | null;
  }>;
  handoffBatch: () => DetachedUploadBatch;
}

function makeItemId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;
}

// Tracks both active form items and detached background publish batches
const runtimeItems = new Map<string, ManagedUploadItem>();
const itemListeners = new Map<string, Set<() => void>>();

function notifyItemListeners(id: string) {
  itemListeners.get(id)?.forEach((cb) => cb());
}

export const useUploadManager = create<UploadManagerState>((set, get) => {
  const patchItem = (id: string, patch: Partial<ManagedUploadItem>) => {
    const existing = runtimeItems.get(id);
    if (existing) {
      runtimeItems.set(id, { ...existing, ...patch });
    }
    set((state) => ({
      items: state.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
    notifyItemListeners(id);
  };

  const runUpload = (
    item: ManagedUploadItem,
    meta?: { width?: number; height?: number; durationMs?: number }
  ): Promise<UploadedMediaDraft> => {
    const controller = new AbortController();
    const promise = (async (): Promise<UploadedMediaDraft> => {
      try {
        const fileToUpload =
          item.kind === "image"
            ? await compressImageForUpload(item.file, 1600, 0.82)
            : item.file;
        const res = await uploadApi.uploadDirectToCloudinary(
          fileToUpload,
          (pct) => {
            patchItem(item.id, { progress: pct });
          },
          { signal: controller.signal }
        );
        const draft: UploadedMediaDraft = {
          url: res.url,
          publicId: res.publicId,
          width: res.width ?? meta?.width,
          height: res.height ?? meta?.height,
          ...(item.kind === "video"
            ? { durationMs: res.durationMs ?? meta?.durationMs }
            : {}),
        };
        patchItem(item.id, {
          status: "ready",
          progress: 100,
          result: draft,
          error: undefined,
        });
        return draft;
      } catch (err) {
        const msg = getApiErrorMessage(err, "Échec de l'envoi");
        patchItem(item.id, { status: "error", error: msg });
        throw err;
      }
    })();

    patchItem(item.id, {
      controller,
      promise,
      status: "uploading",
      error: undefined,
    });
    return promise;
  };

  const resolveItems = async (targetItems: ManagedUploadItem[]) => {
    const results = await Promise.all(
      targetItems.map(async (item) => {
        const live = runtimeItems.get(item.id) ?? item;
        if (live.status === "ready" && live.result) {
          return { kind: live.kind, draft: live.result };
        }
        if (live.status === "error") {
          const draft = await runUpload(live);
          return { kind: live.kind, draft };
        }
        if (live.promise) {
          const draft = await live.promise;
          return { kind: live.kind, draft };
        }
        const draft = await runUpload(live);
        return { kind: live.kind, draft };
      })
    );

    const photos = results.filter((r) => r.kind === "image").map((r) => r.draft);
    const video = results.find((r) => r.kind === "video")?.draft ?? null;
    return { photos, video };
  };

  return {
    items: [],

    startPhotoUploads: (files) => {
      const prevVideos = get().items.filter((it) => it.kind === "video");
      prevVideos.forEach((v) => {
        v.controller?.abort();
        runtimeItems.delete(v.id);
      });

      const newItems: ManagedUploadItem[] = files.map((file) => ({
        id: makeItemId(file),
        kind: "image",
        file,
        progress: 0,
        status: "uploading",
      }));

      newItems.forEach((it) => runtimeItems.set(it.id, it));
      set((state) => ({
        items: [...state.items.filter((it) => it.kind === "image"), ...newItems].slice(0, 10),
      }));

      newItems.forEach((item) => {
        void runUpload(item).catch(() => undefined);
      });
    },

    startVideoUpload: (file, meta) => {
      get().items.forEach((it) => {
        it.controller?.abort();
        runtimeItems.delete(it.id);
      });

      const item: ManagedUploadItem = {
        id: makeItemId(file),
        kind: "video",
        file,
        progress: 0,
        status: "uploading",
      };
      runtimeItems.set(item.id, item);
      set({ items: [item] });
      void runUpload(item, meta).catch(() => undefined);
    },

    retryItem: (id) => {
      const target = runtimeItems.get(id) ?? get().items.find((it) => it.id === id);
      if (!target) return;
      void runUpload(target).catch(() => undefined);
    },

    removeItem: (id) => {
      const target = runtimeItems.get(id) ?? get().items.find((it) => it.id === id);
      target?.controller?.abort();
      runtimeItems.delete(id);
      itemListeners.delete(id);
      set((state) => ({
        items: state.items.filter((it) => it.id !== id),
      }));
    },

    clearAll: () => {
      get().items.forEach((it) => {
        it.controller?.abort();
        runtimeItems.delete(it.id);
        itemListeners.delete(it.id);
      });
      set({ items: [] });
    },

    awaitAllReady: async () => resolveItems(get().items),

    handoffBatch: (): DetachedUploadBatch => {
      const captured = [...get().items];
      const ids = captured.map((it) => it.id);
      // Clear form store without aborting active background uploads
      set({ items: [] });

      const getCurrentProgress = () => {
        if (ids.length === 0) return 100;
        const sum = ids.reduce((acc, id) => {
          const live = runtimeItems.get(id);
          return acc + (live?.progress ?? 0);
        }, 0);
        return Math.round(sum / ids.length);
      };

      return {
        hasItems: captured.length > 0,
        getCurrentProgress,
        subscribeProgress: (cb) => {
          const listener = () => cb(getCurrentProgress());
          for (const id of ids) {
            let setForId = itemListeners.get(id);
            if (!setForId) {
              setForId = new Set();
              itemListeners.set(id, setForId);
            }
            setForId.add(listener);
          }
          cb(getCurrentProgress());
          return () => {
            for (const id of ids) {
              itemListeners.get(id)?.delete(listener);
            }
          };
        },
        awaitAllReady: () => resolveItems(captured),
        cleanup: () => {
          for (const id of ids) {
            runtimeItems.delete(id);
            itemListeners.delete(id);
          }
        },
        abort: () => {
          for (const id of ids) {
            runtimeItems.get(id)?.controller?.abort();
            runtimeItems.delete(id);
            itemListeners.delete(id);
          }
        },
      };
    },
  };
});
