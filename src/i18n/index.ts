import en from "./en.json";
import uk from "./uk.json";
import he from "./he.json";

export const LOCALES = ["en", "uk", "he"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

const dictionaries: Record<Locale, Record<string, string>> = { en, uk, he };

export function isLocale(value: string | undefined): value is Locale {
  return !!value && (LOCALES as readonly string[]).includes(value);
}

export function dirFor(locale: Locale): "ltr" | "rtl" {
  return locale === "he" ? "rtl" : "ltr";
}

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  uk: "Українська",
  he: "עברית",
};

/** UI-chrome translation with {placeholder} interpolation; falls back to English, never blank. */
export function t(locale: Locale, key: string, params?: Record<string, string | number>): string {
  let text = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

/**
 * Plural-correct unit phrase. Ukrainian has 3 plural forms (1 турнікет / 3 турнікети / 5 турнікетів),
 * so dictionaries may carry `key.one` / `key.few` / `key.many` / `key.other` variants.
 */
export function tPlural(locale: Locale, key: string, count: number): string {
  const rule = new Intl.PluralRules(locale).select(count);
  const dict = dictionaries[locale];
  const text = dict[`${key}.${rule}`] ?? dict[`${key}.other`] ?? dictionaries.en[`${key}.other`] ?? key;
  return text.replaceAll("{count}", new Intl.NumberFormat(locale).format(count));
}
