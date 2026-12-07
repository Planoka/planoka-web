"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useClerk, useUser } from "@clerk/nextjs";
import { motion } from "motion/react";
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="mb-2 block text-[11px] font-bold tracking-[0.1em] text-[var(--color-text-tertiary)] uppercase">
        {label}
      </label>
      <div className="flex items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3.5 transition-all focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-primary)]/20">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-[15px] font-medium text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="ml-2 text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-text-secondary)]"
          aria-label={visible ? "Masquer" : "Afficher"}
        >
          {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}

export default function SecurityPage() {
  const router = useRouter();
  const t = useTranslations("profile.security");
  const { user, isLoaded } = useUser();
  const { openUserProfile } = useClerk();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const hasPassword = Boolean(user?.passwordEnabled);
  const canSubmit =
    (!hasPassword || currentPassword.length >= 6) &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword;

  const handleSubmit = async () => {
    if (!user || !canSubmit) return;
    if (newPassword !== confirmPassword) {
      toast.error(t("errorMismatch"));
      return;
    }

    setSaving(true);
    try {
      await user.updatePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      toast.success(t("success"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.back();
    } catch (err: unknown) {
      const clerkErr = err as { errors?: { longMessage?: string; message?: string }[] };
      const msg =
        clerkErr?.errors?.[0]?.longMessage ||
        clerkErr?.errors?.[0]?.message ||
        "Impossible de mettre à jour le mot de passe.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-page)]">
      {/* ═══ HEADER ═══ */}
      <div className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4">
          <button
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-bg-surface)] active:scale-95"
            aria-label="Retour"
          >
            <ArrowLeft className="h-5 w-5 text-[var(--color-text-primary)]" />
          </button>
          <h2 className="flex-1 text-center text-base font-bold text-[var(--color-text-primary)]">
            {t("title")}
          </h2>
          <div className="w-9" />
        </div>
      </div>

      {/* ═══ FORM ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-2xl px-4 pt-6 pb-12"
      >
        {isLoaded && !hasPassword && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
            <div className="space-y-2 text-sm text-[var(--color-text-secondary)]">
              <p>
                Votre compte est connecté via un fournisseur externe (OAuth) sans mot de passe
                local. Vous pouvez définir un mot de passe ci-dessous ou gérer vos connexions
                avancées.
              </p>
              <button
                type="button"
                onClick={() => openUserProfile()}
                className="font-semibold text-[var(--color-primary)] hover:underline"
              >
                Gérer la sécurité du compte
              </button>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-5 py-6">
          <div className="space-y-5">
            {hasPassword && (
              <PasswordField
                label={t("currentPassword")}
                value={currentPassword}
                onChange={setCurrentPassword}
                placeholder="••••••••"
              />
            )}
            <PasswordField
              label={t("newPassword")}
              value={newPassword}
              onChange={setNewPassword}
              placeholder="••••••••"
            />
            <PasswordField
              label={t("confirmPassword")}
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="••••••••"
            />

            {newPassword.length > 0 && newPassword.length < 8 && (
              <p className="text-xs text-[var(--color-danger)]">{t("errorMinLength")}</p>
            )}
            {confirmPassword.length > 0 && newPassword !== confirmPassword && (
              <p className="text-xs text-[var(--color-danger)]">{t("errorMismatch")}</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || saving || !isLoaded}
            className="mt-8 w-full rounded-2xl bg-[var(--color-primary)] py-4 text-[15px] font-bold text-white shadow-[var(--color-primary)]/25 shadow-md transition-all hover:bg-[var(--color-primary-hover)] active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
          >
            {saving ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {t("updating")}
              </span>
            ) : (
              t("updateBtn")
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
