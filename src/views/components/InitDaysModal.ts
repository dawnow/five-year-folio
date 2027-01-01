import { App, Modal, Notice, normalizePath } from "obsidian";
import { t } from "../../i18n";
import { computeSyncedDefaultFolderPath } from "../../parser/dateUtils";
import type FiveYearCalendarPlugin from "../../main";

export class InitDaysModal extends Modal {
  private plugin: FiveYearCalendarPlugin;
  private isRunning = false;

  constructor(app: App, plugin: FiveYearCalendarPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("fyc-init-modal");

    const strings = t();
    const settings = this.plugin.settings;
    const initialStartYear = settings.startYear;
    const initialFolderPath = settings.folderPath.trim();
    const span = Math.min(Math.max(1, settings.yearSpan || 5), 10);

    let draftStartYear = initialStartYear;
    let draftFolderPath = initialFolderPath;

    const formatYearsRange = (startYear: number): string =>
      span > 1 ? `${startYear}–${startYear + span - 1}` : String(startYear);

    this.setTitle(strings.initModalTitle);

    const summaryEl = contentEl.createDiv({ cls: "fyc-init-modal-summary" });

    const startYearRow = summaryEl.createDiv({ cls: "fyc-init-modal-row" });
    startYearRow.createSpan({ cls: "fyc-init-modal-label", text: strings.settingStartYearName });
    const yearInput = startYearRow.createEl("input", {
      cls: "fyc-init-modal-year-input",
      attr: {
        type: "number",
        min: "1970",
        max: "2100",
        step: "1",
        value: String(draftStartYear),
        "aria-label": strings.settingStartYearName,
      },
    });

    const yearsRow = summaryEl.createDiv({ cls: "fyc-init-modal-row" });
    yearsRow.createSpan({ cls: "fyc-init-modal-label", text: strings.initModalYears });
    const yearsValueEl = yearsRow.createEl("code", {
      cls: "fyc-init-modal-value",
      text: formatYearsRange(draftStartYear),
    });

    const folderRow = summaryEl.createDiv({ cls: "fyc-init-modal-row" });
    folderRow.createSpan({ cls: "fyc-init-modal-label", text: strings.initModalFolder });
    const folderValueEl = folderRow.createEl("code", {
      cls: "fyc-init-modal-value",
      text: draftFolderPath || strings.vaultRootLabel,
    });

    const patternRow = summaryEl.createDiv({ cls: "fyc-init-modal-row" });
    patternRow.createSpan({ cls: "fyc-init-modal-label", text: strings.initModalPattern });
    patternRow.createEl("code", {
      cls: "fyc-init-modal-value",
      text: `${settings.filePattern}.md`,
    });

    contentEl.createEl("p", {
      cls: "fyc-init-modal-safe",
      text: strings.initModalSafeNote,
    });

    const progressEl = contentEl.createDiv({ cls: "fyc-init-modal-progress" });

    const actionsEl = contentEl.createDiv({ cls: "fyc-init-modal-actions" });
    const cancelBtn = actionsEl.createEl("button", {
      text: strings.initModalCancel,
      attr: { type: "button" },
    });
    const confirmBtn = actionsEl.createEl("button", {
      cls: "mod-cta",
      text: strings.initModalConfirm,
      attr: { type: "button" },
    });

    let isYearValid = true;
    yearInput.addEventListener("input", () => {
      const raw = yearInput.value.trim();
      const parsed = Number.parseInt(raw, 10);
      isYearValid = /^\d{4}$/.test(raw) && parsed >= 1970 && parsed <= 2100;
      yearInput.toggleClass("is-invalid", !isYearValid);
      confirmBtn.disabled = !isYearValid || this.isRunning;
      if (!isYearValid) return;

      const prevFolderExists =
        Boolean(draftFolderPath) &&
        this.app.vault.getAbstractFileByPath(normalizePath(draftFolderPath)) !== null;
      const synced = computeSyncedDefaultFolderPath({
        currentFolderPath: draftFolderPath,
        prevStartYear: draftStartYear,
        prevYearSpan: span,
        nextStartYear: parsed,
        nextYearSpan: span,
        prevFolderExists,
      });
      draftStartYear = parsed;
      if (synced !== null) {
        draftFolderPath = synced;
        folderValueEl.setText(draftFolderPath || strings.vaultRootLabel);
      }
      yearsValueEl.setText(formatYearsRange(draftStartYear));
    });

    cancelBtn.addEventListener("click", () => {
      if (!this.isRunning) {
        this.close();
      }
    });

    confirmBtn.addEventListener("click", () => {
      if (this.isRunning || !isYearValid) return;
      this.isRunning = true;
      yearInput.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.disabled = true;
      progressEl.setText(strings.initModalRunning(0, 366));

      void (async () => {
        try {
          const settingsChanged =
            draftStartYear !== initialStartYear || draftFolderPath !== initialFolderPath;
          settings.startYear = draftStartYear;
          settings.folderPath = draftFolderPath;
          await this.plugin.saveSettings();

          const result = await this.plugin.index.initializeAllYearDays((done, total) => {
            progressEl.setText(strings.initModalRunning(done, total));
          });
          if (settingsChanged) {
            await this.plugin.index.rebuild();
          }
          this.plugin.syncAllOpenViews();
          new Notice(strings.initModalDoneNotice(result.created, result.skipped));
          this.isRunning = false;
          this.close();
        } catch (err) {
          console.error("Failed to initialize all 366 five-year diary days:", err);
          new Notice(strings.initModalErrorNotice);
          this.isRunning = false;
          yearInput.disabled = false;
          cancelBtn.disabled = false;
          confirmBtn.disabled = !isYearValid;
        }
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
