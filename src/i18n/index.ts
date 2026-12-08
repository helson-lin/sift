import { de } from "./locales/de";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { fr } from "./locales/fr";
import { ja } from "./locales/ja";
import { ko } from "./locales/ko";
import { zhCN } from "./locales/zh-CN";
import { zhTW } from "./locales/zh-TW";
import type { LangPreference, Locale, LocaleMeta, Messages } from "./types";

export type { CandidateExplainInput, LangPreference, Locale, LocaleMeta, Messages } from "./types";

export const SUPPORTED_LOCALES: readonly LocaleMeta[] = [
  { code: "en", nativeLabel: "English" },
  { code: "zh-CN", nativeLabel: "简体中文" },
  { code: "zh-TW", nativeLabel: "繁體中文" },
  { code: "ja", nativeLabel: "日本語" },
  { code: "ko", nativeLabel: "한국어" },
  { code: "de", nativeLabel: "Deutsch" },
  { code: "fr", nativeLabel: "Français" },
  { code: "es", nativeLabel: "Español" },
] as const;

export const MESSAGES: Record<Locale, Messages> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  ko,
  de,
  fr,
  es,
};

const LOCALE_NATIVE_MAP: Record<Locale, string> = Object.fromEntries(
  SUPPORTED_LOCALES.map((m) => [m.code, m.nativeLabel]),
) as Record<Locale, string>;

export function getLocaleNativeName(locale: Locale): string {
  return LOCALE_NATIVE_MAP[locale] ?? "English";
}

/**
 * Matches any BCP-47 language tag (e.g. "zh-Hant-TW", "zh_HK", "ja-JP", "de-AT")
 * to one of our supported Locale codes, returning null if unrecognized.
 */
export function matchSupportedLocale(raw?: string): Locale | null {
  if (!raw) return null;
  const tag = raw.trim().replace(/_/g, "-").toLowerCase();
  if (!tag) return null;

  if (tag === "en" || tag.startsWith("en-")) return "en";
  if (tag === "ja" || tag.startsWith("ja-")) return "ja";
  if (tag === "ko" || tag.startsWith("ko-")) return "ko";
  if (tag === "de" || tag.startsWith("de-")) return "de";
  if (tag === "fr" || tag.startsWith("fr-")) return "fr";
  if (tag === "es" || tag.startsWith("es-")) return "es";

  if (tag === "zh" || tag.startsWith("zh-")) {
    if (
      tag.includes("hant") ||
      tag.includes("-tw") ||
      tag.includes("-hk") ||
      tag.includes("-mo")
    ) {
      return "zh-TW";
    }
    return "zh-CN";
  }
  return null;
}

/** Detects the user's preferred supported locale from browser/macOS navigator languages. */
export function detectSystemLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  for (const cand of candidates) {
    const matched = matchSupportedLocale(cand);
    if (matched) return matched;
  }
  return "en";
}

/** Normalizes persisted config.language into a valid LangPreference ("system" or Locale). */
export function normalizeLangPreference(raw?: string): LangPreference {
  if (!raw || raw.trim().toLowerCase() === "system") return "system";
  return matchSupportedLocale(raw) ?? "system";
}

/** Resolves a LangPreference ("system" or explicit Locale) into a concrete Locale. */
export function resolveLocale(pref?: string): Locale {
  const normalized = normalizeLangPreference(pref);
  if (normalized === "system") return detectSystemLocale();
  return normalized;
}

const shortMonthCache = new Map<Locale, string[]>();

/** Returns localized short month labels (Jan..Dec / 1月..12月 / 1월..12월) via Intl. */
export function getShortMonths(locale: Locale): string[] {
  const cached = shortMonthCache.get(locale);
  if (cached) return cached;
  try {
    const fmt = new Intl.DateTimeFormat(locale, { month: "short" });
    const months = Array.from({ length: 12 }, (_, m) =>
      fmt.format(new Date(2025, m, 15)).replace(/\.$/, ""),
    );
    shortMonthCache.set(locale, months);
    return months;
  } catch {
    return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  }
}

/** Formats a heatmap cell date compactly for the active locale via Intl.DateTimeFormat. */
export function formatCompactDay(d: Date, currentYear: number, locale: Locale): string {
  try {
    const opts: Intl.DateTimeFormatOptions =
      d.getFullYear() === currentYear
        ? { month: "short", day: "numeric" }
        : { year: "2-digit", month: "short", day: "numeric" };
    return new Intl.DateTimeFormat(locale, opts).format(d);
  } catch {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${m}/${day}`;
  }
}
