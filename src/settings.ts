import {
  AbstractInputSuggest,
  App,
  Platform,
  PluginSettingTab,
  Setting,
  SettingDefinitionItem,
  TFolder,
  requireApiVersion,
  setIcon,
} from "obsidian";
import { t } from "./i18n";
import {
  YEAR_COLOR_PALETTE,
  YearColorId,
  applyYearColorCssVars,
  getDefaultYearColors,
  isDefaultYearColors,
  resolveYearColors,
} from "./palette";
import { parseHeatmapThresholds } from "./parser/dateUtils";
import {
  FiveYearSettings,
  LanguageSetting,
  LargeCellDensity,
  LayoutMode,
  StartupAction,
  YearFilter,
} from "./types";
import { InitDaysModal } from "./views/components/InitDaysModal";
import type FiveYearCalendarPlugin from "./main";

export const DEFAULT_SETTINGS: FiveYearSettings = {
  folderPath: "Journal 26-30",
  filePattern: "MM/MM月DD日",
  startYear: 2026,
  yearSpan: 5,
  headingLevel: 2,
  weekStartsOn: 1,
  layoutMode: "auto",
  yearFilter: "all",
  largeCellDensity: "focused",
  editorMode: "live-preview",
  heatmapThresholds: [40, 120, 260],
  yearColors: getDefaultYearColors(5),
  peekBackdropBlur: true,
  showCardCharCount: true,
  language: "auto",
  syncWithActiveFile: true,
  startupAction: "none",
  showStatusBarItem: true,
};

export function getConfiguredYears(settings: FiveYearSettings): number[] {
  const years: number[] = [];
  const start = Number.isFinite(settings.startYear) ? settings.startYear : 2026;
  const span = Math.min(Math.max(1, settings.yearSpan || 5), 10);
  for (let i = 0; i < span; i++) {
    years.push(start + i);
  }
  return years;
}

class FolderSuggest extends AbstractInputSuggest<TFolder> {
  private inputEl: HTMLInputElement;

  constructor(app: App, inputEl: HTMLInputElement) {
    super(app, inputEl);
    this.inputEl = inputEl;
  }

  getSuggestions(query: string): TFolder[] {
    const lower = query.toLowerCase().trim();
    const folders: TFolder[] = [];
    const stack: TFolder[] = [this.app.vault.getRoot()];
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current) continue;
      if (!lower || current.path.toLowerCase().includes(lower)) {
        folders.push(current);
      }
      for (const child of current.children) {
        if (child instanceof TFolder) {
          stack.push(child);
        }
      }
    }
    folders.sort((a, b) => a.path.localeCompare(b.path));
    return folders.slice(0, 30);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    el.setText(folder.path || "/");
  }

  selectSuggestion(folder: TFolder): void {
    this.inputEl.value = folder.path;
    this.inputEl.trigger("input");
    this.close();
  }
}

interface HotkeyBinding {
  modifiers: string[];
  key: string;
}

function formatHotkeyLabel(hotkey: HotkeyBinding): string {
  const isMac = Platform.isMacOS;
  const modMap: Record<string, string> = isMac
    ? { Mod: "⌘", Meta: "⌘", Shift: "⇧", Alt: "⌥", Ctrl: "⌃" }
    : { Mod: "Ctrl", Meta: "Win", Shift: "Shift", Alt: "Alt", Ctrl: "Ctrl" };
  const mods = hotkey.modifiers.map((m) => modMap[m] ?? m);
  const key = hotkey.key.length === 1 ? hotkey.key.toUpperCase() : hotkey.key;
  return [...mods, key].join(isMac ? " " : " + ");
}

function getCommandHotkeys(app: App, commandId: string): HotkeyBinding[] {
  const manager = (
    app as unknown as {
      hotkeyManager?: {
        getHotkeys?: (id: string) => HotkeyBinding[] | undefined;
        getDefaultHotkeys?: (id: string) => HotkeyBinding[] | undefined;
      };
    }
  ).hotkeyManager;
  const custom = manager?.getHotkeys?.(commandId);
  if (custom !== undefined) return custom;
  return manager?.getDefaultHotkeys?.(commandId) ?? [];
}

