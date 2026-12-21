import { getCloudinaryImageUrl, getCloudinaryVideoPoster, getCloudinaryVideoUrl } from "@/lib/utils";
import type {
  Category,
  Comment,
  FeedSource,
  Locale,
  LocationSource,
  MediaType,
  Plan,
  PlanMediaItem,
  PlanMusic,
  PlanStatus,
  PublicUserProfile,
  ReelFormat,
  ReelItem,
  ReelMediaItem,
  ReelsFeedResponse,
  Theme,
  User,
  UserRole,
  VideoProcessingStatus,
} from "@/types";

type RawRecord = Record<string, unknown>;

function normalizeLocale(val: unknown): Locale {
  const s = String(val ?? "fr").toLowerCase();
  return s === "en" ? "en" : "fr";
}

function normalizeTheme(val: unknown): Theme {
  const s = String(val ?? "system").toLowerCase();
  if (s === "light" || s === "dark") return s;
  return "system";
}

function normalizeRole(val: unknown): UserRole {
  const s = String(val ?? "user").toLowerCase();
  if (s === "admin" || s === "moderator") return s;
  return "user";
}

/** Normalise un objet utilisateur renvoyé par planoka-api (camelCase Prisma) vers User */
export function normalizeUser(raw: unknown): User {
  const u = (raw ?? {}) as RawRecord;
  return {
    id: String(u.id ?? ""),
    clerk_id: String(u.clerkId ?? u.clerk_id ?? ""),
    nom: String(u.nom ?? ""),
    email: String(u.email ?? ""),
    avatar_url:
      getCloudinaryImageUrl(String(u.avatarUrl ?? u.avatar_url ?? ""), 160, "fill") ??
      String(u.avatarUrl ?? u.avatar_url ?? ""),
    role: normalizeRole(u.role),
    langue: normalizeLocale(u.langue),
    theme: normalizeTheme(u.theme),
    ville: (u.ville as string | null | undefined) ?? null,
    onboardingCompletedAt: (u.onboardingCompletedAt as string | null | undefined) ?? null,
    termsVersion: (u.termsVersion as string | null | undefined) ?? null,
    privacyVersion: (u.privacyVersion as string | null | undefined) ?? null,
    rulesVersion: (u.rulesVersion as string | null | undefined) ?? null,
    consentAcceptedAt: (u.consentAcceptedAt as string | null | undefined) ?? null,
    created_at: String(u.createdAt ?? u.created_at ?? new Date().toISOString()),
    updated_at: String(u.updatedAt ?? u.updated_at ?? new Date().toISOString()),
  };
}

/** Normalise une catégorie renvoyée par planoka-api (nomFr/nomEn) vers Category */
export function normalizeCategory(raw: unknown): Category {
  const c = (raw ?? {}) as RawRecord;
  return {
    id: String(c.id ?? ""),
    nom_fr: String(c.nomFr ?? c.nom_fr ?? c.nom ?? ""),
    nom_en: String(c.nomEn ?? c.nom_en ?? c.nomFr ?? c.nom_fr ?? ""),
    slug: String(c.slug ?? ""),
    icone: String(c.icone ?? "Sparkles"),
    couleur: String(c.couleur ?? "#E8610A"),
  };
}

function normalizePlanStatus(val: unknown): PlanStatus {
  const s = String(val ?? "active").toLowerCase();
  if (s === "pending" || s === "rejected" || s === "archived") return s;
  return "active";
}

function normalizeFeedSource(val: unknown): FeedSource | undefined {
  const s = String(val ?? "").toUpperCase();
  if (s === "INTEREST" || s === "FOLLOWING" || s === "DISCOVERY") return s;
  return undefined;
}

function normalizeReelFormat(val: unknown): ReelFormat | undefined {
  const s = String(val ?? "").toUpperCase();
  if (s === "VIDEO" || s === "PHOTOS" || s === "NONE") return s;
  return undefined;
}

function normalizeLocationSource(val: unknown): LocationSource | undefined {
  const source = String(val ?? "").toUpperCase();
  return source === "GPS" || source === "CITY" ? source : undefined;
}

function normalizeProcessingStatus(val: unknown): VideoProcessingStatus | undefined {
  const s = String(val ?? "").toUpperCase();
  if (s === "PROCESSING" || s === "READY" || s === "FAILED") return s;
  return undefined;
}

