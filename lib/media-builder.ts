import type { PlanMediaItem, UploadMediaResponse } from "../types";

export const MAX_PLAN_MEDIA = 10;

export interface UploadedMediaDraft {
  url: string;
  publicId?: string;
  width?: number;
  height?: number;
  posterUrl?: string;
  streamUrl?: string;
  durationMs?: number;
  processingStatus?: UploadMediaResponse["processingStatus"];
}

export function reorderMediaItems<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function buildPlanMediaPayload(
  photos: UploadedMediaDraft[],
  video?: UploadedMediaDraft | null
): PlanMediaItem[] {
  if (video && photos.length > 0) {
    throw new Error("Un plan contient soit une vidéo, soit des photos, jamais les deux.");
  }

  if (video) {
    return [
      {
        type: "VIDEO",
        position: 0,
        url: video.url,
        ...(video.publicId ? { publicId: video.publicId } : {}),
        ...(typeof video.width === "number" ? { width: video.width } : {}),
        ...(typeof video.height === "number" ? { height: video.height } : {}),
        ...(video.posterUrl ? { posterUrl: video.posterUrl } : {}),
        ...(video.streamUrl ? { streamUrl: video.streamUrl } : {}),
        ...(typeof video.durationMs === "number" ? { durationMs: video.durationMs } : {}),
      },
    ];
  }

  if (photos.length > MAX_PLAN_MEDIA) {
    throw new Error(`Maximum ${MAX_PLAN_MEDIA} photos autorisées par plan.`);
  }

  return photos.map((photo, index) => ({
    type: "PHOTO",
    position: index,
    url: photo.url,
    ...(photo.publicId ? { publicId: photo.publicId } : {}),
    ...(typeof photo.width === "number" ? { width: photo.width } : {}),
    ...(typeof photo.height === "number" ? { height: photo.height } : {}),
  }));
}

/** Filtre les champs acceptés par PlanMediaDto côté planoka-api (exclut processingStatus). */
export function sanitizePlanMediaForUpdate(media: PlanMediaItem[]): PlanMediaItem[] {
  return media.map((item, idx) => ({
    type: item.type,
    position: idx,
    url: item.url,
    ...(item.publicId ? { publicId: item.publicId } : {}),
    ...(typeof item.width === "number" ? { width: item.width } : {}),
    ...(typeof item.height === "number" ? { height: item.height } : {}),
    ...(typeof item.durationMs === "number" ? { durationMs: item.durationMs } : {}),
    ...(item.streamUrl ? { streamUrl: item.streamUrl } : {}),
    ...(item.posterUrl ? { posterUrl: item.posterUrl } : {}),
  }));
}

