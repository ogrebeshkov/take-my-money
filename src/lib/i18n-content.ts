import type { Locale } from "../i18n";

/**
 * Read a per-locale CMS field (`tagline_en` / `tagline_uk` / `tagline_he`)
 * with English fallback — a missing translation must never render blank.
 */
export function localized(
  item: Record<string, unknown>,
  field: string,
  locale: Locale,
): string {
  const value = item[`${field}_${locale}`] ?? item[`${field}_en`] ?? "";
  return typeof value === "string" ? value : "";
}