export function mapPlanMedia(rawMedia: unknown): PlanMediaItem[] | undefined {
  if (!Array.isArray(rawMedia) || rawMedia.length === 0) return undefined;
  const items: PlanMediaItem[] = [];
  rawMedia.forEach((entry, idx) => {
    if (!entry || typeof entry !== "object") return;
    const m = entry as RawRecord;
    const rawUrl = String(m.url ?? "").trim();
    if (!rawUrl) return;
    const rawType = String(m.type ?? "").toUpperCase();
    const type = rawType === "VIDEO" ? "VIDEO" : "PHOTO";
    const optimizedUrl =
      type === "VIDEO"
        ? (getCloudinaryVideoUrl(rawUrl) ?? rawUrl)
        : (getCloudinaryImageUrl(rawUrl, 1080) ?? rawUrl);
    const rawPoster = typeof m.posterUrl === "string" ? m.posterUrl : undefined;
    const optimizedPoster =
      type === "VIDEO"
        ? (getCloudinaryImageUrl(rawPoster, 720) ?? getCloudinaryVideoPoster(rawUrl))
        : undefined;
    items.push({
      type,
      position: typeof m.position === "number" ? m.position : idx,
      url: optimizedUrl,
      publicId: typeof m.publicId === "string" ? m.publicId : undefined,
      width: typeof m.width === "number" ? m.width : undefined,
      height: typeof m.height === "number" ? m.height : undefined,
      posterUrl: optimizedPoster,
      streamUrl: typeof m.streamUrl === "string" ? m.streamUrl : undefined,
      durationMs: typeof m.durationMs === "number" ? m.durationMs : undefined,
      processingStatus: normalizeProcessingStatus(m.processingStatus),
    });
  });
  if (items.length === 0) return undefined;
  return items.sort((a, b) => a.position - b.position);
}

function normalizePlanMusic(raw: RawRecord): PlanMusic | null {
  const nested =
    raw.music && typeof raw.music === "object" ? (raw.music as RawRecord) : null;
  const trackId = String(
    nested?.trackId ?? raw.musicTrackId ?? raw.music_track_id ?? ""
  ).trim();
  if (!trackId) return null;
  return {
    trackId,
    title: String(nested?.title ?? raw.musicTitle ?? raw.music_title ?? ""),
    artist: String(nested?.artist ?? raw.musicArtist ?? raw.music_artist ?? ""),
    artworkUrl:
      (nested?.artworkUrl as string | null | undefined) ??
      (raw.musicArtworkUrl as string | null | undefined) ??
      (raw.music_artwork_url as string | null | undefined) ??
      null,
    startSec: Number(
      nested?.startSec ?? raw.musicStartSec ?? raw.music_start_sec ?? 0
    ),
    muteVideoAudio: Boolean(
      nested?.muteVideoAudio ??
        raw.muteVideoAudio ??
        raw.mute_video_audio ??
        false
    ),
  };
}

