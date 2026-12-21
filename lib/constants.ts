export const CATEGORIES = [
  { slug: "restauration", color: "#E8610A", icon: "UtensilsCrossed" },
  { slug: "loisirs", color: "#7C3AED", icon: "Gamepad2" },
  { slug: "sorties", color: "#059669", icon: "Music" },
  { slug: "shopping", color: "#DC2626", icon: "ShoppingBag" },
  { slug: "services", color: "#2563EB", icon: "Briefcase" },
  { slug: "sante", color: "#DB2777", icon: "Heart" },
  { slug: "education", color: "#D97706", icon: "BookOpen" },
  { slug: "sport", color: "#0891B2", icon: "Dumbbell" },
] as const;

export const CAMEROON_CITIES = [
  "Douala",
  "Yaoundé",
  "Bamenda",
  "Bafoussam",
  "Garoua",
  "Maroua",
  "Ngaoundéré",
  "Bertoua",
  "Ebolowa",
  "Kumba",
  "Limbe",
  "Kribi",
  "Edéa",
  "Loum",
  "Nkongsamba",
];

export const TITLE_MIN = 5;
export const TITLE_MAX = 120;
export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 2000;

export const VALID_CATEGORY_IDS_LIST = [
  "cat-1",
  "cat-2",
  "cat-3",
  "cat-4",
  "cat-5",
  "cat-6",
  "cat-7",
  "cat-8",
] as const;

export const VALID_CAMEROON_CITIES_LIST = CAMEROON_CITIES;

export const MAX_IMAGE_SIZE = 100 * 1024 * 1024; /** 100 Mo */
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024; /** 100 Mo */
export const MAX_PLAN_MEDIA = 10;
export const MAX_VIDEO_DURATION = 180; /** 3 minutes */
export const MIN_VIDEO_DURATION = 3; /** 3 secondes */
export const DEFAULT_PHOTO_SLIDE_DURATION_MS = 5000;

export const FEED_FIRST_PAGE_SIZE = 6;
export const FEED_PAGE_SIZE = 10;
export const SEARCH_FEED_PAGE_SIZE = 15;
export const EXPLORE_PAGE_SIZE = 24;
export const COMMENTS_PAGE_SIZE = 20;
export const NOTIFICATIONS_PAGE_SIZE = 20;
export const REELS_PAGE_SIZE = 5;
export const RECOMMENDATION_CACHE_TTL = 10 * 60; /** 10 minutes */
