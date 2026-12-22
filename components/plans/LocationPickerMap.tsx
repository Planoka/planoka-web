"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { resolveCityCoords } from "@/lib/city-coords";

interface LocationPickerMapProps {
  value: { latitude: number; longitude: number } | null;
  city?: string;
  onChange: (coords: { latitude: number; longitude: number }) => void;
  onUseGps?: () => void;
  gpsLoading?: boolean;
}

export function LocationPickerMap({
  value,
  city,
  onChange,
  onUseGps,
  gpsLoading = false,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const onChangeRef = useRef(onChange);
  const suppressMoveEndRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ display_name: string; lat: string; lon: string }>
  >([]);

  const handlePlaceSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    try {
      const query = city && !q.toLowerCase().includes(city.toLowerCase()) ? `${q}, ${city}` : q;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=cm&q=${encodeURIComponent(query)}`
      );
      if (res.ok) {
        const data = (await res.json()) as Array<{
          display_name: string;
          lat: string;
          lon: string;
        }>;
        setSearchResults(data);
        if (data.length === 1) {
          selectSearchResult(data[0]);
        }
      }
    } catch {
      // Ignore network errors on optional geocoding search
    } finally {
      setSearching(false);
    }
  };

  const selectSearchResult = (item: { display_name: string; lat: string; lon: string }) => {
    const latitude = Number(Number(item.lat).toFixed(6));
    const longitude = Number(Number(item.lon).toFixed(6));
    setSearchResults([]);
    setSearchQuery(item.display_name.split(",")[0] ?? item.display_name);
    if (mapRef.current) {
      suppressMoveEndRef.current = true;
      mapRef.current.setView([latitude, longitude], 16, { animate: true });
    }
    onChangeRef.current({ latitude, longitude });
  };

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initial = value
      ? ([value.latitude, value.longitude] as [number, number])
      : resolveCityCoords(city);

    const map = L.map(container, {
      center: initial,
      zoom: value ? 15 : 13,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    map.on("moveend", () => {
      if (suppressMoveEndRef.current) {
        suppressMoveEndRef.current = false;
        return;
      }
      const center = map.getCenter();
      onChangeRef.current({
        latitude: Number(center.lat.toFixed(6)),
        longitude: Number(center.lng.toFixed(6)),
      });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      map.panTo(e.latlng, { animate: true });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center map when GPS value changes externally
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value) return;
    const current = map.getCenter();
    const dist =
      Math.abs(current.lat - value.latitude) + Math.abs(current.lng - value.longitude);
    if (dist > 0.0005) {
      suppressMoveEndRef.current = true;
      map.setView([value.latitude, value.longitude], Math.max(map.getZoom(), 15), {
        animate: true,
      });
    }
  }, [value]);

  // Re-center map when city changes and no explicit coordinates yet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || value || !city) return;
    const coords = resolveCityCoords(city);
    suppressMoveEndRef.current = true;
    map.setView(coords, 13, { animate: true });
  }, [city, value]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
      {/* Barre de recherche de lieu / quartier */}
      <div className="relative z-[450] border-b border-[var(--color-border)] bg-[var(--color-bg-card)] p-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handlePlaceSearch();
                }
              }}
              placeholder="Rechercher un lieu, quartier, rue..."
              aria-label="Rechercher un lieu sur la carte"
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] py-1.5 pr-3 pl-8 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void handlePlaceSearch()}
            disabled={searching || !searchQuery.trim()}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Trouver"}
          </button>
        </div>

        {searchResults.length > 0 && (
          <ul className="mt-1.5 max-h-40 divide-y divide-[var(--color-border)] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-lg">
            {searchResults.map((item, idx) => (
              <li key={`${item.lat}-${item.lon}-${idx}`}>
                <button
                  type="button"
                  onClick={() => selectSearchResult(item)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
                  <span className="line-clamp-2">{item.display_name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative">
        <div ref={containerRef} className="h-60 w-full touch-pan-x touch-pan-y sm:h-64" />

        {/* Repère fixe au centre (style Uber/Airbnb : glisser la carte pour positionner) */}
        <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center">
          <div className="-translate-y-4 flex flex-col items-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg ring-4 ring-white/90">
              <MapPin className="h-5 w-5" />
            </div>
            <span className="mt-1 h-2 w-2 rounded-full bg-black/40 blur-[1px]" />
          </div>
        </div>

        {/* Indication en haut */}
        <div className="pointer-events-none absolute top-2.5 left-1/2 z-[400] -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium whitespace-nowrap text-white backdrop-blur-sm">
          Glissez la carte ou touchez pour placer le lieu
        </div>

        {/* Bouton GPS */}
        {onUseGps && (
          <button
            type="button"
            onClick={onUseGps}
            disabled={gpsLoading}
            className="absolute right-2.5 bottom-2.5 z-[400] flex items-center gap-1.5 rounded-full bg-[var(--color-bg-card)] px-3 py-2 text-xs font-semibold text-[var(--color-text-primary)] shadow-md ring-1 ring-[var(--color-border)] transition-colors hover:bg-[var(--color-bg-surface)] disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-primary)]" />
            ) : (
              <Crosshair className="h-3.5 w-3.5 text-[var(--color-primary)]" />
            )}
            Ma position
          </button>
        )}
      </div>
    </div>
  );
}