/** Normalise un plan renvoyé par planoka-api (camelCase Prisma + format média v2) vers Plan */
export function normalizePlan(raw: unknown): Plan {
  const p = (raw ?? {}) as RawRecord;
  const rawCategories = Array.isArray(p.categories) ? p.categories : [];
  const normalizedCategories: Category[] = rawCategories
    .map((item) => {
      if (item && typeof item === "object" && "category" in item) {
        return normalizeCategory((item as RawRecord).category);
      }
      return normalizeCategory(item);
    })
    .filter((c) => Boolean(c.id || c.slug || c.nom_fr));

  const primaryCategoryRaw = p.category ?? null;
  const category = primaryCategoryRaw
    ? normalizeCategory(primaryCategoryRaw)
    : normalizedCategories[0];
  const categories =
    normalizedCategories.length > 0 ? normalizedCategories : category ? [category] : undefined;

  const rawAuthor = p.user ?? p.author ?? null;
  const author = rawAuthor ? normalizeUser(rawAuthor) : undefined;

  const normalizedMedia = mapPlanMedia(p.media);
  const mediaPhotos = normalizedMedia?.filter((m) => m.type === "PHOTO").map((m) => m.url) ?? [];
  const mediaVideo = normalizedMedia?.find((m) => m.type === "VIDEO");

  const rawImages = Array.isArray(p.images) ? p.images : [];
  const parsedImages = rawImages
    .map((img) => {
      if (typeof img === "string") return img;
      if (img && typeof img === "object" && "url" in img) {
        return String((img as RawRecord).url ?? "");
      }
      return "";
    })
    .filter(Boolean);

  const fallbackImage = (p.imageUrl ?? p.image_url ?? mediaVideo?.posterUrl ?? null) as string | null;
  const rawImageList =
    mediaPhotos.length > 0
      ? mediaPhotos
      : parsedImages.length > 0
        ? parsedImages
        : fallbackImage
          ? [fallbackImage]
          : [];
  const images =
    rawImageList.length > 0
      ? rawImageList.map((img) => getCloudinaryImageUrl(img, 1080) ?? img)
      : undefined;
  const imageUrl = (images?.[0] ?? (fallbackImage ? (getCloudinaryImageUrl(fallbackImage, 1080) ?? fallbackImage) : null)) as string | null;
  const rawVideoUrl = (mediaVideo?.url ??
    p.videoUrl ??
    p.video_url ??
    null) as string | null;
  const videoUrl = rawVideoUrl ? (getCloudinaryVideoUrl(rawVideoUrl) ?? rawVideoUrl) : null;

  let mediaType: MediaType = "none";
  if (videoUrl) mediaType = "video";
  else if (imageUrl) mediaType = "image";
  else if (p.mediaType === "image" || p.mediaType === "video") mediaType = p.mediaType;

  const count = (p._count ?? {}) as RawRecord;
  const parsedLat =
    p.latitude != null && p.latitude !== "" && Number.isFinite(Number(p.latitude))
      ? Number(p.latitude)
      : null;
  const parsedLng =
    p.longitude != null && p.longitude !== "" && Number.isFinite(Number(p.longitude))
      ? Number(p.longitude)
      : null;

  const rawCategoryIds = Array.isArray(p.categoryIds)
    ? p.categoryIds.map((id) => String(id ?? "").trim()).filter(Boolean)
    : [];
  const primaryCategoryId = String(
    category?.id ?? p.categoryId ?? p.categorieId ?? p.categorie_id ?? rawCategoryIds[0] ?? ""
  );
  const categoryIdsSet = new Set<string>(rawCategoryIds);
  if (primaryCategoryId) categoryIdsSet.add(primaryCategoryId);
  normalizedCategories.forEach((c) => {
    if (c.id) categoryIdsSet.add(c.id);
  });
  const categoryIds = categoryIdsSet.size > 0 ? Array.from(categoryIdsSet) : undefined;

  return {
    id: String(p.id ?? ""),
    user_id: String(p.userId ?? p.user_id ?? author?.id ?? ""),
    categorie_id: primaryCategoryId,
    category_ids: categoryIds,
    titre: String(p.titre ?? ""),
    description: String(p.description ?? ""),
    ville: String(p.ville ?? ""),
    budget: typeof p.budget === "string" && p.budget.trim() ? p.budget.trim() : null,
    whatsapp: typeof p.whatsapp === "string" && p.whatsapp.trim() ? p.whatsapp.trim() : null,
    image_url: imageUrl,
    images,
    video_url: videoUrl,
    media_type: mediaType,
    boosts_count: Number(p.boostsCount ?? p.boosts_count ?? count.boosts ?? 0),
    favorites_count: Number(p.favoritesCount ?? p.favorites_count ?? count.favorites ?? 0),
    comments_count: Number(p.commentsCount ?? p.comments_count ?? count.comments ?? 0),
    shares_count: Number(p.sharesCount ?? p.shares_count ?? 0),
    views_count: Number(p.viewsCount ?? p.views_count ?? count.views ?? 0),
    status: normalizePlanStatus(p.status),
    is_featured: Boolean(p.isFeatured ?? p.is_featured ?? false),
    created_at: String(p.createdAt ?? p.created_at ?? new Date().toISOString()),
    updated_at: String(p.updatedAt ?? p.updated_at ?? new Date().toISOString()),
    latitude: parsedLat,
    longitude: parsedLng,
    location_source: normalizeLocationSource(p.locationSource ?? p.location_source),
    author,
    category,
    categories,
    is_boosted: typeof p.isBoosted === "boolean" ? p.isBoosted : (p.is_boosted as boolean | undefined),
    is_favorited: typeof p.isFavorited === "boolean" ? p.isFavorited : (p.is_favorited as boolean | undefined),
    source: normalizeFeedSource(p.source),
    show_in_reels:
      typeof p.showInReels === "boolean"
        ? p.showInReels
        : typeof p.show_in_reels === "boolean"
          ? p.show_in_reels
          : undefined,
    reel_format: normalizeReelFormat(p.reelFormat ?? p.reel_format),
    media: normalizedMedia,
    music: normalizePlanMusic(p),
  };
}

