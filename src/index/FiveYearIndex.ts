import { App, TFile, TFolder, normalizePath } from "obsidian";
import {
  buildExpectedFilePath,
  formatMonthDayKey,
  getChineseWeekday,
  getDaysInMonth,
  isDateOnOrBefore,
  isLeapYear,
  parseMonthDayFromPath,
} from "../parser/dateUtils";
import {
  generateDayTemplate,
  parseSectionsFromMarkdown,
  replaceYearSection,
} from "../parser/sectionParser";
import { getConfiguredYears } from "../settings";
import { CalendarDate, DayEntry, FiveYearSettings, YearFilter } from "../types";

export class FiveYearIndex {
  private app: App;
  private getSettings: () => FiveYearSettings;
  private entries = new Map<string, DayEntry>();
  private filePathToKey = new Map<string, string>();
  private listeners = new Set<() => void>();
  private selfSavingTimers = new Map<string, number>();

  constructor(app: App, getSettings: () => FiveYearSettings) {
    this.app = app;
    this.getSettings = getSettings;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  triggerRefresh(): void {
    this.notify();
  }

  dispose(): void {
    for (const timer of this.selfSavingTimers.values()) {
      window.clearTimeout(timer);
    }
    this.selfSavingTimers.clear();
  }

  private markSelfSaving(path: string, durationMs = 650): void {
    const existing = this.selfSavingTimers.get(path);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timer = window.setTimeout(() => {
      this.selfSavingTimers.delete(path);
    }, durationMs);
    this.selfSavingTimers.set(path, timer);
  }

  getEntry(month: number, day: number): DayEntry | undefined {
    return this.entries.get(formatMonthDayKey(month, day));
  }

  getEntryByKey(key: string): DayEntry | undefined {
    return this.entries.get(key);
  }

  getConfiguredYears(): number[] {
    return getConfiguredYears(this.getSettings());
  }

  isSelfSaving(path: string): boolean {
    return this.selfSavingTimers.has(path);
  }

  async rebuild(): Promise<void> {
    const settings = this.getSettings();
    const years = getConfiguredYears(settings);
    const nextEntries = new Map<string, DayEntry>();
    const nextFilePathToKey = new Map<string, string>();

    const markdownFiles = this.app.vault.getMarkdownFiles();
    for (const file of markdownFiles) {
      const parsed = parseMonthDayFromPath(file.path, settings.folderPath, settings.filePattern);
      if (!parsed) continue;

      const content = await this.app.vault.cachedRead(file);
      const sections = parseSectionsFromMarkdown(content, settings.headingLevel, years);
      nextEntries.set(parsed.key, {
        key: parsed.key,
        month: parsed.month,
        day: parsed.day,
        filePath: file.path,
        sections,
      });
      nextFilePathToKey.set(file.path, parsed.key);
    }

    this.entries = nextEntries;
    this.filePathToKey = nextFilePathToKey;
    this.notify();
  }

  async handleFileChange(file: TFile): Promise<boolean> {
    if (this.selfSavingTimers.has(file.path)) {
      return false;
    }

    const settings = this.getSettings();
    const parsed = parseMonthDayFromPath(file.path, settings.folderPath, settings.filePattern);
    if (!parsed) {
      return this.removeFilePath(file.path);
    }

    const years = getConfiguredYears(settings);
    const content = await this.app.vault.cachedRead(file);
    const sections = parseSectionsFromMarkdown(content, settings.headingLevel, years);

    const oldKey = this.filePathToKey.get(file.path);
    if (oldKey && oldKey !== parsed.key) {
      this.entries.delete(oldKey);
    }

    this.entries.set(parsed.key, {
      key: parsed.key,
      month: parsed.month,
      day: parsed.day,
      filePath: file.path,
      sections,
    });
    this.filePathToKey.set(file.path, parsed.key);
    this.notify();
    return true;
  }

  removeFilePath(path: string): boolean {
    const key = this.filePathToKey.get(path);
    if (!key) return false;

    this.filePathToKey.delete(path);
    const existing = this.entries.get(key);
    if (existing && existing.filePath === path) {
      this.entries.delete(key);
    }
    this.notify();
    return true;
  }

  async ensureDayFile(month: number, day: number): Promise<TFile> {
    const existingEntry = this.getEntry(month, day);
    if (existingEntry) {
      const af = this.app.vault.getAbstractFileByPath(existingEntry.filePath);
      if (af instanceof TFile) return af;
    }

    const settings = this.getSettings();
    const expectedPath = normalizePath(
      buildExpectedFilePath(settings.folderPath, settings.filePattern, month, day)
    );
    const existingAf = this.app.vault.getAbstractFileByPath(expectedPath);
    if (existingAf instanceof TFile) {
      return existingAf;
    }

    await this.ensureParentFolders(expectedPath);
    const years = getConfiguredYears(settings);
    const initialContent = generateDayTemplate(month, day, years, settings.headingLevel);

    this.markSelfSaving(expectedPath, 650);
    try {
      const created = await this.app.vault.create(expectedPath, initialContent);
      const sections = parseSectionsFromMarkdown(initialContent, settings.headingLevel, years);
      const key = formatMonthDayKey(month, day);
      this.entries.set(key, {
        key,
        month,
        day,
        filePath: created.path,
        sections,
      });
      this.filePathToKey.set(created.path, key);
      this.notify();
      return created;
    } finally {
      this.markSelfSaving(expectedPath, 650);
    }
  }

  private async ensureParentFolders(filePath: string): Promise<void> {
    const parts = filePath.split("/");
    parts.pop(); // remove filename
    let current = "";
    for (const part of parts) {
      if (!part) continue;
      current = current ? `${current}/${part}` : part;
      const normalized = normalizePath(current);
      const existing = this.app.vault.getAbstractFileByPath(normalized);
      if (!existing) {
        await this.app.vault.createFolder(normalized);
      } else if (!(existing instanceof TFolder)) {
        throw new Error(`Expected folder at ${normalized}`);
      }
    }
  }

  async saveYearContent(
    month: number,
    day: number,
    year: number,
    newContent: string,
    options?: { silent?: boolean }
  ): Promise<void> {
    const settings = this.getSettings();
    const years = getConfiguredYears(settings);
    const file = await this.ensureDayFile(month, day);
    const fallbackWeekday = getChineseWeekday(year, month, day);

    this.markSelfSaving(file.path, 650);
    let updatedMarkdown = "";

    try {
      updatedMarkdown = await this.app.vault.process(file, (data) =>
        replaceYearSection(data, year, newContent, settings.headingLevel, fallbackWeekday)
      );

      const key = formatMonthDayKey(month, day);
      const sections = parseSectionsFromMarkdown(updatedMarkdown, settings.headingLevel, years);
      this.entries.set(key, {
        key,
        month,
        day,
        filePath: file.path,
        sections,
      });
      this.filePathToKey.set(file.path, key);
      if (!options?.silent) {
        this.notify();
      }
    } finally {
      this.markSelfSaving(file.path, 650);
    }
  }

  async openDayNote(month: number, day: number, year?: number): Promise<void> {
    const file = await this.ensureDayFile(month, day);
    const entry = this.getEntry(month, day);
    if (year !== undefined && entry) {
      const section = entry.sections.get(year);
      if (section) {
        await this.app.workspace.openLinkText(`${file.path}#${section.headingText}`, "", false);
        return;
      }
    }
    await this.app.workspace.openLinkText(file.path, "", false);
  }

  getMonthStats(year: number, month: number, daysInMonth: number): { filled: number; total: number } {
    let filled = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const entry = this.getEntry(month, d);
      if (entry?.sections.get(year)?.hasContent) {
        filled++;
      }
    }
    return { filled, total: daysInMonth };
  }

