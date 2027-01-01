import { CalendarDate, GridDay, ParsedMonthDay } from "../types";

const WEEKDAY_NAMES_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] as const;

export const LEGACY_DEFAULT_START_YEAR = 2026;
export const LEGACY_DEFAULT_FOLDER_PATH = "Journal 26-30";
export const DEFAULT_YEAR_SPAN = 5;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatMonthDayKey(month: number, day: number): string {
  return `${pad2(month)}-${pad2(day)}`;
}

export function formatChineseMonthDay(month: number, day: number): string {
  return `${pad2(month)}月${pad2(day)}日`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/**
 * Validates a calendar month/day pair independent of year (allows 02-29).
 */
function isValidMonthDay(month: number, day: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12) return false;
  const maxDays = getDaysInMonth(2028, month); // 2028 is leap year -> 02-29 valid
  return day >= 1 && day <= maxDays;
}

export function getChineseWeekday(year: number, month: number, day: number): string {
  const date = new Date(year, month - 1, day);
  return WEEKDAY_NAMES_ZH[date.getDay()];
}

function normalizeFolderPath(folderPath: string): string {
  return folderPath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface CompiledPattern {
  regex: RegExp;
  monthGroups: number[];
  dayGroups: number[];
}

function compileFilePattern(filePattern: string): CompiledPattern {
  const cleanPattern = filePattern.trim().replace(/\\/g, "/").replace(/\.md$/i, "");
  const tokenRegex = /(MM|M|DD|D)/g;
  let regexStr = "^";
  let lastIndex = 0;
  let groupIndex = 0;
  const monthGroups: number[] = [];
  const dayGroups: number[] = [];

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(cleanPattern)) !== null) {
    if (match.index > lastIndex) {
      regexStr += escapeRegExp(cleanPattern.slice(lastIndex, match.index));
    }
    const token = match[1];
    groupIndex += 1;
    if (token === "MM") {
      regexStr += "(\\d{2})";
      monthGroups.push(groupIndex);
    } else if (token === "M") {
      regexStr += "(\\d{1,2})";
      monthGroups.push(groupIndex);
    } else if (token === "DD") {
      regexStr += "(\\d{2})";
      dayGroups.push(groupIndex);
    } else {
      regexStr += "(\\d{1,2})";
      dayGroups.push(groupIndex);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < cleanPattern.length) {
    regexStr += escapeRegExp(cleanPattern.slice(lastIndex));
  }
  regexStr += "$";

  return {
    regex: new RegExp(regexStr),
    monthGroups,
    dayGroups,
  };
}

/**
 * Extracts { month, day, key } from a vault file path matching folderPath and filePattern.
 * Handles repeated tokens (e.g. `MM/MM月DD日`) by requiring all occurrences to match.
 */
export function parseMonthDayFromPath(
  filePath: string,
  folderPath: string,
  filePattern: string
): ParsedMonthDay | null {
  const normalizedFile = filePath.replace(/\\/g, "/");
  if (!normalizedFile.toLowerCase().endsWith(".md")) {
    return null;
  }

  const normalizedFolder = normalizeFolderPath(folderPath);
  let relativePath: string;
  if (normalizedFolder.length > 0) {
    const prefix = `${normalizedFolder}/`;
    if (!normalizedFile.startsWith(prefix)) {
      return null;
    }
    relativePath = normalizedFile.slice(prefix.length);
  } else {
    relativePath = normalizedFile;
  }

  const relativeNoExt = relativePath.slice(0, -3); // strip ".md"
  const compiled = compileFilePattern(filePattern);
  const match = compiled.regex.exec(relativeNoExt);
  if (!match || compiled.monthGroups.length === 0 || compiled.dayGroups.length === 0) {
    return null;
  }

  const monthValues = compiled.monthGroups.map((idx) => Number.parseInt(match[idx], 10));
  const dayValues = compiled.dayGroups.map((idx) => Number.parseInt(match[idx], 10));

  const month = monthValues[0];
  const day = dayValues[0];

  if (monthValues.some((v) => v !== month) || dayValues.some((v) => v !== day)) {
    return null;
  }

  if (!isValidMonthDay(month, day)) {
    return null;
  }

  return {
    month,
    day,
    key: formatMonthDayKey(month, day),
  };
}

/**
 * Builds the vault-relative path for a given month/day based on folderPath and filePattern.
 */
export function buildExpectedFilePath(
  folderPath: string,
  filePattern: string,
  month: number,
  day: number
): string {
  const cleanPattern = filePattern.trim().replace(/\\/g, "/").replace(/\.md$/i, "");
  const formatted = cleanPattern.replace(/(MM|M|DD|D)/g, (token) => {
    switch (token) {
      case "MM":
        return pad2(month);
      case "M":
        return `${month}`;
      case "DD":
        return pad2(day);
      case "D":
        return `${day}`;
      default:
        return token;
    }
  });

  const normalizedFolder = normalizeFolderPath(folderPath);
  const rel = `${formatted}.md`;
  return normalizedFolder.length > 0 ? `${normalizedFolder}/${rel}` : rel;
}

