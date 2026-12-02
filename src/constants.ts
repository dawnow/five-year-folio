import { Locale } from "./types";

/**
 * Original Danish quote by Søren Kierkegaard.
 * Must remain verbatim across all locales (zh-CN, zh-TW, en, etc.).
 */
export const KIERKEGAARD_QUOTE_DA =
  "netop ender med, at Livet i Timeligheden aldrig ret bliver forstaaeligt, netop fordi jeg intet Øieblik kan faae fuldelig Ro til at indtage Stillingen: baglænds.";

export type EditorLocale = Locale | "zh";

const EDITOR_HINT_SUFFIX: Record<Locale, string> = {
  "zh-CN": "（输入内容将会自动保存，⌘↵ / Esc 退出编辑）",
  "zh-TW": "（輸入內容將會自動儲存，⌘↵ / Esc 退出編輯）",
  en: " (Auto-saves as you type; press ⌘↵ / Esc to finish)",
};

export function getEditorPlaceholder(locale: EditorLocale = "zh-CN"): string {
  const normalized: Locale = locale === "zh" ? "zh-CN" : locale;
  return `${KIERKEGAARD_QUOTE_DA}${EDITOR_HINT_SUFFIX[normalized]}`;
}
