import { formatChineseMonthDay, pad2 } from "../parser/dateUtils";
import { Locale } from "../types";
import { Strings, en, ja, zhCN, zhTW } from "./locales";

const LOCALE_MAP: Record<Locale, Strings> = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en,
  ja,
};

const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS_ZH_CN = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] as const;
const WEEKDAYS_ZH_TW = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"] as const;
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAYS_JA = ["(日)", "(月)", "(火)", "(水)", "(木)", "(金)", "(土)"] as const;

let activeLocale: Locale = "zh-CN";

export function resolveLocale(raw?: string | null): Locale {
  if (!raw) return "en";
  const normalized = raw.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) return "en";
  if (
    normalized === "zh-tw" ||
    normalized === "zh-hk" ||
    normalized === "zh-mo" ||
    normalized.startsWith("zh-hant") ||
    normalized.startsWith("zh-tw-") ||
    normalized.startsWith("zh-hk-") ||
    normalized.startsWith("zh-mo-")
  ) {
    return "zh-TW";
  }
  if (normalized === "zh" || normalized.startsWith("zh-")) {
    return "zh-CN";
  }
  if (normalized === "ja" || normalized.startsWith("ja-")) {
    return "ja";
  }
  return "en";
}

export function detectSystemLocale(appLanguage?: string | null): Locale {
  const candidates: Array<string | null | undefined> = [appLanguage];
  if (typeof window !== "undefined") {
    try {
      candidates.push(window.localStorage?.getItem("language"));
    } catch {
      // Ignore storage access failures in restricted environments
    }
  }
  if (typeof navigator !== "undefined") {
    candidates.push(navigator.language);
  }
  for (const candidate of candidates) {
    if (candidate && candidate.trim()) {
      return resolveLocale(candidate);
    }
  }
  return "en";
}

export function setActiveLocale(locale: Locale): void {
  activeLocale = locale;
}

export function getActiveLocale(): Locale {
  return activeLocale;
}

export function getStrings(locale: Locale = activeLocale): Strings {
  return LOCALE_MAP[locale] ?? zhCN;
}

export function t(): Strings {
  return LOCALE_MAP[activeLocale] ?? zhCN;
}

export function formatMonthDay(month: number, day: number, locale: Locale = activeLocale): string {
  if (locale === "en") {
    return `${MONTHS_EN[month - 1] ?? pad2(month)} ${day}`;
  }
  return formatChineseMonthDay(month, day);
}

export function formatMonthDayShort(
  month: number,
  day: number,
  locale: Locale = activeLocale
): string {
  if (locale === "en") {
    return `${MONTHS_EN[month - 1] ?? pad2(month)} ${day}`;
  }
  return `${month}月${day}日`;
}

export function formatYearLabel(year: number, locale: Locale = activeLocale): string {
  return locale === "en" ? String(year) : `${year}年`;
}

export function formatMonthLabel(month: number, locale: Locale = activeLocale): string {
  if (locale === "en") {
    return MONTHS_EN[month - 1] ?? pad2(month);
  }
  return `${month}月`;
}

export function getLocalizedWeekday(
  year: number,
  month: number,
  day: number,
  locale: Locale = activeLocale
): string {
  const dayIdx = new Date(year, month - 1, day).getDay();
  if (locale === "en") return WEEKDAYS_EN[dayIdx];
  if (locale === "zh-TW") return WEEKDAYS_ZH_TW[dayIdx];
  if (locale === "ja") return WEEKDAYS_JA[dayIdx];
  return WEEKDAYS_ZH_CN[dayIdx];
}

export function getLocalizedWeekdayHeaders(
  weekStartsOn: 0 | 1,
  style: "compact" | "large",
  locale: Locale = activeLocale
): string[] {
  if (locale === "en") {
    return weekStartsOn === 1
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  }
  if (locale === "ja") {
    return weekStartsOn === 1
      ? ["月", "火", "水", "木", "金", "土", "日"]
      : ["日", "月", "火", "水", "木", "金", "土"];
  }
  if (style === "compact") {
    return weekStartsOn === 1
      ? ["一", "二", "三", "四", "五", "六", "日"]
      : ["日", "一", "二", "三", "四", "五", "六"];
  }
  if (locale === "zh-TW") {
    return weekStartsOn === 1
      ? ["週一", "週二", "週三", "週四", "週五", "週六", "週日"]
      : ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
  }
  return weekStartsOn === 1
    ? ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]
    : ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
}
