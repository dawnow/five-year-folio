import { App, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import { getCharCountLevel } from "../../parser/dateUtils";
import { computeContentMetrics } from "../../parser/sectionParser";
import { DayEntry, OriginRect } from "../../types";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import { getSectionHeatLevel, getYearRelationBadge, getYearSlotIndex } from "./yearVisuals";

export interface PopoverOpenOptions {
  originRect: OriginRect;
  enableBackdropBlur?: boolean;
  month: number;
  day: number;
  initialYear: number;
  focusYear: number;
  configuredYears: number[];
  heatmapThresholds: [number, number, number];
  onSaved?: () => void;
  onClosed?: () => void;
}

/**
 * Samples an analytical underdamped harmonic oscillator response (0 -> 1)
 * so Web Animations API can render a continuous, organic spring curve with linear easing.
 */
function sampleSpringProgress(
  steps = 18,
  stiffness = 240,
  damping = 24,
  durationSec = 0.42
): number[] {
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  const wd = w0 * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
  const samples: number[] = [];

  for (let i = 0; i <= steps; i++) {
    if (i === 0) {
      samples.push(0);
      continue;
    }
    if (i === steps) {
      samples.push(1);
      continue;
    }
    const tSec = (i / steps) * durationSec;
    const envelope = Math.exp(-zeta * w0 * tSec);
    const val = 1 - envelope * (Math.cos(wd * tSec) + ((zeta * w0) / wd) * Math.sin(wd * tSec));
    samples.push(val);
  }
  return samples;
}

export class CellEditorPopover {
  private app: App;
  private index: FiveYearIndex;
  private options: PopoverOpenOptions;
  private backdropEl: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private activeYear: number;
  private sourceMode = false;
  private draftContent = "";
  private lastSavedContent = "";
  private hadAnySave = false;
  private debounceTimer: number | null = null;
  private activeSavePromise: Promise<void> | null = null;
  private isClosing = false;
  private isClosed = false;

  private headerEl: HTMLElement | null = null;
  private editor: EmbeddedSectionEditor | null = null;
  private bodyEl: HTMLElement | null = null;
  private footerEl: HTMLElement | null = null;
  private statusEl: HTMLElement | null = null;
  private pillsContainerEl: HTMLElement | null = null;
  private toggleModeBtn: HTMLButtonElement | null = null;
  private outsideTimer: number | null = null;

  private isVisibleSuggestionOpen(): boolean {
    const nodes = activeDocument.body.querySelectorAll(".suggestion-container");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (
        el.instanceOf(HTMLElement) &&
        el.getClientRects().length > 0 &&
        window.getComputedStyle(el).display !== "none"
      ) {
        return true;
      }
    }
    return false;
  }

  private handleWindowKeyDown = (evt: KeyboardEvent): void => {
    if (this.isClosed || this.isClosing || evt.isComposing) return;
    if (this.isVisibleSuggestionOpen()) return;
    if (evt.key === "Escape" || ((evt.metaKey || evt.ctrlKey) && evt.key === "Enter")) {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      void this.commitAndClose();
    }
  };

  private handleOutsidePointerDown = (evt: PointerEvent): void => {
    if (this.isClosed || this.isClosing || !this.rootEl) return;
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (this.rootEl.contains(target)) return;
    if (target.closest(".suggestion-container, .prompt, .menu")) return;
    evt.preventDefault();
    void this.commitAndClose();
  };

  constructor(app: App, index: FiveYearIndex, options: PopoverOpenOptions) {
    this.app = app;
    this.index = index;
    this.options = options;
    this.activeYear = options.initialYear;
  }

  open(): void {
    activeDocument.body.querySelectorAll(".fyc-peek-backdrop, .fyc-popover").forEach((el) => el.remove());

    const strings = t();
    const backdrop = activeDocument.body.createDiv({
      cls:
        this.options.enableBackdropBlur === false
          ? "fyc-peek-backdrop is-no-blur"
          : "fyc-peek-backdrop",
    });
    this.backdropEl = backdrop;

    const card = backdrop.createDiv({ cls: "fyc-popover fyc-peek-card" });
    card.setAttr("role", "dialog");
    card.setAttr("aria-modal", "true");
    card.setAttr(
      "aria-label",
      strings.popoverAriaLabel(formatMonthDay(this.options.month, this.options.day))
    );
    this.rootEl = card;

    this.renderShell();
    this.loadYearState(this.activeYear);
    this.playOpenAnimation();

    this.outsideTimer = window.setTimeout(() => {
      this.outsideTimer = null;
      if (!this.isClosed && !this.isClosing) {
        window.addEventListener("keydown", this.handleWindowKeyDown, true);
        activeDocument.addEventListener("pointerdown", this.handleOutsidePointerDown, true);
      }
    }, 0);
  }

  private isDirty(): boolean {
    return this.draftContent !== this.lastSavedContent;
  }

  private getEntry(): DayEntry | undefined {
    return this.index.getEntry(this.options.month, this.options.day);
  }

  private clearDebounce(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  private scheduleAutoSave(): void {
    this.clearDebounce();
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.commitCurrentIfDirty(true);
    }, 500);
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  private computeFlipTransform(targetRect: DOMRect): {
    dx: number;
    dy: number;
    startScale: number;
    hasOrigin: boolean;
  } {
    const origin = this.options.originRect;
    if (origin.width <= 0 || origin.height <= 0 || targetRect.width <= 0) {
      return { dx: 0, dy: 0, startScale: 0.92, hasOrigin: false };
    }
    const originCx = origin.left + origin.width / 2;
    const originCy = origin.top + origin.height / 2;
    const targetCx = targetRect.left + targetRect.width / 2;
    const targetCy = targetRect.top + targetRect.height / 2;
    const dx = originCx - targetCx;
    const dy = originCy - targetCy;
    const startScale = Math.max(0.32, Math.min(0.75, origin.width / targetRect.width));
    return { dx, dy, startScale, hasOrigin: true };
  }

  private playOpenAnimation(): void {
    if (!this.backdropEl || !this.rootEl || typeof this.rootEl.animate !== "function") return;

    if (this.prefersReducedMotion()) {
      this.backdropEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 150,
        easing: "ease-out",
        fill: "both",
      });
      this.rootEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 150,
        easing: "ease-out",
        fill: "both",
      });
      return;
    }

    const targetRect = this.rootEl.getBoundingClientRect();
    const { dx, dy, startScale, hasOrigin } = this.computeFlipTransform(targetRect);

    // 1. Soft backdrop veil (settled quickly so GPU caches blur once)
    this.backdropEl.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 220,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "both",
    });

    // 2. Continuous physics-sampled damped spring fly-out
    if (hasOrigin) {
      const springSamples = sampleSpringProgress(18, 240, 24, 0.42);
      const keyframes: Keyframe[] = springSamples.map((p, idx) => {
        const progress = idx / (springSamples.length - 1);
        const curX = dx * (1 - p);
        const curY = dy * (1 - p);
        const curScale = startScale + (1 - startScale) * p;
        const opacity = Math.min(1, 0.25 + progress * 1.45);
        return {
          transform: `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`,
          opacity,
          offset: progress,
        };
      });
      this.rootEl.animate(keyframes, {
        duration: 420,
        easing: "linear",
        fill: "both",
      });
    } else {
      this.rootEl.animate(
        [
          { transform: "translate3d(0, 14px, 0) scale(0.94)", opacity: 0 },
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
        ],
        {
          duration: 340,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        }
      );
    }

    // 3. Staggered progressive inner reveal
    const staggerEase = "cubic-bezier(0.22, 1, 0.36, 1)";
    if (this.headerEl && typeof this.headerEl.animate === "function") {
      this.headerEl.animate(
        [
          { opacity: 0, transform: "translate3d(0, 4px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 220, delay: 45, easing: staggerEase, fill: "both" }
      );
    }
    if (this.pillsContainerEl && typeof this.pillsContainerEl.animate === "function") {
      this.pillsContainerEl.animate(
        [
          { opacity: 0, transform: "translate3d(0, 4px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 220, delay: 55, easing: staggerEase, fill: "both" }
      );
    }
    if (this.bodyEl && typeof this.bodyEl.animate === "function") {
      this.bodyEl.animate(
        [
          { opacity: 0, transform: "translate3d(0, 7px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 240, delay: 90, easing: staggerEase, fill: "both" }
      );
    }
    if (this.footerEl && typeof this.footerEl.animate === "function") {
      this.footerEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 200,
        delay: 130,
        easing: "ease-out",
        fill: "both",
      });
    }
  }

  private async playCloseAnimation(): Promise<void> {
    if (!this.backdropEl || !this.rootEl || typeof this.rootEl.animate !== "function") return;

    const anims: Promise<unknown>[] = [];

    if (this.prefersReducedMotion()) {
      const bgAnim = this.backdropEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 140,
        easing: "ease-in",
        fill: "forwards",
      });
      const cardAnim = this.rootEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 140,
        easing: "ease-in",
        fill: "forwards",
      });
      anims.push(bgAnim.finished, cardAnim.finished);
      await Promise.all(anims).catch(() => undefined);
      return;
    }

    const targetRect = this.rootEl.getBoundingClientRect();
    const { dx, dy, startScale, hasOrigin } = this.computeFlipTransform(targetRect);
    const dismissEase = "cubic-bezier(0.32, 0.72, 0, 1)";

    const bgAnim = this.backdropEl.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 260,
      easing: "ease-out",
      fill: "forwards",
    });
    anims.push(bgAnim.finished);

    const cardAnim = hasOrigin
      ? this.rootEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            {
              transform: `translate3d(${(dx * 0.55).toFixed(2)}px, ${(dy * 0.55).toFixed(2)}px, 0) scale(${Math.max(
                0.58,
                startScale
              ).toFixed(4)})`,
              opacity: 0,
            },
          ],
          {
            duration: 260,
            easing: dismissEase,
            fill: "forwards",
          }
        )
      : this.rootEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            { transform: "translate3d(0, 10px, 0) scale(0.95)", opacity: 0 },
          ],
          {
            duration: 240,
            easing: dismissEase,
            fill: "forwards",
          }
        );
    anims.push(cardAnim.finished);

    await Promise.all(anims).catch(() => undefined);
  }

  private updateSourceToggleButton(): void {
    if (!this.toggleModeBtn) return;
    const strings = t();
    this.toggleModeBtn.toggleClass("is-active", this.sourceMode);
    this.toggleModeBtn.setAttr("aria-pressed", String(this.sourceMode));
    this.toggleModeBtn.setAttr(
      "title",
      this.sourceMode ? strings.toggleLivePreviewTitle : strings.toggleSourceModeTitle
    );
  }

  private renderShell(): void {
    if (!this.rootEl) return;
    const strings = t();
    const root = this.rootEl;
    root.empty();

    const header = root.createDiv({ cls: "fyc-popover-header" });
    this.headerEl = header;
    const titleGroup = header.createDiv({ cls: "fyc-popover-title-group" });
    titleGroup.createSpan({
      cls: "fyc-popover-date",
      text: formatMonthDay(this.options.month, this.options.day),
    });

    const actions = header.createDiv({ cls: "fyc-popover-header-actions" });

    const toggleBtn = actions.createEl("button", {
      cls: "fyc-icon-btn fyc-source-toggle-btn",
      attr: { type: "button", title: strings.toggleSourceModeTitle, "aria-pressed": "false" },
    });
    setIcon(toggleBtn, "code-2");
    toggleBtn.addEventListener("click", () => {
      this.sourceMode = !this.sourceMode;
      this.updateSourceToggleButton();
      this.editor?.setSourceMode(this.sourceMode);
    });
    this.toggleModeBtn = toggleBtn;

    const openFileBtn = actions.createEl("button", {
      cls: "fyc-icon-btn",
      attr: { type: "button", title: strings.openHeadingTitle },
    });
    setIcon(openFileBtn, "external-link");
    openFileBtn.addEventListener("click", () => {
      if (this.isClosing) return;
      this.clearDebounce();
      if (this.editor) {
        this.draftContent = this.editor.getValue();
      }
      void (async () => {
        await this.commitCurrentIfDirty(true);
        const targetYear = this.activeYear;
        const shouldRefresh = this.hadAnySave;
        this.destroy();
        if (shouldRefresh) {
          this.index.triggerRefresh();
        }
        await this.index.openDayNote(this.options.month, this.options.day, targetYear);
      })();
    });

    const closeBtn = actions.createEl("button", {
      cls: "fyc-icon-btn",
      attr: { type: "button", title: strings.closeTitle },
    });
    setIcon(closeBtn, "x");
    closeBtn.addEventListener("click", () => {
      void this.commitAndClose();
    });

    this.pillsContainerEl = root.createDiv({ cls: "fyc-popover-year-pills" });
    this.bodyEl = root.createDiv({ cls: "fyc-popover-body" });

    const footer = root.createDiv({ cls: "fyc-popover-footer" });
    this.footerEl = footer;
    this.statusEl = footer.createSpan({ cls: "fyc-popover-status" });
    footer.createSpan({
      cls: "fyc-popover-hint",
      text: Platform.isMobile ? strings.popoverFooterHintMobile : strings.popoverFooterHint,
    });
  }

  private renderYearPills(): void {
    if (!this.pillsContainerEl) return;
    const container = this.pillsContainerEl;
    container.empty();

    const entry = this.getEntry();
    const { configuredYears, heatmapThresholds } = this.options;

    for (const year of configuredYears) {
      const slot = getYearSlotIndex(year, configuredYears);
      const draftChars = computeContentMetrics(this.draftContent).charCount;
      const hasContent =
        year === this.activeYear
          ? draftChars > 0
          : Boolean(entry?.sections.get(year)?.hasContent);
      const level =
        year === this.activeYear
          ? getCharCountLevel(draftChars, heatmapThresholds)
          : getSectionHeatLevel(entry, year, heatmapThresholds);

      const pill = container.createEl("button", {
        cls: [
          "fyc-year-pill",
          `fyc-year-slot-${slot}`,
          `fyc-level-${level}`,
          year === this.activeYear ? "is-active" : "",
          hasContent ? "has-content" : "",
        ]
          .filter(Boolean)
          .join(" "),
        attr: { type: "button" },
      });

      pill.createSpan({ cls: "fyc-year-pill-dot" });
      pill.createSpan({ text: String(year) });

      pill.addEventListener("click", () => {
        if (year === this.activeYear || this.isClosing) return;
        this.clearDebounce();
        void (async () => {
          await this.commitCurrentIfDirty(true);
          this.activeYear = year;
          this.loadYearState(year);
        })();
      });
    }
  }

  private loadYearState(year: number): void {
    const entry = this.getEntry();
    const section = entry?.sections.get(year);
    this.lastSavedContent = section?.content ?? "";
    this.draftContent = this.lastSavedContent;

    this.renderYearPills();
    this.renderBody();
    this.updateFooterStatus();
  }

  private disposeBodyEditor(): void {
    if (this.editor) {
      this.editor.destroy();
      this.editor = null;
    }
  }

  private renderBody(): void {
    if (!this.bodyEl) return;
    const strings = t();
    const locale = getActiveLocale();
    const body = this.bodyEl;

    this.disposeBodyEditor();
    body.empty();
    this.updateSourceToggleButton();

    const entry = this.getEntry();
    const section = entry?.sections.get(this.activeYear);
    const weekday =
      section?.weekdayLabel ||
      getLocalizedWeekday(this.activeYear, this.options.month, this.options.day, locale);
    const slot = getYearSlotIndex(this.activeYear, this.options.configuredYears);
    const relation = getYearRelationBadge(this.activeYear, this.options.focusYear);

    const metaRow = body.createDiv({ cls: `fyc-popover-year-meta fyc-year-slot-${slot}` });
    metaRow.createSpan({ cls: "fyc-popover-year-title", text: `${this.activeYear} ${weekday}` });
    if (relation) {
      metaRow.createSpan({
        cls: `fyc-badge ${this.activeYear === this.options.focusYear ? "is-accent" : ""}`,
        text: relation,
      });
    }

    const entryAf = entry?.filePath ? this.app.vault.getAbstractFileByPath(entry.filePath) : null;
    const entryFile = entryAf instanceof TFile ? entryAf : null;

    const editorHost = body.createDiv({ cls: "fyc-popover-editor-wrap" });
    const embeddedEditor = new EmbeddedSectionEditor({
      app: this.app,
      containerEl: editorHost,
      file: entryFile,
      value: this.draftContent,
      placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-peek" : "desktop"),
      sourceMode: this.sourceMode,
      minHeightPx: 220,
      onChange: (value, composing) => {
        this.draftContent = value;
        if (!composing) {
          this.updateFooterStatus(strings.stateEditing);
          this.scheduleAutoSave();
        }
      },
      onCompositionEnd: (value) => {
        this.draftContent = value;
        this.updateFooterStatus(strings.stateEditing);
        this.scheduleAutoSave();
      },
      onSubmitOrEscape: () => {
        void this.commitAndClose();
      },
    });
    this.editor = embeddedEditor;

    if (Platform.isMobile) {
      embeddedEditor.focus(true);
    } else {
      window.requestAnimationFrame(() => {
        if (!this.isClosed && !this.isClosing && this.editor === embeddedEditor) {
          embeddedEditor.focus(true);
        }
      });
    }

    // Show sibling years that already have content as quick context while writing
    const otherFilled = this.options.configuredYears.filter(
      (y) => y !== this.activeYear && entry?.sections.get(y)?.hasContent
    );
    if (otherFilled.length > 0) {
      const refBox = body.createDiv({ cls: "fyc-popover-ref-list" });
      refBox.createDiv({ cls: "fyc-popover-ref-title", text: strings.otherYearsRefTitle });
      for (const y of otherFilled) {
        const sec = entry?.sections.get(y);
        if (!sec) continue;
        const refSlot = getYearSlotIndex(y, this.options.configuredYears);
        const item = refBox.createDiv({ cls: `fyc-popover-ref-item fyc-year-slot-${refSlot}` });
        item.createSpan({ cls: "fyc-popover-ref-year", text: String(y) });
        item.createSpan({ cls: "fyc-popover-ref-text", text: sec.content.replace(/\n+/g, " ") });
        item.addEventListener("click", () => {
          if (this.isClosing) return;
          this.clearDebounce();
          void (async () => {
            await this.commitCurrentIfDirty(true);
            this.activeYear = y;
            this.loadYearState(y);
          })();
        });
      }
    }
  }

  private updateFooterStatus(stateLabel?: string): void {
    if (!this.statusEl) return;
    const strings = t();
    const { charCount } = computeContentMetrics(this.draftContent);
    if (stateLabel) {
      this.statusEl.setText(strings.charCountWithState(charCount, stateLabel));
    } else if (this.activeSavePromise) {
      this.statusEl.setText(strings.charCountWithState(charCount, strings.stateSaving));
    } else if (this.isDirty()) {
      this.statusEl.setText(strings.charCountWithState(charCount, strings.stateEditing));
    } else if (this.hadAnySave) {
      this.statusEl.setText(strings.charCountWithState(charCount, strings.stateAutoSaved));
    } else {
      this.statusEl.setText(strings.charCount(charCount));
    }
  }

  private async commitCurrentIfDirty(silent = true): Promise<void> {
    if (this.activeSavePromise) {
      await this.activeSavePromise;
    }
    if (this.editor && !this.isClosing) {
      this.draftContent = this.editor.getValue();
    }
    if (!this.isDirty()) return;

    const strings = t();
    const snapshot = this.draftContent;
    const targetYear = this.activeYear;
    this.updateFooterStatus(strings.stateSaving);

    const saveTask = this.index
      .saveYearContent(this.options.month, this.options.day, targetYear, snapshot, { silent })
      .then(() => {
        this.lastSavedContent = snapshot;
        this.hadAnySave = true;
        const latestEntry = this.getEntry();
        if (latestEntry?.filePath && this.editor) {
          const af = this.app.vault.getAbstractFileByPath(latestEntry.filePath);
          if (af instanceof TFile) {
            this.editor.setFile(af);
          }
        }
        this.options.onSaved?.();
        if (!this.isClosed && !this.isClosing) {
          this.renderYearPills();
          this.updateFooterStatus(
            this.draftContent === snapshot ? strings.stateAutoSaved : strings.stateEditing
          );
        }
      })
      .catch((err) => {
        console.error("Failed to save five-year diary section:", err);
        new Notice(strings.noticePopoverSaveFailed);
        if (!this.isClosed && !this.isClosing) {
          this.updateFooterStatus(strings.stateSaveFailed);
        }
      })
      .finally(() => {
        if (this.activeSavePromise === saveTask) {
          this.activeSavePromise = null;
        }
      });

    this.activeSavePromise = saveTask;
    await saveTask;
  }

  async commitAndClose(): Promise<void> {
    if (this.isClosed || this.isClosing) return;
    this.isClosing = true;
    this.clearDebounce();
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    window.removeEventListener("keydown", this.handleWindowKeyDown, true);
    activeDocument.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
    if (this.editor) {
      this.draftContent = this.editor.getValue();
    }

    await Promise.all([this.commitCurrentIfDirty(true), this.playCloseAnimation()]);

    const shouldRefresh = this.hadAnySave;
    this.destroy();
    if (shouldRefresh) {
      this.index.triggerRefresh();
    }
    this.options.onClosed?.();
  }

  destroy(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.clearDebounce();
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    window.removeEventListener("keydown", this.handleWindowKeyDown, true);
    activeDocument.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
    this.disposeBodyEditor();
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
      this.rootEl = null;
    } else if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }
  }
}
