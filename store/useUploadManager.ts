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
}

function makeItemId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useUploadManager = create<UploadManagerState>((set, get) => {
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
            set((state) => ({
              items: state.items.map((it) =>
                it.id === item.id ? { ...it, progress: pct } : it
              ),
            }));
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
        set((state) => ({
          items: state.items.map((it) =>
            it.id === item.id
              ? { ...it, status: "ready", progress: 100, result: draft, error: undefined }
              : it
          ),
        }));
        return draft;
      } catch (err) {
        const msg = getApiErrorMessage(err, "Échec de l'envoi");
        set((state) => ({
          items: state.items.map((it) =>
            it.id === item.id ? { ...it, status: "error", error: msg } : it
          ),
        }));
        throw err;
      }
    })();

    set((state) => ({
      items: state.items.map((it) =>
        it.id === item.id ? { ...it, controller, promise, status: "uploading", error: undefined } : it
      ),
    }));
    return promise;
  };

  return {
    items: [],

    startPhotoUploads: (files) => {
      // Exclusive media: cancel any active video upload
      const prevVideos = get().items.filter((it) => it.kind === "video");
      prevVideos.forEach((v) => v.controller?.abort());

      const newItems: ManagedUploadItem[] = files.map((file) => ({
        id: makeItemId(file),
        kind: "image",
        file,
        progress: 0,
        status: "uploading",
      }));

      set((state) => ({
        items: [...state.items.filter((it) => it.kind === "image"), ...newItems].slice(0, 10),
      }));

      // Upload all photos in parallel immediately
      newItems.forEach((item) => {
        void runUpload(item).catch(() => undefined);
      });
    },

    startVideoUpload: (file, meta) => {
      // Exclusive media: abort previous uploads
      get().items.forEach((it) => it.controller?.abort());

      const item: ManagedUploadItem = {
        id: makeItemId(file),
        kind: "video",
        file,
        progress: 0,
        status: "uploading",
      };
      set({ items: [item] });
      void runUpload(item, meta).catch(() => undefined);
    },

    retryItem: (id) => {
      const target = get().items.find((it) => it.id === id);
      if (!target) return;
      void runUpload(target).catch(() => undefined);
    },

    removeItem: (id) => {
      const target = get().items.find((it) => it.id === id);
      target?.controller?.abort();
      set((state) => ({
        items: state.items.filter((it) => it.id !== id),
      }));
    },

    clearAll: () => {
      get().items.forEach((it) => it.controller?.abort());
      set({ items: [] });
    },

    awaitAllReady: async () => {
      const current = get().items;
      const results = await Promise.all(
        current.map(async (item) => {
          if (item.status === "ready" && item.result) {
            return { kind: item.kind, draft: item.result };
          }
          if (item.status === "error") {
            const draft = await runUpload(item);
            return { kind: item.kind, draft };
          }
          if (item.promise) {
            const draft = await item.promise;
            return { kind: item.kind, draft };
          }
          const draft = await runUpload(item);
          return { kind: item.kind, draft };
        })
      );

      const photos = results.filter((r) => r.kind === "image").map((r) => r.draft);
      const video = results.find((r) => r.kind === "video")?.draft ?? null;
      return { photos, video };
    },
  };
});
