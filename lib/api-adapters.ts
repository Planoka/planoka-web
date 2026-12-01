import type { Locale, Theme, User, UserRole } from "@/types";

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
    avatar_url: String(u.avatarUrl ?? u.avatar_url ?? ""),
    role: normalizeRole(u.role),
    langue: normalizeLocale(u.langue),
    theme: normalizeTheme(u.theme),
    ville: (u.ville as string | null | undefined) ?? null,
    created_at: String(u.createdAt ?? u.created_at ?? new Date().toISOString()),
    updated_at: String(u.updatedAt ?? u.updated_at ?? new Date().toISOString()),
  };
}

