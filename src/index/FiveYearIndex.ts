import { App, TFile, TFolder, normalizePath } from "obsidian";
import { getLocalizedWeekday } from "../i18n";
import {
  buildExpectedFilePath,
  formatMonthDayKey,
  getDaysInMonth,
  isDateBefore,
  isLeapYear,
  parseMonthDayFromPath,
} from "../parser/dateUtils";
import {
  generateDayTemplate,
  parseDayNoteFromMarkdown,
  replaceRightPageSection,
  replaceYearSection,
} from "../parser/sectionParser";
import { getConfiguredYears } from "../settings";
import { CalendarDate, DayEntry, FiveYearSettings, YearFilter } from "../types";

function collectMarkdownFiles(root: TFolder): TFile[] {
  const result: TFile[] = [];
  const stack: TFolder[] = [root];
  while (stack.length > 0) {
    const folder = stack.pop();
    if (!folder) continue;
    for (const child of folder.children) {
      if (child instanceof TFolder) {
        stack.push(child);
      } else if (child instanceof TFile && child.extension === "md") {
        result.push(child);
      }
    }
  }
  return result;
}

function areDayEntriesEqual(prev: DayEntry | undefined, next: DayEntry): boolean {
  if (!prev) return false;
  if (prev.key !== next.key || prev.filePath !== next.filePath) return false;
  if (prev.sections.size !== next.sections.size) return false;
  for (const [year, nextSec] of next.sections) {
    const prevSec = prev.sections.get(year);
    if (
      !prevSec ||
      prevSec.content !== nextSec.content ||
      prevSec.hasContent !== nextSec.hasContent ||
      prevSec.charCount !== nextSec.charCount ||
      prevSec.imageCount !== nextSec.imageCount ||
      prevSec.previewText !== nextSec.previewText ||
      prevSec.headingText !== nextSec.headingText ||
      prevSec.weekdayLabel !== nextSec.weekdayLabel
    ) {
      return false;
    }
  }
  const prevRight = prev.rightPage;
  const nextRight = next.rightPage;
  if (Boolean(prevRight) !== Boolean(nextRight)) return false;
  if (prevRight && nextRight) {
    if (
      prevRight.content !== nextRight.content ||
      prevRight.hasContent !== nextRight.hasContent ||
      prevRight.charCount !== nextRight.charCount
    ) {
      return false;
    }
  }
  return true;
}

export class FiveYearIndex {
  private app: App;
  private getSettings: () => FiveYearSettings;
  private entries = new Map<string, DayEntry>();
  private filePathToKey = new Map<string, string>();
  private listeners = new Set<() => void>();
  private selfSavingTimers = new Map<string, number>();
  private initialized = false;
  private batchDepth = 0;
  private onFirstNoteCreated?: () => void;

