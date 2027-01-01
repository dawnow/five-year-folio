import * as obsidianModule from "obsidian";
import {
  Editor,
  MarkdownFileInfo,
  MarkdownView,
  Notice,
  Platform,
  Plugin,
  TAbstractFile,
  TFile,
  TFolder,
  WorkspaceLeaf,
  normalizePath,
} from "obsidian";
import { detectSystemLocale, setActiveLocale, t } from "./i18n";
import { FiveYearIndex } from "./index/FiveYearIndex";
import {
  LEGACY_DEFAULT_FOLDER_PATH,
  LEGACY_DEFAULT_START_YEAR,
  getToday,
  parseMonthDayFromPath,
} from "./parser/dateUtils";
import {
  detectYearAtLine,
  extractImagesFromMarkdown,
  isImageFileName,
  isLineInRightPage,
  isPathInsideFolder,
} from "./parser/imageUtils";
import { MAX_YEAR_SLOTS, resolveYearColors } from "./palette";
import {
  FiveYearSettingTab,
  createDefaultSettings,
} from "./settings";
import { FiveYearSettings } from "./types";
import { FiveYearCalendarView, VIEW_TYPE_FIVE_YEAR_FOLIO } from "./views/CalendarView";
import {
  prewarmEmbeddedEditor,
  resetEmbeddedEditorCache,
} from "./views/components/EmbeddedMarkdownEditor";
import {
  archiveExistingImageFile,
  claimRecentlyCreatedImage,
  collectDataTransferImages,
  getRecentlyCreatedImagePaths,
  releaseArchivingImage,
  resetRecentImageTracker,
  resolveImageRefFile,
  saveImageFilesToVault,
  trackRecentlyCreatedImage,
} from "./views/components/imageMedia";

function getObsidianLanguageSafe(): string | null {
  const maybeGetLanguage = (obsidianModule as { getLanguage?: () => string }).getLanguage;
  if (typeof maybeGetLanguage === "function") {
    try {
      return maybeGetLanguage();
    } catch {
      return null;
    }
  }
  return null;
}

export default class FiveYearCalendarPlugin extends Plugin {
  settings: FiveYearSettings = createDefaultSettings();
  index!: FiveYearIndex;
  private hasPersistedSettings = false;
  private statusBarEl: HTMLElement | null = null;
  private rebuildTimer: number | null = null;
  private pendingFiles = new Set<TFile>();
  private flushFilesTimer: number | null = null;
  private prewarmTimer: number | null = null;
  private prewarmIdleId: number | null = null;

  applyLocale(): void {
    const resolved =
      this.settings.language === "auto"
        ? detectSystemLocale(getObsidianLanguageSafe())
        : this.settings.language;
    setActiveLocale(resolved);
  }

  async onload(): Promise<void> {
    await this.loadSettings();
    this.applyLocale();

    this.index = new FiveYearIndex(this.app, () => this.settings, () => {
      void this.ensureSettingsPersisted();
    });

    this.registerView(
      VIEW_TYPE_FIVE_YEAR_FOLIO,
      (leaf) => new FiveYearCalendarView(leaf, this)
    );

    this.addRibbonIcon("book-open-text", t().ribbonOpenTitle, () => {
      void this.activateView("tab");
    });

    this.refreshStatusBar();

    this.addCommand({
      id: "open-board",
      name: t().cmdOpenMain,
      callback: () => {
        void this.activateView("tab");
      },
    });

    this.addCommand({
      id: "open-sidebar",
      name: t().cmdOpenSidebar,
      callback: () => {
        void this.activateView("sidebar");
      },
    });

    this.addCommand({
      id: "open-today-note",
      name: t().cmdOpenToday,
      callback: () => {
        const today = getToday();
        void this.index.openDayNote(today.month, today.day, today.year);
      },
    });

    this.addCommand({
      id: "cycle-layout",
      name: t().cmdCycleLayout,
      callback: () => {
        if (Platform.isPhone) {
          new Notice(t().noticePhoneCompactOnly);
          return;
        }
        const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO);
        if (leaves.length === 0) {
          void this.activateView("tab");
          return;
        }
        for (const leaf of leaves) {
          if (leaf.view instanceof FiveYearCalendarView) {
            const next = leaf.view.cycleLayoutMode();
            const strings = t();
            const labelMap = {
              auto: strings.layoutAuto,
              compact: strings.layoutCompact,
              large: strings.layoutLarge,
            };
            new Notice(strings.noticeLayoutSwitched(labelMap[next]));
          }
        }
      },
    });

