import { Component, ItemView, Platform, WorkspaceLeaf, setIcon } from "obsidian";
import {
  formatMonthDay,
  formatMonthLabel,
  formatYearLabel,
  t,
} from "../i18n";
import type FiveYearCalendarPlugin from "../main";
import {
  clampDayToMonth,
  getIsoWeekInfo,
  getToday,
  shiftDate,
  shiftMonth,
} from "../parser/dateUtils";
import { MAX_YEAR_SLOTS, applyYearColorCssVars } from "../palette";
import {
  CalendarDate,
  EffectiveLayout,
  LargeCellDensity,
  LayoutMode,
  OriginRect,
  YearFilter,
} from "../types";
import { CellEditorPopover } from "./components/CellEditorPopover";
import { renderCompactMonthGrid } from "./components/CompactMonthGrid";
import { FocusWritingController, renderFocusWritingPanel } from "./components/FocusWritingPanel";
import { InitDaysModal } from "./components/InitDaysModal";
import { renderLargeMonthGrid } from "./components/LargeMonthGrid";
import { renderYearCardsPanel } from "./components/YearCardsPanel";
import { bindDoubleTap, getYearSlotIndex } from "./components/yearVisuals";

export const VIEW_TYPE_FIVE_YEAR_FOLIO = "five-year-folio-view";

const BREAKPOINT_SPLIT = 560;
const BREAKPOINT_LARGE = 960;

export class FiveYearCalendarView extends ItemView {
  private plugin: FiveYearCalendarPlugin;
  private unsubscribeIndex: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private resizeRaf: number | null = null;
  private renderComponent: Component | null = null;
  private activePopover: CellEditorPopover | null = null;
  private activeFocusPanel: FocusWritingController | null = null;
  private activeYearMenuEl: HTMLElement | null = null;
  private closeYearMenu: (() => void) | null = null;

  private containerWidth = 800;
  private pendingResizeRender = false;
  private scrollWorkspaceTopAfterRender = false;
  private onboardingDismissed = false;
  private focusWritingMode = false;
  private focusSpreadOpen = false;
  private focusInitialEditingYearNextRender: number | null = null;
  private focusRightPageNextRender = false;
  private focusExpandOriginRectNextRender: OriginRect | null = null;
  private focusExpandFromRightPageNextRender = false;
  private focusReturnSource: {
    originRect: OriginRect;
    peekCellRect?: OriginRect;
    startedFromRightPage?: boolean;
  } | null = null;
  private isExitingFocusMode = false;
  private selectedDate: CalendarDate;
  private viewYear: number;
  private viewMonth: number;
  private focusYear: number;
  private layoutMode: LayoutMode;
  private yearFilter: YearFilter;
  private largeDensity: LargeCellDensity;

  constructor(leaf: WorkspaceLeaf, plugin: FiveYearCalendarPlugin) {
    super(leaf);
    this.plugin = plugin;

    const today = getToday();
    const configuredYears = this.plugin.index.getConfiguredYears();
    this.focusYear = configuredYears.includes(today.year)
      ? today.year
      : configuredYears[0] ?? today.year;
    this.selectedDate = {
      year: this.focusYear,
      month: today.month,
      day: clampDayToMonth(this.focusYear, today.month, today.day),
    };
    this.viewYear = this.focusYear;
    this.viewMonth = today.month;

    this.layoutMode = this.plugin.settings.layoutMode;
    this.yearFilter = this.plugin.settings.yearFilter;
    this.largeDensity = this.plugin.settings.largeCellDensity;
  }

  getViewType(): string {
    return VIEW_TYPE_FIVE_YEAR_FOLIO;
  }

  getDisplayText(): string {
    return t().appName;
  }

