export type Locale = "zh-CN" | "zh-TW" | "en";

export type LanguageSetting = "auto" | Locale;

export type LayoutMode = "auto" | "compact" | "large";

export type EffectiveLayout = "compact-stacked" | "compact-split" | "large";

export type CompactGranularity = "month" | "week" | "day";

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export type YearFilter = "all" | "filled";

export type LargeCellDensity = "focused" | "all";

export type StartupAction = "none" | "open-calendar" | "open-today-note";

export interface FiveYearSettings {
  folderPath: string;
  filePattern: string;
  startYear: number;
  yearSpan: number;
  headingLevel: number;
  weekStartsOn: 0 | 1;
  layoutMode: LayoutMode;
  compactGranularity: CompactGranularity;
  yearFilter: YearFilter;
  largeCellDensity: LargeCellDensity;
  heatmapThresholds: [number, number, number];
  peekBackdropBlur: boolean;
  language: LanguageSetting;
  syncWithActiveFile: boolean;
  startupAction: StartupAction;
  showStatusBarItem: boolean;
}

export interface YearSection {
  year: number;
  rawHeading: string;
  headingText: string;
  weekdayLabel: string;
  content: string;
  hasContent: boolean;
  charCount: number;
  startLine: number;
  endLine: number;
}

export interface DayEntry {
  key: string; // "MM-DD"
  month: number;
  day: number;
  filePath: string;
  sections: Map<number, YearSection>;
}

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export interface GridDay {
  year: number;
  month: number;
  day: number;
  key: string; // "MM-DD"
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface OriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ParsedMonthDay {
  month: number;
  day: number;
  key: string; // "MM-DD"
}