/** Normalise un item Reel renvoyé par GET /api/reels/feed */
export function normalizeReelItem(raw: unknown): ReelItem {
  const r = (raw ?? {}) as RawRecord;
  const media: ReelMediaItem[] = (mapPlanMedia(r.media) ?? []).map(
    ({ url, type, width, height, posterUrl, streamUrl, durationMs }) => ({
      url,
      type,
      width,
      height,
      posterUrl,
      streamUrl,
      durationMs,
    })
  );

  const rawCategories = Array.isArray(r.categories) ? r.categories : [];
  const categories = rawCategories
    .map((c) => {
      if (c && typeof c === "object" && "category" in c) {
        return normalizeCategory((c as RawRecord).category);
      }
      return normalizeCategory(c);
    })
    .filter((c) => Boolean(c.id || c.slug || c.nom_fr));

  const countersRaw = (r.counters ?? {}) as RawRecord;
  const viewerRaw = (r.viewerState ?? {}) as RawRecord;
  const rawFormat = normalizeReelFormat(r.reelFormat) ?? "NONE";
  const rawCategoryIds = Array.isArray(r.categoryIds)
    ? r.categoryIds.map((id) => String(id ?? "").trim()).filter(Boolean)
    : [];
  const categoryIdsSet = new Set<string>(rawCategoryIds);
  categories.forEach((c) => {
    if (c.id) categoryIdsSet.add(c.id);
  });
  const categoryIds = categoryIdsSet.size > 0 ? Array.from(categoryIdsSet) : undefined;

  return {
    planId: String(r.planId ?? r.id ?? ""),
    reelFormat: rawFormat,
    media,
    music: normalizePlanMusic(r),
    title: String(r.title ?? r.titre ?? ""),
    description: typeof r.description === "string" && r.description.trim() ? r.description.trim() : undefined,
    ville: String(r.ville ?? ""),
    categories,
    categoryIds,
    author: r.author && typeof r.author === "object" ? normalizeUser(r.author) : undefined,
    counters: {
      boosts: Number(countersRaw.boosts ?? 0),
      favorites: Number(countersRaw.favorites ?? 0),
      comments: Number(countersRaw.comments ?? 0),
      shares: Number(countersRaw.shares ?? 0),
    },
    viewerState: {
      boosted: Boolean(viewerRaw.boosted ?? false),
      favorited: Boolean(viewerRaw.favorited ?? false),
    },
    source: normalizeFeedSource(r.source),
  };
}

export function normalizeReelsFeedResponse(
  responseBody: unknown,
  headerSessionId?: string | null
): ReelsFeedResponse {
  const root = (responseBody ?? {}) as RawRecord;
  const inner = ((root.data ?? root) ?? {}) as RawRecord;
  const rawItems = Array.isArray(inner.items) ? inner.items : Array.isArray(inner) ? inner : [];
  return {
    page: Number(inner.page ?? 1),
    sessionId:
      typeof inner.sessionId === "string" && inner.sessionId
        ? inner.sessionId
        : (headerSessionId ?? undefined),
    nextCursor: typeof inner.nextCursor === "string" ? inner.nextCursor : null,
    hasMore: Boolean(inner.hasMore),
    items: rawItems.map(normalizeReelItem),
  };
}

