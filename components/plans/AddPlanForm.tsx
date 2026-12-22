"use client";

import { createElement, useState, useRef, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Video,
  X,
  MapPin,
  Crosshair,
  Loader2,
  Camera,
  Image as ImageIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Check,
  AlertCircle,
  Banknote,
  Music2,
  VolumeX,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import { notify } from "@/lib/notify";
import { Button } from "@/components/ui/button";
import {
  addPlanSchema,
  type AddPlanFormData,
  TITLE_MAX,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  VALID_CAMEROON_CITIES_LIST,
} from "@/lib/validations/plan";
import { executePlanSubmissionWithToast } from "@/lib/pending-plan-retry";
import { uploadApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { resolveCityCoords } from "@/lib/city-coords";
import { MAX_PLAN_MEDIA, MAX_VIDEO_DURATION, MIN_VIDEO_DURATION } from "@/lib/constants";
import { reorderMediaItems } from "@/lib/media-builder";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { useCreatePlan } from "@/hooks/useCreatePlan";
import { useUploadManager } from "@/store/useUploadManager";
import { MusicPickerSheet } from "@/components/plans/MusicPickerSheet";
import type { PlanMusic } from "@/types";

const LocationPickerMap = dynamic(
  () => import("./LocationPickerMap").then((mod) => mod.LocationPickerMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full items-center justify-center rounded-2xl bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-tertiary)]">
        Chargement de la carte…
      </div>
    ),
  }
);

type MediaPreview = {
  file: File;
  url: string;
  type: "image" | "video";
  width?: number;
  height?: number;
  durationMs?: number;
};

type WizardStep = 1 | 2 | 3;

const STEP_LABELS: Record<WizardStep, string> = {
  1: "Médias",
  2: "Détails",
  3: "Localisation",
};