  getYearStats(year: number): { filled: number; total: number } {
    let filled = 0;
    for (let m = 1; m <= 12; m++) {
      const days = getDaysInMonth(year, m);
      for (let d = 1; d <= days; d++) {
        const entry = this.getEntry(m, d);
        if (entry?.sections.get(year)?.hasContent) {
          filled++;
        }
      }
    }
    return { filled, total: isLeapYear(year) ? 366 : 365 };
  }

  getMonthMissingDays(
    year: number,
    month: number,
    daysInMonth: number,
    today: CalendarDate
  ): number[] {
    const missing: number[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      if (!isDateOnOrBefore({ year, month, day: d }, today)) {
        break;
      }
      const entry = this.getEntry(month, d);
      if (!entry?.sections.get(year)?.hasContent) {
        missing.push(d);
      }
    }
    return missing;
  }
}

export function getVisibleYearsForEntry(
  entry: DayEntry | undefined,
  focusYear: number,
  configuredYears: number[],
  filter: YearFilter
): number[] {
  if (filter === "all") {
    return [...configuredYears];
  }

  // "filled"
  const filledYears = configuredYears.filter((y) => entry?.sections.get(y)?.hasContent);
  if (filledYears.length > 0) {
    return filledYears;
  }
  return configuredYears.includes(focusYear) ? [focusYear] : configuredYears.slice(0, 1);
}