export interface PaginatedPlansPage {
  items: Plan[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function extractPaginatedPlans(responseBody: unknown): PaginatedPlansPage {
  const root = (responseBody ?? {}) as RawRecord;
  const inner = (root.data ?? root) as unknown;

  if (Array.isArray(inner)) {
    return {
      items: inner.map(normalizePlan),
      nextCursor: null,
      hasMore: false,
    };
  }
  if (inner && typeof inner === "object") {
    const obj = inner as RawRecord;
    const rawItems = Array.isArray(obj.items)
      ? obj.items
      : Array.isArray(obj.data)
        ? obj.data
        : Array.isArray(obj.plans)
          ? obj.plans
          : [];
    return {
      items: rawItems.map(normalizePlan),
      nextCursor: typeof obj.nextCursor === "string" ? obj.nextCursor : null,
      hasMore: Boolean(obj.hasMore),
    };
  }
  return { items: [], nextCursor: null, hasMore: false };
}

/** Extrait et normalise une liste de plans depuis différentes enveloppes API */
export function extractPlansArray(responseBody: unknown): Plan[] {
  return extractPaginatedPlans(responseBody).items;
}

/** Normalise un commentaire renvoyé par planoka-api */
export function normalizeComment(raw: unknown): Comment {
  const c = (raw ?? {}) as RawRecord;
  const rawAuthor = c.user ?? c.author ?? null;
  const author = rawAuthor ? normalizeUser(rawAuthor) : undefined;
  const rawReplies = Array.isArray(c.replies) ? c.replies : [];

  return {
    id: String(c.id ?? ""),
    plan_id: String(c.planId ?? c.plan_id ?? ""),
    user_id: String(c.userId ?? c.user_id ?? author?.id ?? ""),
    parent_id: (c.parentId ?? c.parent_id ?? null) as string | null,
    contenu: String(c.contenu ?? ""),
    created_at: String(c.createdAt ?? c.created_at ?? new Date().toISOString()),
    author,
    replies: rawReplies.length > 0 ? rawReplies.map(normalizeComment) : undefined,
  };
}

/** Extrait et normalise une liste de commentaires, en reconstruisant l'arbre replies si plat */
export function extractCommentsArray(responseBody: unknown): Comment[] {
  const root = (responseBody ?? {}) as RawRecord;
  const inner = (root.data ?? root) as unknown;

  let rawList: unknown[] = [];
  if (Array.isArray(inner)) {
    rawList = inner;
  } else if (inner && typeof inner === "object") {
    const obj = inner as RawRecord;
    if (Array.isArray(obj.items)) rawList = obj.items;
    else if (Array.isArray(obj.data)) rawList = obj.data;
    else if (Array.isArray(obj.comments)) rawList = obj.comments;
  }

  const normalized = rawList.map(normalizeComment);
  const alreadyNested = normalized.some((c) => c.replies && c.replies.length > 0);
  if (alreadyNested) {
    return normalized.filter((c) => !c.parent_id);
  }

  const byId = new Map<string, Comment>();
  for (const comment of normalized) {
    byId.set(comment.id, { ...comment, replies: [] });
  }

  const roots: Comment[] = [];
  for (const comment of byId.values()) {
    if (comment.parent_id && byId.has(comment.parent_id)) {
      byId.get(comment.parent_id)!.replies!.push(comment);
    } else {
      roots.push(comment);
    }
  }
  return roots;
}

/** Normalise un profil public créateur renvoyé par GET /api/users/:id */
export function normalizePublicUser(raw: unknown): PublicUserProfile {
  const u = (raw ?? {}) as RawRecord;
  const base = normalizeUser(u);
  const count = (u._count ?? {}) as RawRecord;
  const rawPlans = Array.isArray(u.plans) ? u.plans : undefined;

  return {
    ...base,
    bio: (u.bio as string | null | undefined) ?? null,
    followers_count: Number(u.followersCount ?? u.followers_count ?? count.followers ?? 0),
    following_count: Number(u.followingCount ?? u.following_count ?? count.following ?? 0),
    plans_count: Number(
      u.plansCount ?? u.plans_count ?? count.plans ?? (rawPlans ? rawPlans.length : 0)
    ),
    likes_count:
      typeof u.likesCount === "number"
        ? u.likesCount
        : typeof u.likes_count === "number"
        ? u.likes_count
        : undefined,
    is_following: Boolean(u.isFollowing ?? u.is_following ?? false),
    plans: rawPlans ? rawPlans.map(normalizePlan) : undefined,
  };
}

/** Extrait les plans favoris (accepte Plan[] ou Favorite[] avec .plan imbriqué) */
export function extractFavoritePlans(responseBody: unknown): Plan[] {
  const root = (responseBody ?? {}) as RawRecord;
  const inner = (root.data ?? root) as unknown;

  let list: unknown[] = [];
  if (Array.isArray(inner)) {
    list = inner;
  } else if (inner && typeof inner === "object") {
    const obj = inner as RawRecord;
    if (Array.isArray(obj.items)) list = obj.items;
    else if (Array.isArray(obj.data)) list = obj.data;
    else if (Array.isArray(obj.favorites)) list = obj.favorites;
  }

  return list.map((item) => {
    const rec = (item ?? {}) as RawRecord;
    const planRaw = rec.plan ?? rec;
    const normalized = normalizePlan(planRaw);
    return { ...normalized, is_favorited: true };
  });
}

export interface GlobalSearchResults {
  users: User[];
  plans: Plan[];
  categories: Category[];
  cities: string[];
}

/** Normalise la réponse de GET /api/search?q=... */
export function normalizeSearchResults(responseBody: unknown): GlobalSearchResults {
  const root = (responseBody ?? {}) as RawRecord;
  const inner = (root.data ?? root) as RawRecord;

  const rawUsers = Array.isArray(inner.users) ? inner.users : [];
  const rawPlans = Array.isArray(inner.plans) ? inner.plans : [];
  const rawCategories = Array.isArray(inner.categories) ? inner.categories : [];
  const rawCities = Array.isArray(inner.cities) ? inner.cities : [];

  return {
    users: rawUsers.map(normalizeUser),
    plans: rawPlans.map(normalizePlan),
    categories: rawCategories.map(normalizeCategory),
    cities: rawCities.map((c) => String(c)),
  };
}

