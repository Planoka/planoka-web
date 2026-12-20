"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { notify } from "@/lib/notify";
import { IS_MOCK_MODE, notificationsApi, unwrapApiData } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const t = useTranslations("notifications");
  const { isLoaded, isSignedIn } = useAuth();
  const isSupported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== "undefined" && "Notification" in window
      ? window.Notification.permission
      : "default"
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isSupported || IS_MOCK_MODE || !isLoaded || !isSignedIn) return;
    let cancelled = false;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((existing) => {
        if (cancelled) return;
        setPermission(window.Notification.permission);
        setIsSubscribed(Boolean(existing));
      })
      .catch(() => {
        if (!cancelled) setIsSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, isSupported]);

  useEffect(() => {
    if (!isSupported || IS_MOCK_MODE || !isLoaded || !isSignedIn) return;
    notificationsApi
      .getVapidPublicKey()
      .then((res) => {
        const data = unwrapApiData<{ publicKey: string | null; enabled: boolean }>(res.data);
        setIsConfigured(Boolean(data?.enabled && data?.publicKey));
      })
      .catch(() => {
        setIsConfigured(false);
      });
  }, [isLoaded, isSignedIn, isSupported]);

  const enablePush = useCallback(async () => {
    if (!isSupported) {
      notify.errorMessage(t("pushUnsupported"));
      return false;
    }
    if (!isSignedIn || IS_MOCK_MODE) {
      notify.infoMessage(t("pushSignIn"));
      return false;
    }

    setIsLoading(true);
    try {
      const nextPermission = await window.Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== "granted") {
        notify.errorMessage(t("pushDeniedToast"));
        return false;
      }

      const keyRes = await notificationsApi.getVapidPublicKey();
      const keyData = unwrapApiData<{ publicKey: string | null; enabled: boolean }>(keyRes.data);
      if (!keyData?.enabled || !keyData.publicKey) {
        setIsConfigured(false);
        notify.errorMessage(t("pushNotConfigured"));
        return false;
      }
      setIsConfigured(true);

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        });
      }

      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Push subscription incomplete.");
      }

      await notificationsApi.subscribePush({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
        locale:
          typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "fr",
      });

      setIsSubscribed(true);
      notify.successMessage(t("pushEnabledToast"));
      return true;
    } catch {
      notify.errorMessage(t("pushEnableError"));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [isSignedIn, isSupported, t]);

  const disablePush = useCallback(async () => {
    if (!isSupported) return;
    setIsLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await notificationsApi.unsubscribePush(sub.endpoint).catch(() => {});
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
      notify.successMessage(t("pushDisabledToast"));
    } catch {
      notify.errorMessage(t("pushDisableError"));
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, t]);

  return {
    isSupported,
    permission,
    isSubscribed,
    isConfigured,
    isLoading,
    enablePush,
    disablePush,
  };
}
