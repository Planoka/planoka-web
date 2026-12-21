"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { Check, Loader2, Music2, Pause, Play, Search, Trash2 } from "lucide-react";
import { IS_MOCK_MODE, musicApi, unwrapApiData } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import type { AudiusTrack, PlanMusic } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const MOCK_AUDIUS_TRACKS: AudiusTrack[] = [
  {
    id: "mock-afro-1",
    title: "Douala Sunset",
    artist: "Kamer Beats",
    durationSec: 165,
    genre: "Afrobeats",
    mood: "Warm",
    artworkUrl: null,
    license: "CC-BY",
    streamUrl: "",
  },
  {
    id: "mock-afro-2",
    title: "Kribi Breeze",
    artist: "DJ Mboa",
    durationSec: 142,
    genre: "Chill",
    mood: "Relaxed",
    artworkUrl: null,
    license: "CC-BY-SA",
    streamUrl: "",
  },
];

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface MusicPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: PlanMusic | null;
  onSelect: (music: PlanMusic | null) => void;
}

export function MusicPickerSheet({
  open,
  onOpenChange,
  value,
  onSelect,
}: MusicPickerSheetProps) {
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query.trim(), 300);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [startSec, setStartSec] = useState<number>(value?.startSec ?? 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
    setPreviewTrackId(null);
  };

  useEffect(() => {
    if (!open) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
    };
  }, []);

  const { data: tracks = [], isLoading } = useQuery<AudiusTrack[]>({
    queryKey: ["music", "audius", debouncedQuery || "trending"],
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        if (!debouncedQuery) return MOCK_AUDIUS_TRACKS;
        const q = debouncedQuery.toLowerCase();
        return MOCK_AUDIUS_TRACKS.filter(
          (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
        );
      }
      const res = debouncedQuery
        ? await musicApi.search(debouncedQuery, { limit: 20 })
        : await musicApi.getTrending({ limit: 20 });
      const data = unwrapApiData<{ items?: AudiusTrack[] } | AudiusTrack[]>(res.data);
      return Array.isArray(data) ? data : (data?.items ?? []);
    },
    enabled: open,
    staleTime: 1000 * 60 * 5,
  });

  const togglePreview = (track: AudiusTrack) => {
    if (previewTrackId === track.id) {
      stopPreview();
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    audio.pause();
    if (!track.streamUrl && IS_MOCK_MODE) {
      setPreviewTrackId(track.id);
      return;
    }
    audio.src = track.streamUrl || musicApi.getStreamUrl(track.id);
    audio.currentTime = value?.trackId === track.id ? startSec : 0;
    audio.volume = 0.85;
    void audio.play().catch(() => undefined);
    setPreviewTrackId(track.id);
  };

  const handlePickTrack = (track: AudiusTrack) => {
    const safeStart =
      track.durationSec > 0 ? Math.min(startSec, Math.max(0, track.durationSec - 10)) : 0;
    stopPreview();
    onSelect({
      trackId: track.id,
      title: track.title,
      artist: track.artist,
      artworkUrl: track.artworkUrl ?? null,
      startSec: safeStart,
      muteVideoAudio: value?.muteVideoAudio ?? true,
    });
    onOpenChange(false);
  };

  const startOptions = [0, 15, 30, 45, 60];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) stopPreview();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="flex max-h-[85dvh] flex-col gap-3 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Music2 className="h-4 w-4 text-[var(--color-primary)]" />
            {locale === "en" ? "Add music (Audius)" : "Ajouter une musique (Audius)"}
          </DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === "en"
                ? "Search a track, artist or mood..."
                : "Rechercher un titre, artiste ou ambiance..."
            }
            className="h-10 w-full rounded-full bg-[var(--color-bg-surface)] pr-4 pl-10 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)] focus:ring-1 focus:ring-[var(--color-primary)]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-tertiary)]">
          <span>
            {locale === "en" ? "Start from:" : "Début du morceau :"}
          </span>
          <div className="flex items-center gap-1">
            {startOptions.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setStartSec(sec);
                  if (value) {
                    onSelect({ ...value, startSec: sec });
                  }
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  startSec === sec
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)]"
                )}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        {value && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--color-primary-light)] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[var(--color-primary)]">
                {value.title}
              </p>
              <p className="truncate text-[11px] text-[var(--color-text-secondary)]">
                {value.artist} · {value.startSec ?? 0}s
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopPreview();
                onSelect(null);
                onOpenChange(false);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-danger)] hover:bg-white dark:bg-black/40"
            >
              <Trash2 className="h-3 w-3" />
              {locale === "en" ? "Remove" : "Retirer"}
            </button>
          </div>
        )}

        <div className="min-h-[220px] flex-1 space-y-1.5 overflow-y-auto pr-1">
          {isLoading ? (
            <div className="flex h-44 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--color-primary)]" />
            </div>
          ) : tracks.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-center text-xs text-[var(--color-text-tertiary)]">
              <Music2 className="mb-2 h-7 w-7 opacity-30" />
              {locale === "en" ? "No tracks found." : "Aucune piste trouvée."}
            </div>
          ) : (
            tracks.map((track) => {
              const isSelected = value?.trackId === track.id;
              const isPlaying = previewTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl p-2 transition-colors",
                    isSelected
                      ? "bg-[var(--color-primary-light)]"
                      : "hover:bg-[var(--color-bg-surface)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => togglePreview(track)}
                    aria-label={isPlaying ? "Pause" : "Écouter"}
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--color-bg-surface)]"
                  >
                    {track.artworkUrl ? (
                      <Image
                        src={track.artworkUrl}
                        alt={track.title}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <Music2 className="h-4 w-4 text-[var(--color-primary)]" />
                    )}
                    <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePickTrack(track)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-[var(--color-text-tertiary)]">
                      {track.artist}
                      {track.durationSec > 0 ? ` · ${formatSec(track.durationSec)}` : ""}
                      {track.genre ? ` · ${track.genre}` : ""}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePickTrack(track)}
                    className={cn(
                      "flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors",
                      isSelected
                        ? "bg-[var(--color-primary)] text-white"
                        : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] hover:bg-[var(--color-primary)] hover:text-white"
                    )}
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {locale === "en" ? "Picked" : "Choisi"}
                      </>
                    ) : (
                      <span>{locale === "en" ? "Use" : "Choisir"}</span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <p className="text-center text-[10px] text-[var(--color-text-tertiary)]">
          {locale === "en"
            ? "Audio library powered by Audius · Artist attribution shown on Reels"
            : "Bibliothèque audio propulsée par Audius · Crédit artiste affiché sur les Reels"}
        </p>
      </DialogContent>
    </Dialog>
  );
}
