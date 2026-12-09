import {
  UtensilsCrossed,
  Gamepad2,
  Music,
  ShoppingBag,
  Briefcase,
  Heart,
  BookOpen,
  Dumbbell,
  Compass,
  Leaf,
  Palette,
  Tag,
  Percent,
  Smartphone,
  Calendar,
  Home,
  Car,
  Coffee,
  type LucideIcon,
} from "lucide-react";
import type { Category, Plan } from "@/types";

const SLUG_ICON_MAP: Record<string, LucideIcon> = {
  restauration: UtensilsCrossed,
  restaurants: UtensilsCrossed,
  food: UtensilsCrossed,
  cafe: Coffee,
  loisirs: Gamepad2,
  sorties: Music,
  nightlife: Music,
  shopping: ShoppingBag,
  mode: ShoppingBag,
  services: Briefcase,
  sante: Heart,
  "bien-etre": Leaf,
  beaute: Leaf,
  wellness: Leaf,
  education: BookOpen,
  culture: Palette,
  sport: Dumbbell,
  voyages: Compass,
  promotions: Percent,
  promo: Percent,
  technologie: Smartphone,
  "high-tech": Smartphone,
  evenements: Calendar,
  events: Calendar,
  hebergement: Home,
  hotels: Home,
  immobilier: Home,
  auto: Car,
  transport: Car,
};

const LEGACY_ID_TO_META: Record<string, { slug: string; color: string; labelFr: string; labelEn: string }> = {
  "cat-1": { slug: "restauration", color: "#E8610A", labelFr: "Restauration", labelEn: "Restaurants" },
  "cat-2": { slug: "loisirs", color: "#7C3AED", labelFr: "Loisirs", labelEn: "Leisure" },
  "cat-3": { slug: "sorties", color: "#059669", labelFr: "Sorties", labelEn: "Outings" },
  "cat-4": { slug: "shopping", color: "#DC2626", labelFr: "Shopping", labelEn: "Shopping" },
  "cat-5": { slug: "services", color: "#2563EB", labelFr: "Services", labelEn: "Services" },
  "cat-6": { slug: "sante", color: "#DB2777", labelFr: "Santé", labelEn: "Health" },
  "cat-7": { slug: "education", color: "#D97706", labelFr: "Éducation", labelEn: "Education" },
  "cat-8": { slug: "sport", color: "#0891B2", labelFr: "Sport", labelEn: "Sport" },
};

export function getCategoryIcon(slug: string): LucideIcon {
  const normalized = slug
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  return SLUG_ICON_MAP[normalized] ?? Tag;
}

export function getCategoryLabel(cat: Category, locale: string): string {
  return locale === "en" ? cat.nom_en || cat.nom_fr : cat.nom_fr || cat.nom_en;
}

/** Résout couleur, icône Lucide et libellé d'un plan (API réelle ou mock cat-1..8) */
export function resolvePlanCategoryMeta(
  plan: Pick<Plan, "categorie_id" | "category">,
  categories: Category[],
  locale = "fr"
): { color: string; icon: LucideIcon; label: string; slug: string } {
  const matched =
    plan.category ??
    categories.find((c) => c.id === plan.categorie_id) ??
    null;

  if (matched) {
    return {
      color: matched.couleur || "#E8610A",
      icon: getCategoryIcon(matched.slug),
      label: getCategoryLabel(matched, locale),
      slug: matched.slug,
    };
  }

  const legacy = LEGACY_ID_TO_META[plan.categorie_id];
  if (legacy) {
    return {
      color: legacy.color,
      icon: getCategoryIcon(legacy.slug),
      label: locale === "en" ? legacy.labelEn : legacy.labelFr,
      slug: legacy.slug,
    };
  }

  return {
    color: "#E8610A",
    icon: Tag,
    label: "Plan",
    slug: "restauration",
  };
}