export function AddPlanForm() {
  const t = useTranslations("form");
  const locale = useLocale();
  const router = useRouter();
  const { data: categories = [] } = useCategories();

  const [step, setStep] = useState<WizardStep>(1);
  const [categoryOpen, setCategoryOpen] = useState(false);

  const createPlan = useCreatePlan({ suppressToasts: true });
  const activeUploads = useUploadManager((s) => s.items);

  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddPlanFormData>({
    resolver: zodResolver(addPlanSchema),
    defaultValues: {
      titre: "",
      description: "",
      categorie_ids: [],
      ville: "",
      budget: "",
      whatsapp: "",
      image_file: null,
      video_file: null,
      latitude: null,
      longitude: null,
      accuracy: null,
    },
  });

  const watchedTitre = useWatch({ control, name: "titre" });
  const watchedCategories = useWatch({ control, name: "categorie_ids" });
  const watchedVille = useWatch({ control, name: "ville" });

  /* ─── Media State (up to 10 ordered photos OR 1 video) ─── */
  const [imagePreviews, setImagePreviews] = useState<MediaPreview[]>([]);
  const [videoPreview, setVideoPreview] = useState<MediaPreview | null>(null);
  const [mediaTab, setMediaTab] = useState<"image" | "video">("image");
  const [showInReels, setShowInReels] = useState(true);
  const [selectedMusic, setSelectedMusic] = useState<PlanMusic | null>(null);
  const [muteVideoAudio, setMuteVideoAudio] = useState(true);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [isProbingVideo, setIsProbingVideo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  /* ─── City Search ─── */
  const [citySearch, setCitySearch] = useState("");
  const [cityOpen, setCityOpen] = useState(false);
  const cityRef = useRef<HTMLDivElement>(null);

  /* ─── Location State ─── */
  const [locationLoading, setLocationLoading] = useState(false);
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
    label: string;
  } | null>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setCityOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filteredCities = VALID_CAMEROON_CITIES_LIST.filter((c) =>
    c.toLowerCase().includes(citySearch.toLowerCase())
  );

  const hasMedia = imagePreviews.length > 0 || Boolean(videoPreview);

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, type: "image" | "video") => {
      const files = Array.from(e.target.files ?? []);
      if (files.length === 0) return;

      if (type === "image") {
        const validImages: MediaPreview[] = [];
        for (const file of files) {
          if (file.size > MAX_IMAGE_SIZE) {
            notify.errorMessage(t("imageTooLarge"));
            continue;
          }
          if (!file.type.startsWith("image/")) continue;
          validImages.push({ file, url: URL.createObjectURL(file), type: "image" });
        }
        if (validImages.length === 0) return;

        if (videoPreview) {
          URL.revokeObjectURL(videoPreview.url);
          setVideoPreview(null);
        }
        const merged = [...imagePreviews, ...validImages].slice(0, MAX_PLAN_MEDIA);
        if (imagePreviews.length + validImages.length > MAX_PLAN_MEDIA) {
          notify.infoMessage(`Maximum ${MAX_PLAN_MEDIA} photos par plan.`);
        }
        setImagePreviews(merged);
        setValue("image_file", merged[0]?.file ?? null);
        setValue("video_file", null);
        useUploadManager.getState().startPhotoUploads(validImages.map((v) => v.file));
        e.target.value = "";
        return;
      }

      const file = files[0];
      const isVideoMimeOrExt =
        file.type.startsWith("video/") ||
        /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(file.name);
      if (!isVideoMimeOrExt) {
        notify.errorMessage("Format vidéo non supporté.");
        e.target.value = "";
        return;
      }
      if (file.size > MAX_VIDEO_SIZE) {
        notify.errorMessage(t("videoTooLarge"));
        e.target.value = "";
        return;
      }

      // Warm up upload signature immediately while video metadata loads
      uploadApi.prefetchSignature("video");

      const objectUrl = URL.createObjectURL(file);
      setIsProbingVideo(true);
      let settled = false;

      const applyVideoPreview = (width?: number, height?: number, durationMs?: number) => {
        if (settled) return;
        settled = true;
        setIsProbingVideo(false);
        imagePreviews.forEach((p) => URL.revokeObjectURL(p.url));
        if (videoPreview) URL.revokeObjectURL(videoPreview.url);
        setImagePreviews([]);
        setVideoPreview({ file, url: objectUrl, type: "video", width, height, durationMs });
        setValue("video_file", file);
        setValue("image_file", null);
        useUploadManager.getState().startVideoUpload(file, { width, height, durationMs });
      };

      const probeTimeout = setTimeout(() => {
        applyVideoPreview();
      }, 1200);

      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.onloadedmetadata = () => {
        clearTimeout(probeTimeout);
        const duration = probe.duration;
        if (Number.isFinite(duration) && duration > 0 && duration < MIN_VIDEO_DURATION) {
          if (!settled) {
            settled = true;
            setIsProbingVideo(false);
            URL.revokeObjectURL(objectUrl);
            notify.errorMessage(`La vidéo doit durer au moins ${MIN_VIDEO_DURATION} secondes.`);
          }
          return;
        }
        if (Number.isFinite(duration) && duration > MAX_VIDEO_DURATION) {
          if (!settled) {
            settled = true;
            setIsProbingVideo(false);
            URL.revokeObjectURL(objectUrl);
            notify.errorMessage(`La vidéo ne doit pas dépasser ${MAX_VIDEO_DURATION / 60} minutes.`);
          }
          return;
        }
        const width = probe.videoWidth || undefined;
        const height = probe.videoHeight || undefined;
        const durationMs =
          Number.isFinite(duration) && duration > 0 ? Math.round(duration * 1000) : undefined;
        applyVideoPreview(width, height, durationMs);
      };
      probe.onerror = () => {
        clearTimeout(probeTimeout);
        applyVideoPreview();
      };
      probe.src = objectUrl;
      e.target.value = "";
    },
    [imagePreviews, setValue, t, videoPreview]
  );

  const moveImage = useCallback(
    (fromIndex: number, toIndex: number) => {
      const reordered = reorderMediaItems(imagePreviews, fromIndex, toIndex);
      setImagePreviews(reordered);
      setValue("image_file", reordered[0]?.file ?? null);
    },
    [imagePreviews, setValue]
  );

  const removeImageAt = useCallback(
    (index: number) => {
      const target = imagePreviews[index];
      if (target) {
        URL.revokeObjectURL(target.url);
        const match = useUploadManager
          .getState()
          .items.find((it) => it.file === target.file);
        if (match) useUploadManager.getState().removeItem(match.id);
      }
      const next = imagePreviews.filter((_, i) => i !== index);
      setImagePreviews(next);
      setValue("image_file", next[0]?.file ?? null);
    },
    [imagePreviews, setValue]
  );

  const removeMedia = useCallback(() => {
    useUploadManager.getState().clearAll();
    imagePreviews.forEach((p) => URL.revokeObjectURL(p.url));
    if (videoPreview) URL.revokeObjectURL(videoPreview.url);
    setImagePreviews([]);
    setVideoPreview(null);
    setValue("image_file", null);
    setValue("video_file", null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  }, [imagePreviews, setValue, videoPreview]);

  const getLocation = useCallback(() => {
    if (!navigator.geolocation) {
      notify.error("geoUnsupported");
      return;
    }

    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          label: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        };
        setLocation(loc);
        setValue("latitude", loc.latitude);
        setValue("longitude", loc.longitude);
        setValue("accuracy", loc.accuracy);
        setLocationLoading(false);
        notify.successMessage("Position capturée !");
      },
      (err) => {
        setLocationLoading(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            notify.errorMessage("Localisation refusée. Vous pouvez publier sans position.");
            break;
          case err.POSITION_UNAVAILABLE:
            notify.error("geoError");
            break;
          case err.TIMEOUT:
            notify.error("geoTimeout");
            break;
          default:
            notify.error("geoError");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [setValue]);

  const removeLocation = useCallback(() => {
    setLocation(null);
    setValue("latitude", null);
    setValue("longitude", null);
    setValue("accuracy", null);
  }, [setValue]);

  const selectCity = useCallback(
    (city: string) => {
      setValue("ville", city, { shouldValidate: true });
      setCitySearch(city);
      setCityOpen(false);
    },
    [setValue]
  );

  const toggleCategory = useCallback(
    (catId: string) => {
      const current = watchedCategories ?? [];
      const exists = current.includes(catId);
      const next = exists
        ? current.filter((id) => id !== catId)
        : current.length < 10
          ? [...current, catId]
          : current;
      if (!exists && current.length >= 10) {
        notify.info("maxCategories");
        return;
      }
      setValue("categorie_ids", next, { shouldValidate: true });
    },
    [setValue, watchedCategories]
  );

  const switchMediaTab = useCallback(
    (nextTab: "image" | "video") => {
      if (nextTab === mediaTab) return;
      if (nextTab === "video") {
        uploadApi.prefetchSignature("video");
      }
      if (nextTab === "video" && imagePreviews.length > 0) {
        useUploadManager.getState().clearAll();
        imagePreviews.forEach((p) => URL.revokeObjectURL(p.url));
        setImagePreviews([]);
        setValue("image_file", null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else if (nextTab === "image" && videoPreview) {
        useUploadManager.getState().clearAll();
        URL.revokeObjectURL(videoPreview.url);
        setVideoPreview(null);
        setValue("video_file", null);
        if (videoInputRef.current) videoInputRef.current.value = "";
      }
      setMediaTab(nextTab);
    },
    [imagePreviews, mediaTab, setValue, videoPreview]
  );

  const handleNextStep = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (step === 1) {
      if (isProbingVideo) {
        notify.info("videoPreparing");
        return;
      }
      if (!hasMedia) {
        notify.errorMessage(
          locale === "en"
            ? "Please add at least one photo or video."
            : "Ajoutez au moins une photo ou une vidéo pour continuer."
        );
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      const ok = await trigger(["titre", "description", "categorie_ids", "ville", "budget", "whatsapp"]);
      if (!ok) {
        notify.errorMessage(t("formError") || "Veuillez remplir tous les champs obligatoires.");
        return;
      }
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleCloseForm = () => {
    useUploadManager.getState().clearAll();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/${locale}/plans`);
    }
  };

  const onSubmit = (data: AddPlanFormData) => {
    if (step !== 3 || hasSubmitted) return;
    if (isProbingVideo) {
      notify.info("videoPreparing");
      return;
    }
    if (!hasMedia) {
      setStep(1);
      notify.errorMessage(
        locale === "en"
          ? "Please add at least one photo or video."
          : "Ajoutez au moins une photo ou une vidéo pour publier un plan."
      );
      return;
    }
    setHasSubmitted(true);

    const isReelEligible = Boolean(videoPreview) || imagePreviews.length >= 2;
    const uploadBatch = useUploadManager.getState().handoffBatch();

    const [fallbackLat, fallbackLng] = resolveCityCoords(data.ville.trim());
    const hasCoords = data.latitude != null && data.longitude != null;

    const payload = {
      titre: data.titre.trim(),
      description: data.description.trim(),
      ville: data.ville.trim(),
      ...(data.budget?.trim() ? { budget: data.budget.trim() } : {}),
      ...(data.whatsapp?.trim() ? { whatsapp: data.whatsapp.trim() } : {}),
      categoryIds: data.categorie_ids,
      showInReels: isReelEligible ? showInReels : false,
      imageFiles: imagePreviews.map((p) => p.file),
      videoFile: data.video_file,
      uploadBatch,
      videoMeta: videoPreview
        ? {
            width: videoPreview.width,
            height: videoPreview.height,
            durationMs: videoPreview.durationMs,
          }
        : null,
      latitude: hasCoords ? data.latitude : fallbackLat,
      longitude: hasCoords ? data.longitude : fallbackLng,
      ...(selectedMusic
        ? {
            musicTrackId: selectedMusic.trackId,
            musicTitle: selectedMusic.title,
            musicArtist: selectedMusic.artist,
            musicArtworkUrl: selectedMusic.artworkUrl ?? null,
            musicStartSec: selectedMusic.startSec ?? 0,
            muteVideoAudio: videoPreview ? muteVideoAudio : false,
          }
        : {}),
    };

    executePlanSubmissionWithToast(payload, (p) => createPlan.mutateAsync(p));
    router.push(`/${locale}/plans`);
  };

  const onError = () => {
    notify.errorMessage(t("formError") || "Veuillez vérifier les champs obligatoires.");
    setStep(2);
  };

  const pillTabClass = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
      active
        ? "bg-[var(--color-primary)] text-white"
        : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)]/60"
    );

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)] px-4 py-4 pb-24 sm:px-6 sm:py-8">
      <form
        onSubmit={handleSubmit(onSubmit, onError)}
        className="mx-auto flex w-full max-w-2xl flex-col"
      >
        {/* ═══ HEADER ÉPURÉ AVEC NAVIGATION & ACTION ═══ */}
        <div className="flex items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-2.5">
            {step === 1 ? (
              <button
                type="button"
                onClick={handleCloseForm}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePrevStep}
                aria-label="Étape précédente"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h1 className="text-lg font-bold text-[var(--color-text-primary)] sm:text-xl">
                {STEP_LABELS[step]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button
                key="next-step-btn"
                type="button"
                size="sm"
                disabled={step === 1 && (!hasMedia || isProbingVideo)}
                onClick={handleNextStep}
                className="rounded-full bg-[var(--color-primary)] px-5 font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-45"
              >
                Suivant
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button
                key="submit-plan-btn"
                type="submit"
                size="sm"
                disabled={hasSubmitted || isSubmitting || createPlan.isPending}
                className="rounded-full bg-[var(--color-primary)] px-6 font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {isSubmitting || createPlan.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("submit") || "Publier"
                )}
              </Button>
            )}
          </div>
        </div>

        {/* ═══ CONTENU DES ÉTAPES ═══ */}
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => switchMediaTab("image")}
                    className={pillTabClass(mediaTab === "image")}
                  >
                    <ImageIcon className="h-4 w-4" />
                    {t("photos") || "Photos"}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMediaTab("video")}
                    className={pillTabClass(mediaTab === "video")}
                  >
                    <Video className="h-4 w-4" />
                    {t("videos") || "Vidéo"}
                  </button>
                </div>
                <span className="text-xs text-[var(--color-text-tertiary)]">
                  {mediaTab === "image" ? `Jusqu'à ${MAX_PLAN_MEDIA} photos` : "Max 100 Mo"}
                </span>
              </div>

              {mediaTab === "video" && isProbingVideo ? (
                <div className="flex h-80 flex-col items-center justify-center gap-3 rounded-2xl bg-[var(--color-bg-surface)]">
                  <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
                  <span className="text-sm font-medium text-[var(--color-text-secondary)]">
                    Analyse de la vidéo...
                  </span>
                </div>
              ) : mediaTab === "video" && videoPreview ? (
                <div className="relative flex max-h-[520px] min-h-[280px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
                  <video
                    src={videoPreview.url}
                    className="max-h-[520px] w-full object-contain"
                    muted
                    loop
                    autoPlay
                    playsInline
                    controls
                  />
                  <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white">
                    <Video className="h-3 w-3" />
                    {(videoPreview.file.size / (1024 * 1024)).toFixed(1)} Mo
                    {videoPreview.durationMs
                      ? ` · ${Math.round(videoPreview.durationMs / 1000)}s`
                      : ""}
                    {(() => {
                      const videoUpload = activeUploads.find((u) => u.kind === "video");
                      if (!videoUpload) return null;
                      if (videoUpload.status === "ready") return " · Prête";
                      if (videoUpload.status === "error") return " · Nouvel essai au clic";
                      return ` · ${videoUpload.progress}%`;
                    })()}
                  </span>
                  <button
                    type="button"
                    onClick={removeMedia}
                    aria-label="Supprimer la vidéo"
                    className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/90"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : mediaTab === "image" && imagePreviews.length > 0 ? (
                <div className="space-y-4">
                  <div className="relative flex max-h-[460px] min-h-[260px] w-full items-center justify-center overflow-hidden rounded-2xl bg-[var(--color-bg-surface)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviews[0].url}
                      alt="Aperçu"
                      className="max-h-[460px] w-full object-contain"
                    />
                    <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
                      <Camera className="h-3 w-3" />
                      {imagePreviews.length} photo{imagePreviews.length > 1 ? "s" : ""}
                    </span>
                    <button
                      type="button"
                      onClick={removeMedia}
                      aria-label="Tout retirer"
                      className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/85"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {imagePreviews.map((img, idx) => (
                      <div
                        key={img.url}
                        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.url} alt="" className="h-full w-full object-cover" />
                        <span className="absolute top-1 left-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeImageAt(idx)}
                          className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                          aria-label="Retirer la photo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        {imagePreviews.length > 1 && (
                          <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveImage(idx, idx - 1)}
                              aria-label="Déplacer à gauche"
                              className="flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white disabled:opacity-30"
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === imagePreviews.length - 1}
                              onClick={() => moveImage(idx, idx + 1)}
                              aria-label="Déplacer à droite"
                              className="flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white disabled:opacity-30"
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {imagePreviews.length < MAX_PLAN_MEDIA && (
                      <label className="flex h-20 w-20 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]">
                        <Camera className="h-4 w-4 text-[var(--color-primary)]" />
                        <span className="mt-0.5 text-[10px]">
                          +{imagePreviews.length}/{MAX_PLAN_MEDIA}
                        </span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => handleFileSelect(e, "image")}
                        />
                      </label>
                    )}
                  </div>
                </div>
              ) : (
                <label className="flex h-[58vh] min-h-[320px] max-h-[520px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)] transition-colors hover:border-[var(--color-primary)]">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-bg-card)]">
                    {mediaTab === "video" ? (
                      <Video className="h-6 w-6 text-[var(--color-primary)]" />
                    ) : (
                      <Camera className="h-6 w-6 text-[var(--color-primary)]" />
                    )}
                  </div>
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    {mediaTab === "video"
                      ? t("videoLabel") || "Choisir une vidéo (max 100 Mo)"
                      : `Choisir des photos (1 à ${MAX_PLAN_MEDIA})`}
                  </span>
                  <span className="text-xs text-[var(--color-text-tertiary)]">
                    Appuyez pour parcourir votre galerie
                  </span>
                  <input
                    ref={mediaTab === "video" ? videoInputRef : fileInputRef}
                    type="file"
                    accept={mediaTab === "video" ? "video/*,.mp4,.mov,.webm,.m4v" : "image/*"}
                    multiple={mediaTab === "image"}
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, mediaTab)}
                  />
                </label>
              )}
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* ── Catégories (multi-sélection) & Ville en pills épurées ── */}
              <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative" data-field-name="categorie_ids">
                  <button
                    type="button"
                    onClick={() => setCategoryOpen((o) => !o)}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-bg-surface)] px-4 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-border)]/50",
                      errors.categorie_ids && "ring-1 ring-[var(--color-danger)]"
                    )}
                  >
                    {(() => {
                      const selectedList = categories.filter((c) =>
                        (watchedCategories ?? []).includes(c.id)
                      );
                      if (selectedList.length > 0) {
                        const first = selectedList[0];
                        return (
                          <>
                            {createElement(getCategoryIcon(first.slug), {
                              className: "h-4 w-4 text-[var(--color-primary)]",
                            })}
                            <span>
                              #{getCategoryLabel(first, locale)}
                              {selectedList.length > 1 ? ` +${selectedList.length - 1}` : ""}
                            </span>
                          </>
                        );
                      }
                      return <span>Catégories*</span>;
                    })()}
                    <ChevronDown className="h-4 w-4 text-[var(--color-text-tertiary)]" />
                  </button>

                  {categoryOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setCategoryOpen(false)} />
                      <div className="absolute left-0 top-12 z-40 max-h-72 w-64 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-1.5 shadow-xl">
                        {categories.map((cat) => {
                          const isActive = (watchedCategories ?? []).includes(cat.id);
                          const Icon = getCategoryIcon(cat.slug);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => toggleCategory(cat.id)}
                              className={cn(
                                "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors",
                                isActive
                                  ? "bg-[var(--color-primary-light)] font-semibold text-[var(--color-primary)]"
                                  : "text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                              )}
                            >
                              <Icon className="h-4 w-4 shrink-0 text-[var(--color-text-secondary)]" />
                              <span className="flex-1 truncate">
                                #{getCategoryLabel(cat, locale)}
                              </span>
                              {isActive && <Check className="h-4 w-4 text-[var(--color-primary)]" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div className="relative" ref={cityRef} data-field-name="ville">
                  <button
                    type="button"
                    onClick={() => setCityOpen(!cityOpen)}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-bg-surface)] px-4 text-sm font-semibold transition-colors hover:bg-[var(--color-border)]/50",
                      errors.ville
                        ? "text-[var(--color-danger)] ring-1 ring-[var(--color-danger)]"
                        : "text-[var(--color-text-primary)]"
                    )}
                  >
                    <MapPin className="h-4 w-4 text-[var(--color-primary)]" />
                    <span>{watchedVille || t("cityPlaceholder") || "Ville*"}</span>
                    <ChevronDown
                      className={cn("h-3.5 w-3.5 transition-transform", cityOpen && "rotate-180")}
                    />
                  </button>

                  {cityOpen && (
                    <div className="absolute top-12 left-0 z-50 w-64 max-w-[90vw] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-xl">
                      <div className="p-2">
                        <input
                          value={citySearch}
                          onChange={(e) => setCitySearch(e.target.value)}
                          placeholder={t("citySearch") || "Rechercher une ville"}
                          className="mb-1 h-9 w-full rounded-xl bg-[var(--color-bg-surface)] px-3 text-sm outline-none"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredCities.map((city) => (
                          <button
                            key={city}
                            type="button"
                            onClick={() => selectCity(city)}
                            className={cn(
                              "flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors hover:bg-[var(--color-bg-surface)]",
                              watchedVille === city
                                ? "font-semibold text-[var(--color-primary)]"
                                : "text-[var(--color-text-secondary)]"
                            )}
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>{city}</span>
                            {watchedVille === city && (
                              <Check className="ml-auto h-4 w-4 text-[var(--color-primary)]" />
                            )}
                          </button>
                        ))}
                        {filteredCities.length === 0 && citySearch.trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() => selectCity(citySearch.trim())}
                            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-bg-surface)]"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>Utiliser « {citySearch.trim()} »</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {(watchedCategories ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {categories
                    .filter((c) => (watchedCategories ?? []).includes(c.id))
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:opacity-80"
                      >
                        <span>#{getCategoryLabel(cat, locale)}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                </div>
              )}
              </div>

              {(errors.categorie_ids || errors.ville) && (
                <div className="space-y-1">
                  {errors.categorie_ids && (
                    <p className="flex items-center gap-1 text-xs text-[var(--color-danger)]">
                      <AlertCircle className="h-3 w-3" />
                      {t(errors.categorie_ids.message as string) || errors.categorie_ids.message}
                    </p>
                  )}
                  {errors.ville && (
                    <p className="flex items-center gap-1 text-xs text-[var(--color-danger)]">
                      <AlertCircle className="h-3 w-3" />
                      {t(errors.ville.message as string) || errors.ville.message}
                    </p>
                  )}
                </div>
              )}

              {/* ── Titre immersif sans bordure ── */}
              <div>
                <div className="flex items-baseline gap-3 border-b border-[var(--color-border)]/70 pb-2">
                  <input
                    {...register("titre")}
                    placeholder={t("titlePlaceholder") || "Titre du bon plan*"}
                    maxLength={TITLE_MAX}
                    className="w-full border-none bg-transparent text-2xl font-bold text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]/70 sm:text-3xl"
                  />
                  <span className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--color-text-tertiary)]">
                    {watchedTitre.length}/{TITLE_MAX}
                  </span>
                </div>
                {errors.titre && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[var(--color-danger)]">
                    <AlertCircle className="h-3 w-3" />
                    {t(errors.titre.message as string) || errors.titre.message}
                  </p>
                )}
              </div>

              {/* ── Description immersive sans limite de caractères ── */}
              <div>
                <textarea
                  {...register("description")}
                  placeholder={
                    t("descriptionPlaceholder") || "Racontez-nous en plus sur ce plan..."
                  }
                  rows={7}
                  className="w-full resize-none border-none bg-transparent text-base leading-relaxed text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]/70"
                />
                {errors.description && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-danger)]">
                    <AlertCircle className="h-3 w-3" />
                    {t(errors.description.message as string) || errors.description.message}
                  </p>
                )}
              </div>

              {/* ── Budget & WhatsApp (optionnels) ── */}
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <div>
                  <div className="flex items-center gap-2.5 border-b border-[var(--color-border)]/70 pb-2">
                    <Banknote className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                    <input
                      {...register("budget")}
                      maxLength={80}
                      placeholder={locale === "en" ? "Budget (e.g. 5 000 FCFA)" : "Budget (ex: 5 000 FCFA)"}
                      className="w-full border-none bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]/75"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2.5 border-b border-[var(--color-border)]/70 pb-2">
                    <WhatsAppIcon className="h-4 w-4 shrink-0 text-emerald-500" />
                    <input
                      {...register("whatsapp")}
                      type="tel"
                      maxLength={32}
                      placeholder={locale === "en" ? "WhatsApp (optional)" : "WhatsApp (optionnel)"}
                      className="w-full border-none bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]/75"
                    />
                  </div>
                  {errors.whatsapp && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-danger)]">
                      <AlertCircle className="h-3 w-3" />
                      {errors.whatsapp.message}
                    </p>
                  )}
                </div>
              </div>

              {/* ── Musique Reels (proposée dès >= 2 photos ou 1 vidéo) ── */}
              {(Boolean(videoPreview) || imagePreviews.length >= 2) && (
                <div className="space-y-3 rounded-2xl bg-[var(--color-bg-surface)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-bg-card)] text-[var(--color-primary)]">
                        <Music2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                          {selectedMusic
                            ? selectedMusic.title
                            : locale === "en"
                              ? "Background music (Reels)"
                              : "Ambiance musicale (Reels)"}
                        </p>
                        <p className="truncate text-xs text-[var(--color-text-tertiary)]">
                          {selectedMusic
                            ? `${selectedMusic.artist} · ${selectedMusic.startSec ?? 0}s`
                            : locale === "en"
                              ? "Add free music from Audius"
                              : "Ajouter un son gratuit via Audius"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMusicPicker(true)}
                      className="shrink-0 rounded-full bg-[var(--color-bg-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)] hover:text-white"
                    >
                      {selectedMusic
                        ? locale === "en"
                          ? "Change"
                          : "Changer"
                        : locale === "en"
                          ? "Add music"
                          : "Ajouter"}
                    </button>
                  </div>

                  {Boolean(videoPreview) && selectedMusic && (
                    <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)]/60 pt-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                        <VolumeX className="h-3.5 w-3.5 text-[var(--color-text-tertiary)]" />
                        <span>
                          {locale === "en"
                            ? "Mute original video audio"
                            : "Couper le son d'origine de la vidéo"}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={muteVideoAudio}
                        onClick={() => setMuteVideoAudio((v) => !v)}
                        className={cn(
                          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                          muteVideoAudio
                            ? "bg-[var(--color-primary)]"
                            : "bg-[var(--color-border-strong)]"
                        )}
                      >
                        <span
                          className={cn(
                            "block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                            muteVideoAudio ? "translate-x-6" : "translate-x-1"
                          )}
                        />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      {t("location") || "Géolocaliser l'endroit"}
                    </p>
                    <p className="text-xs text-[var(--color-text-tertiary)]">
                      Touchez la carte ou utilisez votre GPS pour situer le plan (optionnel)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={getLocation}
                    disabled={locationLoading}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-border)]/50 disabled:opacity-50"
                  >
                    {locationLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-primary)]" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    )}
                    Ma position GPS
                  </button>
                </div>

                <LocationPickerMap
                  value={location}
                  city={watchedVille}
                  onChange={(coords) => {
                    setLocation({
                      ...coords,
                      accuracy: 0,
                      label: "Position choisie sur la carte",
                    });
                    setValue("latitude", coords.latitude);
                    setValue("longitude", coords.longitude);
                  }}
                  onUseGps={getLocation}
                  gpsLoading={locationLoading}
                />

                {location && (
                  <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-bg-surface)] p-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-success)]/10">
                      <MapPin className="h-4 w-4 text-[var(--color-success)]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--color-text-primary)]">
                        {t("locationSuccess") || "Position capturée"}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--color-text-tertiary)]">
                        {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={removeLocation}
                      aria-label="Effacer la position"
                      className="shrink-0 rounded-full p-1.5 text-[var(--color-text-tertiary)] transition-colors hover:bg-[var(--color-bg-card)] hover:text-[var(--color-danger)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Option Afficher dans les Reels (uniquement si vidéo ou >= 2 photos) */}
              {(Boolean(videoPreview) || imagePreviews.length >= 2) && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-bg-surface)] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-bg-card)] text-[var(--color-primary)]">
                      <Clapperboard className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                        Afficher dans les Reels
                      </p>
                      <p className="text-xs text-[var(--color-text-tertiary)]">
                        {videoPreview
                          ? "La vidéo sera éligible aux Reels une fois prête."
                          : "Carrousel multi-photos éligible aux Reels."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showInReels}
                    onClick={() => setShowInReels((v) => !v)}
                    className={cn(
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                      showInReels ? "bg-[var(--color-primary)]" : "bg-[var(--color-border-strong)]"
                    )}
                  >
                    <span
                      className={cn(
                        "block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                        showInReels ? "translate-x-6" : "translate-x-1"
                      )}
                    />
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      <MusicPickerSheet
        open={showMusicPicker}
        onOpenChange={setShowMusicPicker}
        value={selectedMusic}
        onSelect={(music) => {
          setSelectedMusic(music);
          if (music && videoPreview) {
            setMuteVideoAudio(music.muteVideoAudio ?? true);
          }
        }}
      />
    </div>
  );
}

export default AddPlanForm;
