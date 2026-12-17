"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin } from "lucide-react";

const CITY_CENTER_COORDS: Record<string, [number, number]> = {
  yaounde: [3.848, 11.5021],
  douala: [4.0511, 9.7679],
  buea: [4.156, 9.2413],
  kribi: [2.9355, 9.9079],
  limbe: [4.0205, 9.1932],
  bafoussam: [5.4781, 10.4174],
  garoua: [9.3014, 13.3977],
  bertoua: [4.5773, 13.6846],
};

function resolveCityCoords(city?: string): [number, number] {
  if (!city) return [3.848, 11.5021];
  const key = city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return CITY_CENTER_COORDS[key] ?? [3.848, 11.5021];
}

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
  );
}
