import { App, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import { getCharCountLevel, stripMarkdownForPreview } from "../../parser/dateUtils";
import { computeContentMetrics } from "../../parser/sectionParser";
import { DayEntry, OriginRect } from "../../types";
import type { YearColorId } from "../../palette";
import { applyYearColorCssVars } from "../../palette";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import {
  alignElementAboveMobileKeyboard,
  animateCardHeightTransitions,
  getSectionHeatLevel,
  getYearRelationBadge,
  getYearSlotIndex,
  playPageTurnIn,
  playPageTurnOut,
  sampleSpringProgress,
  stopCardHeightAnimEntry,
} from "./yearVisuals";

export interface PopoverOpenOptions {
  originRect: OriginRect;
  backgroundEl?: HTMLElement | null;
  enableBackdropBlur?: boolean;
  skipOpenAnimation?: boolean;
  initialCollapsed?: boolean;
  initialRightPage?: boolean;
  cardLeft?: number;
  cardTop?: number;
  cardWidth?: number;
  cardHeight?: number;
  sourceMode?: boolean;
  showCardCharCount?: boolean;
  month: number;
  day: number;
  initialYear: number;
  focusYear: number;
  configuredYears: number[];
  yearColors?: YearColorId[];
  heatmapThresholds: [number, number, number];
  onSaved?: () => void;
  onClosed?: () => void;
  onExpandToFocus?: (payload: {
    month: number;
    day: number;
    year: number | null;
    fallbackYear: number;
    openSpread: boolean;
    originRect: OriginRect;
  }) => void;
}

export class CellEditorPopover {
  private app: App;
  private index: FiveYearIndex;
  private options: PopoverOpenOptions;
  private backdropEl: HTMLElement | null = null;
  private veilEl: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private backgroundAnim: Animation | null = null;
  private activeYear: number | null;
  private lastActiveYear: number;
  private isRightPage = false;
  private isFlippingPage = false;
  private sourceMode = false;
  private draftContent = "";
  private lastSavedContent = "";
  private rightDraftContent = "";
  private rightLastSavedContent = "";
  private hadAnySave = false;
  private debounceTimer: number | null = null;
  private activeSavePromise: Promise<void> | null = null;
  private isClosing = false;
  private isClosed = false;

  private headerEl: HTMLElement | null = null;
  private progressEl: HTMLElement | null = null;
  private editor: EmbeddedSectionEditor | null = null;
  private rightEditor: EmbeddedSectionEditor | null = null;
  private bodyEl: HTMLElement | null = null;
  private accordionEl: HTMLElement | null = null;
  private rightPageEl: HTMLElement | null = null;
  private flipPageBtn: HTMLButtonElement | null = null;
  private outsideTimer: number | null = null;
  private openAnimRaf: number | null = null;
  private switchToken = 0;
  private mobileScrollTimers: number[] = [];
  private mobileAlignWindowUntil = 0;
  private lastMobileViewportHeight = window.visualViewport?.height ?? window.innerHeight;
  private yearCards = new Map<
    number,
    {
      year: number;
      cardEl: HTMLElement;
      countEl: HTMLElement;
      bodyEl: HTMLElement;
      heightAnim: Animation | null;
      cancelPendingHeightAnim?: (() => void) | null;
    }
  >();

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
      return;
    }

    if (this.isRightPage) return;

    if ((evt.key === "ArrowUp" || evt.key === "ArrowDown") && !evt.shiftKey) {
      const isForceShortcut = evt.altKey && !evt.metaKey && !evt.ctrlKey;
      const isPlainArrow = !evt.altKey && !evt.metaKey && !evt.ctrlKey;
      if (!isForceShortcut && !isPlainArrow) return;

      if (this.activeYear === null) {
        const rawIdx = this.options.configuredYears.indexOf(this.lastActiveYear);
        const idx = rawIdx >= 0 ? rawIdx : 0;
        const delta = evt.key === "ArrowUp" ? -1 : 1;
        const targetIdx = Math.min(
          Math.max(0, idx + delta),
          this.options.configuredYears.length - 1
        );
        evt.preventDefault();
        evt.stopImmediatePropagation();
        void this.switchToYear(
          this.options.configuredYears[targetIdx],
          delta > 0 ? "start" : "end"
        );
        return;
      }

      let shouldSwitch = isForceShortcut;
      if (!shouldSwitch) {
        const editorFocused = Boolean(this.editor?.containsTarget(activeDocument.activeElement));
        if (!editorFocused) {
          shouldSwitch = true;
        } else if (evt.key === "ArrowUp") {
          shouldSwitch = Boolean(this.editor?.isCursorOnFirstVisualLine());
        } else {
          shouldSwitch = Boolean(this.editor?.isCursorOnLastVisualLine());
        }
      }

      if (!shouldSwitch) return;

      const idx = this.options.configuredYears.indexOf(this.activeYear);
      const delta = evt.key === "ArrowUp" ? -1 : 1;
      const nextIdx = idx + delta;
      if (nextIdx >= 0 && nextIdx < this.options.configuredYears.length) {
        evt.preventDefault();
        evt.stopImmediatePropagation();
        void this.switchToYear(
          this.options.configuredYears[nextIdx],
          delta > 0 ? "start" : "end"
        );
      } else if (isForceShortcut) {
        evt.preventDefault();
      }
      return;
    }

    if (
      this.activeYear === null &&
      evt.key === "Enter" &&
      !evt.metaKey &&
      !evt.ctrlKey &&
      !evt.altKey &&
      !evt.shiftKey
    ) {
      const rawActive = activeDocument.activeElement;
      const activeEl = rawActive && rawActive.instanceOf(HTMLElement) ? rawActive : null;
      if (activeEl && (activeEl.tagName === "BUTTON" || activeEl.tagName === "A")) {
        return;
      }
      evt.preventDefault();
      evt.stopImmediatePropagation();
      void this.switchToYear(this.lastActiveYear, "end");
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
    this.activeYear = options.initialCollapsed ? null : options.initialYear;
    this.lastActiveYear = options.initialYear;
    this.sourceMode = Boolean(options.sourceMode);
  }

  open(): void {
    activeDocument.body.querySelectorAll(".fyc-peek-backdrop, .fyc-popover").forEach((el) => el.remove());

    const backdrop = activeDocument.body.createDiv({
      cls:
        this.options.enableBackdropBlur === false
          ? "fyc-peek-backdrop is-no-blur"
          : "fyc-peek-backdrop",
    });
    this.backdropEl = backdrop;

    const veil = backdrop.createDiv({
      cls: "fyc-peek-veil",
      attr: { "aria-hidden": "true" },
    });
    this.veilEl = veil;

    const card = backdrop.createDiv({
      cls: `fyc-popover fyc-peek-card fyc-focus-slot-${getYearSlotIndex(
        this.options.focusYear,
        this.options.configuredYears
      )}`,
    });
    if (
      !Platform.isMobile &&
      this.options.cardWidth &&
      this.options.cardHeight &&
      this.options.cardLeft !== undefined &&
      this.options.cardTop !== undefined
    ) {
      card.setCssProps({
        "--fyc-peek-left": `${Math.round(this.options.cardLeft)}px`,
        "--fyc-peek-top": `${Math.round(this.options.cardTop)}px`,
        "--fyc-peek-width": `${Math.round(this.options.cardWidth)}px`,
        "--fyc-peek-height": `${Math.round(this.options.cardHeight)}px`,
      });
      card.addClass("is-matched-folio-size");
    }
    applyYearColorCssVars(card, this.options.yearColors, this.options.configuredYears.length);
    card.setAttr("role", "dialog");
    card.setAttr("aria-modal", "true");
    card.setAttr("aria-labelledby", "fyc-popover-dialog-title");
    this.rootEl = card;

    if (Platform.isMobile) {
      this.lastMobileViewportHeight = window.visualViewport?.height ?? window.innerHeight;
      window.addEventListener("resize", this.handleMobileViewportResize);
      window.visualViewport?.addEventListener("resize", this.handleMobileViewportResize);
    }

    this.renderShell();
    this.mountInitialCards();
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

  private isRightDirty(): boolean {
    return this.rightDraftContent !== this.rightLastSavedContent;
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
      if (this.isRightPage) {
        void this.commitRightPageIfDirty(true);
      } else {
        void this.commitCurrentIfDirty(true);
      }
    }, 500);
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  private resetBackgroundVisual(): void {
    if (this.backgroundAnim) {
      this.backgroundAnim.cancel();
      this.backgroundAnim = null;
    }
    this.options.backgroundEl?.removeClass("is-peek-animating");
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
    if (
      !this.backdropEl ||
      !this.veilEl ||
      !this.rootEl ||
      typeof this.rootEl.animate !== "function"
    ) {
      return;
    }

    if (this.options.skipOpenAnimation) {
      this.veilEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      });
      const bgEl = this.options.backgroundEl;
      if (
        !Platform.isMobile &&
        this.options.enableBackdropBlur !== false &&
        !this.prefersReducedMotion() &&
        bgEl &&
        typeof bgEl.animate === "function"
      ) {
        this.resetBackgroundVisual();
        bgEl.addClass("is-peek-animating");
        this.backgroundAnim = bgEl.animate(
          [
            { transform: "scale(0.985)", opacity: 0.4 },
            { transform: "scale(0.962)", opacity: 0.86 },
          ],
          {
            duration: 240,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          }
        );
      }
      return;
    }

    if (this.prefersReducedMotion()) {
      this.veilEl.animate([{ opacity: 0 }, { opacity: 1 }], {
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

    const visualEffectsEnabled = this.options.enableBackdropBlur !== false;
    if (!visualEffectsEnabled) {
      this.veilEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: "ease-out",
        fill: "both",
      });
      this.rootEl.animate(
        [
          { transform: "translate3d(0, 8px, 0) scale(0.96)", opacity: 0 },
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
        ],
        {
          duration: 200,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        }
      );
      return;
    }

    const targetRect = this.rootEl.getBoundingClientRect();
    const { dx, dy, startScale, hasOrigin } = this.computeFlipTransform(targetRect);
    const backdropEl = this.backdropEl;
    const veilEl = this.veilEl;
    const rootEl = this.rootEl;
    const headerEl = this.headerEl;
    const bodyEl = this.bodyEl;
    const bgEl = this.options.backgroundEl;

    this.cancelPendingOpenAnim();
    backdropEl.addClass("is-open-anim-pending");
    this.openAnimRaf = window.requestAnimationFrame(() => {
      this.openAnimRaf = null;
      if (this.isClosed || this.isClosing) return;
      backdropEl.removeClass("is-open-anim-pending");

      // 1. Background depth push-back (GPU composited scale + subtle dimming)
      if (bgEl && typeof bgEl.animate === "function") {
        this.resetBackgroundVisual();
        bgEl.addClass("is-peek-animating");
        this.backgroundAnim = bgEl.animate(
          [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(0.962)", opacity: 0.86 },
          ],
          {
            duration: 360,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          }
        );
      }

      // 2. Soft frosted backdrop veil
      veilEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      });

      // 3. Lively underdamped spring card launch
      if (hasOrigin) {
        const springSamples = sampleSpringProgress(24, 320, 24, 0.42);
        const keyframes: Keyframe[] = springSamples.map((p, idx) => {
          const progress = idx / (springSamples.length - 1);
          const curX = dx * (1 - p);
          const curY = dy * (1 - p);
          const curScale = startScale + (1 - startScale) * p;
          const opacity = Math.min(1, 0.3 + progress * 1.8);
          return {
            transform: `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`,
            opacity,
            offset: progress,
          };
        });
        rootEl.animate(keyframes, {
          duration: 420,
          easing: "linear",
          fill: "both",
        });
      } else {
        const springSamples = sampleSpringProgress(22, 320, 24, 0.4);
        const keyframes: Keyframe[] = springSamples.map((p, idx) => {
          const progress = idx / (springSamples.length - 1);
          const curY = 16 * (1 - p);
          const curScale = 0.91 + 0.09 * p;
          const opacity = Math.min(1, progress * 2.2);
          return {
            transform: `translate3d(0, ${curY.toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`,
            opacity,
            offset: progress,
          };
        });
        rootEl.animate(keyframes, {
          duration: 400,
          easing: "linear",
          fill: "both",
        });
      }

      // 4. Staggered progressive inner reveal
      const staggerEase = "cubic-bezier(0.22, 1, 0.36, 1)";
      if (headerEl && typeof headerEl.animate === "function") {
        headerEl.animate(
          [
            { opacity: 0, transform: "translate3d(0, 4px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: 200, delay: 35, easing: staggerEase, fill: "both" }
        );
      }
      if (bodyEl && typeof bodyEl.animate === "function") {
        bodyEl.animate(
          [
            { opacity: 0, transform: "translate3d(0, 6px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: 220, delay: 70, easing: staggerEase, fill: "both" }
        );
      }
    });
  }

  private cancelPendingOpenAnim(): void {
    if (this.openAnimRaf !== null) {
      window.cancelAnimationFrame(this.openAnimRaf);
      this.openAnimRaf = null;
    }
    this.backdropEl?.removeClass("is-open-anim-pending");
  }

  private async playCloseAnimation(): Promise<void> {
    this.cancelPendingOpenAnim();
    if (
      !this.backdropEl ||
      !this.veilEl ||
      !this.rootEl ||
      typeof this.rootEl.animate !== "function"
    ) {
      return;
    }

    const anims: Promise<unknown>[] = [];

    if (this.prefersReducedMotion()) {
      this.resetBackgroundVisual();
      const bgAnim = this.veilEl.animate([{ opacity: 1 }, { opacity: 0 }], {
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

    const visualEffectsEnabled = this.options.enableBackdropBlur !== false;
    if (!visualEffectsEnabled) {
      const bgAnim = this.veilEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 170,
        easing: "ease-out",
        fill: "forwards",
      });
      const cardAnim = this.rootEl.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          { transform: "translate3d(0, 0, 0) scale(0.97)", opacity: 0 },
        ],
        {
          duration: 170,
          easing: "ease-out",
          fill: "forwards",
        }
      );
      anims.push(bgAnim.finished, cardAnim.finished);
      await Promise.all(anims).catch(() => undefined);
      return;
    }

    const targetRect = this.rootEl.getBoundingClientRect();
    const { dx, dy, startScale, hasOrigin } = this.computeFlipTransform(targetRect);
    const dismissEase = "cubic-bezier(0.32, 0.72, 0, 1)";

    const bgEl = this.options.backgroundEl;
    if (bgEl && typeof bgEl.animate === "function") {
      if (this.backgroundAnim) {
        this.backgroundAnim.cancel();
        this.backgroundAnim = null;
      }
      bgEl.addClass("is-peek-animating");
      const closeBgAnim = bgEl.animate(
        [
          { transform: "scale(0.962)", opacity: 0.86 },
          { transform: "scale(1)", opacity: 1 },
        ],
        {
          duration: 260,
          easing: "cubic-bezier(0.18, 0.96, 0.28, 1)",
          fill: "forwards",
        }
      );
      this.backgroundAnim = closeBgAnim;
      anims.push(closeBgAnim.finished);
    }

    const bgAnim = this.veilEl.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 230,
      easing: "ease-out",
      fill: "forwards",
    });
    anims.push(bgAnim.finished);

    if (this.bodyEl && typeof this.bodyEl.animate === "function") {
      this.bodyEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 110,
        easing: "ease-in",
        fill: "forwards",
      });
    }

    const cardAnim = hasOrigin
      ? this.rootEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            {
              transform: `translate3d(${(dx * 0.72).toFixed(2)}px, ${(dy * 0.72).toFixed(2)}px, 0) scale(${Math.max(
                0.42,
                startScale
              ).toFixed(4)})`,
              opacity: 0,
            },
          ],
          {
            duration: 240,
            easing: dismissEase,
            fill: "forwards",
          }
        )
      : this.rootEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            { transform: "translate3d(0, 10px, 0) scale(0.94)", opacity: 0 },
          ],
          {
            duration: 220,
            easing: dismissEase,
            fill: "forwards",
          }
        );
    anims.push(cardAnim.finished);

    await Promise.all(anims).catch(() => undefined);
  }

  private updateFlipPageButton(): void {
    if (!this.flipPageBtn) return;
    const strings = t();
    const nextIcon = this.isRightPage ? "panel-right-close" : "panel-right-open";
    if (this.flipPageBtn.dataset.fycIcon !== nextIcon) {
      this.flipPageBtn.dataset.fycIcon = nextIcon;
      setIcon(this.flipPageBtn, nextIcon);
    }
    const hasRightContent = this.isRightPage
      ? computeContentMetrics(this.rightDraftContent).hasContent
      : Boolean(this.getEntry()?.rightPage?.hasContent);
    this.flipPageBtn.toggleClass("is-active", this.isRightPage);
    this.flipPageBtn.toggleClass("has-right-page", !this.isRightPage && hasRightContent);
    this.flipPageBtn.setAttr("aria-pressed", String(this.isRightPage));
    this.flipPageBtn.setAttr(
      "title",
      this.isRightPage ? strings.flipToLeftPageTitle : strings.flipToRightPageTitle
    );
  }

  private renderShell(): void {
    if (!this.rootEl) return;
    const strings = t();
    const locale = getActiveLocale();
    const root = this.rootEl;
    root.empty();
    this.yearCards.clear();

    const header = root.createDiv({ cls: "fyc-popover-header" });
    this.headerEl = header;
    const titleGroup = header.createDiv({ cls: "fyc-popover-title-group" });
    titleGroup.createSpan({
      cls: "fyc-popover-date",
      text: formatMonthDay(this.options.month, this.options.day),
      attr: { id: "fyc-popover-dialog-title" },
    });

    const openFileBtn = titleGroup.createEl("button", {
      cls: "fyc-icon-btn fyc-inline-open-note-btn",
      attr: { type: "button", title: strings.openHeadingTitle },
    });
    setIcon(openFileBtn, "file-symlink");
    openFileBtn.addEventListener("click", () => {
      if (this.isClosing) return;
      this.clearDebounce();
      if (this.isRightPage && this.rightEditor) {
        this.rightDraftContent = this.rightEditor.getValue();
      } else if (this.editor) {
        this.draftContent = this.editor.getValue();
      }
      void (async () => {
        if (this.isRightPage) {
          await this.commitRightPageIfDirty(true);
        } else if (this.activeYear !== null) {
          await this.commitCurrentIfDirty(true);
        }
        const targetYear = this.isRightPage ? undefined : (this.activeYear ?? this.lastActiveYear);
        const shouldRefresh = this.hadAnySave;
        this.destroy();
        if (shouldRefresh) {
          this.index.triggerRefresh();
        }
        await this.index.openDayNote(this.options.month, this.options.day, targetYear);
      })();
    });

    this.progressEl = titleGroup.createSpan({ cls: "fyc-popover-progress" });

    const actions = header.createDiv({ cls: "fyc-popover-header-actions" });

    const flipBtn = actions.createEl("button", {
      cls: "fyc-icon-btn fyc-flip-page-btn",
      attr: { type: "button", title: strings.flipToRightPageTitle, "aria-pressed": "false" },
    });
    flipBtn.addEventListener("click", () => {
      void this.toggleRightPage();
    });
    this.flipPageBtn = flipBtn;
    this.updateFlipPageButton();

    if (this.options.onExpandToFocus && !Platform.isMobile) {
      const expandBtn = actions.createEl("button", {
        cls: "fyc-icon-btn",
        attr: { type: "button", title: strings.expandToFocusTitle },
      });
      setIcon(expandBtn, "maximize-2");
      expandBtn.addEventListener("click", () => {
        void this.commitAndExpandToFocus();
      });
    }

    if (Platform.isMobile) {
      const closeBtn = actions.createEl("button", {
        cls: "fyc-icon-btn",
        attr: { type: "button", title: strings.closeTitle },
      });
      setIcon(closeBtn, "x");
      closeBtn.addEventListener("click", () => {
        void this.commitAndClose();
      });
    }

    const body = root.createDiv({ cls: "fyc-popover-body fyc-popover-accordion" });
    this.bodyEl = body;
    if (Platform.isMobile) {
      body.addEventListener("touchmove", this.handleMobileTouchMove, { passive: true });
    }
    const accordionList = body.createDiv({ cls: "fyc-popover-accordion-list" });
    this.accordionEl = accordionList;
    this.rightPageEl = body.createDiv({ cls: "fyc-popover-right-page is-hidden" });

    const entry = this.getEntry();
    for (const year of this.options.configuredYears) {
      const slot = getYearSlotIndex(year, this.options.configuredYears);
      const relation = getYearRelationBadge(year, this.options.focusYear);
      const section = entry?.sections.get(year);
      const weekday =
        section?.weekdayLabel ||
        getLocalizedWeekday(year, this.options.month, this.options.day, locale);

      const cardEl = accordionList.createDiv({
        cls: [
          "fyc-year-card",
          "fyc-popover-card",
          `fyc-year-slot-${slot}`,
          year === this.options.focusYear ? "is-focus-year" : "",
        ]
          .filter(Boolean)
          .join(" "),
      });

      const cardHeader = cardEl.createDiv({ cls: "fyc-year-card-header" });
      const cardTitleGroup = cardHeader.createDiv({ cls: "fyc-year-card-title-group" });
      cardTitleGroup.createSpan({
        cls: "fyc-year-card-year",
        text: String(year),
      });
      cardTitleGroup.createSpan({ cls: "fyc-year-card-weekday", text: weekday });
      if (relation) {
        cardTitleGroup.createSpan({
          cls: `fyc-badge ${year === this.options.focusYear ? "is-accent" : ""}`,
          text: relation,
        });
      }

      const cardActions = cardHeader.createDiv({ cls: "fyc-year-card-actions" });
      const countEl = cardActions.createSpan({ cls: "fyc-char-count" });
      const cardBodyEl = cardEl.createDiv({ cls: "fyc-year-card-body" });
      cardEl.createDiv({
        cls: "fyc-year-card-accent",
        attr: { "aria-hidden": "true" },
      });

      cardEl.addEventListener("click", (evt) => {
        evt.stopPropagation();
        if (this.isRightPage || year === this.activeYear || this.isClosing || this.isClosed) return;
        void this.switchToYear(year, "end");
      });

      this.yearCards.set(year, {
        year,
        cardEl,
        countEl,
        bodyEl: cardBodyEl,
        heightAnim: null,
      });
    }

    root.addEventListener("click", (evt) => {
      if (this.isRightPage || this.activeYear === null || this.isClosing || this.isClosed) return;
      const target = evt.target as HTMLElement | null;
      if (!target || !target.isConnected) return;
      if (target.closest(".fyc-year-card, button, a")) return;
      const isCollapseZone =
        target === root ||
        target === body ||
        target === accordionList ||
        Boolean(target.closest(".fyc-popover-header"));
      if (!isCollapseZone) return;
      const sel = window.getSelection();
      if (sel && sel.type === "Range" && sel.toString().length > 0) return;
      void this.collapseActiveCard();
    });
  }

  private clearMobileScrollTimers(): void {
    for (const timerId of this.mobileScrollTimers) {
      window.clearTimeout(timerId);
    }
    this.mobileScrollTimers = [];
  }

  private alignCardAboveMobileKeyboard(
    year: number,
    behavior: ScrollBehavior = "smooth"
  ): void {
    if (this.isClosed || this.isClosing || !Platform.isMobile || this.isRightPage) return;
    if (this.activeYear !== year || !this.bodyEl) return;
    const nodes = this.yearCards.get(year);
    if (!nodes) return;
    alignElementAboveMobileKeyboard(this.bodyEl, nodes.cardEl, {
      behavior,
      reducedMotion: this.prefersReducedMotion(),
    });
  }

  private scheduleMobileCardAlign(year: number): void {
    if (this.isClosed || this.isClosing || !Platform.isMobile) return;
    this.clearMobileScrollTimers();
    this.mobileAlignWindowUntil = Date.now() + 1000;
    window.requestAnimationFrame(() => this.alignCardAboveMobileKeyboard(year, "smooth"));
    for (const delayMs of [180, 340, 540]) {
      const timerId = window.setTimeout(() => {
        this.alignCardAboveMobileKeyboard(year, "smooth");
      }, delayMs);
      this.mobileScrollTimers.push(timerId);
    }
  }

  private handleMobileViewportResize = (): void => {
    if (this.isClosed || this.isClosing || !Platform.isMobile || this.isRightPage) return;
    const currentHeight = window.visualViewport?.height ?? window.innerHeight;
    if (
      this.activeYear !== null &&
      (Date.now() < this.mobileAlignWindowUntil || currentHeight < this.lastMobileViewportHeight - 60)
    ) {
      this.alignCardAboveMobileKeyboard(this.activeYear, "smooth");
    }
    this.lastMobileViewportHeight = currentHeight;
  };

  private handleMobileTouchMove = (): void => {
    this.clearMobileScrollTimers();
    this.mobileAlignWindowUntil = 0;
  };

  private syncListEditingState(): void {
    const isEditingCard = this.activeYear !== null && !this.isRightPage;
    this.accordionEl?.toggleClass("has-editing-card", isEditingCard);
    if (Platform.isMobile) {
      this.bodyEl?.toggleClass("is-mobile-editing", isEditingCard);
    }
  }

  private stopCardHeightAnimation(year: number): void {
    const nodes = this.yearCards.get(year);
    if (!nodes) return;
    stopCardHeightAnimEntry(nodes);
  }

  private snapshotAllCardHeights(): Map<number, number> {
    const heights = new Map<number, number>();
    for (const [cardYear, nodes] of this.yearCards.entries()) {
      heights.set(cardYear, nodes.cardEl.getBoundingClientRect().height);
    }
    for (const cardYear of this.yearCards.keys()) {
      this.stopCardHeightAnimation(cardYear);
    }
    return heights;
  }

  private animateAllCardHeights(
    beforeHeights: Map<number, number>,
    durationMs: number,
    options?: {
      alignToNextFrame?: boolean;
      revealEl?: Element | null;
      revealFromOpacity?: number;
      revealTranslateY?: number;
    }
  ): Promise<void> {
    return animateCardHeightTransitions(this.yearCards.entries(), beforeHeights, {
      durationMs,
      reducedMotion: this.prefersReducedMotion(),
      alignToNextFrame: options?.alignToNextFrame,
      revealEl: options?.revealEl,
      revealFromOpacity: options?.revealFromOpacity,
      revealTranslateY: options?.revealTranslateY,
    });
  }

  private applyCardHeatClasses(cardEl: HTMLElement, level: number, hasContent: boolean): void {
    for (let i = 0; i <= 4; i++) {
      cardEl.removeClass(`fyc-level-${i}`);
    }
    cardEl.addClass(`fyc-level-${level}`);
    cardEl.toggleClass("has-content", hasContent);
    cardEl.toggleClass("is-empty", !hasContent);
  }

  private updateProgress(): void {
    if (!this.progressEl) return;
    const strings = t();
    if (this.isRightPage) {
      this.progressEl.setText(strings.rightPageBadge);
      return;
    }
    const entry = this.getEntry();
    const draftChars = computeContentMetrics(this.draftContent).charCount;
    const filledCount = this.options.configuredYears.filter((y) =>
      this.activeYear !== null && y === this.activeYear
        ? draftChars > 0
        : Boolean(entry?.sections.get(y)?.hasContent)
    ).length;
    this.progressEl.setText(
      strings.yearsFilledProgress(filledCount, this.options.configuredYears.length)
    );
  }

  private updateActiveCardIndicators(stateLabel?: string): void {
    if (this.activeYear === null) return;
    const nodes = this.yearCards.get(this.activeYear);
    if (!nodes) return;
    const strings = t();
    const showCount = this.options.showCardCharCount !== false;
    const { charCount } = computeContentMetrics(this.draftContent);
    const hasContent = charCount > 0;
    const level = getCharCountLevel(charCount, this.options.heatmapThresholds);
    this.applyCardHeatClasses(nodes.cardEl, level, hasContent);
    if (!showCount) {
      nodes.countEl.setText("");
    } else if (stateLabel) {
      nodes.countEl.setText(strings.charCountWithState(charCount, stateLabel));
    } else {
      nodes.countEl.setText(hasContent ? strings.charCount(charCount) : "");
    }
    this.updateProgress();
  }

  private renderCollapsedCard(year: number): void {
    const nodes = this.yearCards.get(year);
    if (!nodes) return;
    const strings = t();
    const showCount = this.options.showCardCharCount !== false;
    const entry = this.getEntry();
    const section = entry?.sections.get(year);
    const hasContent = Boolean(section?.hasContent);
    const level = getSectionHeatLevel(entry, year, this.options.heatmapThresholds);

    nodes.cardEl.removeClass("is-editing");
    nodes.bodyEl.empty();
    this.applyCardHeatClasses(nodes.cardEl, level, hasContent);
    nodes.countEl.setText(
      showCount && hasContent && section ? strings.charCount(section.charCount) : ""
    );

    if (hasContent && section) {
      const summary = stripMarkdownForPreview(section.content, strings.imagePlaceholder);
      nodes.bodyEl.createDiv({
        cls: "fyc-popover-card-summary",
        text: summary || section.content.replace(/\n+/g, " ").trim(),
      });
    } else {
      nodes.bodyEl.createDiv({
        cls: "fyc-card-placeholder",
        text: strings.cardPlaceholder(year),
      });
    }
  }

  private mountActiveCard(
    year: number,
    focusPos: "start" | "end"
  ): void {
    const nodes = this.yearCards.get(year);
    if (!nodes) return;
    const strings = t();
    const locale = getActiveLocale();
    const entry = this.getEntry();
    const section = entry?.sections.get(year);

    this.disposeBodyEditor();
    this.lastSavedContent = section?.content ?? "";
    this.draftContent = this.lastSavedContent;

    nodes.cardEl.addClass("is-editing");
    nodes.bodyEl.empty();
    this.updateActiveCardIndicators();

    const entryAf = entry?.filePath ? this.app.vault.getAbstractFileByPath(entry.filePath) : null;
    const entryFile = entryAf instanceof TFile ? entryAf : null;

    const embeddedEditor = new EmbeddedSectionEditor({
      app: this.app,
      containerEl: nodes.bodyEl,
      file: entryFile,
      value: this.draftContent,
      placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-peek" : "desktop"),
      sourceMode: this.sourceMode,
      minHeightPx: 116,
      onChange: (value, composing) => {
        this.draftContent = value;
        if (!composing) {
          this.updateActiveCardIndicators(strings.stateEditing);
          this.scheduleAutoSave();
        }
      },
      onCompositionEnd: (value) => {
        this.draftContent = value;
        this.updateActiveCardIndicators(strings.stateEditing);
        this.scheduleAutoSave();
      },
      onFocus: () => {
        if (Platform.isMobile && this.activeYear === year) {
          this.scheduleMobileCardAlign(year);
        }
      },
      onSubmitOrEscape: () => {
        void this.commitAndClose();
      },
    });
    this.editor = embeddedEditor;

    if (Platform.isMobile) {
      embeddedEditor.focus(focusPos);
      this.scheduleMobileCardAlign(year);
    } else {
      window.requestAnimationFrame(() => {
        if (!this.isClosed && !this.isClosing && this.editor === embeddedEditor) {
          embeddedEditor.focus(focusPos);
        }
      });
    }
  }

  private mountInitialCards(): void {
    if (this.options.initialRightPage && this.accordionEl && this.rightPageEl) {
      for (const year of this.options.configuredYears) {
        this.renderCollapsedCard(year);
      }
      this.syncListEditingState();
      this.accordionEl.addClass("is-hidden");
      this.isRightPage = true;
      const targetRightHeight = Math.max(260, (this.options.cardHeight ?? 560) - 90);
      this.mountRightPageEditor(targetRightHeight, false);
      this.updateProgress();
      this.updateFlipPageButton();
      return;
    }

    for (const year of this.options.configuredYears) {
      if (year === this.activeYear) {
        this.mountActiveCard(year, "end");
      } else {
        this.renderCollapsedCard(year);
      }
    }
    this.syncListEditingState();
    this.updateProgress();
    if (this.options.configuredYears.length > 5 && this.activeYear !== null) {
      const scrollYear = this.activeYear;
      window.requestAnimationFrame(() => {
        if (!this.isClosed && !this.isClosing) {
          this.yearCards.get(scrollYear)?.cardEl.scrollIntoView({ block: "nearest" });
        }
      });
    }
  }

  private async collapseActiveCard(options?: {
    durationMs?: number;
    awaitAnimation?: boolean;
    keepToken?: boolean;
  }): Promise<void> {
    if (this.activeYear === null || this.isClosing || this.isClosed) return;
    const token = options?.keepToken ? this.switchToken : ++this.switchToken;
    this.clearDebounce();
    this.clearMobileScrollTimers();
    this.mobileAlignWindowUntil = 0;

    const prevYear = this.activeYear;
    await this.commitCurrentIfDirty(true);
    if (this.isClosed || this.isClosing || token !== this.switchToken) return;

    const beforeHeights = this.snapshotAllCardHeights();
    const prevNodes = this.yearCards.get(prevYear);

    this.disposeBodyEditor();
    this.activeYear = null;
    this.syncListEditingState();
    this.draftContent = "";
    this.lastSavedContent = "";

    if (prevNodes) {
      this.renderCollapsedCard(prevYear);
    }
    this.updateProgress();

    const durationMs = options?.durationMs ?? 190;
    const animDone = this.animateAllCardHeights(beforeHeights, durationMs, {
      alignToNextFrame: false,
      revealEl: prevNodes?.bodyEl.firstElementChild,
      revealFromOpacity: 0.45,
    });
    if (options?.awaitAnimation) {
      await animDone;
    }
  }

  private async switchToYear(
    targetYear: number,
    focusPos: "start" | "end" = "end"
  ): Promise<void> {
    if (targetYear === this.activeYear || this.isClosing || this.isClosed) return;
    const token = ++this.switchToken;
    this.clearDebounce();

    const prevYear = this.activeYear;
    if (prevYear !== null) {
      await this.commitCurrentIfDirty(true);
      if (this.isClosed || this.isClosing || token !== this.switchToken) return;
    }

    const prevNodes = prevYear !== null ? this.yearCards.get(prevYear) : undefined;
    const nextNodes = this.yearCards.get(targetYear);
    if (!nextNodes) return;

    const beforeHeights = this.snapshotAllCardHeights();

    this.disposeBodyEditor();
    this.activeYear = targetYear;
    this.lastActiveYear = targetYear;
    this.syncListEditingState();

    if (prevYear !== null && prevNodes) {
      this.renderCollapsedCard(prevYear);
    }
    this.mountActiveCard(targetYear, focusPos);
    this.updateProgress();

    void this.animateAllCardHeights(beforeHeights, 220, {
      alignToNextFrame: true,
      revealEl: nextNodes.bodyEl.firstElementChild,
      revealFromOpacity: 0.4,
      revealTranslateY: 3,
    });

    if (!Platform.isMobile && !this.rootEl?.hasClass("is-matched-folio-size")) {
      nextNodes.cardEl.scrollIntoView({
        block: "nearest",
        behavior: "auto",
      });
    }
  }

  private disposeBodyEditor(): void {
    if (this.editor) {
      this.editor.destroy();
      this.editor = null;
    }
  }

  private mountRightPageEditor(targetRightHeight: number, autoFocus: boolean): void {
    if (!this.rightPageEl) return;
    const strings = t();
    const entry = this.getEntry();
    this.rightLastSavedContent = entry?.rightPage?.content ?? "";
    this.rightDraftContent = this.rightLastSavedContent;

    this.rightPageEl.removeClass("is-hidden");
    this.rightPageEl.empty();
    this.rightPageEl.setCssProps({
      "--fyc-right-page-min-height": `${targetRightHeight}px`,
    });

    const entryAf = entry?.filePath ? this.app.vault.getAbstractFileByPath(entry.filePath) : null;
    const entryFile = entryAf instanceof TFile ? entryAf : null;

    const rightEd = new EmbeddedSectionEditor({
      app: this.app,
      containerEl: this.rightPageEl,
      file: entryFile,
      value: this.rightDraftContent,
      placeholder: strings.rightPagePlaceholder,
      sourceMode: this.sourceMode,
      minHeightPx: Math.max(240, targetRightHeight - 8),
      onChange: (value, composing) => {
        this.rightDraftContent = value;
        this.updateFlipPageButton();
        if (!composing) {
          this.scheduleAutoSave();
        }
      },
      onCompositionEnd: (value) => {
        this.rightDraftContent = value;
        this.updateFlipPageButton();
        this.scheduleAutoSave();
      },
      onSubmitOrEscape: () => {
        void this.commitAndClose();
      },
    });
    this.rightEditor = rightEd;

    if (!autoFocus) return;
    if (Platform.isMobile) {
      rightEd.focus(true);
    } else {
      window.requestAnimationFrame(() => {
        if (!this.isClosed && !this.isClosing && this.rightEditor === rightEd) {
          rightEd.focus(true);
        }
      });
    }
  }

  private disposeRightEditor(): void {
    if (this.rightEditor) {
      this.rightEditor.destroy();
      this.rightEditor = null;
    }
  }

  private async toggleRightPage(): Promise<void> {
    if (
      this.isClosing ||
      this.isClosed ||
      this.isFlippingPage ||
      !this.accordionEl ||
      !this.rightPageEl
    ) {
      return;
    }
    this.isFlippingPage = true;
    try {
      const token = ++this.switchToken;
      this.clearDebounce();

      if (!this.isRightPage) {
        if (this.activeYear !== null) {
          await this.collapseActiveCard({
            durationMs: 170,
            awaitAnimation: true,
            keepToken: true,
          });
          if (this.isClosed || this.isClosing || token !== this.switchToken) return;
        }

        const accordionEl = this.accordionEl;
        for (const year of this.yearCards.keys()) {
          this.stopCardHeightAnimation(year);
        }

        const leftHeight = Math.round(accordionEl.getBoundingClientRect().height);
        const targetRightHeight = Math.max(260, leftHeight);

        await playPageTurnOut(accordionEl, "to-right", () => {
          accordionEl.addClass("is-hidden");
        });
        if (this.isClosed || this.isClosing || token !== this.switchToken) return;

        this.isRightPage = true;
        this.mountRightPageEditor(targetRightHeight, true);

        this.updateProgress();
        this.updateFlipPageButton();

        playPageTurnIn(this.rightPageEl, "to-right");
        return;
      }

      await this.commitRightPageIfDirty(true);
      if (this.isClosed || this.isClosing || token !== this.switchToken) return;

      const rightPageEl = this.rightPageEl;
      await playPageTurnOut(rightPageEl, "to-left", () => {
        this.disposeRightEditor();
        rightPageEl.empty();
        rightPageEl.addClass("is-hidden");
      });
      if (this.isClosed || this.isClosing || token !== this.switchToken) return;

      this.isRightPage = false;
      this.accordionEl.removeClass("is-hidden");
      this.syncListEditingState();

      for (const year of this.options.configuredYears) {
        if (year !== this.activeYear) {
          this.renderCollapsedCard(year);
        }
      }
      if (this.activeYear !== null) {
        this.mountActiveCard(this.activeYear, "end");
      }
      this.updateProgress();
      this.updateFlipPageButton();

      playPageTurnIn(this.accordionEl, "to-left");
    } finally {
      this.isFlippingPage = false;
    }
  }

  private async commitCurrentIfDirty(silent = true): Promise<void> {
    if (this.activeSavePromise) {
      await this.activeSavePromise;
    }
    if (this.activeYear === null) return;
    if (this.editor && !this.isClosing) {
      this.draftContent = this.editor.getValue();
    }
    if (!this.isDirty()) return;

    const strings = t();
    const snapshot = this.draftContent;
    const targetYear = this.activeYear;
    this.updateActiveCardIndicators(strings.stateSaving);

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
          this.updateActiveCardIndicators(
            this.draftContent === snapshot ? strings.stateAutoSaved : strings.stateEditing
          );
        }
      })
      .catch((err) => {
        console.error("Failed to save five-year diary section:", err);
        new Notice(strings.noticePopoverSaveFailed);
        if (!this.isClosed && !this.isClosing) {
          this.updateActiveCardIndicators(strings.stateSaveFailed);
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

  private async commitRightPageIfDirty(silent = true): Promise<void> {
    if (this.activeSavePromise) {
      await this.activeSavePromise;
    }
    if (this.rightEditor && !this.isClosing) {
      this.rightDraftContent = this.rightEditor.getValue();
    }
    if (!this.isRightDirty()) return;

    const strings = t();
    const snapshot = this.rightDraftContent;

    const saveTask = this.index
      .saveRightPageContent(this.options.month, this.options.day, snapshot, { silent })
      .then(() => {
        this.rightLastSavedContent = snapshot;
        const latestEntry = this.getEntry();
        if (latestEntry?.filePath && this.rightEditor) {
          const af = this.app.vault.getAbstractFileByPath(latestEntry.filePath);
          if (af instanceof TFile) {
            this.rightEditor.setFile(af);
          }
        }
        this.options.onSaved?.();
        if (!this.isClosed && !this.isClosing) {
          this.updateFlipPageButton();
        }
      })
      .catch((err) => {
        console.error("Failed to save five-year diary right page:", err);
        new Notice(strings.noticePopoverSaveFailed);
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
    if (this.isRightPage && this.rightEditor) {
      this.rightDraftContent = this.rightEditor.getValue();
    } else if (this.editor) {
      this.draftContent = this.editor.getValue();
    }

    const commitPromise = this.isRightPage
      ? this.commitRightPageIfDirty(true)
      : this.commitCurrentIfDirty(true);
    await Promise.all([commitPromise, this.playCloseAnimation()]);

    const shouldRefresh = this.hadAnySave;
    this.destroy();
    if (shouldRefresh) {
      this.index.triggerRefresh();
    }
    this.options.onClosed?.();
  }

  async commitAndExpandToFocus(): Promise<void> {
    if (this.isClosed || this.isClosing || !this.options.onExpandToFocus) return;
    this.isClosing = true;
    this.clearDebounce();
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    window.removeEventListener("keydown", this.handleWindowKeyDown, true);
    activeDocument.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
    if (this.isRightPage && this.rightEditor) {
      this.rightDraftContent = this.rightEditor.getValue();
    } else if (this.editor) {
      this.draftContent = this.editor.getValue();
    }

    const commitPromise = this.isRightPage
      ? this.commitRightPageIfDirty(true)
      : this.commitCurrentIfDirty(true);
    await commitPromise;

    const rect = this.rootEl?.getBoundingClientRect();
    const peekRect: OriginRect = rect
      ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      : { left: 0, top: 0, width: 0, height: 0 };

    const targetYear = this.isRightPage ? null : this.activeYear;
    const fallbackYear = this.lastActiveYear;
    const openSpread = this.isRightPage;
    const onExpand = this.options.onExpandToFocus;

    this.rootEl?.remove();
    this.rootEl = null;

    const exitingBackdrop = this.backdropEl;
    this.backdropEl = null;
    if (exitingBackdrop) {
      exitingBackdrop.addClass("is-exiting");
      exitingBackdrop.addClass("is-no-blur");
      if (!this.prefersReducedMotion() && typeof exitingBackdrop.animate === "function") {
        const fadeAnim = exitingBackdrop.animate([{ opacity: 0.45 }, { opacity: 0 }], {
          duration: 140,
          easing: "ease-out",
          fill: "forwards",
        });
        const removeBackdrop = () => exitingBackdrop.remove();
        fadeAnim.onfinish = removeBackdrop;
        fadeAnim.oncancel = removeBackdrop;
      } else {
        exitingBackdrop.remove();
      }
    }

    this.destroy();
    this.options.onClosed?.();
    onExpand({
      month: this.options.month,
      day: this.options.day,
      year: targetYear,
      fallbackYear,
      openSpread,
      originRect: peekRect,
    });
  }

  destroy(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.cancelPendingOpenAnim();
    this.clearDebounce();
    this.clearMobileScrollTimers();
    this.mobileAlignWindowUntil = 0;
    if (this.outsideTimer !== null) {
      window.clearTimeout(this.outsideTimer);
      this.outsideTimer = null;
    }
    window.removeEventListener("keydown", this.handleWindowKeyDown, true);
    activeDocument.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
    if (Platform.isMobile) {
      window.removeEventListener("resize", this.handleMobileViewportResize);
      window.visualViewport?.removeEventListener("resize", this.handleMobileViewportResize);
      this.bodyEl?.removeEventListener("touchmove", this.handleMobileTouchMove);
    }
    for (const year of this.yearCards.keys()) {
      this.stopCardHeightAnimation(year);
    }
    this.yearCards.clear();
    this.disposeBodyEditor();
    this.disposeRightEditor();
    this.resetBackgroundVisual();
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
      this.veilEl = null;
      this.rootEl = null;
    } else if (this.rootEl) {
      this.rootEl.remove();
      this.veilEl = null;
      this.rootEl = null;
    } else {
      this.veilEl = null;
    }
  }
}
