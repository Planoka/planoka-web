"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { AlertCircle, ArrowLeft, ArrowRight, Check, RefreshCw, Sparkles } from "lucide-react";
import { notify } from "@/lib/notify";
import { Button } from "@/components/ui/button";
import { useUpdateInterests, useUpdateProfile } from "@/hooks/useCurrentUser";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { categoriesApi, feedApi, IS_MOCK_MODE, unwrapApiData } from "@/lib/api";
import { normalizeCategory, normalizePlan } from "@/lib/api-adapters";
import { queryKeys } from "@/lib/queryKeys";
import { dur, ease, useMotionLevel } from "@/lib/motion";
import { StepWelcome } from "./StepWelcome";
import { StepCategories } from "./StepCategories";
import { StepCity } from "./StepCity";
import { StepNotifications } from "./StepNotifications";
import { StepBudget } from "./StepBudget";
import { cn } from "@/lib/utils";

const STEPS = ["welcome", "categories", "city", "notifications", "budget"] as const;
const DRAFT_KEY = "planoka-onboarding-draft-v1";
const MIN_PREP_MS = 1500;
const MAX_PREP_MS = 6000;

interface OnboardingDraft {
  step: number;
  categories: string[];
  city: string | null;
  notifications: {
    push: boolean;
    email: boolean;
    weekly: boolean;
    deals: boolean;
  };
  budgetRange: [number, number];
}

function readDraft(): OnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    return {
      step: typeof parsed.step === "number" ? Math.min(Math.max(0, parsed.step), STEPS.length - 1) : 0,
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      city: typeof parsed.city === "string" ? parsed.city : null,
      notifications: parsed.notifications ?? {
        push: true,
        email: false,
        weekly: true,
        deals: true,
      },
      budgetRange:
        Array.isArray(parsed.budgetRange) && parsed.budgetRange.length === 2
          ? [Number(parsed.budgetRange[0]), Number(parsed.budgetRange[1])]
          : [0, 50000],
    };
  } catch {
    return null;
  }
}

