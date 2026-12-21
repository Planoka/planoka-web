/**
 * PLANOKA — Types TypeScript partagés
 */

export type Locale = "fr" | "en";
export type Theme = "light" | "dark" | "system";
export type UserRole = "user" | "moderator" | "admin";
export type PlanStatus = "pending" | "active" | "rejected" | "archived";
export type EventType = "view" | "boost" | "favorite" | "share" | "comment";
export type ReportReason = "SPAM" | "CONTENU_INAPPROPRIE" | "FAUSSE_INFO" | "AUTRE";
export type ReportStatus = "pending" | "resolved" | "dismissed";
export type MediaType = "image" | "video" | "none";
export type LocationSource = "GPS" | "CITY";
export type FeedSource = "INTEREST" | "FOLLOWING" | "DISCOVERY";
export type PlanMediaType = "PHOTO" | "VIDEO";
export type VideoProcessingStatus = "PROCESSING" | "READY" | "FAILED";
export type ReelFormat = "VIDEO" | "PHOTOS" | "NONE";

export interface PlanMusic {
  trackId: string;
  title: string;
  artist: string;
  artworkUrl?: string | null;
  startSec?: number;
  muteVideoAudio?: boolean;
}

export interface AudiusTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  genre?: string | null;
  mood?: string | null;
  artworkUrl?: string | null;
  license?: string | null;
  streamUrl: string;
}

export interface PlanMediaItem {
  type: PlanMediaType;
  position: number;
  url: string;
  publicId?: string;
  width?: number;
  height?: number;
  posterUrl?: string;
  streamUrl?: string;
  durationMs?: number;
  processingStatus?: VideoProcessingStatus;
}

/**  ---- Catégories ---- */
export interface Category {
  id: string;
  nom_fr: string;
  nom_en: string;
  slug: string;
  icone: string;
  couleur: string;
}

/** ---- Utilisateur ----  */
export interface User {
  id: string;
  clerk_id: string;
  nom: string;
  email: string;
  avatar_url: string;
  role: UserRole;
  langue: Locale;
  theme: Theme;
  ville: string | null;
  onboardingCompletedAt?: string | null;
  termsVersion?: string | null;
  privacyVersion?: string | null;
  rulesVersion?: string | null;
  consentAcceptedAt?: string | null;
  created_at: string;
  updated_at: string;
}

/** ---- Plans ----  */
export interface Plan {
  id: string;
  user_id: string;
  categorie_id: string;
  category_ids?: string[];
  titre: string;
  description: string;
  ville: string;
  budget?: string | null;
  whatsapp?: string | null;
  image_url: string | null;
  images?: string[];
  video_url: string | null;
  media_type: MediaType;
  boosts_count: number;
  favorites_count?: number;
  comments_count: number;
  shares_count: number;
  views_count?: number;
  status: PlanStatus;
  is_featured: boolean;
    created_at: string;
    updated_at: string;


    /** Géolocalisation */
    latitude?: number | null;
    longitude?: number | null;
    location_source?: LocationSource;

    /** Relations */
    author?: User;
    category?: Category;
    categories?: Category[];
    is_boosted?: boolean; /** si l'utilisateur courant a booster */
    is_favorited?: boolean; /** si l'utilisateur courant a mis en favoris */
    source?: FeedSource;
    show_in_reels?: boolean;
    reel_format?: ReelFormat;
    media?: PlanMediaItem[];
    music?: PlanMusic | null;
}

/** ---- Commentaire ----  */
export interface Comment {
  id: string;
  plan_id: string;
  user_id: string;
  parent_id: string | null;
  contenu: string;
  created_at: string;
  author?: User;
  replies?: Comment[];
}

/** ---- Bost ---- */
export interface Boost {
  id: string;
  plan_id: string;
  user_id: string;
  created_at: string;
}

/** ---- Favori ---- */
export interface Favorite {
  id: string;
  user_id: string;
  plan_id: string;
  created_at: string;
}

/** ---- Événement comportemental ---- */
export interface UserEvent {
  plan_id: string;
  event_type: EventType;
  duration_seconds?: number;
}