    this.addCommand({
      id: "toggle-focus-mode",
      name: t().cmdToggleFocusMode,
      callback: () => {
        const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO);
        if (leaves.length === 0) {
          void (async () => {
            await this.activateView("tab");
            const opened = this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO);
            for (const leaf of opened) {
              if (leaf.view instanceof FiveYearCalendarView) {
                await leaf.view.setFocusWritingMode(true);
              }
            }
          })();
          return;
        }
        for (const leaf of leaves) {
          if (leaf.view instanceof FiveYearCalendarView) {
            void leaf.view.toggleFocusWritingMode();
          }
        }
      },
    });

    this.addSettingTab(new FiveYearSettingTab(this.app, this));
    this.registerDiaryImageHandlers();

    this.app.workspace.onLayoutReady(async () => {
      await this.reconcileLegacyDefaultFolder();
      await this.index.rebuild();
      this.registerVaultWatchers();
      this.syncViewsWithActiveFile(this.app.workspace.getActiveFile());
      await this.runStartupAction();
      this.scheduleEditorPrewarm();
    });
  }

  private clearPrewarmHandles(): void {
    if (this.prewarmTimer !== null) {
      window.clearTimeout(this.prewarmTimer);
      this.prewarmTimer = null;
    }
    if (this.prewarmIdleId !== null) {
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(this.prewarmIdleId);
      }
      this.prewarmIdleId = null;
    }
  }

  private scheduleEditorPrewarm(): void {
    this.clearPrewarmHandles();
    this.prewarmTimer = window.setTimeout(() => {
      this.prewarmTimer = null;
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      };
      if (typeof win.requestIdleCallback === "function") {
        this.prewarmIdleId = win.requestIdleCallback(
          () => {
            this.prewarmIdleId = null;
            prewarmEmbeddedEditor(this.app);
          },
          { timeout: 1500 }
        );
      } else {
        prewarmEmbeddedEditor(this.app);
      }
    }, 500);
  }

  onunload(): void {
    this.clearPrewarmHandles();
    resetEmbeddedEditorCache();
    resetRecentImageTracker();
    this.index?.dispose();
    if (this.rebuildTimer !== null) {
      window.clearTimeout(this.rebuildTimer);
      this.rebuildTimer = null;
    }
    if (this.flushFilesTimer !== null) {
      window.clearTimeout(this.flushFilesTimer);
      this.flushFilesTimer = null;
    }
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<FiveYearSettings> | null;
    this.hasPersistedSettings =
      loaded !== null && typeof loaded === "object" && Object.keys(loaded).length > 0;
    this.settings = Object.assign({}, createDefaultSettings(), loaded ?? {});
    if (this.settings.yearFilter !== "focus" && this.settings.yearFilter !== "all") {
      this.settings.yearFilter = "all";
    }
    if (this.settings.editorMode !== "live-preview" && this.settings.editorMode !== "source") {
      this.settings.editorMode = "live-preview";
    }
    if (
      this.settings.language !== "auto" &&
      this.settings.language !== "zh-CN" &&
      this.settings.language !== "zh-TW" &&
      this.settings.language !== "en" &&
      this.settings.language !== "ja"
    ) {
      this.settings.language = "auto";
    }
    if (
      this.settings.startupAction !== "none" &&
      this.settings.startupAction !== "open-calendar" &&
      this.settings.startupAction !== "open-focus" &&
      this.settings.startupAction !== "open-today-note"
    ) {
      this.settings.startupAction = "none";
    }
    const span = Math.min(Math.max(1, this.settings.yearSpan || 5), MAX_YEAR_SLOTS);
    this.settings.yearColors = resolveYearColors(this.settings.yearColors, span);
  }

  async saveSettings(options?: {
    rebuildIndex?: boolean;
    refreshViews?: boolean;
    refreshStatusBar?: boolean;
  }): Promise<void> {
    this.hasPersistedSettings = true;
    await this.saveData(this.settings);
    if (options?.rebuildIndex) {
      this.scheduleRebuild();
    } else if (options?.refreshViews) {
      this.syncAllOpenViews();
    }
    if (options?.refreshStatusBar) {
      this.refreshStatusBar();
    }
  }

  async ensureSettingsPersisted(): Promise<void> {
    if (!this.hasPersistedSettings) {
      await this.saveSettings();
    }
  }

  private async reconcileLegacyDefaultFolder(): Promise<void> {
    if (this.hasPersistedSettings) return;
    const currentFolder = this.settings.folderPath.trim();
    if (currentFolder) {
      const currentAf = this.app.vault.getAbstractFileByPath(normalizePath(currentFolder));
      if (currentAf) {
        await this.ensureSettingsPersisted();
        return;
      }
    }
    if (currentFolder !== LEGACY_DEFAULT_FOLDER_PATH) {
      const legacyFolder = this.app.vault.getAbstractFileByPath(LEGACY_DEFAULT_FOLDER_PATH);
      if (legacyFolder instanceof TFolder) {
        this.settings.startYear = LEGACY_DEFAULT_START_YEAR;
        this.settings.folderPath = LEGACY_DEFAULT_FOLDER_PATH;
        await this.saveSettings();
      }
    }
  }

  private refreshStatusBar(): void {
    if (Platform.isMobile) return;
    const strings = t();
    if (this.settings.showStatusBarItem) {
      if (!this.statusBarEl) {
        this.statusBarEl = this.addStatusBarItem();
        this.statusBarEl.addClass("fyc-status-bar-item");
        this.statusBarEl.addEventListener("click", () => {
          void this.activateView("tab");
        });
      }
      this.statusBarEl.setText(strings.appName);
      this.statusBarEl.setAttr("aria-label", strings.statusBarAria);
      this.statusBarEl.show();
    } else if (this.statusBarEl) {
      this.statusBarEl.hide();
    }
  }

  private scheduleRebuild(): void {
    if (this.rebuildTimer !== null) {
      window.clearTimeout(this.rebuildTimer);
    }
    this.rebuildTimer = window.setTimeout(() => {
      this.rebuildTimer = null;
      void (async () => {
        await this.index.rebuild();
        this.syncAllOpenViews();
      })();
    }, 200);
  }

  private queueFileUpdate(file: TFile): void {
    if (this.index.isBatchOperating() || this.index.isSelfSaving(file.path)) return;
    if (!this.index.isFileInDiaryFolder(file.path) && !this.index.hasFilePath(file.path)) return;
    this.pendingFiles.add(file);
    if (this.flushFilesTimer !== null) {
      window.clearTimeout(this.flushFilesTimer);
    }
    this.flushFilesTimer = window.setTimeout(() => {
      this.flushFilesTimer = null;
      const files = Array.from(this.pendingFiles);
      this.pendingFiles.clear();
      void (async () => {
        for (const f of files) {
          await this.index.handleFileChange(f);
        }
      })();
    }, 180);
  }

  private registerDiaryImageHandlers(): void {
    const handleNativeImageUpload = (
      editor: Editor,
      info: MarkdownFileInfo,
      data: DataTransfer | null
    ): boolean => {
      const file = info.file;
      if (!file || !this.index.isFileInDiaryFolder(file.path)) return false;
      const imageFiles = collectDataTransferImages(data);
      if (imageFiles.length === 0) return false;

      const docValue = editor.getValue();
      const cursor = editor.getCursor("from");
      if (isLineInRightPage(docValue, cursor.line, this.settings.headingLevel)) {
        return false;
      }

      const today = getToday();
      const md = parseMonthDayFromPath(
        file.path,
        this.settings.folderPath,
        this.settings.filePattern
      );
      const detectedYear = detectYearAtLine(
        docValue,
        cursor.line,
        this.settings.headingLevel
      );
      const date = {
        year: detectedYear ?? today.year,
        month: md?.month ?? today.month,
        day: md?.day ?? today.day,
      };

      void (async () => {
        try {
          const links = await saveImageFilesToVault(this.app, imageFiles, file, {
            imagesFolderPath: this.index.getImagesFolderPath(),
            date,
          });
          if (links.length === 0) return;
          const fromPos = editor.getCursor("from");
          const toPos = editor.getCursor("to");
          const lineText = editor.getLine(fromPos.line);
          const toLineText = editor.getLine(toPos.line);
          const before = lineText.slice(0, fromPos.ch);
          const after = toLineText.slice(toPos.ch);
          const prefix = before.trim().length > 0 ? "\n" : "";
          const suffix = after.trim().length > 0 ? "\n" : "";
          editor.replaceSelection(`${prefix}${links.join("\n")}${suffix}`);
        } catch (err) {
          console.error("Five-Year Folio: failed to archive diary image:", err);
          new Notice(t().noticeImageInsertFailed);
        }
      })();
      return true;
    };

    this.registerEvent(
      this.app.workspace.on("editor-paste", (evt, editor, info) => {
        if (evt.defaultPrevented) return;
        if (handleNativeImageUpload(editor, info, evt.clipboardData)) {
          evt.preventDefault();
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("editor-drop", (evt, editor, info) => {
        if (evt.defaultPrevented) return;
        if (handleNativeImageUpload(editor, info, evt.dataTransfer)) {
          evt.preventDefault();
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("editor-change", (editor, info) => {
        if (getRecentlyCreatedImagePaths().length === 0) return;
        if (!(info instanceof MarkdownView)) return;
        const file = info.file;
        if (!file || !this.index.isFileInDiaryFolder(file.path)) return;
        void this.reconcileNativeMarkdownImages(file, editor.getValue());
      })
    );
  }

  private async reconcileNativeMarkdownImages(noteFile: TFile, docText: string): Promise<void> {
    const imagesFolder = this.index.getImagesFolderPath();
    const today = getToday();
    const md = parseMonthDayFromPath(
      noteFile.path,
      this.settings.folderPath,
      this.settings.filePattern
    );
    const lines = docText.split(/\r\n|\n/);
    const fenceRegex = /^\s*(`{3,}|~{3,})/;
    const headingRegex = /^(#{1,6})\s+(.+?)\s*$/;
    const yearHeadingRegex = /^(\d{4})(?:\s+.*)?$/;
    const dividerRegex = /^\s*---\s*$/;
    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    let seenYearHeading = false;
    let currentYear: number | null = null;

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      const fenceMatch = fenceRegex.exec(line);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen) {
          inFence = false;
          fenceChar = "";
          fenceLen = 0;
        }
        continue;
      }
      if (inFence) continue;

      if (seenYearHeading && dividerRegex.test(line)) break;

      const headingMatch = headingRegex.exec(line);
      if (headingMatch && headingMatch[1].length === this.settings.headingLevel) {
        const yearMatch = yearHeadingRegex.exec(headingMatch[2].trim());
        if (yearMatch) {
          currentYear = Number.parseInt(yearMatch[1], 10);
          seenYearHeading = true;
        }
        continue;
      }

      const refs = extractImagesFromMarkdown(line);
      for (const ref of refs) {
        if (ref.isExternal) continue;
        const targetFile = resolveImageRefFile(this.app, ref, noteFile.path);
        if (!targetFile || isPathInsideFolder(targetFile.path, imagesFolder)) {
          continue;
        }
        if (!claimRecentlyCreatedImage(targetFile.path)) continue;
        try {
          const date = {
            year: currentYear ?? today.year,
            month: md?.month ?? today.month,
            day: md?.day ?? today.day,
          };
          await archiveExistingImageFile(this.app, targetFile, noteFile, {
            imagesFolderPath: imagesFolder,
            date,
          });
        } catch (err) {
          console.error("Five-Year Folio: failed to archive native diary drawing:", err);
          new Notice(t().noticeImageInsertFailed);
        } finally {
          releaseArchivingImage(targetFile.path);
        }
      }
    }
  }

  private registerVaultWatchers(): void {
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (file instanceof TFile) {
          this.queueFileUpdate(file);
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("modify", (file: TAbstractFile) => {
        if (file instanceof TFile) {
          this.queueFileUpdate(file);
          if (
            getRecentlyCreatedImagePaths().length > 0 &&
            this.index.isFileInDiaryFolder(file.path) &&
            !this.index.isSelfSaving(file.path)
          ) {
            const activeView = this.app.workspace.getActiveViewOfType(FiveYearCalendarView);
            if (!activeView) {
              void this.app.vault.cachedRead(file).then((text) => {
                void this.reconcileNativeMarkdownImages(file, text);
              });
            }
          }
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("create", (file: TAbstractFile) => {
        if (file instanceof TFile) {
          if (
            isImageFileName(file.name) &&
            !isPathInsideFolder(file.path, this.index.getImagesFolderPath())
          ) {
            trackRecentlyCreatedImage(file.path);
          }
          this.queueFileUpdate(file);
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("delete", (file: TAbstractFile) => {
        if (file instanceof TFile) {
          this.index.removeFilePath(file.path);
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("rename", (file: TAbstractFile, oldPath: string) => {
        this.index.removeFilePath(oldPath);
        if (file instanceof TFile) {
          this.queueFileUpdate(file);
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        const viewFile =
          leaf?.view && "file" in leaf.view
            ? (leaf.view as { file?: unknown }).file
            : null;
        if (viewFile instanceof TFile) {
          this.syncViewsWithActiveFile(viewFile);
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (file instanceof TFile) {
          this.syncViewsWithActiveFile(file);
        }
      })
    );
  }

  private syncViewsWithActiveFile(file: TFile | null): void {
    if (!file || !this.settings.syncWithActiveFile) return;
    const parsed = parseMonthDayFromPath(
      file.path,
      this.settings.folderPath,
      this.settings.filePattern
    );
    if (!parsed) return;

    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO)) {
      if (leaf.view instanceof FiveYearCalendarView) {
        leaf.view.selectMonthDay(parsed.month, parsed.day);
      }
    }
  }

  syncAllOpenViews(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO)) {
      if (leaf.view instanceof FiveYearCalendarView) {
        leaf.view.syncSettingsFromPlugin();
      }
    }
  }

  private async runStartupAction(): Promise<void> {
    if (this.settings.startupAction === "open-calendar") {
      await this.activateView("tab");
    } else if (this.settings.startupAction === "open-focus") {
      const view = await this.activateView("tab");
      if (!Platform.isMobile && view) {
        await view.openTodayInFocusMode();
      }
    } else if (this.settings.startupAction === "open-today-note") {
      const today = getToday();
      await this.index.openDayNote(today.month, today.day, today.year);
    }
  }

  async activateView(target: "tab" | "sidebar" = "tab"): Promise<FiveYearCalendarView | null> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_FIVE_YEAR_FOLIO);
    let leaf: WorkspaceLeaf | null = existing[0] ?? null;

    if (!leaf) {
      leaf =
        target === "sidebar"
          ? this.app.workspace.getRightLeaf(false)
          : this.app.workspace.getLeaf("tab");

      if (!leaf) {
        leaf = this.app.workspace.getLeaf(true);
      }

      await leaf.setViewState({
        type: VIEW_TYPE_FIVE_YEAR_FOLIO,
        active: true,
      });
    }

    await this.app.workspace.revealLeaf(leaf);
    return leaf.view instanceof FiveYearCalendarView ? leaf.view : null;
  }

  openSettingsTab(): void {
    const appWithSetting = this.app as unknown as {
      setting?: {
        open?: () => void;
        openTabById?: (id: string) => void;
      };
    };
    appWithSetting.setting?.open?.();
    appWithSetting.setting?.openTabById?.(this.manifest.id);
  }
}