  constructor(
    app: App,
    getSettings: () => FiveYearSettings,
    onFirstNoteCreated?: () => void
  ) {
    this.app = app;
    this.getSettings = getSettings;
    this.onFirstNoteCreated = onFirstNoteCreated;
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

  getImagesFolderPath(): string {
    const folder = this.getSettings().folderPath.trim();
    return folder ? normalizePath(`${folder}/images`) : "images";
  }

  isFileInDiaryFolder(filePath: string): boolean {
    const normalized = normalizePath(filePath);
    if (!normalized.toLowerCase().endsWith(".md")) return false;
    const settings = this.getSettings();
    const folder = settings.folderPath.trim();
    if (folder) {
      const normalizedFolder = normalizePath(folder);
      return normalized.startsWith(`${normalizedFolder}/`);
    }
    return parseMonthDayFromPath(normalized, settings.folderPath, settings.filePattern) !== null;
  }

  isSelfSaving(path: string): boolean {
    return this.selfSavingTimers.has(path);
  }

  hasFilePath(filePath: string): boolean {
    return this.filePathToKey.has(filePath);
  }

  hasInitialBuildCompleted(): boolean {
    return this.initialized;
  }

  getEntryCount(): number {
    return this.entries.size;
  }

  isBatchOperating(): boolean {
    return this.batchDepth > 0;
  }

  async rebuild(): Promise<void> {
    const settings = this.getSettings();
    const years = getConfiguredYears(settings);
    const nextEntries = new Map<string, DayEntry>();
    const nextFilePathToKey = new Map<string, string>();

    const trimmedFolder = settings.folderPath.trim();
    const rootAf = trimmedFolder
      ? this.app.vault.getAbstractFileByPath(normalizePath(trimmedFolder))
      : this.app.vault.getRoot();
    const markdownFiles = rootAf instanceof TFolder ? collectMarkdownFiles(rootAf) : [];
    const matched = markdownFiles
      .map((file) => {
        const parsed = parseMonthDayFromPath(file.path, settings.folderPath, settings.filePattern);
        return parsed ? { file, parsed } : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const BATCH_SIZE = 16;
    for (let i = 0; i < matched.length; i += BATCH_SIZE) {
      const batch = matched.slice(i, i + BATCH_SIZE);
      const contents = await Promise.all(
        batch.map(({ file }) => this.app.vault.cachedRead(file))
      );
      for (let j = 0; j < batch.length; j++) {
        const { file, parsed } = batch[j];
        const content = contents[j];
        const { sections, rightPage } = parseDayNoteFromMarkdown(
          content,
          settings.headingLevel,
          years
        );
        nextEntries.set(parsed.key, {
          key: parsed.key,
          month: parsed.month,
          day: parsed.day,
          filePath: file.path,
          sections,
          rightPage,
        });
        nextFilePathToKey.set(file.path, parsed.key);
      }
    }

    this.entries = nextEntries;
    this.filePathToKey = nextFilePathToKey;
    this.initialized = true;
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
    const { sections, rightPage } = parseDayNoteFromMarkdown(
      content,
      settings.headingLevel,
      years
    );
    const nextEntry: DayEntry = {
      key: parsed.key,
      month: parsed.month,
      day: parsed.day,
      filePath: file.path,
      sections,
      rightPage,
    };

    const oldKey = this.filePathToKey.get(file.path);
    if (!oldKey || oldKey === parsed.key) {
      const prevEntry = this.entries.get(parsed.key);
      if (areDayEntriesEqual(prevEntry, nextEntry)) {
        this.filePathToKey.set(file.path, parsed.key);
        return false;
      }
    }

    if (oldKey && oldKey !== parsed.key) {
      this.entries.delete(oldKey);
    }

    this.entries.set(parsed.key, nextEntry);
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
    const initialContent = generateDayTemplate(
      month,
      day,
      years,
      settings.headingLevel,
      (y, m, d) => getLocalizedWeekday(y, m, d)
    );

    this.markSelfSaving(expectedPath, 650);
    try {
      const created = await this.app.vault.create(expectedPath, initialContent);
      this.onFirstNoteCreated?.();
      const { sections, rightPage } = parseDayNoteFromMarkdown(
        initialContent,
        settings.headingLevel,
        years
      );
      const key = formatMonthDayKey(month, day);
      this.entries.set(key, {
        key,
        month,
        day,
        filePath: created.path,
        sections,
        rightPage,
      });
      this.filePathToKey.set(created.path, key);
      this.notify();
      return created;
    } finally {
      this.markSelfSaving(expectedPath, 650);
    }
  }

  private async ensureParentFolders(filePath: string, ensuredCache?: Set<string>): Promise<void> {
    const parts = filePath.split("/");
    parts.pop(); // remove filename
    let current = "";
    for (const part of parts) {
      if (!part) continue;
      current = current ? `${current}/${part}` : part;
      const normalized = normalizePath(current);
      if (ensuredCache?.has(normalized)) continue;
      const existing = this.app.vault.getAbstractFileByPath(normalized);
      if (!existing) {
        await this.app.vault.createFolder(normalized);
      } else if (!(existing instanceof TFolder)) {
        throw new Error(`Expected folder at ${normalized}`);
      }
      ensuredCache?.add(normalized);
    }
  }

  /**
   * Safely creates missing daily notes for all 366 calendar days (including Feb 29).
   * Never overwrites or modifies existing files.
   */
  async initializeAllYearDays(
    onProgress?: (processed: number, total: number) => void
  ): Promise<{ created: number; skipped: number; total: number }> {
    const settings = this.getSettings();
    const years = getConfiguredYears(settings);
    const total = 366;
    let created = 0;
    let skipped = 0;
    let processed = 0;
    const ensuredFolders = new Set<string>();

    this.batchDepth++;
    try {
      for (let month = 1; month <= 12; month++) {
        const daysInMonth = getDaysInMonth(2028, month);
        for (let day = 1; day <= daysInMonth; day++) {
          const expectedPath = normalizePath(
            buildExpectedFilePath(settings.folderPath, settings.filePattern, month, day)
          );
          const existingAf = this.app.vault.getAbstractFileByPath(expectedPath);
          if (existingAf) {
            skipped++;
          } else {
            await this.ensureParentFolders(expectedPath, ensuredFolders);
            const initialContent = generateDayTemplate(
              month,
              day,
              years,
              settings.headingLevel,
              (y, m, d) => getLocalizedWeekday(y, m, d)
            );
            this.markSelfSaving(expectedPath, 1500);
            const createdFile = await this.app.vault.create(expectedPath, initialContent);
            this.markSelfSaving(createdFile.path, 1500);
            const { sections, rightPage } = parseDayNoteFromMarkdown(
              initialContent,
              settings.headingLevel,
              years
            );
            const key = formatMonthDayKey(month, day);
            this.entries.set(key, {
              key,
              month,
              day,
              filePath: createdFile.path,
              sections,
              rightPage,
            });
            this.filePathToKey.set(createdFile.path, key);
            created++;
          }

          processed++;
          if (processed % 24 === 0 || processed === total) {
            onProgress?.(processed, total);
            await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          }
        }
      }

      this.initialized = true;
      if (created > 0) {
        this.onFirstNoteCreated?.();
        this.notify();
      }
      return { created, skipped, total };
    } finally {
      this.batchDepth = Math.max(0, this.batchDepth - 1);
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
    const fallbackWeekday = getLocalizedWeekday(year, month, day);

    this.markSelfSaving(file.path, 650);
    let updatedMarkdown = "";

    try {
      updatedMarkdown = await this.app.vault.process(file, (data) =>
        replaceYearSection(data, year, newContent, settings.headingLevel, fallbackWeekday)
      );

      const key = formatMonthDayKey(month, day);
      const { sections, rightPage } = parseDayNoteFromMarkdown(
        updatedMarkdown,
        settings.headingLevel,
        years
      );
      this.entries.set(key, {
        key,
        month,
        day,
        filePath: file.path,
        sections,
        rightPage,
      });
      this.filePathToKey.set(file.path, key);
      if (!options?.silent) {
        this.notify();
      }
    } finally {
      this.markSelfSaving(file.path, 650);
    }
  }

  async saveRightPageContent(
    month: number,
    day: number,
    newContent: string,
    options?: { silent?: boolean }
  ): Promise<void> {
    const existingEntry = this.getEntry(month, day);
    if (!newContent.trim() && (!existingEntry || (existingEntry.rightPage?.dividerLine ?? -1) === -1)) {
      return;
    }

    const settings = this.getSettings();
    const years = getConfiguredYears(settings);
    const file = await this.ensureDayFile(month, day);

    this.markSelfSaving(file.path, 650);
    let updatedMarkdown = "";

    try {
      updatedMarkdown = await this.app.vault.process(file, (data) =>
        replaceRightPageSection(data, newContent, settings.headingLevel)
      );

      const key = formatMonthDayKey(month, day);
      const { sections, rightPage } = parseDayNoteFromMarkdown(
        updatedMarkdown,
        settings.headingLevel,
        years
      );
      this.entries.set(key, {
        key,
        month,
        day,
        filePath: file.path,
        sections,
        rightPage,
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
      if (!isDateBefore({ year, month, day: d }, today)) {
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
  focusYear: number,
  configuredYears: number[],
  filter: YearFilter
): number[] {
  if (filter === "focus") {
    return configuredYears.includes(focusYear) ? [focusYear] : configuredYears.slice(0, 1);
  }
  return [...configuredYears];
}
