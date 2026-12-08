"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUser } from "@clerk/nextjs";
import { motion } from "motion/react";
import { X, Camera, MapPin, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { IS_MOCK_MODE, unwrapApiData, uploadApi } from "@/lib/api";
import { useCurrentUser, useUpdateProfile } from "@/hooks/useCurrentUser";
import { compressImageForUpload } from "@/lib/image-compression";
import { CAMEROON_CITIES } from "@/lib/constants";
import type { UploadMediaResponse } from "@/types";

export default function EditProfilePage() {
  const router = useRouter();
  const t = useTranslations("profile.edit");
  const { user, isLoaded } = useUser();
  const { data: currentUser } = useCurrentUser();
  const updateProfile = useUpdateProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [avatarError, setAvatarError] = useState(false);
  const [uploadedAvatarUrl, setUploadedAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [villeInput, setVilleInput] = useState<string | null>(null);

  const fullName = fullNameInput ?? currentUser?.nom ?? user?.fullName ?? user?.firstName ?? "";
  const ville = villeInput ?? currentUser?.ville ?? "";

  const avatarUrl = uploadedAvatarUrl ?? (currentUser?.avatar_url || user?.imageUrl || null);
  const initials = (fullName || "P")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Veuillez sélectionner une image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("L'image ne doit pas dépasser 10 Mo.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const preparedFile = await compressImageForUpload(file, 640, 0.85);
      let url: string | null = null;
      if (IS_MOCK_MODE) {
        url = URL.createObjectURL(preparedFile);
      } else {
        try {
          const res = await uploadApi.uploadMedia(preparedFile);
          url = unwrapApiData<UploadMediaResponse>(res.data)?.url ?? null;
        } catch {
          const direct = await uploadApi.uploadDirectToCloudinary(preparedFile);
          url = direct?.url ?? null;
        }
        await user?.setProfileImage({ file: preparedFile }).catch(() => {});
      }

      if (url) {
        setAvatarError(false);
        setUploadedAvatarUrl(url);
        toast.success("Photo prête, n'oubliez pas d'enregistrer !");
      }
    } catch {
      toast.error("Impossible d'envoyer la photo.");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      toast.error("Le nom est requis.");
      return;
    }
    try {
      await updateProfile.mutateAsync({
        nom: fullName.trim(),
        ville: ville.trim() || null,
        ...(uploadedAvatarUrl ? { avatarUrl: uploadedAvatarUrl } : {}),
      });
      toast.success(t("success"));
      router.back();
    } catch {
      toast.error("Impossible de mettre à jour le profil.");
    }
  };
  const saving = updateProfile.isPending || uploadingAvatar;

  const cityOptions = Array.from(
    new Set(
      ville && !CAMEROON_CITIES.includes(ville) ? [ville, ...CAMEROON_CITIES] : CAMEROON_CITIES
    )
  );

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg-page)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)]">
      {/* ═══ HEADER ═══ */}
      <div className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-bg-surface)] active:scale-95"
            aria-label="Fermer"
          >
            <X className="h-5 w-5 text-[var(--color-text-primary)]" />
          </button>
          <h2 className="text-base font-bold text-[var(--color-text-primary)]">{t("title")}</h2>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="text-sm font-bold text-[var(--color-primary)] transition-opacity disabled:opacity-50"
          >
            {updateProfile.isPending ? t("saving") : t("save")}
          </button>
        </div>
      </div>

      {/* ═══ FORM ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-2xl px-5 pt-8 pb-12"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarSelect}
          className="hidden"
        />

        {/* ── Avatar ── */}
        <div className="flex flex-col items-center">
          <div className="relative">
            {avatarUrl && !avatarError ? (
              <Image
                src={avatarUrl}
                alt={fullName}
                width={110}
                height={110}
                onError={() => setAvatarError(true)}
                className="rounded-full object-cover"
                style={{ width: 110, height: 110 }}
              />
            ) : (
              <div
                className="flex items-center justify-center rounded-full bg-[var(--color-primary)] text-3xl font-bold text-white"
                style={{ width: 110, height: 110 }}
              >
                {initials}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="absolute -right-1 -bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary)] shadow-md transition-all hover:bg-[var(--color-primary-hover)] active:scale-90 disabled:opacity-60"
              aria-label="Modifier la photo"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <Camera className="h-4 w-4 text-white" />
              )}
            </button>
          </div>
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 text-sm font-semibold text-[var(--color-primary)] disabled:opacity-60"
          >
            {t("changePhoto")}
          </button>
        </div>

        {/* ── Fields ── */}
        <div className="mt-10 space-y-6">
          {/* Full name */}
          <div>
            <label className="mb-2 block text-[11px] font-bold tracking-[0.1em] text-[var(--color-text-tertiary)] uppercase">
              {t("fullName")}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullNameInput(e.target.value)}
              className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3.5 text-[15px] font-medium text-[var(--color-text-primary)] transition-all outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
              placeholder={t("fullNamePlaceholder")}
            />
          </div>

          {/* City (ville en BD) */}
          <div>
            <label className="mb-2 block text-[11px] font-bold tracking-[0.1em] text-[var(--color-text-tertiary)] uppercase">
              Ville
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3.5 transition-all focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-primary)]/20">
              <MapPin className="h-4 w-4 text-[var(--color-text-tertiary)]" />
              <select
                value={ville}
                onChange={(e) => setVilleInput(e.target.value)}
                className="flex-1 bg-transparent text-[15px] font-medium text-[var(--color-text-primary)] outline-none"
              >
                <option value="">Sélectionner une ville</option>
                {cityOptions.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
