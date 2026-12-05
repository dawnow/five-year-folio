import { AbstractInputSuggest, App, Platform, PluginSettingTab, Setting, TFolder } from "obsidian";
import { t } from "./i18n";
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
  heatmapThresholds: [40, 120, 260],
  peekBackdropBlur: true,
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
    for (const file of this.app.vault.getAllLoadedFiles()) {
      if (file instanceof TFolder) {
        if (!lower || file.path.toLowerCase().includes(lower)) {
          folders.push(file);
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

  constructor(app: App, plugin: FiveYearCalendarPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = t();

    containerEl.createEl("h2", { text: s.settingsTitle });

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
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.yearSpan = value;
            await this.plugin.saveSettings({ rebuildIndex: true });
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

    containerEl.createEl("h3", { text: s.headingLayoutDisplay });

    new Setting(containerEl)
      .setName(s.settingLanguageName)
      .setDesc(s.settingLanguageDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("auto", s.langAuto)
          .addOption("zh-CN", s.langZhCN)
          .addOption("zh-TW", s.langZhTW)
          .addOption("en", s.langEn)
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            this.plugin.settings.language = value as LanguageSetting;
            this.plugin.applyLocale();
            await this.plugin.saveSettings({ refreshViews: true, refreshStatusBar: true });
            this.display();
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
          .addOption("all", s.filterOptAll)
          .addOption("filled", s.filterOptFilled)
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

    new Setting(containerEl)
      .setName(s.settingBlurName)
      .setDesc(s.settingBlurDesc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.peekBackdropBlur).onChange(async (value) => {
          this.plugin.settings.peekBackdropBlur = value;
          await this.plugin.saveSettings();
        })
      );

    containerEl.createEl("h3", { text: s.headingStartupSync });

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

    const hotkeys = getCommandHotkeys(this.app, `${this.plugin.manifest.id}:open-five-year-folio`);
    const badgesEl = hotkeySetting.controlEl.createDiv({ cls: "fyc-hotkey-badges" });
    if (hotkeys.length > 0) {
      for (const hk of hotkeys) {
        badgesEl.createSpan({ cls: "setting-hotkey", text: formatHotkeyLabel(hk) });
      }
    } else {
      badgesEl.createSpan({ cls: "fyc-hotkey-unset", text: s.settingHotkeyUnset });
    }

    hotkeySetting.addButton((btn) =>
      btn.setButtonText(s.settingHotkeyBtn).onClick(() => {
        openHotkeysSettingsFiltered(this.app, this.plugin.manifest.name);
      })
    );
  }
}
