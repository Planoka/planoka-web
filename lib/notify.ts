"use client";

import { toast, type ExternalToast } from "sonner";
import frMessages from "@/messages/fr.json";
import enMessages from "@/messages/en.json";

export type ToastKey = keyof typeof frMessages.toast;

type ToastParams = Record<string, string | number>;

export interface NotifyOptions extends Omit<ExternalToast, "duration"> {
  duration?: number;
  params?: ToastParams;
}

const DEFAULT_DURATION_MS = 4000;
const ERROR_DURATION_MS = 6000;

function getActiveLocale(): "fr" | "en" {
  if (typeof window !== "undefined") {
    const seg = window.location.pathname.split("/")[1];
    if (seg === "en" || seg === "fr") return seg;
    const htmlLang = document.documentElement.lang?.toLowerCase();
    if (htmlLang?.startsWith("en")) return "en";
  }
  return "fr";
}

function interpolate(template: string, params?: ToastParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in params ? String(params[key]) : `{${key}}`
  );
}

export function resolveToastMessage(key: ToastKey, params?: ToastParams): string {
  const locale = getActiveLocale();
  const dict = locale === "en" ? enMessages.toast : frMessages.toast;
  const template = dict[key] ?? frMessages.toast[key];
  return interpolate(template, params);
}

function toSonnerOptions(
  defaultDuration: number | undefined,
  options?: NotifyOptions
): ExternalToast {
  if (!options) {
    return defaultDuration !== undefined ? { duration: defaultDuration } : {};
  }
  const { params: _params, duration, ...rest } = options;
  void _params;
  return {
    ...rest,
    duration: duration ?? defaultDuration,
  };
}

export const notify = {
  success(key: ToastKey, options?: NotifyOptions) {
    return toast.success(
      resolveToastMessage(key, options?.params),
      toSonnerOptions(DEFAULT_DURATION_MS, options)
    );
  },
  successMessage(message: string, options?: ExternalToast) {
    return toast.success(message, { duration: DEFAULT_DURATION_MS, ...options });
  },
  error(key: ToastKey, options?: NotifyOptions) {
    return toast.error(
      resolveToastMessage(key, options?.params),
      toSonnerOptions(ERROR_DURATION_MS, options)
    );
  },
  errorMessage(message: string, options?: ExternalToast) {
    return toast.error(message, { duration: ERROR_DURATION_MS, ...options });
  },
  info(key: ToastKey, options?: NotifyOptions) {
    return toast.info(
      resolveToastMessage(key, options?.params),
      toSonnerOptions(DEFAULT_DURATION_MS, options)
    );
  },
  infoMessage(message: string, options?: ExternalToast) {
    return toast.info(message, { duration: DEFAULT_DURATION_MS, ...options });
  },
  warning(key: ToastKey, options?: NotifyOptions) {
    return toast.warning(
      resolveToastMessage(key, options?.params),
      toSonnerOptions(DEFAULT_DURATION_MS, options)
    );
  },
  warningMessage(message: string, options?: ExternalToast) {
    return toast.warning(message, { duration: DEFAULT_DURATION_MS, ...options });
  },
  loading(key: ToastKey, options?: NotifyOptions) {
    return toast.loading(
      resolveToastMessage(key, options?.params),
      toSonnerOptions(Infinity, options)
    );
  },
  promise<T>(
    promise: Promise<T> | (() => Promise<T>),
    keys: {
      loading: ToastKey;
      success: ToastKey | ((data: T) => string);
      error: ToastKey | ((err: unknown) => string);
    },
    options?: NotifyOptions
  ) {
    return toast.promise(promise, {
      loading: resolveToastMessage(keys.loading, options?.params),
      success: (data) =>
        typeof keys.success === "function"
          ? keys.success(data)
          : resolveToastMessage(keys.success, options?.params),
      error: (err) =>
        typeof keys.error === "function"
          ? keys.error(err)
          : resolveToastMessage(keys.error, options?.params),
      duration: options?.duration ?? DEFAULT_DURATION_MS,
    });
  },
  dismiss(id?: string | number) {
    toast.dismiss(id);
  },
};
