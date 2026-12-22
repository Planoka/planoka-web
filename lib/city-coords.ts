export const CITY_CENTER_COORDS: Record<string, [number, number]> = {
  yaounde: [3.848, 11.5021],
  douala: [4.0511, 9.7679],
  buea: [4.156, 9.2413],
  kribi: [2.9355, 9.9079],
  limbe: [4.0205, 9.1932],
  bafoussam: [5.4781, 10.4174],
  garoua: [9.3014, 13.3977],
  bertoua: [4.5773, 13.6846],
};

/** Resolve default [lat, lng] center coordinates for a Cameroon city. */
export function resolveCityCoords(city?: string): [number, number] {
  if (!city) return [3.848, 11.5021];
  const key = city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return CITY_CENTER_COORDS[key] ?? [3.848, 11.5021];
}
