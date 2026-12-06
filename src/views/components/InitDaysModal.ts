import { App, Modal, Notice } from "obsidian";
import { t } from "../../i18n";
import { getConfiguredYears } from "../../settings";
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
    const years = getConfiguredYears(settings);
    const folderLabel = settings.folderPath.trim() || strings.vaultRootLabel;
    const yearsRange =
      years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? "");

    this.setTitle(strings.initModalTitle);

    const summaryEl = contentEl.createDiv({ cls: "fyc-init-modal-summary" });
    const rows: Array<[string, string]> = [
      [strings.initModalFolder, folderLabel],
      [strings.initModalPattern, `${settings.filePattern}.md`],
      [strings.initModalYears, yearsRange],
    ];
    for (const [label, value] of rows) {
      const rowEl = summaryEl.createDiv({ cls: "fyc-init-modal-row" });
      rowEl.createSpan({ cls: "fyc-init-modal-label", text: label });
      rowEl.createEl("code", { cls: "fyc-init-modal-value", text: value });
    }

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

    cancelBtn.addEventListener("click", () => {
      if (!this.isRunning) {
        this.close();
      }
    });

    confirmBtn.addEventListener("click", () => {
      if (this.isRunning) return;
      this.isRunning = true;
      cancelBtn.disabled = true;
      confirmBtn.disabled = true;
      progressEl.setText(strings.initModalRunning(0, 366));

      void (async () => {
        try {
          const result = await this.plugin.index.initializeAllYearDays((done, total) => {
            progressEl.setText(strings.initModalRunning(done, total));
          });
          new Notice(strings.initModalDoneNotice(result.created, result.skipped));
          this.isRunning = false;
          this.close();
        } catch (err) {
          console.error("Failed to initialize all 366 five-year diary days:", err);
          new Notice(strings.initModalErrorNotice);
          this.isRunning = false;
          cancelBtn.disabled = false;
          confirmBtn.disabled = false;
        }
      })();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
