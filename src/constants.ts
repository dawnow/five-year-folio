import { Locale } from "./types";

/**
 * Original Danish quote by Søren Kierkegaard.
 * Must remain verbatim across all locales (zh-CN, zh-TW, en, etc.).
 */
export const KIERKEGAARD_QUOTE_DA =
  "netop ender med, at Livet i Timeligheden aldrig ret bliver forstaaeligt, netop fordi jeg intet Øieblik kan faae fuldelig Ro til at indtage Stillingen: baglænds.";

export type EditorLocale = Locale | "zh";
export type EditorHintContext =
  | "desktop"
  | "mobile-inline"
  | "mobile-peek"
  | "desktop-focus"
  | "mobile-focus";

const EDITOR_HINT_SUFFIX: Record<EditorHintContext, Record<Locale, string>> = {
  desktop: {
    "zh-CN": "（输入自动保存；按 ⌘↵、Esc 或点击编辑区外退出）",
    "zh-TW": "（輸入自動儲存；按 ⌘↵、Esc 或點擊編輯區外退出）",
    en: " (Auto-saves as you type; press ⌘↵, Esc, or click outside to finish)",
    ja: "（入力と同時に自動保存；⌘↵・Esc・枠外クリックで終了）",
  },
  "mobile-inline": {
    "zh-CN": "（输入自动保存；点击编辑区外退出）",
    "zh-TW": "（輸入自動儲存；點擊編輯區外退出）",
    en: " (Auto-saves as you type; tap outside to finish)",
    ja: "（入力と同時に自動保存；枠外タップで終了）",
  },
  "mobile-peek": {
    "zh-CN": "（输入自动保存；点击卡片外区域或右上角 × 退出）",
    "zh-TW": "（輸入自動儲存；點擊卡片外區域或右上角 × 退出）",
    en: " (Auto-saves as you type; tap outside or × to close)",
    ja: "（入力と同時に自動保存；枠外タップまたは右上の × で閉じる）",
  },
  "desktop-focus": {
    "zh-CN": "（输入自动保存；按 Esc 退出专注模式）",
    "zh-TW": "（輸入自動儲存；按 Esc 退出專注模式）",
    en: " (Auto-saves as you type; press Esc to exit focus mode)",
    ja: "（入力と同時に自動保存；Esc で集中モードを終了）",
  },
  "mobile-focus": {
    "zh-CN": "（输入自动保存）",
    "zh-TW": "（輸入自動儲存）",
    en: " (Auto-saves as you type)",
    ja: "（入力と同時に自動保存）",
  },
};

export function getEditorPlaceholder(
  locale: EditorLocale = "zh-CN",
  context: EditorHintContext = "desktop"
): string {
  const normalized: Locale = locale === "zh" ? "zh-CN" : locale;
  return `${KIERKEGAARD_QUOTE_DA}${EDITOR_HINT_SUFFIX[context][normalized]}`;
}
