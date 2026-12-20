"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = "destructive",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const t = useTranslations("confirm");

  const handleConfirm = async () => {
    await onConfirm();
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent showCloseButton={false}>
        <ResponsiveDialogHeader>
          <div className="flex items-start gap-3">
            {variant === "destructive" && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-danger)]/12 text-[var(--color-danger)]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div className="space-y-1">
              <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
              {description && (
                <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>
              )}
            </div>
          </div>
        </ResponsiveDialogHeader>

        <ResponsiveDialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel ?? t("cancel")}
          </Button>
          <Button
            type="button"
            loading={loading}
            onClick={handleConfirm}
            className={
              variant === "destructive"
                ? "bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger)]/90"
                : "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
            }
          >
            {confirmLabel ?? t("confirm")}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