function openHotkeysSettingsFiltered(app: App, query: string): void {
  const appWithSetting = app as unknown as {
    setting?: {
      open?: () => void;
      openTabById?: (id: string) => void;
      activeTab?: {
        setQuery?: (q: string) => void;
        searchComponent?: { setValue?: (v: string) => void };
        updateHotkeyVisibility?: () => void;
      };
    };
  };
  const setting = appWithSetting.setting;
  if (!setting) return;
  setting.open?.();
  setting.openTabById?.("hotkeys");
  const tab = setting.activeTab;
  if (!tab) return;
  if (typeof tab.setQuery === "function") {
    tab.setQuery(query);
  } else {
    tab.searchComponent?.setValue?.(query);
    tab.updateHotkeyVisibility?.();
  }
}

export class FiveYearSettingTab extends PluginSettingTab {
  plugin: FiveYearCalendarPlugin;
  private selectedColorSlotIndex = 0;
  private refreshYearColorsUI: (() => void) | null = null;

  constructor(app: App, plugin: FiveYearCalendarPlugin) {
    super(app, plugin);
    this.plugin = plugin;
    if (requireApiVersion("1.11.0")) {
      this.icon = "book-open-text";
    }
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const s = t();
    return [
      {
        name: s.settingFolderName,
        desc: s.settingFolderDesc,
        control: {
          type: "folder",
          key: "folderPath",
          placeholder: "Journal 26-30",
          includeRoot: true,
        },
      },
      {
        name: s.settingPatternName,
        desc: s.settingPatternDesc,
        control: {
          type: "text",
          key: "filePattern",
          placeholder: "MM/MM月DD日",
        },
      },
      {
        name: s.settingInitAllName,
        desc: s.settingInitAllDesc,
        render: (setting) => {
          setting.addButton((button) =>
            button
              .setButtonText(s.settingInitAllBtn)
              .setCta()
              .onClick(() => {
                new InitDaysModal(this.app, this.plugin).open();
              })
          );
        },
      },
      {
        name: s.settingStartYearName,
        desc: s.settingStartYearDesc,
        control: {
          type: "number",
          key: "startYear",
          placeholder: "2026",
          min: 1970,
          max: 2100,
          step: 1,
        },
      },
      {
        name: s.settingYearSpanName,
        desc: s.settingYearSpanDesc,
        control: {
          type: "slider",
          key: "yearSpan",
          min: 2,
          max: 10,
          step: 1,
        },
      },
      {
        name: s.settingHeadingLevelName,
        desc: s.settingHeadingLevelDesc,
        control: {
          type: "dropdown",
          key: "headingLevel",
          options: {
            "1": "H1 (#)",
            "2": "H2 (##)",
            "3": "H3 (###)",
          },
        },
      },
      {
        type: "group",
        heading: s.headingLayoutDisplay,
        items: [
          {
            name: s.settingLanguageName,
            desc: s.settingLanguageDesc,
            control: {
              type: "dropdown",
              key: "language",
              options: {
                auto: s.langAuto,
                "zh-CN": s.langZhCN,
                "zh-TW": s.langZhTW,
                en: s.langEn,
                ja: s.langJa,
              },
            },
          },
          {
            name: s.settingWeekStartsOnName,
            desc: s.settingWeekStartsOnDesc,
            control: {
              type: "dropdown",
              key: "weekStartsOn",
              options: {
                "1": s.weekdayMonday,
                "0": s.weekdaySunday,
              },
            },
          },
          {
            name: s.settingLayoutModeName,
            desc: s.settingLayoutModeDesc,
            control: {
              type: "dropdown",
              key: "layoutMode",
              options: {
                auto: s.layoutOptAuto,
                compact: s.layoutOptCompact,
                large: s.layoutOptLarge,
              },
            },
          },
          {
            name: s.settingYearFilterName,
            desc: s.settingYearFilterDesc,
            control: {
              type: "dropdown",
              key: "yearFilter",
              options: {
                focus: s.filterOptFocus,
                all: s.filterOptAll,
              },
            },
          },
          {
            name: s.settingLargeDensityName,
            desc: s.settingLargeDensityDesc,
            control: {
              type: "dropdown",
              key: "largeCellDensity",
              options: {
                focused: s.densityOptFocused,
                all: s.densityOptAll,
              },
            },
          },
          {
            name: s.settingEditorModeName,
            desc: s.settingEditorModeDesc,
            control: {
              type: "dropdown",
              key: "editorMode",
              options: {
                "live-preview": s.editorModeLivePreview,
                source: s.editorModeSource,
              },
            },
          },
          {
            name: s.settingHeatmapName,
            desc: s.settingHeatmapDesc,
            control: {
              type: "text",
              key: "heatmapThresholds",
              placeholder: "40, 120, 260",
            },
          },
          {
            name: s.settingYearColorsName,
            desc: s.settingYearColorsDesc,
            render: (setting) => {
              this.renderYearColorsControl(setting, s);
            },
          },
          {
            name: s.settingBlurName,
            desc: s.settingBlurDesc,
            control: {
              type: "toggle",
              key: "peekBackdropBlur",
            },
          },
          {
            name: s.settingShowCardCharCountName,
            desc: s.settingShowCardCharCountDesc,
            control: {
              type: "toggle",
              key: "showCardCharCount",
            },
          },
        ],
      },
      {
        type: "group",
        heading: s.headingStartupSync,
        items: [
          {
            name: s.settingSyncName,
            desc: s.settingSyncDesc,
            control: {
              type: "toggle",
              key: "syncWithActiveFile",
            },
          },
          {
            name: s.settingStartupName,
            desc: s.settingStartupDesc,
            control: {
              type: "dropdown",
              key: "startupAction",
              options: {
                none: s.startupOptNone,
                "open-calendar": s.startupOptCalendar,
                "open-today-note": s.startupOptTodayNote,
              },
            },
          },
          {
            name: s.settingStatusBarName,
            desc: s.settingStatusBarDesc,
            control: {
              type: "toggle",
              key: "showStatusBarItem",
            },
          },
          {
            name: s.settingHotkeyName,
            desc: s.settingHotkeyDesc(Platform.isMacOS ? "⌘ ⇧ Y" : "Ctrl + Shift + Y"),
            render: (setting) => {
              this.renderHotkeyControl(setting, s);
            },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    const settings = this.plugin.settings;
    switch (key) {
      case "folderPath":
        return settings.folderPath;
      case "filePattern":
        return settings.filePattern;
      case "startYear":
        return settings.startYear;
      case "yearSpan":
        return settings.yearSpan;
      case "headingLevel":
        return String(settings.headingLevel);
      case "language":
        return settings.language;
      case "weekStartsOn":
        return String(settings.weekStartsOn);
      case "layoutMode":
        return settings.layoutMode;
      case "yearFilter":
        return settings.yearFilter;
      case "largeCellDensity":
        return settings.largeCellDensity;
      case "editorMode":
        return settings.editorMode;
      case "heatmapThresholds":
        return settings.heatmapThresholds.join(", ");
      case "peekBackdropBlur":
        return settings.peekBackdropBlur;
      case "showCardCharCount":
        return settings.showCardCharCount;
      case "syncWithActiveFile":
        return settings.syncWithActiveFile;
      case "startupAction":
        return settings.startupAction;
      case "showStatusBarItem":
        return settings.showStatusBarItem;
      default:
        return undefined;
    }
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const settings = this.plugin.settings;
    switch (key) {
      case "folderPath":
        settings.folderPath = typeof value === "string" ? value.trim() : "";
        await this.plugin.saveSettings({ rebuildIndex: true });
        break;
      case "filePattern":
        settings.filePattern =
          typeof value === "string" && value.trim() ? value.trim() : "MM/MM月DD日";
        await this.plugin.saveSettings({ rebuildIndex: true });
        break;
      case "startYear": {
        const parsed =
          typeof value === "number"
            ? value
            : typeof value === "string"
              ? Number.parseInt(value, 10)
              : Number.NaN;
        if (!Number.isNaN(parsed) && parsed >= 1970 && parsed <= 2100) {
          settings.startYear = parsed;
          await this.plugin.saveSettings({ rebuildIndex: true });
          this.refreshYearColorsUI?.();
        }
        break;
      }
      case "yearSpan":
        if (typeof value === "number" && value >= 2 && value <= 10) {
          settings.yearSpan = value;
          settings.yearColors = resolveYearColors(settings.yearColors, value);
          await this.plugin.saveSettings({ rebuildIndex: true });
          this.refreshYearColorsUI?.();
        }
        break;
      case "headingLevel": {
        const parsed = typeof value === "string" ? Number.parseInt(value, 10) : 2;
        settings.headingLevel = Number.isNaN(parsed) ? 2 : parsed;
        await this.plugin.saveSettings({ rebuildIndex: true });
        break;
      }
      case "language":
        if (typeof value === "string") {
          settings.language = value as LanguageSetting;
          this.plugin.applyLocale();
          await this.plugin.saveSettings({ refreshViews: true, refreshStatusBar: true });
          if (requireApiVersion("1.13.0")) {
            this.update();
          }
        }
        break;
      case "weekStartsOn":
        settings.weekStartsOn = value === "0" ? 0 : 1;
        await this.plugin.saveSettings({ refreshViews: true });
        break;
      case "layoutMode":
        if (typeof value === "string") {
          settings.layoutMode = value as LayoutMode;
          await this.plugin.saveSettings({ refreshViews: true });
        }
        break;
      case "yearFilter":
        if (typeof value === "string") {
          settings.yearFilter = value as YearFilter;
          await this.plugin.saveSettings({ refreshViews: true });
        }
        break;
      case "largeCellDensity":
        if (typeof value === "string") {
          settings.largeCellDensity = value as LargeCellDensity;
          await this.plugin.saveSettings({ refreshViews: true });
        }
        break;
      case "editorMode":
        if (value === "live-preview" || value === "source") {
          settings.editorMode = value;
          await this.plugin.saveSettings({ refreshViews: true });
        }
        break;
      case "heatmapThresholds":
        if (typeof value === "string") {
          const parsed = parseHeatmapThresholds(value);
          if (parsed) {
            settings.heatmapThresholds = parsed;
            await this.plugin.saveSettings({ refreshViews: true });
          }
        }
        break;
      case "peekBackdropBlur":
        settings.peekBackdropBlur = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "showCardCharCount":
        settings.showCardCharCount = Boolean(value);
        await this.plugin.saveSettings({ refreshViews: true });
        break;
      case "syncWithActiveFile":
        settings.syncWithActiveFile = Boolean(value);
        await this.plugin.saveSettings();
        break;
      case "startupAction":
        if (typeof value === "string") {
          settings.startupAction = value as StartupAction;
          await this.plugin.saveSettings();
        }
        break;
      case "showStatusBarItem":
        settings.showStatusBarItem = Boolean(value);
        await this.plugin.saveSettings({ refreshStatusBar: true });
        break;
    }
  }

  private renderYearColorsControl(setting: Setting, s = t()): void {
    setting.settingEl.addClass("fyc-year-colors-setting");

    let resetButtonEl: HTMLButtonElement | null = null;
    setting.addButton((button) => {
      resetButtonEl = button.buttonEl;
      button.setButtonText(s.settingYearColorsReset).onClick(async () => {
        const years = getConfiguredYears(this.plugin.settings);
        this.plugin.settings.yearColors = getDefaultYearColors(years.length);
        renderPanel();
        await this.plugin.saveSettings({ refreshViews: true });
      });
    });

    const panel = setting.settingEl.createDiv({ cls: "fyc-year-colors-panel" });

    const renderPanel = (): void => {
      const years = getConfiguredYears(this.plugin.settings);
      const assigned = resolveYearColors(this.plugin.settings.yearColors, years.length);
      this.selectedColorSlotIndex = Math.min(
        Math.max(0, this.selectedColorSlotIndex),
        years.length - 1
      );

      applyYearColorCssVars(setting.settingEl, assigned, years.length);
      if (resetButtonEl) {
        resetButtonEl.disabled = isDefaultYearColors(assigned, years.length);
      }

      panel.empty();

      const yearsRow = panel.createDiv({ cls: "fyc-yc-years" });
      years.forEach((year, idx) => {
        const colorId = assigned[idx];
        const isActive = idx === this.selectedColorSlotIndex;
        const yearBtn = yearsRow.createEl("button", {
          cls: `fyc-yc-year-pill fyc-year-slot-${idx} ${isActive ? "is-active" : ""}`,
          attr: {
            type: "button",
            "aria-pressed": String(isActive),
            title: `${year} · ${s.paletteColorNames[colorId]}`,
          },
        });
        yearBtn.createSpan({ cls: "fyc-yc-year-dot" });
        yearBtn.createSpan({ cls: "fyc-yc-year-num", text: String(year) });
        yearBtn.addEventListener("click", () => {
          this.selectedColorSlotIndex = idx;
          renderPanel();
        });
      });

      const activeSlot = this.selectedColorSlotIndex;
      const activeYear = years[activeSlot];
      const currentColorId = assigned[activeSlot];
      panel.createDiv({
        cls: "fyc-yc-prompt",
        text: s.settingYearColorsEditing(activeYear, s.paletteColorNames[currentColorId]),
      });

      const usedByOtherYears = new Map<YearColorId, number>();
      for (let idx = 0; idx < years.length; idx++) {
        if (idx !== activeSlot) {
          usedByOtherYears.set(assigned[idx], years[idx]);
        }
      }

      const grid = panel.createDiv({ cls: "fyc-yc-grid" });

      for (const def of YEAR_COLOR_PALETTE) {
        const isSelected = def.id === currentColorId;
        const ownerYear = usedByOtherYears.get(def.id);
        const isLocked = ownerYear !== undefined;
        const colorLabel = s.paletteColorNames[def.id];

        const swatchBtn = grid.createEl("button", {
          cls: [
            "fyc-yc-swatch",
            `fyc-palette-${def.id}`,
            isSelected ? "is-selected" : "",
            isLocked ? "is-locked" : "",
          ]
            .filter(Boolean)
            .join(" "),
          attr: {
            type: "button",
            title: isLocked ? s.settingYearColorsUsedBy(ownerYear) : colorLabel,
          },
        });
        swatchBtn.disabled = isLocked;
        swatchBtn.createSpan({ cls: "fyc-yc-swatch-dot" });
        swatchBtn.createSpan({ cls: "fyc-yc-swatch-label", text: colorLabel });

        if (isSelected) {
          const checkEl = swatchBtn.createSpan({ cls: "fyc-yc-swatch-check" });
          setIcon(checkEl, "check");
        } else if (isLocked) {
          swatchBtn.createSpan({
            cls: "fyc-yc-swatch-owner",
            text: String(ownerYear).slice(-2),
          });
        }

        if (!isLocked) {
          swatchBtn.addEventListener("click", () => {
            if (isSelected) return;
            const next = [...assigned];
            next[activeSlot] = def.id;
            this.plugin.settings.yearColors = resolveYearColors(next, years.length);
            renderPanel();
            void this.plugin.saveSettings({ refreshViews: true });
          });
        }
      }
    };

    this.refreshYearColorsUI = renderPanel;
    renderPanel();
  }

  private renderHotkeyControl(setting: Setting, s = t()): void {
    const hotkeys = getCommandHotkeys(this.app, `${this.plugin.manifest.id}:open-board`);
    const badgesEl = setting.controlEl.createDiv({ cls: "fyc-hotkey-badges" });
    if (hotkeys.length > 0) {
      for (const hk of hotkeys) {
        badgesEl.createSpan({ cls: "setting-hotkey", text: formatHotkeyLabel(hk) });
      }
    } else {
      badgesEl.createSpan({ cls: "fyc-hotkey-unset", text: s.settingHotkeyUnset });
    }

    setting.addButton((btn) =>
      btn.setButtonText(s.settingHotkeyBtn).onClick(() => {
        openHotkeysSettingsFiltered(this.app, this.plugin.manifest.name);
      })
    );
  }

  display(): void {
    this.renderLegacyDisplay();
  }

  private renderLegacyDisplay(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = t();

    new Setting(containerEl)
      .setName(s.settingFolderName)
      .setDesc(s.settingFolderDesc)
      .addText((text) => {
        text
          .setPlaceholder("Journal 26-30")
          .setValue(this.plugin.settings.folderPath)
          .onChange(async (value) => {
            this.plugin.settings.folderPath = value.trim();
            await this.plugin.saveSettings({ rebuildIndex: true });
          });
        new FolderSuggest(this.app, text.inputEl);
      });

    new Setting(containerEl)
      .setName(s.settingPatternName)
      .setDesc(s.settingPatternDesc)
      .addText((text) =>
        text
          .setPlaceholder("MM/MM月DD日")
          .setValue(this.plugin.settings.filePattern)
          .onChange(async (value) => {
            this.plugin.settings.filePattern = value.trim() || "MM/MM月DD日";
            await this.plugin.saveSettings({ rebuildIndex: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingInitAllName)
      .setDesc(s.settingInitAllDesc)
      .addButton((button) =>
        button
          .setButtonText(s.settingInitAllBtn)
          .setCta()
          .onClick(() => {
            new InitDaysModal(this.app, this.plugin).open();
          })
      );

    new Setting(containerEl)
      .setName(s.settingStartYearName)
      .setDesc(s.settingStartYearDesc)
      .addText((text) =>
        text
          .setPlaceholder("2026")
          .setValue(String(this.plugin.settings.startYear))
          .onChange(async (value) => {
            const parsed = Number.parseInt(value, 10);
            if (!Number.isNaN(parsed) && parsed >= 1970 && parsed <= 2100) {
              this.plugin.settings.startYear = parsed;
              await this.plugin.saveSettings({ rebuildIndex: true });
              this.refreshYearColorsUI?.();
            }
          })
      );

    new Setting(containerEl)
      .setName(s.settingYearSpanName)
      .setDesc(s.settingYearSpanDesc)
      .addSlider((slider) =>
        slider
          .setLimits(2, 10, 1)
          .setValue(this.plugin.settings.yearSpan)
          .onChange(async (value) => {
            this.plugin.settings.yearSpan = value;
            this.plugin.settings.yearColors = resolveYearColors(
              this.plugin.settings.yearColors,
              value
            );
            await this.plugin.saveSettings({ rebuildIndex: true });
            this.refreshYearColorsUI?.();
          })
      );

    new Setting(containerEl)
      .setName(s.settingHeadingLevelName)
      .setDesc(s.settingHeadingLevelDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("1", "H1 (#)")
          .addOption("2", "H2 (##)")
          .addOption("3", "H3 (###)")
          .setValue(String(this.plugin.settings.headingLevel))
          .onChange(async (value) => {
            this.plugin.settings.headingLevel = Number.parseInt(value, 10) || 2;
            await this.plugin.saveSettings({ rebuildIndex: true });
          })
      );

    new Setting(containerEl).setName(s.headingLayoutDisplay).setHeading();

    new Setting(containerEl)
      .setName(s.settingLanguageName)
      .setDesc(s.settingLanguageDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("auto", s.langAuto)
          .addOption("zh-CN", s.langZhCN)
          .addOption("zh-TW", s.langZhTW)
          .addOption("en", s.langEn)
          .addOption("ja", s.langJa)
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            this.plugin.settings.language = value as LanguageSetting;
            this.plugin.applyLocale();
            await this.plugin.saveSettings({ refreshViews: true, refreshStatusBar: true });
            this.renderLegacyDisplay();
          })
      );

    new Setting(containerEl)
      .setName(s.settingWeekStartsOnName)
      .setDesc(s.settingWeekStartsOnDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("1", s.weekdayMonday)
          .addOption("0", s.weekdaySunday)
          .setValue(String(this.plugin.settings.weekStartsOn))
          .onChange(async (value) => {
            this.plugin.settings.weekStartsOn = value === "0" ? 0 : 1;
            await this.plugin.saveSettings({ refreshViews: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingLayoutModeName)
      .setDesc(s.settingLayoutModeDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("auto", s.layoutOptAuto)
          .addOption("compact", s.layoutOptCompact)
          .addOption("large", s.layoutOptLarge)
          .setValue(this.plugin.settings.layoutMode)
          .onChange(async (value) => {
            this.plugin.settings.layoutMode = value as LayoutMode;
            await this.plugin.saveSettings({ refreshViews: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingYearFilterName)
      .setDesc(s.settingYearFilterDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("focus", s.filterOptFocus)
          .addOption("all", s.filterOptAll)
          .setValue(this.plugin.settings.yearFilter)
          .onChange(async (value) => {
            this.plugin.settings.yearFilter = value as YearFilter;
            await this.plugin.saveSettings({ refreshViews: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingLargeDensityName)
      .setDesc(s.settingLargeDensityDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("focused", s.densityOptFocused)
          .addOption("all", s.densityOptAll)
          .setValue(this.plugin.settings.largeCellDensity)
          .onChange(async (value) => {
            this.plugin.settings.largeCellDensity = value as LargeCellDensity;
            await this.plugin.saveSettings({ refreshViews: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingEditorModeName)
      .setDesc(s.settingEditorModeDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("live-preview", s.editorModeLivePreview)
          .addOption("source", s.editorModeSource)
          .setValue(this.plugin.settings.editorMode)
          .onChange(async (value) => {
            this.plugin.settings.editorMode = value === "source" ? "source" : "live-preview";
            await this.plugin.saveSettings({ refreshViews: true });
          })
      );

    new Setting(containerEl)
      .setName(s.settingHeatmapName)
      .setDesc(s.settingHeatmapDesc)
      .addText((text) =>
        text
          .setPlaceholder("40, 120, 260")
          .setValue(this.plugin.settings.heatmapThresholds.join(", "))
          .onChange(async (value) => {
            const parsed = parseHeatmapThresholds(value);
            if (parsed) {
              this.plugin.settings.heatmapThresholds = parsed;
              await this.plugin.saveSettings({ refreshViews: true });
            }
          })
      );

    const yearColorsSetting = new Setting(containerEl)
      .setName(s.settingYearColorsName)
      .setDesc(s.settingYearColorsDesc);
    this.renderYearColorsControl(yearColorsSetting, s);

    new Setting(containerEl)
      .setName(s.settingBlurName)
      .setDesc(s.settingBlurDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.peekBackdropBlur).onChange(async (value) => {
          this.plugin.settings.peekBackdropBlur = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName(s.settingShowCardCharCountName)
      .setDesc(s.settingShowCardCharCountDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showCardCharCount).onChange(async (value) => {
          this.plugin.settings.showCardCharCount = value;
          await this.plugin.saveSettings({ refreshViews: true });
        })
      );

    new Setting(containerEl).setName(s.headingStartupSync).setHeading();

    new Setting(containerEl)
      .setName(s.settingSyncName)
      .setDesc(s.settingSyncDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.syncWithActiveFile).onChange(async (value) => {
          this.plugin.settings.syncWithActiveFile = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName(s.settingStartupName)
      .setDesc(s.settingStartupDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("none", s.startupOptNone)
          .addOption("open-calendar", s.startupOptCalendar)
          .addOption("open-today-note", s.startupOptTodayNote)
          .setValue(this.plugin.settings.startupAction)
          .onChange(async (value) => {
            this.plugin.settings.startupAction = value as StartupAction;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName(s.settingStatusBarName)
      .setDesc(s.settingStatusBarDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showStatusBarItem).onChange(async (value) => {
          this.plugin.settings.showStatusBarItem = value;
          await this.plugin.saveSettings({ refreshStatusBar: true });
        })
      );

    const recommendedHotkey = Platform.isMacOS ? "⌘ ⇧ Y" : "Ctrl + Shift + Y";
    const hotkeySetting = new Setting(containerEl)
      .setName(s.settingHotkeyName)
      .setDesc(s.settingHotkeyDesc(recommendedHotkey));
    this.renderHotkeyControl(hotkeySetting, s);
  }
}
