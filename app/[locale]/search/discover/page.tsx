"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Loader2 } from "lucide-react";
import { DiscoverFeed } from "@/components/explore/DiscoverFeed";
import { CategoryFilter } from "@/components/explore/CategoryFilter";
import { usePlans } from "@/hooks/usePlans";

export default function DiscoverPage() {
  const router = useRouter();
  const locale = useLocale();
  const { data: plans = [], isLoading } = usePlans();
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredPlans = useMemo(() => {
    const withMedia = plans.filter((p) => p.image_url || p.video_url);
    if (selectedCategory === "all") return withMedia;
    return withMedia.filter(
      (p) =>
        p.categorie_id === selectedCategory ||
        p.category?.id === selectedCategory ||
        p.categories?.some((c) => c.id === selectedCategory)
    );
  }, [plans, selectedCategory]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/${locale}/plans`);
    }
  };

  return (
    <div className="relative h-dvh w-full bg-black">
      {/* Category filters overlay */}
      <div className="absolute top-[calc(env(safe-area-inset-top)+4rem)] right-0 left-0 z-40 md:top-6 md:right-auto md:left-1/2 md:w-full md:max-w-[440px] md:-translate-x-1/2 md:px-2">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          variant="glass"
        />
      </div>

      {isLoading && filteredPlans.length === 0 ? (
        <div className="flex h-full w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
        </div>
      ) : (
        <DiscoverFeed key={selectedCategory} plans={filteredPlans} onBack={handleBack} />
      )}
    </div>
  );
}