export function getToday(): CalendarDate {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export function isSameCalendarDate(a: CalendarDate, b: CalendarDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) return a.year < b.year ? -1 : 1;
  if (a.month !== b.month) return a.month < b.month ? -1 : 1;
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  return 0;
}

export function isDateBefore(date: CalendarDate, ref: CalendarDate): boolean {
  return compareCalendarDates(date, ref) < 0;
}

export function isDateOnOrBefore(date: CalendarDate, ref: CalendarDate): boolean {
  return compareCalendarDates(date, ref) <= 0;
}

export function isDateAfter(date: CalendarDate, ref: CalendarDate): boolean {
  return compareCalendarDates(date, ref) > 0;
}

/**
 * Picks the next missing day in descending chronological order (most recent first).
 * Assumes `missingDays` is sorted ascending (e.g. [1, 5, 18]).
 */
export function getNextMissingDay(
  missingDays: number[],
  currentSelectedDay: number | null
): number | null {
  if (missingDays.length === 0) return null;
  if (currentSelectedDay === null) {
    return missingDays[missingDays.length - 1];
  }
  const idx = missingDays.indexOf(currentSelectedDay);
  if (idx !== -1) {
    return idx > 0 ? missingDays[idx - 1] : missingDays[missingDays.length - 1];
  }
  for (let i = missingDays.length - 1; i >= 0; i--) {
    if (missingDays[i] < currentSelectedDay) {
      return missingDays[i];
    }
  }
  return missingDays[missingDays.length - 1];
}

export function clampDayToMonth(year: number, month: number, day: number): number {
  return Math.min(Math.max(1, day), getDaysInMonth(year, month));
}

export function shiftDate(date: CalendarDate, deltaDays: number): CalendarDate {
  const d = new Date(date.year, date.month - 1, date.day + deltaDays);
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
  };
}

export function shiftMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + deltaMonths, 1);
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
  };
}

export function getMonthGridDays(year: number, month: number, weekStartsOn: 0 | 1): GridDay[] {
  const today = getToday();
  const firstDayOfMonth = new Date(year, month - 1, 1);
  const firstWeekday = firstDayOfMonth.getDay(); // 0=Sun..6=Sat
  const offset = (firstWeekday - weekStartsOn + 7) % 7;

  const daysInMonth = getDaysInMonth(year, month);
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

  const cells: GridDay[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(year, month - 1, 1 - offset + i);
    const cellYear = d.getFullYear();
    const cellMonth = d.getMonth() + 1;
    const cellDay = d.getDate();
    cells.push({
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      key: formatMonthDayKey(cellMonth, cellDay),
      isCurrentMonth: cellYear === year && cellMonth === month,
      isToday: cellYear === today.year && cellMonth === today.month && cellDay === today.day,
    });
  }
  return cells;
}

export function stripMarkdownForPreview(
  markdown: string,
  imagePlaceholder = "[图片]"
): string {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, imagePlaceholder)
    .replace(/!\[\[[^\]]*\]\]/g, imagePlaceholder)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s{0,3}(?:[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d+\.\s+|>\s*|#{1,6}\s+)/gm, "")
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export interface IsoWeekInfo {
  weekYear: number;
  week: number;
}

export function getIsoWeekInfo(year: number, month: number, day: number): IsoWeekInfo {
  const target = new Date(Date.UTC(year, month - 1, day));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const weekYear = target.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { weekYear, week };
}

export function formatTwoDigitYear(year: number): string {
  return String(((Math.trunc(year) % 100) + 100) % 100).padStart(2, "0");
}

export function buildDefaultFolderPath(
  startYear: number,
  yearSpan = DEFAULT_YEAR_SPAN
): string {
  const safeStart = Number.isFinite(startYear) ? Math.trunc(startYear) : getToday().year;
  const safeSpan = Math.min(Math.max(1, Math.trunc(yearSpan) || DEFAULT_YEAR_SPAN), 10);
  const endYear = safeStart + safeSpan - 1;
  return `Journal ${formatTwoDigitYear(safeStart)}-${formatTwoDigitYear(endYear)}`;
}

export function computeSyncedDefaultFolderPath(params: {
  currentFolderPath: string;
  prevStartYear: number;
  prevYearSpan: number;
  nextStartYear: number;
  nextYearSpan: number;
  prevFolderExists: boolean;
}): string | null {
  if (params.prevFolderExists) return null;
  const trimmed = params.currentFolderPath.trim();
  const expectedPrev = buildDefaultFolderPath(params.prevStartYear, params.prevYearSpan);
  if (trimmed !== expectedPrev) return null;
  const nextDefault = buildDefaultFolderPath(params.nextStartYear, params.nextYearSpan);
  return nextDefault !== trimmed ? nextDefault : null;
}
