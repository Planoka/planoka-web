"use client";

import { useState, useRef, useCallback, useEffect } from "react";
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
  CheckCircle2,
  Camera,
  Image as ImageIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Check,
  AlertCircle,
  FileText,
  Hash,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  addPlanSchema,
  type AddPlanFormData,
  TITLE_MAX,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  VALID_CAMEROON_CITIES_LIST,
} from "@/lib/validations/plan";
import { cn } from "@/lib/utils";
import { MAX_PLAN_MEDIA, MAX_VIDEO_DURATION, MIN_VIDEO_DURATION } from "@/lib/constants";
import { reorderMediaItems } from "@/lib/media-builder";
import { useCategories } from "@/hooks/useCategories";
import { getCategoryIcon, getCategoryLabel } from "@/lib/category-meta";
import { useCreatePlan } from "@/hooks/useCreatePlan";

const LocationPickerMap = dynamic(
  () => import("./LocationPickerMap").then((mod) => mod.LocationPickerMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-60 w-full items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-tertiary)]">
        Chargement de la carte…
      </div>
    ),
  }
);

/* ─── Media Type ─── */
type MediaPreview = {
  file: File;
  url: string;
  type: "image" | "video";
  width?: number;
  height?: number;
  durationMs?: number;
};

export function AddPlanForm() {
  const t = useTranslations("form");
  const locale = useLocale();
  const router = useRouter();
  const { data: categories = [] } = useCategories();

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [composerTab, setComposerTab] = useState<"media" | "text" | "location">("media");
  const [showMapPicker, setShowMapPicker] = useState(true);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSuccess = (data: { id: string }) => {
    setCreatedPlanId(data.id);
    setShowSuccessModal(true);
    // Fire confetti en chargement paresseux
    import("canvas-confetti")
      .then(({ default: confetti }) => {
        if (!isMountedRef.current) return;
        const duration = 2600;
        const end = Date.now() + duration;

        const frame = () => {
          if (!isMountedRef.current) return;
          confetti({
            particleCount: 5,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors: ["#E8610A", "#FFFFFF"],
          });
          confetti({
            particleCount: 5,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors: ["#E8610A", "#FFFFFF"],
          });

          if (Date.now() < end && isMountedRef.current) {
            requestAnimationFrame(frame);
          }
        };
        frame();
      })
      .catch(() => {});
  };

  const createPlan = useCreatePlan({ onSuccess: handleSuccess });

  /* ─── Form ─── */
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddPlanFormData>({
    resolver: zodResolver(addPlanSchema),
    defaultValues: {
      titre: "",
      description: "",
      categorie_id: "",
      ville: "",
      image_file: null,
      video_file: null,
      latitude: null,
      longitude: null,
      accuracy: null,
    },
  });

  const watchedTitre = useWatch({ control, name: "titre" });
  const watchedDescription = useWatch({ control, name: "description" });
  const watchedCategory = useWatch({ control, name: "categorie_id" });
  const watchedVille = useWatch({ control, name: "ville" });

  /* ─── Media State (supports up to 10 ordered photos OR 1 video) ─── */
  const [imagePreviews, setImagePreviews] = useState<MediaPreview[]>([]);
  const [videoPreview, setVideoPreview] = useState<MediaPreview | null>(null);
  const [mediaTab, setMediaTab] = useState<"image" | "video">("image");
  const [showInReels, setShowInReels] = useState(true);
  const [isProbingVideo, setIsProbingVideo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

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

  /* ─── Close city dropdown on outside click ─── */
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setCityOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  /* ─── Filtered cities ─── */
  const filteredCities = VALID_CAMEROON_CITIES_LIST.filter((c) =>
    c.toLowerCase().includes(citySearch.toLowerCase())
  );

  /* ─── Handle Media Upload ─── */
  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, type: "image" | "video") => {
      const files = Array.from(e.target.files ?? []);
      if (files.length === 0) return;

      if (type === "image") {
        const validImages: MediaPreview[] = [];
        for (const file of files) {
          if (file.size > MAX_IMAGE_SIZE) {
            toast.error(t("imageTooLarge"));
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
          toast.info(`Maximum ${MAX_PLAN_MEDIA} photos par plan.`);
        }
        setImagePreviews(merged);
        setValue("image_file", merged[0]?.file ?? null);
        setValue("video_file", null);
        e.target.value = "";
        return;
      }

      const file = files[0];
      const isVideoMimeOrExt =
        file.type.startsWith("video/") ||
        /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(file.name);
      if (!isVideoMimeOrExt) {
        toast.error("Format vidéo non supporté.");
        e.target.value = "";
        return;
      }
      if (file.size > MAX_VIDEO_SIZE) {
        toast.error(t("videoTooLarge"));
        e.target.value = "";
        return;
      }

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
      };

      const probeTimeout = setTimeout(() => {
        // Ne pas bloquer l'interface si le codec mobile ne déclenche pas loadedmetadata rapidement
        applyVideoPreview();
      }, 3000);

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
            toast.error(`La vidéo doit durer au moins ${MIN_VIDEO_DURATION} secondes.`);
          }
          return;
        }
        if (Number.isFinite(duration) && duration > MAX_VIDEO_DURATION) {
          if (!settled) {
            settled = true;
            setIsProbingVideo(false);
            URL.revokeObjectURL(objectUrl);
            toast.error(`La vidéo ne doit pas dépasser ${MAX_VIDEO_DURATION / 60} minutes.`);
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
      if (target) URL.revokeObjectURL(target.url);
      const next = imagePreviews.filter((_, i) => i !== index);
      setImagePreviews(next);
      setValue("image_file", next[0]?.file ?? null);
    },
    [imagePreviews, setValue]
  );

  /* ─── Remove Media ─── */
  const removeMedia = useCallback(() => {
    imagePreviews.forEach((p) => URL.revokeObjectURL(p.url));
    if (videoPreview) URL.revokeObjectURL(videoPreview.url);
    setImagePreviews([]);
    setVideoPreview(null);
    setValue("image_file", null);
    setValue("video_file", null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  }, [imagePreviews, setValue, videoPreview]);

  /* ─── Get Location ─── */
  const getLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("La géolocalisation n'est pas supportée par votre navigateur");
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
        toast.success("Position capturée !");
      },
      (err) => {
        setLocationLoading(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            toast.error("Localisation refusée. Vous pouvez publier sans position.");
            break;
          case err.POSITION_UNAVAILABLE:
            toast.error("Position indisponible");
            break;
          case err.TIMEOUT:
            toast.error("Délai de localisation dépassé");
            break;
          default:
            toast.error("Erreur de localisation");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [setValue]);

  /* ─── Remove Location ─── */
  const removeLocation = useCallback(() => {
    setLocation(null);
    setValue("latitude", null);
    setValue("longitude", null);
    setValue("accuracy", null);
  }, [setValue]);

  /* ─── Handle City Select ─── */
  const selectCity = useCallback(
    (city: string) => {
      setValue("ville", city);
      setCitySearch(city);
      setCityOpen(false);
    },
    [setValue]
  );

  /* ─── Handle Category Select ─── */
  const selectCategory = useCallback(
    (catId: string) => {
      setValue("categorie_id", catId);
    },
    [setValue]
  );

  /* ─── Submit ─── */
  const onSubmit = async (data: AddPlanFormData) => {
    if (isProbingVideo) {
      toast.info("Préparation de la vidéo en cours...");
      return;
    }
    createPlan.mutate({
      titre: data.titre.trim(),
      description: data.description.trim(),
      ville: data.ville.trim(),
      categoryIds: [data.categorie_id],
      showInReels,
      imageFiles: imagePreviews.map((p) => p.file),
      videoFile: data.video_file,
      videoMeta: videoPreview
        ? {
            width: videoPreview.width,
            height: videoPreview.height,
            durationMs: videoPreview.durationMs,
          }
        : null,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
    });
  };

  const onError = (err: Record<string, unknown>) => {
    void err;
    toast.error(t("formError") || "Veuillez remplir tous les champs obligatoires.");
    const firstKey = Object.keys(err)[0];
    if (firstKey && typeof document !== "undefined") {
      const target =
        document.querySelector(`[data-field-name="${firstKey}"]`) ||
        document.querySelector(`[name="${firstKey}"]`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleCloseForm = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/${locale}/plans`);
    }
  };

  const pillTabClass = (active: boolean) =>
    cn(
      "flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all",
      active
        ? "bg-[var(--color-primary)] text-white shadow-sm"
        : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)]/60"
    );

  return (
    <>
      <div className="min-h-screen bg-[var(--color-bg-page)] px-3 py-4 pb-24 sm:px-6 sm:py-8">
        <form
          onSubmit={handleSubmit(onSubmit, onError)}
          className="mx-auto w-full max-w-3xl space-y-4"
        >
          {/* ═══ REDDIT-STYLE TOP HEADER ═══ */}
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleCloseForm}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
              <h1 className="text-lg font-bold text-[var(--color-text-primary)] sm:text-xl">
                {t("newPlan") || "Créer un plan"}
              </h1>
            </div>
            <span className="rounded-full bg-[var(--color-bg-surface)] px-3 py-1 text-xs font-medium text-[var(--color-text-tertiary)]">
              Modération avant publication
            </span>
          </div>

          {/* ═══ REDDIT-STYLE COMMUNITY / CATEGORY DROPDOWN PILL ═══ */}
          <div data-field-name="categorie_id" className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setCategoryOpen((o) => !o)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-card)] px-4 text-sm font-semibold text-[var(--color-text-primary)] shadow-xs transition-colors hover:bg-[var(--color-bg-surface)]"
              >
                {(() => {
                  const selectedCat = categories.find((c) => c.id === watchedCategory);
                  if (selectedCat) {
                    const CatIcon = getCategoryIcon(selectedCat.slug);
                    return (
                      <>
                        <CatIcon className="h-4 w-4 text-[var(--color-primary)]" />
                        <span>#{getCategoryLabel(selectedCat, locale)}</span>
                      </>
                    );
                  }
                  return <span>Sélectionner une catégorie</span>;
                })()}
                <ChevronDown className="h-4 w-4 text-[var(--color-text-tertiary)]" />
              </button>

              {categoryOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setCategoryOpen(false)} />
                  <div className="absolute left-0 top-12 z-40 max-h-72 w-64 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-1.5 shadow-xl">
                    {categories.map((cat) => {
                      const isActive = watchedCategory === cat.id;
                      const Icon = getCategoryIcon(cat.slug);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            selectCategory(cat.id);
                            setCategoryOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors",
                            isActive
                              ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                              : "text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">#{getCategoryLabel(cat, locale)}</span>
                          {isActive && <Check className="ml-auto h-4 w-4" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {errors.categorie_id && (
              <p className="flex items-center gap-1 text-xs text-[var(--color-danger)]">
                <AlertCircle className="h-3 w-3" />
                {t(errors.categorie_id.message as string) || errors.categorie_id.message}
              </p>
            )}
          </div>

          {/* ═══ REDDIT-STYLE COMPOSER CARD ═══ */}
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-sm">
            {/* Reddit-style 3-tab bar */}
            <div role="tablist" className="grid grid-cols-3 border-b border-[var(--color-border)] bg-[var(--color-bg-surface)]/50">
              <button
                type="button"
                role="tab"
                aria-selected={composerTab === "media"}
                onClick={() => setComposerTab("media")}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-xs font-semibold transition-colors sm:text-sm",
                  composerTab === "media"
                    ? "border-[var(--color-primary)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)]"
                    : "border-transparent text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                <ImageIcon className="h-4 w-4" />
                <span>Images &amp; Vidéo</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={composerTab === "text"}
                onClick={() => setComposerTab("text")}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-xs font-semibold transition-colors sm:text-sm",
                  composerTab === "text"
                    ? "border-[var(--color-primary)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)]"
                    : "border-transparent text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                <FileText className="h-4 w-4" />
                <span>Texte</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={composerTab === "location"}
                onClick={() => setComposerTab("location")}
                className={cn(
                  "flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-xs font-semibold transition-colors sm:text-sm",
                  composerTab === "location"
                    ? "border-[var(--color-primary)] bg-[var(--color-bg-card)] text-[var(--color-text-primary)]"
                    : "border-transparent text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                <MapPin className="h-4 w-4" />
                <span>Lieu &amp; Carte</span>
                {(errors.ville || !watchedVille) && (
                  <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* ═══ BARRE DE PROGRESSION UPLOAD ═══ */}
            {createPlan.isPending && (
              <div className="border-b border-[var(--color-border)] bg-[var(--color-primary-light)]/60 px-4 py-2.5">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[var(--color-primary)]">
                  <span>
                    {createPlan.uploadStage === "uploading"
                      ? "Envoi du média vers le serveur..."
                      : "Publication du plan..."}
                  </span>
                  <span>
                    {createPlan.uploadStage === "uploading" ? `${createPlan.uploadProgress}%` : "100%"}
                  </span>
                </div>
                {createPlan.videoProcessingStatus === "PROCESSING" && (
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                    Traitement vidéo en cours (PROCESSING) — elle apparaîtra dans les Reels une fois prête.
                  </p>
                )}
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-200"
                    style={{
                      width: `${
                        createPlan.uploadStage === "creating" ? 100 : createPlan.uploadProgress
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-5 p-4 sm:p-6">
              {/* ── Titre (toujours visible en haut façon Reddit) ── */}
              <div>
                <div className="relative">
                  <input
                    {...register("titre")}
                    placeholder={t("titlePlaceholder") || "Titre du bon plan*"}
                    maxLength={TITLE_MAX}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3 pr-16 text-base font-semibold text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-border-strong)]"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[11px] font-medium tabular-nums text-[var(--color-text-tertiary)]">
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

              {/* ── Onglet Images & Vidéo ── */}
              {composerTab === "media" && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setMediaTab("image")}
                      className={pillTabClass(mediaTab === "image")}
                    >
                      <ImageIcon className="h-4 w-4" />
                      {t("photos") || "Photos"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaTab("video")}
                      className={pillTabClass(mediaTab === "video")}
                    >
                      <Video className="h-4 w-4" />
                      {t("videos") || "Vidéos"}
                    </button>
                  </div>
              {mediaTab === "video" && isProbingVideo ? (
                <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)]">
                  <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
                  <span className="text-sm font-medium text-[var(--color-text-secondary)]">
                    Analyse de la vidéo...
                  </span>
                </div>
              ) : mediaTab === "video" && videoPreview ? (
                <div className="relative flex max-h-[480px] min-h-[220px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
                  <video
                    src={videoPreview.url}
                    className="max-h-[480px] w-full object-contain"
                    muted
                    loop
                    autoPlay
                    playsInline
                    controls
                  />
                  <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    <Video className="h-3 w-3" />
                    {(videoPreview.file.size / (1024 * 1024)).toFixed(1)} Mo
                    {videoPreview.durationMs
                      ? ` · ${Math.round(videoPreview.durationMs / 1000)}s`
                      : ""}
                  </span>
                  <button
                    type="button"
                    onClick={removeMedia}
                    className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm transition-all hover:bg-black/90"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : mediaTab === "image" && imagePreviews.length > 0 ? (
                <div className="space-y-3">
                  <div className="relative flex max-h-[420px] min-h-[220px] w-full items-center justify-center overflow-hidden rounded-2xl bg-[var(--color-bg-surface)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviews[0].url}
                      alt="Aperçu"
                      className="max-h-[420px] w-full object-contain"
                    />
                    <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                      <Camera className="h-3 w-3" />
                      {imagePreviews.length} photo{imagePreviews.length > 1 ? "s" : ""}
                    </span>
                    <button
                      type="button"
                      onClick={removeMedia}
                      className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-all hover:bg-black/80"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Miniatures ordonnées + réordonnancement + ajout (max 10) */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {imagePreviews.map((img, idx) => (
                      <div
                        key={img.url}
                        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.url} alt="" className="h-full w-full object-cover" />
                        <span className="absolute top-1 left-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeImageAt(idx)}
                          className="absolute top-1 right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white"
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
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white disabled:opacity-30"
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === imagePreviews.length - 1}
                              onClick={() => moveImage(idx, idx + 1)}
                              aria-label="Déplacer à droite"
                              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white disabled:opacity-30"
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {imagePreviews.length < MAX_PLAN_MEDIA && (
                      <label className="flex h-20 w-20 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]">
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
                <label className="flex h-72 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)] transition-all hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)]/50">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-bg-card)]">
                    {mediaTab === "video" ? (
                      <Video className="h-6 w-6 text-[var(--color-primary)]" />
                    ) : (
                      <Camera className="h-6 w-6 text-[var(--color-primary)]" />
                    )}
                  </div>
                  <span className="text-sm font-medium text-[var(--color-text-primary)]">
                    {mediaTab === "video"
                      ? t("videoLabel") || "Vidéo (max 100 Mo)"
                      : `Photos (1 à ${MAX_PLAN_MEDIA})`}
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
                </div>
              )}

              {/* ── Description (visible dans Médias & Texte) ── */}
              {(composerTab === "media" || composerTab === "text") && (
                <div>
                  <textarea
                    {...register("description")}
                    placeholder={
                      t("descriptionPlaceholder") || "Racontez-nous en plus sur ce plan..."
                    }
                    rows={composerTab === "text" ? 7 : 4}
                    maxLength={DESCRIPTION_MAX}
                    className="w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-border-strong)]"
                  />
                  <div className="mt-1 flex items-center justify-between">
                    {errors.description ? (
                      <p className="flex items-center gap-1 text-xs text-[var(--color-danger)]">
                        <AlertCircle className="h-3 w-3" />
                        {t(errors.description.message as string) || errors.description.message}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--color-text-tertiary)]">
                        {watchedDescription.length < DESCRIPTION_MIN
                          ? t("charsRemaining", { count: DESCRIPTION_MIN - watchedDescription.length })
                          : " "}
                      </p>
                    )}
                    <span className="text-[11px] tabular-nums text-[var(--color-text-tertiary)]">
                      {watchedDescription.length}/{DESCRIPTION_MAX}
                    </span>
                  </div>
                </div>
              )}

            {/* ── Panneau bas : ville, carte interactive, Reels ── */}
            <div className="space-y-5 border-t border-[var(--color-border)] pt-5">
              {/* Ville (pill) */}
              <div className="relative" ref={cityRef} data-field-name="ville">
                <button
                  type="button"
                  onClick={() => setCityOpen(!cityOpen)}
                  className={cn(
                    "flex items-center gap-2 rounded-full border bg-[var(--color-bg-card)] px-4 py-2.5 text-sm font-medium transition-all",
                    errors.ville
                      ? "border-[var(--color-danger)] text-[var(--color-danger)]"
                      : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]"
                  )}
                >
                  <MapPin className="h-4 w-4 text-[var(--color-primary)]" />
                  {watchedVille || t("cityPlaceholder") || "Lieu / Ville"}
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 transition-transform", cityOpen && "rotate-180")}
                  />
                </button>

                <AnimatePresence>
                  {cityOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 z-50 mt-1 w-64 max-w-[90vw] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-lg"
                    >
                      <div className="p-2">
                        <input
                          value={citySearch}
                          onChange={(e) => setCitySearch(e.target.value)}
                          placeholder={t("citySearch") || "Rechercher une ville"}
                          className="mb-1 h-9 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3 text-sm outline-none focus:border-[var(--color-border-strong)]"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredCities.map((city) => (
                          <button
                            key={city}
                            type="button"
                            onClick={() => selectCity(city)}
                            className={cn(
                              "flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors hover:bg-[var(--color-primary-light)]",
                              watchedVille === city
                                ? "font-medium text-[var(--color-primary)]"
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
                            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-light)]"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>Utiliser « {citySearch.trim()} »</span>
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {errors.ville && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[var(--color-danger)]">
                    <AlertCircle className="h-3 w-3" />
                    {t(errors.ville.message as string) || errors.ville.message}
                  </p>
                )}
              </div>

              {/* Option Afficher dans les Reels */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                    <Clapperboard className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      Afficher dans les Reels
                    </p>
                    <p className="text-xs text-[var(--color-text-tertiary)]">
                      {mediaTab === "video"
                        ? "La vidéo sera éligible aux Reels une fois prête."
                        : "Visible dans le flux Reels si vos médias le permettent."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showInReels}
                  onClick={() => setShowInReels((v) => !v)}
                  className={cn(
                    "relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors",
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

              {/* Position sur la carte (glisser avec le doigt) ou GPS */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--color-text-tertiary)]">
                    {(t("location") || "Position exacte").toUpperCase()}
                    <span className="font-normal normal-case text-[var(--color-text-tertiary)]">
                      ({t("optional") || "optionnel"})
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((v) => !v)}
                    className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                  >
                    {showMapPicker ? "Masquer la carte" : "Placer sur la carte"}
                  </button>
                </div>

                {showMapPicker && (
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
                )}

                {location ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3">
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
                ) : (
                  !showMapPicker && (
                    <button
                      type="button"
                      onClick={getLocation}
                      disabled={locationLoading}
                      className={cn(
                        "flex items-center gap-2 rounded-full border border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-all",
                        locationLoading ? "opacity-60" : "hover:border-[var(--color-border-strong)]"
                      )}
                    >
                      {locationLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
                      ) : (
                        <Crosshair className="h-4 w-4 text-[var(--color-primary)]" />
                      )}
                      {t("locationCapture") || "Capturer ma position"}
                    </button>
                  )
                )}
              </div>
              </div>
            </div>

            {/* ── Barre d'actions Reddit en bas de carte ── */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 px-4 py-3 sm:px-6">
              <p className="text-xs text-[var(--color-text-tertiary)]">
                Votre plan sera soumis à validation avant d’apparaître dans le feed.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleCloseForm}
                  className="rounded-full"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || createPlan.isPending}
                  className="rounded-full bg-[var(--color-primary)] px-6 font-bold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                >
                  {isSubmitting || createPlan.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    t("submit") || "Publier"
                  )}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* ═══ SUCCESS MODAL ═══ */}
      <AnimatePresence>
        {showSuccessModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 z-[3000] bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="fixed top-1/2 left-1/2 z-[3001] flex w-11/12 max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-3xl bg-[var(--color-bg-card)] p-8 text-center shadow-2xl"
            >
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-primary)]/10">
                <CheckCircle2 className="h-10 w-10 text-[var(--color-primary)]" />
              </div>
              <h2 className="mb-2 text-2xl font-bold text-[var(--color-text-primary)]">
                🎉 Plan soumis !
              </h2>
              <p className="mb-8 text-[var(--color-text-secondary)]">
                Votre bon plan a bien été envoyé et sera visible par la communauté dès validation.
              </p>
              <Button
                className="w-full rounded-full bg-[var(--color-primary)] py-6 text-base font-bold text-white hover:brightness-110"
                onClick={() => {
                  router.replace(`/${locale}/plans/${createdPlanId}`);
                  router.refresh();
                }}
              >
                Super !
              </Button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

export default AddPlanForm;