  getIcon(): string {
    return "book-open-text";
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("fyc-root");

    this.containerWidth = this.contentEl.clientWidth || (Platform.isPhone ? 390 : 800);

    this.unsubscribeIndex = this.plugin.index.subscribe(() => {
      this.render();
    });

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.round(entry.contentRect.width);
      if (nextWidth <= 0) return;
      if (this.focusWritingMode) {
        this.containerWidth = nextWidth;
        this.activeFocusPanel?.setContainerWidth(nextWidth);
        return;
      }
      const prevLayout = this.getEffectiveLayoutForWidth(this.containerWidth);
      const nextLayout = this.getEffectiveLayoutForWidth(nextWidth);
      this.containerWidth = nextWidth;
      if (prevLayout !== nextLayout) {
        const active = activeDocument.activeElement;
        const isEditingInside =
          active !== null &&
          this.contentEl.contains(active) &&
          (active.instanceOf(HTMLTextAreaElement) ||
            (active.instanceOf(HTMLElement) && active.isContentEditable) ||
            Boolean(active.closest(".cm-editor, .fyc-embedded-editor")));
        if (isEditingInside) {
          this.pendingResizeRender = true;
          return;
        }
        if (this.resizeRaf !== null) {
          window.cancelAnimationFrame(this.resizeRaf);
        }
        this.resizeRaf = window.requestAnimationFrame(() => {
          this.resizeRaf = null;
          this.closePopover();
          this.render();
        });
      }
    });
    this.resizeObserver.observe(this.contentEl);
    this.registerDomEvent(window, "keydown", (evt) => this.handleKeyDown(evt));

    this.render();
  }

  async onClose(): Promise<void> {
    this.closeYearMenuIfOpen();
    this.closePopover();
    await this.flushFocusPanel();
    if (this.resizeRaf !== null) {
      window.cancelAnimationFrame(this.resizeRaf);
      this.resizeRaf = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.unsubscribeIndex) {
      this.unsubscribeIndex();
      this.unsubscribeIndex = null;
    }
    if (this.renderComponent) {
      this.renderComponent.unload();
      this.renderComponent = null;
    }
    this.contentEl.empty();
  }

  syncSettingsFromPlugin(): void {
    const configuredYears = this.plugin.index.getConfiguredYears();
    if (!configuredYears.includes(this.focusYear)) {
      this.focusYear = configuredYears[0] ?? this.focusYear;
    }
    this.layoutMode = this.plugin.settings.layoutMode;
    this.yearFilter = this.plugin.settings.yearFilter;
    this.largeDensity = this.plugin.settings.largeCellDensity;
    this.closePopover();
    this.render();
  }

  private async flushFocusPanel(): Promise<void> {
    if (this.activeFocusPanel) {
      const panel = this.activeFocusPanel;
      this.activeFocusPanel = null;
      await panel.flushAndDestroy();
    }
  }

  private isWideFocusViewport(): boolean {
    if (Platform.isMobile) return false;
    const liveWidth = this.contentEl.clientWidth || this.containerWidth;
    return liveWidth >= 820;
  }

  private clearFocusHandoffState(): void {
    this.focusInitialEditingYearNextRender = null;
    this.focusRightPageNextRender = false;
    this.focusExpandOriginRectNextRender = null;
    this.focusExpandFromRightPageNextRender = false;
  }

  async setFocusWritingMode(enabled: boolean): Promise<void> {
    if (this.focusWritingMode === enabled) return;
    if (enabled) {
      await this.flushFocusPanel();
      this.closePopover();
      this.clearFocusHandoffState();
      this.focusReturnSource = null;
      const liveWidth = this.contentEl.clientWidth;
      if (liveWidth > 0) {
        this.containerWidth = liveWidth;
      }
      this.focusWritingMode = true;
      this.focusSpreadOpen = this.isWideFocusViewport();
      this.render();
      return;
    }

    if (this.isExitingFocusMode) return;
    this.isExitingFocusMode = true;
    const panel = this.activeFocusPanel;
    const focusState = panel?.getState();
    const returnSource = this.focusReturnSource;
    const exitTargetRect = returnSource
      ? this.computeDesktopFolioPageRect() ?? returnSource.originRect
      : null;
    const returnToRightPage = Boolean(
      returnSource &&
        focusState?.isSpreadOpen &&
        (returnSource.startedFromRightPage || focusState.isNarrow)
    );

    try {
      const savePromise = panel ? panel.flushSaves() : Promise.resolve();
      await Promise.all([
        savePromise,
        panel?.playExitAnimation(exitTargetRect, returnToRightPage),
      ]);
      if (this.activeFocusPanel === panel) {
        this.activeFocusPanel = null;
        panel?.destroyWithoutAwait();
      }
      this.closePopover();
      this.clearFocusHandoffState();
      this.focusReturnSource = null;
      this.focusWritingMode = false;
      this.focusSpreadOpen = false;
    } finally {
      this.isExitingFocusMode = false;
    }

    this.render();

    if (returnSource && this.getEffectiveLayoutForWidth(this.containerWidth) === "large") {
      const selectedCell = this.contentEl.querySelector(".fyc-large-cell.is-selected");
      const rawCellRect =
        selectedCell && selectedCell.instanceOf(HTMLElement)
          ? selectedCell.getBoundingClientRect()
          : null;
      const cellRect: OriginRect =
        rawCellRect && rawCellRect.width > 0 && rawCellRect.height > 0
          ? {
              left: rawCellRect.left,
              top: rawCellRect.top,
              width: rawCellRect.width,
              height: rawCellRect.height,
            }
          : returnSource.peekCellRect ?? returnSource.originRect;
      const restoreYear = focusState?.activeYear ?? focusState?.lastActiveYear ?? this.focusYear;
      this.openPopover(cellRect, this.selectedDate.month, this.selectedDate.day, restoreYear, {
        skipOpenAnimation: true,
        initialCollapsed: focusState ? focusState.activeYear === null : false,
        initialRightPage: returnToRightPage,
      });
    }
  }

  async toggleFocusWritingMode(): Promise<boolean> {
    const next = !this.focusWritingMode;
    await this.setFocusWritingMode(next);
    return next;
  }

  async openTodayInFocusMode(): Promise<void> {
    if (Platform.isMobile) return;
    await this.flushFocusPanel();
    this.closePopover();
    this.clearFocusHandoffState();
    this.focusReturnSource = null;

    const today = getToday();
    const configuredYears = this.plugin.index.getConfiguredYears();
    this.focusYear = configuredYears.includes(today.year)
      ? today.year
      : configuredYears[0] ?? today.year;
    this.selectedDate = {
      year: this.focusYear,
      month: today.month,
      day: clampDayToMonth(this.focusYear, today.month, today.day),
    };
    this.viewYear = this.focusYear;
    this.viewMonth = today.month;

    const liveWidth = this.contentEl.clientWidth;
    if (liveWidth > 0) {
      this.containerWidth = liveWidth;
    } else if (window.innerWidth >= 820) {
      this.containerWidth = Math.max(this.containerWidth, 820);
    }

    this.focusWritingMode = true;
    this.focusSpreadOpen = this.isWideFocusViewport();
    this.render();
  }

  private async openFocusFromPopover(
    payload: {
      month: number;
      day: number;
      year: number | null;
      fallbackYear: number;
      openSpread: boolean;
      originRect: OriginRect;
    },
    peekCellRect?: OriginRect
  ): Promise<void> {
    await this.flushFocusPanel();
    this.closePopover();
    const configuredYears = this.plugin.index.getConfiguredYears();
    const targetFocusYear = payload.year ?? payload.fallbackYear;
    if (configuredYears.includes(targetFocusYear)) {
      this.focusYear = targetFocusYear;
    }
    this.selectedDate = {
      year: this.focusYear,
      month: payload.month,
      day: clampDayToMonth(this.focusYear, payload.month, payload.day),
    };
    this.viewYear = this.focusYear;
    this.viewMonth = payload.month;
    this.focusWritingMode = true;
    this.focusSpreadOpen = this.isWideFocusViewport() || payload.openSpread;
    this.focusInitialEditingYearNextRender = payload.year;
    this.focusRightPageNextRender = payload.openSpread;
    const validOrigin =
      payload.originRect.width > 0 && payload.originRect.height > 0 ? payload.originRect : null;
    this.focusExpandOriginRectNextRender = validOrigin;
    this.focusExpandFromRightPageNextRender = payload.openSpread;
    this.focusReturnSource = validOrigin
      ? {
          originRect: validOrigin,
          peekCellRect,
          startedFromRightPage: payload.openSpread,
        }
      : null;
    this.render();
  }

  cycleLayoutMode(): LayoutMode {
    if (Platform.isPhone) {
      return "compact";
    }
    const order: LayoutMode[] = ["auto", "compact", "large"];
    const next = order[(order.indexOf(this.layoutMode) + 1) % order.length];
    this.layoutMode = next;
    if (this.focusWritingMode) {
      void (async () => {
        await this.flushFocusPanel();
        this.closePopover();
        this.clearFocusHandoffState();
        this.focusWritingMode = false;
        this.focusSpreadOpen = false;
        this.render();
      })();
      return next;
    }
    this.closePopover();
    this.render();
    return next;
  }

  selectMonthDay(month: number, day: number): void {
    const safeDay = clampDayToMonth(this.focusYear, month, day);
    if (this.selectedDate.month === month && this.selectedDate.day === safeDay) {
      return;
    }
    const applySelection = () => {
      this.selectedDate = {
        year: this.focusYear,
        month,
        day: safeDay,
      };
      this.viewYear = this.focusYear;
      this.viewMonth = month;
      this.closePopover();
      this.render();
    };
    if (this.focusWritingMode && this.activeFocusPanel) {
      void this.flushFocusPanel().then(applySelection);
      return;
    }
    applySelection();
  }

  private getEffectiveLayoutForWidth(width: number): EffectiveLayout {
    if (Platform.isPhone) {
      return "compact-stacked";
    }
    if (this.layoutMode === "large") {
      return "large";
    }
    if (this.layoutMode === "compact") {
      return width < BREAKPOINT_SPLIT ? "compact-stacked" : "compact-split";
    }
    // Auto mode
    if (width >= BREAKPOINT_LARGE) return "large";
    if (width >= BREAKPOINT_SPLIT) return "compact-split";
    return "compact-stacked";
  }

  private closePopover(): void {
    if (this.activePopover) {
      this.activePopover.destroy();
      this.activePopover = null;
    }
  }

  private computeDesktopFolioPageRect(): OriginRect | null {
    if (Platform.isMobile) return null;
    const wsCandidate = this.contentEl.querySelector(".fyc-workspace");
    const wsEl =
      wsCandidate && wsCandidate.instanceOf(HTMLElement) ? wsCandidate : this.contentEl;
    const wsRect = wsEl.getBoundingClientRect();
    if (wsRect.width <= 0 || wsRect.height <= 0) return null;

    const stageInnerW = Math.max(320, wsRect.width - 56);
    const stageInnerH = Math.max(420, wsRect.height - 52);
    const width = this.isWideFocusViewport()
      ? Math.min(600, Math.floor(stageInnerW / 2))
      : Math.min(720, Math.floor(stageInnerW));
    const height = Math.min(760, Math.min(Math.floor(stageInnerH), window.innerHeight - 48));
    const rawLeft = wsRect.left + (wsRect.width - width) / 2;
    const rawTop = wsRect.top + (wsRect.height - height) / 2;
    const left = Math.max(16, Math.min(Math.round(rawLeft), window.innerWidth - width - 16));
    const top = Math.max(16, Math.min(Math.round(rawTop), window.innerHeight - height - 16));
    return { left, top, width, height };
  }

  private openPopover(
    originRect: OriginRect,
    month: number,
    day: number,
    initialYear: number,
    opts?: { skipOpenAnimation?: boolean; initialCollapsed?: boolean; initialRightPage?: boolean }
  ): void {
    this.closePopover();
    const configuredYears = this.plugin.index.getConfiguredYears();
    const folioRect = this.computeDesktopFolioPageRect();
    const pop = new CellEditorPopover(this.app, this.plugin.index, {
      originRect,
      backgroundEl: this.contentEl,
      enableBackdropBlur: this.plugin.settings.peekBackdropBlur,
      skipOpenAnimation: opts?.skipOpenAnimation,
      initialCollapsed: opts?.initialCollapsed,
      initialRightPage: opts?.initialRightPage,
      cardLeft: folioRect?.left,
      cardTop: folioRect?.top,
      cardWidth: folioRect?.width,
      cardHeight: folioRect?.height,
      sourceMode: this.plugin.settings.editorMode === "source",
      showCardCharCount: this.plugin.settings.showCardCharCount,
      month,
      day,
      initialYear,
      focusYear: this.focusYear,
      configuredYears,
      yearColors: this.plugin.settings.yearColors,
      heatmapThresholds: this.plugin.settings.heatmapThresholds,
      onClosed: () => {
        if (this.activePopover === pop) {
          this.activePopover = null;
        }
      },
      onExpandToFocus: (payload) => {
        void this.openFocusFromPopover(payload, originRect);
      },
    });
    this.activePopover = pop;
    pop.open();
  }

  private navigatePeriod(delta: number): void {
    this.closePopover();
    const configuredYears = this.plugin.index.getConfiguredYears();
    const next = shiftMonth(this.viewYear, this.viewMonth, delta);
    this.viewYear = next.year;
    this.viewMonth = next.month;
    if (configuredYears.includes(next.year)) {
      this.focusYear = next.year;
    }
    this.selectedDate = {
      year: next.year,
      month: next.month,
      day: clampDayToMonth(next.year, next.month, this.selectedDate.day),
    };
    this.render();
  }

  private async goToTodayAsync(): Promise<void> {
    if (this.focusWritingMode) {
      await this.flushFocusPanel();
    }
    this.closePopover();
    const today = getToday();
    const configuredYears = this.plugin.index.getConfiguredYears();
    this.focusYear = configuredYears.includes(today.year)
      ? today.year
      : configuredYears[0] ?? today.year;
    this.selectedDate = {
      year: this.focusYear,
      month: today.month,
      day: clampDayToMonth(this.focusYear, today.month, today.day),
    };
    this.viewYear = this.focusYear;
    this.viewMonth = today.month;
    this.render();
  }

  private goToToday(): void {
    void this.goToTodayAsync();
  }

  private async shiftSelectedDateAsync(deltaDays: number): Promise<void> {
    if (this.focusWritingMode) {
      await this.flushFocusPanel();
    }
    this.closePopover();
    const next = shiftDate(this.selectedDate, deltaDays);
    this.selectedDate = next;
    this.viewYear = next.year;
    this.viewMonth = next.month;
    if (this.plugin.index.getConfiguredYears().includes(next.year)) {
      this.focusYear = next.year;
    }
    this.render();
    if (!this.focusWritingMode) {
      const selectedCell = this.contentEl.querySelector<HTMLElement>(
        ".fyc-large-cell.is-selected, .fyc-compact-cell.is-selected"
      );
      selectedCell?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  private shiftSelectedDate(deltaDays: number): void {
    void this.shiftSelectedDateAsync(deltaDays);
  }

  private openSelectedForEdit(): void {
    const effective = this.getEffectiveLayoutForWidth(this.containerWidth);
    if (effective === "large") {
      const selectedCell = this.contentEl.querySelector<HTMLElement>(
        ".fyc-large-cell.is-selected"
      );
      const rect = selectedCell?.getBoundingClientRect();
      const originRect: OriginRect = rect
        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        : { left: 0, top: 0, width: 0, height: 0 };
      this.openPopover(originRect, this.selectedDate.month, this.selectedDate.day, this.focusYear);
      return;
    }

    const focusCard =
      this.contentEl.querySelector<HTMLElement>(".fyc-year-card.is-focus-year") ??
      this.contentEl.querySelector<HTMLElement>(".fyc-year-card");
    const bodyEl = focusCard?.querySelector<HTMLElement>(".fyc-year-card-body") ?? null;
    if (bodyEl) {
      focusCard?.scrollIntoView({ block: "nearest" });
      bodyEl.click();
    }
  }

  private handleKeyDown(evt: KeyboardEvent): void {
    if (this.app.workspace.getActiveViewOfType(FiveYearCalendarView) !== this) return;
    if (evt.isComposing || evt.metaKey || evt.ctrlKey || evt.altKey) return;
    if (this.activePopover || this.activeYearMenuEl) return;

    const rawActive = activeDocument.activeElement;
    const activeEl = rawActive && rawActive.instanceOf(HTMLElement) ? rawActive : null;
    const targetEl = evt.target as HTMLElement | null;
    const isEditable = (el: HTMLElement | null): boolean =>
      Boolean(
        el &&
          (el.tagName === "INPUT" ||
            el.tagName === "TEXTAREA" ||
            el.tagName === "SELECT" ||
            el.isContentEditable ||
            el.closest(".cm-editor, .fyc-embedded-editor"))
      );
    if (isEditable(activeEl) || isEditable(targetEl)) return;

    const overlays = activeDocument.body.querySelectorAll(
      ".modal-container, .prompt, .suggestion-container, .menu"
    );
    for (let i = 0; i < overlays.length; i++) {
      const el = overlays[i];
      if (
        el.instanceOf(HTMLElement) &&
        el.getClientRects().length > 0 &&
        window.getComputedStyle(el).display !== "none"
      ) {
        return;
      }
    }

    if (this.focusWritingMode) {
      switch (evt.key) {
        case "Escape":
          evt.preventDefault();
          void this.setFocusWritingMode(false);
          break;
        case "ArrowLeft":
          evt.preventDefault();
          void this.shiftSelectedDateAsync(-1);
          break;
        case "ArrowRight":
          evt.preventDefault();
          void this.shiftSelectedDateAsync(1);
          break;
        case "t":
        case "T":
          evt.preventDefault();
          void this.goToTodayAsync();
          break;
        case "Enter": {
          if (activeEl && (activeEl.tagName === "BUTTON" || activeEl.tagName === "A")) {
            return;
          }
          evt.preventDefault();
          this.activeFocusPanel?.focusEditor();
          break;
        }
      }
      return;
    }

    switch (evt.key) {
      case "ArrowLeft":
        evt.preventDefault();
        this.shiftSelectedDate(-1);
        break;
      case "ArrowRight":
        evt.preventDefault();
        this.shiftSelectedDate(1);
        break;
      case "ArrowUp":
        evt.preventDefault();
        this.shiftSelectedDate(-7);
        break;
      case "ArrowDown":
        evt.preventDefault();
        this.shiftSelectedDate(7);
        break;
      case "t":
      case "T":
        evt.preventDefault();
        this.goToToday();
        break;
      case "Enter": {
        if (
          activeEl &&
          (activeEl.tagName === "BUTTON" || activeEl.tagName === "A") &&
          !activeEl.hasClass("fyc-compact-cell") &&
          !activeEl.hasClass("fyc-large-cell")
        ) {
          return;
        }
        evt.preventDefault();
        this.openSelectedForEdit();
        break;
      }
    }
  }

  private closeYearMenuIfOpen(): void {
    if (this.closeYearMenu) {
      this.closeYearMenu();
      this.closeYearMenu = null;
    }
    if (this.activeYearMenuEl) {
      this.activeYearMenuEl.remove();
      this.activeYearMenuEl = null;
    }
  }

  private openYearMenu(anchorBtn: HTMLElement, configuredYears: number[]): void {
    if (this.activeYearMenuEl) {
      this.closeYearMenuIfOpen();
      return;
    }

    const menu = activeDocument.body.createDiv({ cls: "fyc-year-menu" });
    menu.setAttr("role", "listbox");
    applyYearColorCssVars(menu, this.plugin.settings.yearColors, configuredYears.length);
    this.activeYearMenuEl = menu;

    for (const y of configuredYears) {
      const slot = getYearSlotIndex(y, configuredYears);
      const isSelected = y === this.focusYear;
      const item = menu.createEl("button", {
        cls: `fyc-year-menu-item fyc-year-slot-${slot} ${isSelected ? "is-active" : ""}`,
        attr: { type: "button", role: "option" },
      });
      item.createSpan({ cls: "fyc-year-menu-dot" });
      item.createSpan({ cls: "fyc-year-menu-label", text: t().yearMenuItem(y) });
      if (isSelected) {
        const check = item.createSpan({ cls: "fyc-year-menu-check" });
        setIcon(check, "check");
      }
      item.addEventListener("click", () => {
        this.closeYearMenuIfOpen();
        const applyYear = () => {
          this.focusYear = y;
          this.viewYear = y;
          this.selectedDate = {
            year: y,
            month: this.selectedDate.month,
            day: clampDayToMonth(y, this.selectedDate.month, this.selectedDate.day),
          };
          this.closePopover();
          this.render();
        };
        if (this.focusWritingMode && this.activeFocusPanel) {
          void this.flushFocusPanel().then(applyYear);
        } else {
          applyYear();
        }
      });
    }

    const rect = anchorBtn.getBoundingClientRect();
    const menuWidth = Math.max(126, rect.width + 36);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12));
    const top = Math.min(rect.bottom + 6, window.innerHeight - menu.offsetHeight - 12);
    menu.setCssProps({
      minWidth: `${menuWidth}px`,
      left: `${Math.round(left)}px`,
      top: `${Math.round(Math.max(12, top))}px`,
    });

    const onPointerDown = (evt: PointerEvent) => {
      const target = evt.target as Node | null;
      if (target && (menu.contains(target) || anchorBtn.contains(target))) return;
      this.closeYearMenuIfOpen();
    };
    const onKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        evt.preventDefault();
        evt.stopImmediatePropagation();
        this.closeYearMenuIfOpen();
      }
    };

    const timer = window.setTimeout(() => {
      activeDocument.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("keydown", onKeyDown, true);
    }, 0);

    this.closeYearMenu = () => {
      window.clearTimeout(timer);
      activeDocument.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }

  private getPeriodParts(): { yearText: string; subText: string } {
    return {
      yearText: formatYearLabel(this.viewYear),
      subText: formatMonthLabel(this.viewMonth),
    };
  }

  render(): void {
    if (this.isExitingFocusMode) return;
    this.closeYearMenuIfOpen();
    if (this.activeFocusPanel) {
      this.activeFocusPanel.destroyWithoutAwait();
      this.activeFocusPanel = null;
    }
    const root = this.contentEl;
    root.empty();

    if (this.renderComponent) {
      this.renderComponent.unload();
      this.renderComponent = null;
    }
    this.renderComponent = new Component();
    this.renderComponent.load();

    const effective = this.getEffectiveLayoutForWidth(this.containerWidth);
    const configuredYears = this.plugin.index.getConfiguredYears();
    const thresholds = this.plugin.settings.heatmapThresholds;
    applyYearColorCssVars(root, this.plugin.settings.yearColors, configuredYears.length);

    const focusSlot = getYearSlotIndex(this.focusYear, configuredYears);
    for (let i = 0; i < MAX_YEAR_SLOTS; i++) {
      root.removeClass(`fyc-focus-slot-${i}`);
    }
    root.addClass(`fyc-focus-slot-${focusSlot}`);

    if (this.focusWritingMode) {
      const initialEditingYear = this.focusInitialEditingYearNextRender;
      const focusRightPage = this.focusRightPageNextRender;
      const expandOriginRect = this.focusExpandOriginRectNextRender;
      const expandFromRightPage = this.focusExpandFromRightPageNextRender;
      this.clearFocusHandoffState();
      root.dataset.layout = "focus-writing";
      this.renderToolbar(root, effective, configuredYears, false);
      this.renderOnboardingBanner(root);
      const workspace = root.createDiv({ cls: "fyc-workspace is-focus-writing" });
      this.activeFocusPanel = renderFocusWritingPanel(workspace, {
        app: this.app,
        index: this.plugin.index,
        month: this.selectedDate.month,
        day: this.selectedDate.day,
        focusYear: this.focusYear,
        configuredYears,
        yearFilter: this.yearFilter,
        heatmapThresholds: thresholds,
        renderComponent: this.renderComponent,
        sourceMode: this.plugin.settings.editorMode === "source",
        showCardCharCount: this.plugin.settings.showCardCharCount,
        enableVisualEffects: this.plugin.settings.peekBackdropBlur,
        spreadOpen: this.focusSpreadOpen,
        containerWidth: this.containerWidth,
        initialEditingYear,
        focusRightPage,
        expandOriginRect,
        expandFromRightPage,
        onSpreadChange: (open) => {
          this.focusSpreadOpen = open;
        },
        onExitFocusMode: () => {
          void this.setFocusWritingMode(false);
        },
      });
      return;
    }

    const mobileCardsFirst = effective === "compact-stacked" && Platform.isMobile;

    root.dataset.layout = effective;

    if (!mobileCardsFirst) {
      this.renderToolbar(root, effective, configuredYears, false);
      this.renderOnboardingBanner(root);
    }

    const workspace = root.createDiv({
      cls: `fyc-workspace is-${effective}`,
    });

    if (mobileCardsFirst) {
      this.renderOnboardingBanner(workspace);
    }

    // 1. Large Month Grid (desktop & iPad)
    if (effective === "large") {
      renderLargeMonthGrid(workspace, {
        index: this.plugin.index,
        viewYear: this.viewYear,
        viewMonth: this.viewMonth,
        selectedDate: this.selectedDate,
        focusYear: this.focusYear,
        configuredYears,
        weekStartsOn: this.plugin.settings.weekStartsOn,
        density: this.largeDensity,
        heatmapThresholds: thresholds,
        onSelectDate: (date, options) => {
          this.selectedDate = date;
          this.viewYear = date.year;
          this.viewMonth = date.month;
          if (!options?.skipRender) {
            this.render();
          }
        },
        onOpenPopover: (anchorEl, month, day, initialYear) => {
          this.openPopover(anchorEl, month, day, initialYear);
        },
        onOpenNote: (month, day, year) => {
          void this.plugin.index.openDayNote(month, day, year);
        },
      });
      return;
    }

    // 2. Compact split / stacked modes (Month Grid + 5-Year Cards)
    if (mobileCardsFirst) {
      workspace.addClass("is-mobile-cards-first");
    }

    const sidePane = mobileCardsFirst ? workspace.createDiv({ cls: "fyc-side-pane" }) : null;
    if (mobileCardsFirst) {
      this.renderToolbar(workspace, effective, configuredYears, true);
    }
    const primaryPane = workspace.createDiv({ cls: "fyc-primary-pane" });
    const resolvedSidePane = sidePane ?? workspace.createDiv({ cls: "fyc-side-pane" });

    const renderPrimary = () => {
      if (!this.renderComponent) return;
      primaryPane.empty();
      renderCompactMonthGrid(primaryPane, {
        index: this.plugin.index,
        viewYear: this.viewYear,
        viewMonth: this.viewMonth,
        selectedDate: this.selectedDate,
        focusYear: this.focusYear,
        configuredYears,
        weekStartsOn: this.plugin.settings.weekStartsOn,
        heatmapThresholds: thresholds,
        onSelectDate: (date) => {
          this.closePopover();
          this.selectedDate = date;
          this.viewYear = date.year;
          this.viewMonth = date.month;
          if (mobileCardsFirst) {
            this.scrollWorkspaceTopAfterRender = true;
          }
          this.render();
        },
        onOpenNote: (month, day) => {
          void this.plugin.index.openDayNote(month, day, this.focusYear);
        },
      });
    };

    renderPrimary();

    renderYearCardsPanel(resolvedSidePane, {
      app: this.app,
      index: this.plugin.index,
      month: this.selectedDate.month,
      day: this.selectedDate.day,
      focusYear: this.focusYear,
      configuredYears,
      yearFilter: this.yearFilter,
      heatmapThresholds: thresholds,
      renderComponent: this.renderComponent,
      sourceMode: this.plugin.settings.editorMode === "source",
      showCardCharCount: this.plugin.settings.showCardCharCount,
      onContentSaved: () => {
        if (primaryPane.isConnected) {
          renderPrimary();
        }
      },
      onEditEnd: () => {
        if (this.pendingResizeRender) {
          this.pendingResizeRender = false;
          this.render();
        }
      },
      onExpandAllYears: () => {
        this.yearFilter = "all";
        this.render();
      },
      onGoToToday: () => this.goToToday(),
    });

    if (this.scrollWorkspaceTopAfterRender) {
      this.scrollWorkspaceTopAfterRender = false;
      window.requestAnimationFrame(() => {
        if (workspace.isConnected) {
          workspace.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }
  }

  private renderOnboardingBanner(container: HTMLElement): void {
    if (
      !this.plugin.index.hasInitialBuildCompleted() ||
      this.plugin.index.getEntryCount() > 0 ||
      this.onboardingDismissed
    ) {
      return;
    }

    const strings = t();
    const folderLabel = this.plugin.settings.folderPath.trim() || strings.vaultRootLabel;

    const banner = container.createDiv({ cls: "fyc-onboarding-banner" });
    const content = banner.createDiv({ cls: "fyc-onboarding-content" });
    content.createDiv({ cls: "fyc-onboarding-title", text: strings.onboardingTitle });
    content.createDiv({
      cls: "fyc-onboarding-desc",
      text: strings.onboardingDesc(folderLabel),
    });

    const actions = content.createDiv({ cls: "fyc-onboarding-actions" });
    const initBtn = actions.createEl("button", {
      cls: "mod-cta",
      text: strings.onboardingInitBtn,
      attr: { type: "button" },
    });
    initBtn.addEventListener("click", () => {
      new InitDaysModal(this.app, this.plugin).open();
    });

    const settingsBtn = actions.createEl("button", {
      cls: "fyc-btn fyc-btn-subtle",
      text: strings.onboardingSettingsBtn,
      attr: { type: "button" },
    });
    settingsBtn.addEventListener("click", () => {
      this.plugin.openSettingsTab();
    });

    const dismissBtn = banner.createEl("button", {
      cls: "fyc-icon-btn fyc-onboarding-dismiss",
      attr: { type: "button", title: strings.onboardingDismissTitle },
    });
    setIcon(dismissBtn, "x");
    dismissBtn.addEventListener("click", () => {
      this.onboardingDismissed = true;
      this.render();
    });
  }

  private renderToolbar(
    root: HTMLElement,
    effective: EffectiveLayout,
    configuredYears: number[],
    inlineMobile: boolean
  ): void {
    const strings = t();
    const toolbar = root.createDiv({
      cls: `fyc-toolbar ${inlineMobile ? "is-inline-mobile" : ""}`,
    });

    // Left: standalone year selector + period (month/week/day) stepper + today
    const navGroup = toolbar.createDiv({ cls: "fyc-toolbar-group fyc-nav-group" });
    const { yearText, subText } = this.getPeriodParts();

    const yearBtn = navGroup.createEl("button", {
      cls: "fyc-inline-year-btn",
      attr: { type: "button", title: strings.yearMenuTriggerTitle, "aria-haspopup": "listbox" },
    });
    yearBtn.createSpan({ text: yearText });
    const caret = yearBtn.createSpan({ cls: "fyc-inline-year-caret" });
    setIcon(caret, "chevron-down");
    yearBtn.addEventListener("click", (evt) => {
      evt.stopPropagation();
      this.openYearMenu(yearBtn, configuredYears);
    });

    const periodStepper = navGroup.createDiv({ cls: "fyc-period-stepper" });

    const prevBtn = periodStepper.createEl("button", {
      cls: "fyc-icon-btn",
      attr: {
        type: "button",
        title: this.focusWritingMode ? strings.prevDay : strings.prevPeriod,
      },
    });
    setIcon(prevBtn, "chevron-left");
    prevBtn.addEventListener("click", () => {
      if (this.focusWritingMode) {
        void this.shiftSelectedDateAsync(-1);
      } else {
        this.navigatePeriod(-1);
      }
    });

    const periodCenterText = this.focusWritingMode
      ? formatMonthDay(this.selectedDate.month, this.selectedDate.day)
      : subText;

    const periodSubEl = periodStepper.createSpan({
      cls: `fyc-period-sub is-interactive ${this.focusWritingMode ? "is-focus-date" : ""}`,
      text: periodCenterText,
      attr: { title: strings.doubleClickTodayTitle },
    });
    bindDoubleTap(periodSubEl, () => this.goToToday());

    const nextBtn = periodStepper.createEl("button", {
      cls: "fyc-icon-btn",
      attr: {
        type: "button",
        title: this.focusWritingMode ? strings.nextDay : strings.nextPeriod,
      },
    });
    setIcon(nextBtn, "chevron-right");
    nextBtn.addEventListener("click", () => {
      if (this.focusWritingMode) {
        void this.shiftSelectedDateAsync(1);
      } else {
        this.navigatePeriod(1);
      }
    });

    const todayBtn = navGroup.createEl("button", {
      cls: "fyc-btn fyc-btn-subtle",
      text: strings.today,
      attr: { type: "button" },
    });
    todayBtn.addEventListener("click", () => this.goToToday());

    const { weekYear, week } = getIsoWeekInfo(
      this.selectedDate.year,
      this.selectedDate.month,
      this.selectedDate.day
    );
    navGroup.createSpan({
      cls: "fyc-week-indicator",
      text: `Week ${week}`,
      attr: { title: strings.weekNumberTitle(weekYear, week) },
    });

    // Right: density or filter / layout switcher / independent focus writing mode / settings shortcut
    const controlsGroup = toolbar.createDiv({ cls: "fyc-toolbar-group fyc-controls-group" });

    if (!this.focusWritingMode && effective === "large") {
      const densitySeg = controlsGroup.createDiv({ cls: "fyc-segmented" });
      const densityOptions: Array<{ id: LargeCellDensity; label: string }> = [
        { id: "focused", label: strings.densityFocused },
        { id: "all", label: strings.densityAll },
      ];
      for (const item of densityOptions) {
        const btn = densitySeg.createEl("button", {
          cls: `fyc-seg-btn ${this.largeDensity === item.id ? "is-active" : ""}`,
          text: item.label,
          attr: { type: "button" },
        });
        btn.addEventListener("click", () => {
          this.largeDensity = item.id;
          this.closePopover();
          this.render();
        });
      }
    } else {
      const filterSeg = controlsGroup.createDiv({ cls: "fyc-segmented" });
      const filterOptions: Array<{ id: YearFilter; label: string }> = [
        { id: "focus", label: strings.filterFocus },
        { id: "all", label: strings.filterAll },
      ];
      for (const item of filterOptions) {
        const btn = filterSeg.createEl("button", {
          cls: `fyc-seg-btn ${this.yearFilter === item.id ? "is-active" : ""}`,
          text: item.label,
          attr: { type: "button" },
        });
        btn.addEventListener("click", () => {
          if (this.focusWritingMode) {
            void this.flushFocusPanel().then(() => {
              this.yearFilter = item.id;
              this.render();
            });
            return;
          }
          this.yearFilter = item.id;
          this.render();
        });
      }
    }

    if (!this.focusWritingMode && !Platform.isPhone) {
      const layoutSeg = controlsGroup.createDiv({ cls: "fyc-segmented" });
      const layoutOptions: Array<{ id: LayoutMode; label: string; title: string }> = [
        { id: "auto", label: strings.layoutAuto, title: strings.layoutAutoTitle },
        { id: "compact", label: strings.layoutCompact, title: strings.layoutCompactTitle },
        { id: "large", label: strings.layoutLarge, title: strings.layoutLargeTitle },
      ];
      for (const item of layoutOptions) {
        const btn = layoutSeg.createEl("button", {
          cls: `fyc-seg-btn ${this.layoutMode === item.id ? "is-active" : ""}`,
          text: item.label,
          attr: { type: "button", title: item.title },
        });
        btn.addEventListener("click", () => {
          this.layoutMode = item.id;
          this.closePopover();
          this.render();
        });
      }
    }

    const settingsBtn = controlsGroup.createEl("button", {
      cls: "fyc-icon-btn fyc-settings-btn",
      attr: { type: "button", title: strings.openSettingsTitle },
    });
    setIcon(settingsBtn, "settings");
    settingsBtn.addEventListener("click", () => {
      this.plugin.openSettingsTab();
    });
  }
}
