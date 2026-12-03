/**
 * Event listing filter keys. A chip's key is `all`, `city:<name>` or
 * `type:<type>`. The initial filter comes from the URL (`?city=`, `?type=`),
 * which anyone can edit, so it is only honoured when it names a chip that
 * exists; anything else falls back to "all".
 */

export interface EventFilter {
  key: string;
  label: string;
}

/** The key to start on: a known `?city=`, else a known `?type=`, else "all". */
export function resolveInitialFilter(
  city: string | null,
  type: string | null,
  filters: readonly EventFilter[],
): string {
  const known = new Set(filters.map((filter) => filter.key));
  if (city && known.has(`city:${city}`)) return `city:${city}`;
  if (type && known.has(`type:${type}`)) return `type:${type}`;
  return "all";
}

/** The cities the community meets in, in the order their chips are shown. */
const CITY_ORDER = ["Nairobi", "Mombasa", "Kisumu"] as const;

/** Cities in the fixed order (Nairobi, Mombasa, Kisumu), then any other, A to Z. */
export function orderCities(cities: readonly string[]): string[] {
  const present = [...new Set(cities.filter(Boolean))];
  const known = CITY_ORDER.filter((city) => present.includes(city));
  const others = present.filter((city) => !(CITY_ORDER as readonly string[]).includes(city)).sort();
  return [...known, ...others];
}

/** The chosen city and type. "all" in either slot means no restriction. */
export interface ChosenFilters {
  city: string;
  type: string;
}

/**
 * Reads `?city=` and `?type=` into a choice. Each value is checked through
 * `resolveInitialFilter`, so a value that names no real chip becomes "all".
 */
export function resolveChosenFilters(
  cityParam: string | null,
  typeParam: string | null,
  filters: readonly EventFilter[],
): ChosenFilters {
  const cityChip = cityParam
    ? filters.find((filter) => filter.key.toLowerCase() === `city:${cityParam.toLowerCase()}`)
    : undefined;
  const city = resolveInitialFilter(cityChip ? cityChip.key.slice("city:".length) : cityParam, null, filters);
  const type = resolveInitialFilter(null, typeParam, filters);
  return {
    city: city.startsWith("city:") ? city.slice("city:".length) : "all",
    type: type.startsWith("type:") ? type.slice("type:".length) : "all",
  };
}

/** The query string for a choice ("?city=Nairobi&type=workshop"), or "" when nothing is chosen. */
export function filterQuery({ city, type }: ChosenFilters): string {
  const params = new URLSearchParams();
  if (city !== "all") params.set("city", city);
  if (type !== "all") params.set("type", type);
  const query = params.toString();
  return query ? `?${query}` : "";
}