export function OnboardingClient() {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isSignedIn } = useAuth();
  const updateInterests = useUpdateInterests();
  const updateProfile = useUpdateProfile();
  const { enablePush, isSupported: pushSupported } = usePushNotifications();
  const reduced = useMotionLevel() === "off";

  const [step, setStep] = useState(0);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [notifications, setNotifications] = useState({
    push: true,
    email: false,
    weekly: true,
    deals: true,
  });
  const [budgetRange, setBudgetRange] = useState<[number, number]>([0, 50000]);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const [preparing, setPreparing] = useState(false);
  const [prepProgress, setPrepProgress] = useState(0);
  const [prepMessageIdx, setPrepMessageIdx] = useState(0);
  const [prepError, setPrepError] = useState<string | null>(null);

  useEffect(() => {
    const draft = readDraft();
    if (draft) {
      queueMicrotask(() => {
        setStep(draft.step);
        setSelectedCategories(draft.categories);
        setSelectedCity(draft.city);
        setNotifications(draft.notifications);
        setBudgetRange(draft.budgetRange);
        setDraftHydrated(true);
      });
    } else {
      queueMicrotask(() => setDraftHydrated(true));
    }
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    try {
      const draft: OnboardingDraft = {
        step,
        categories: selectedCategories,
        city: selectedCity,
        notifications,
        budgetRange,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [draftHydrated, step, selectedCategories, selectedCity, notifications, budgetRange]);

  const currentStep = STEPS[step];
  const progress = ((step + 1) / STEPS.length) * 100;
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;
  const isNonEssential = currentStep !== "categories";

  const prepMessages = [
    t("preparingMessages.saving"),
    t("preparingMessages.categories"),
    t("preparingMessages.feed"),
    t("preparingMessages.notifications"),
    t("preparingMessages.almostReady"),
  ];

  useEffect(() => {
    if (!preparing || prepError) return;
    const msgTimer = window.setInterval(() => {
      setPrepMessageIdx((i) => (i + 1) % prepMessages.length);
    }, 1100);
    return () => window.clearInterval(msgTimer);
  }, [preparing, prepError, prepMessages.length]);

  const canProceed = () => {
    if (currentStep === "categories") return selectedCategories.length >= 3;
    return true;
  };

  const runPreparationAndFinish = useCallback(async () => {
    setPreparing(true);
    setPrepError(null);
    setPrepProgress(12);
    setPrepMessageIdx(0);

    const startedAt = Date.now();

    try {
      // 1. Save preferences & mark onboardingCompletedAt server-side
      if (isSignedIn && !IS_MOCK_MODE) {
        if (selectedCategories.length > 0) {
          await updateInterests.mutateAsync(selectedCategories);
        }
        setPrepProgress(38);
        await updateProfile.mutateAsync({
          ...(selectedCity ? { ville: selectedCity } : {}),
          onboardingCompleted: true,
        });
      }
      setPrepProgress(58);

      // 2. Real prefetch + optional push opt-in with 6s total timeout fallback
      const prefetchWork = Promise.allSettled([
        queryClient.prefetchQuery({
          queryKey: queryKeys.categories.all,
          queryFn: async () => {
            const { data } = await categoriesApi.getAll();
            const list = unwrapApiData<unknown[]>(data);
            return Array.isArray(list) ? list.map(normalizeCategory) : [];
          },
        }),
        queryClient.prefetchQuery({
          queryKey: queryKeys.feed.top,
          queryFn: async () => {
            const { data } = await feedApi.getTop({ page: 1, limit: 10 });
            const list = unwrapApiData<unknown[]>(data);
            return Array.isArray(list) ? list.map(normalizePlan) : [];
          },
        }),
        queryClient.prefetchQuery({
          queryKey: queryKeys.feed.recommended,
          queryFn: async () => {
            const { data } = await feedApi.getRecommended({ page: 1, limit: 12 });
            const list = unwrapApiData<unknown[]>(data);
            return Array.isArray(list) ? list.map(normalizePlan) : [];
          },
        }),
        notifications.push && pushSupported && isSignedIn && !IS_MOCK_MODE
          ? enablePush().catch(() => false)
          : Promise.resolve(false),
      ]);

      const timeoutPromise = new Promise<"timeout">((resolve) => {
        window.setTimeout(() => resolve("timeout"), MAX_PREP_MS);
      });

      await Promise.race([prefetchWork, timeoutPromise]);
      setPrepProgress(88);

      // Enforce minimum 1.5s visual polish
      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_PREP_MS) {
        await new Promise((resolve) => window.setTimeout(resolve, MIN_PREP_MS - elapsed));
      }

      setPrepProgress(100);
      localStorage.removeItem(DRAFT_KEY);
      localStorage.setItem(
        "planoka-onboarding",
        JSON.stringify({
          categories: selectedCategories,
          city: selectedCity,
          notifications,
          budgetRange,
          completed: true,
        })
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      router.replace(`/${locale}/plans`);
    } catch (error) {
      console.error("Onboarding save failed", error);
      setPrepError(t("saveFailed"));
      notify.errorMessage(t("saveFailed"));
    }
  }, [
    budgetRange,
    enablePush,
    isSignedIn,
    locale,
    notifications,
    pushSupported,
    queryClient,
    router,
    selectedCategories,
    selectedCity,
    t,
    updateInterests,
    updateProfile,
  ]);

  const handleNext = async () => {
    if (isLast) {
      await runPreparationAndFinish();
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleSkipStep = () => {
    if (isLast) {
      void runPreparationAndFinish();
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const stepLabels = [
    t("stepLabels.welcome"),
    t("stepLabels.categories"),
    t("stepLabels.city"),
    t("stepLabels.notifications"),
    t("stepLabels.budget"),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg-page)]">
      {/* Progress Bar — fixed top */}
      <div className="fixed top-0 right-0 left-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-page)] pt-[env(safe-area-inset-top)]">
        <div className="h-1 w-full bg-[var(--color-border)]">
          <div
            className="h-full bg-[var(--color-primary)] transition-[width] duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3">
          {STEPS.map((_, index) => (
            <div key={index} className="flex items-center gap-2">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold sm:h-8 sm:w-8",
                  index <= step
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-bg-card)] text-[var(--color-text-tertiary)]"
                )}
              >
                {index < step ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </div>
              <span
                className={cn(
                  "hidden text-xs font-medium sm:inline",
                  index <= step
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-tertiary)]"
                )}
              >
                {stepLabels[index]}
              </span>
              {index < STEPS.length - 1 && (
                <div
                  className={cn(
                    "hidden h-px w-6 transition-colors sm:block",
                    index < step ? "bg-[var(--color-primary)]" : "bg-[var(--color-border)]"
                  )}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto pt-[88px] pb-[88px] sm:pt-[96px] sm:pb-[96px]">
        <div className="flex min-h-full items-start justify-center px-4 py-6 sm:items-center sm:py-0">
          <div key={step} className="w-full max-w-md">
            {currentStep === "welcome" && <StepWelcome />}
            {currentStep === "categories" && (
              <StepCategories selected={selectedCategories} onSelect={setSelectedCategories} />
            )}
            {currentStep === "city" && (
              <StepCity selected={selectedCity} onSelect={setSelectedCity} />
            )}
            {currentStep === "notifications" && (
              <StepNotifications notifications={notifications} onChange={setNotifications} />
            )}
            {currentStep === "budget" && <StepBudget onChange={setBudgetRange} />}
          </div>
        </div>
      </div>

      {/* Bottom nav */}
      <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            {!isFirst && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleBack}
                className="gap-1.5 text-sm hover:bg-[var(--color-bg-surface)]"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("back")}
              </Button>
            )}
            {isNonEssential && (
              <Button
                type="button"
                variant="ghost"
                onClick={handleSkipStep}
                className="text-sm text-[var(--color-text-tertiary)] hover:bg-[var(--color-bg-surface)]"
              >
                {t("skipStep")}
              </Button>
            )}
          </div>

          <Button
            type="button"
            onClick={handleNext}
            disabled={!canProceed() || preparing}
            loading={preparing}
            className="h-11 min-w-[140px] max-w-[200px] flex-1 gap-1.5 rounded-xl bg-[var(--color-primary)] text-sm font-semibold text-white"
          >
            {isLast ? (
              <>
                {t("finish")}
                <Check className="h-4 w-4" />
              </>
            ) : (
              <>
                {t("next")}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Full-screen preparation modal */}
      <AnimatePresence>
        {preparing && (
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label={t("preparingTitle")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: reduced ? dur.reduced : dur.base } }}
            exit={{ opacity: 0, transition: { duration: reduced ? dur.reduced : dur.micro } }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--color-bg-page)] px-6 text-center"
          >
            <div className="w-full max-w-sm space-y-6">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-[var(--shadow-surface)]">
                {prepError ? (
                  <AlertCircle className="h-8 w-8 text-[var(--color-danger)]" />
                ) : (
                  <Sparkles className="h-8 w-8" />
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
                  {t("preparingTitle")}
                </h2>
                <AnimatePresence mode="wait">
                  <m.p
                    key={prepError ? "error" : prepMessageIdx}
                    initial={{ opacity: 0, y: reduced ? 0 : 4 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { duration: reduced ? dur.reduced : dur.micro, ease: ease.standard },
                    }}
                    exit={{ opacity: 0, transition: { duration: dur.micro } }}
                    className={cn(
                      "text-sm",
                      prepError ? "text-[var(--color-danger)]" : "text-[var(--color-text-secondary)]"
                    )}
                  >
                    {prepError ?? prepMessages[prepMessageIdx]}
                  </m.p>
                </AnimatePresence>
              </div>

              {!prepError ? (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-bg-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-300 ease-out"
                    style={{ width: `${prepProgress}%` }}
                  />
                </div>
              ) : (
                <Button
                  type="button"
                  onClick={() => void runPreparationAndFinish()}
                  className="w-full gap-2 rounded-xl bg-[var(--color-primary)] text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                  {t("retry")}
                </Button>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