/** ---- Notifications ---- */
export type NotificationType = "boost" | "comment" | "follow" | "system";

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  plan_id?: string;
  sender_id?: string;
  content: string;
  is_read: boolean;
  created_at: string;
  
  sender?: User;
  plan?: Plan;
}

/** ---- API Responses ---- */
export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/** ---- Filtres Feed ---- */
export interface FeedFilters {
  categorie?: string;
  ville?: string;
  search?: string;
  page?: number;
  limit?: number;
  sort?: "recent" | "boosted" | "recommended";
}

/** ---- DTOs & Payloads Backend ---- */
export interface UpdateProfilePayload {
  nom?: string;
  ville?: string | null;
  avatarUrl?: string;
  langue?: "FR" | "EN";
  theme?: "SYSTEM" | "LIGHT" | "DARK";
  onboardingCompleted?: boolean;
}

export interface UploadSignatureResponse {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  resourceType: "image" | "video";
}

export interface TrackEventPayload {
  type:
    | "VIEW"
    | "BOOST"
    | "FAVORITE"
    | "SHARE"
    | "COMMENT"
    | "IMPRESSION"
    | "COMPLETE"
    | "REPLAY"
    | "SKIP"
    | "PLAN_CLICK"
    | "SLIDE_ADVANCE";
  planId: string;
  surface?: "FEED" | "REELS" | "MAP" | "SEARCH";
  watchMs?: number;
  durationMs?: number;
  mediaIndex?: number;
  sessionId?: string;
  feedSource?: FeedSource;
  clientEventId?: string;
}

export interface CreatePlanPayload {
  titre: string;
  description: string;
  ville: string;
  budget?: string;
  whatsapp?: string;
  categoryIds: string[];
  showInReels?: boolean;
  media?: PlanMediaItem[];
  latitude?: number | null;
  longitude?: number | null;
  musicTrackId?: string | null;
  musicTitle?: string | null;
  musicArtist?: string | null;
  musicArtworkUrl?: string | null;
  musicStartSec?: number;
  muteVideoAudio?: boolean;
}

export type UpdatePlanPayload = Partial<CreatePlanPayload>;

export interface UploadMediaResponse {
  url: string;
  publicId: string;
  resourceType?: "image" | "video" | string;
  processingStatus?: VideoProcessingStatus;
  width?: number;
  height?: number;
  durationMs?: number;
  streamUrl?: string;
  posterUrl?: string;
}

export interface ReelMediaItem {
  url: string;
  type: PlanMediaType;
  width?: number;
  height?: number;
  posterUrl?: string;
  streamUrl?: string;
  durationMs?: number;
}

export interface ReelItem {
  planId: string;
  reelFormat: ReelFormat;
  media: ReelMediaItem[];
  music?: PlanMusic | null;
  title: string;
  description?: string;
  ville: string;
  categories: Category[];
  categoryIds?: string[];
  author?: User;
  counters: {
    boosts: number;
    favorites: number;
    comments: number;
    shares: number;
  };
  viewerState: {
    boosted: boolean;
    favorited: boolean;
  };
  source?: FeedSource;
}

export interface ReelsFeedResponse {
  page: number;
  sessionId?: string;
  nextCursor?: string | null;
  hasMore?: boolean;
  items: ReelItem[];
}

export type ReelEventType =
  | "IMPRESSION"
  | "VIEW"
  | "COMPLETE"
  | "REPLAY"
  | "SKIP"
  | "PLAN_CLICK"
  | "SLIDE_ADVANCE"
  | "BOOST"
  | "FAVORITE"
  | "SHARE";

export interface ReelEventPayload {
  clientEventId: string;
  planId: string;
  type: ReelEventType;
  sessionId: string;
  watchMs?: number;
  durationMs?: number;
  mediaIndex?: number;
  source?: FeedSource;
}

export interface ReelsEventsBatchPayload {
  events: ReelEventPayload[];
}

export interface PublicUserProfile extends User {
  bio?: string | null;
  followers_count?: number;
  following_count?: number;
  plans_count?: number;
  likes_count?: number;
  is_following?: boolean;
  plans?: Plan[];
}