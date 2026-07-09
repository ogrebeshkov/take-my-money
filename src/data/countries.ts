import type { Locale } from "../i18n";

export interface CountryInfo {
  code: string; // ISO 3166-1 alpha-2
  names: Record<Locale, string>;
  /** Rough centroid used to aim the globe camera at the country. */
  lat: number;
  lng: number;
}

export const COUNTRIES: Record<string, CountryInfo> = {
  UA: {
    code: "UA",
    names: { en: "Ukraine", uk: "Україна", he: "אוקראינה" },
    lat: 49.0,
    lng: 31.4,
  },
  IL: {
    code: "IL",
    names: { en: "Israel", uk: "Ізраїль", he: "ישראל" },
    lat: 31.5,
    lng: 34.9,
  },
};

export function countryName(code: string, locale: Locale): string {
  return COUNTRIES[code]?.names[locale] ?? code;
}
