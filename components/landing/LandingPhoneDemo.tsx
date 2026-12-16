"use client";

import Image from "next/image";
import { MapPin, Search, Share2 } from "lucide-react";
import type { Plan } from "@/types";
import { getCloudinaryImageUrl } from "@/lib/utils";
import { useMotionLevel, useMotionVisibility } from "@/lib/motion";

export function LandingPhoneDemo({
  plans,
  locale,
}: {
  plans: Plan[];
  locale: string;
}) {
  const motionLevel = useMotionLevel();
  const { ref, isVisible } = useMotionVisibility<HTMLDivElement>();
  const reducedOrLite = motionLevel !== "full";
  const previewPlans = plans.slice(0, 3);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`landing-phone-demo mx-auto w-full max-w-[330px] ${
        !reducedOrLite && isVisible ? "landing-phone-demo-active" : ""
      }`}
    >
      <div className="relative rounded-[36px] border-[6px] border-neutral-900 bg-neutral-900 p-1.5">
        <div className="relative h-[500px] overflow-hidden rounded-[27px] bg-[var(--color-bg-page)]">
          <div className="absolute top-0 left-1/2 z-20 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-neutral-900" />
          <header className="flex h-14 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 pt-2">
            <span className="text-sm font-bold text-[var(--color-text-primary)]">Planoka</span>
            <Search className="h-4 w-4 text-[var(--color-text-secondary)]" />
          </header>

          <div className="phone-feed-window relative h-[238px] overflow-hidden px-3 pt-3">
            <div className="phone-feed-track space-y-3">
              {(previewPlans.length > 0 ? [...previewPlans, ...previewPlans] : []).map(
                (plan, index) => {
                  const image = getCloudinaryImageUrl(plan.image_url, 360);
                  return (
                    <article
                      key={`${plan.id}-${index}`}
                      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)]"
                    >
                      <div className="relative h-[86px] bg-[var(--color-bg-surface)]">
                        {image && (
                          <Image
                            src={image}
                            alt=""
                            fill
                            priority={index === 0}
                            sizes="290px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="flex h-12 items-center justify-between gap-2 px-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--color-text-primary)]">
                            {plan.titre}
                          </p>
                          <p className="truncate text-[10px] text-[var(--color-text-tertiary)]">
                            {plan.ville}
                          </p>
                        </div>
                        <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
                      </div>
                    </article>
                  );
                }
              )}
              {previewPlans.length === 0 && (
                <div className="flex h-[146px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-6 text-center text-sm font-medium text-[var(--color-text-secondary)]">
                  {locale === "en" ? "Find a plan near you" : "Trouve un bon plan près de toi"}
                </div>
              )}
            </div>
          </div>

          <div className="relative mx-3 mt-2 h-[96px] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
            <div className="absolute inset-0 flex items-center justify-center gap-8">
              {[0, 1, 2].map((pin) => (
                <span
                  key={pin}
                  className={`phone-map-pin phone-map-pin-${pin + 1} inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary)] text-white`}
                >
                  <MapPin className="h-4 w-4" />
                </span>
              ))}
            </div>
          </div>

          <div className="phone-share-sheet absolute inset-x-3 bottom-3 z-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-white">
                <Share2 className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                WhatsApp
              </span>
            </div>
            <p className="phone-share-sent mt-2 text-xs font-medium text-[var(--color-success)]">
              {locale === "en" ? "Sent" : "Envoyé"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
