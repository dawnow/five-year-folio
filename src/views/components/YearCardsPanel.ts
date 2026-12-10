import { App, Component, MarkdownRenderer, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex, getVisibleYearsForEntry } from "../../index/FiveYearIndex";
import { computeContentMetrics } from "../../parser/sectionParser";
import { YearFilter } from "../../types";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import {
  bindDoubleTap,
  getSectionHeatLevel,
  getYearRelationBadge,
  getYearSlotIndex,
} from "./yearVisuals";

export interface YearCardsPanelOptions {
  app: App;
  index: FiveYearIndex;
  month: number;
  day: number;
  focusYear: number;
  configuredYears: number[];
  yearFilter: YearFilter;
  heatmapThresholds: [number, number, number];
  renderComponent: Component;
  spacious?: boolean;
  onContentSaved?: () => void;
  onEditEnd?: () => void;
  onExpandAllYears?: () => void;
  onGoToToday?: () => void;
}

export function renderYearCardsPanel(container: HTMLElement, opts: YearCardsPanelOptions): void {
  const {
    app,
    index,
    month,
    day,
    focusYear,
    configuredYears,
    yearFilter,
    heatmapThresholds,
    renderComponent,
  } = opts;
  const strings = t();
  const locale = getActiveLocale();
  const initialEntry = index.getEntry(month, day);
  const visibleYears = getVisibleYearsForEntry(focusYear, configuredYears, yearFilter);
  const isSingleFocus = yearFilter === "focus";

  const panel = container.createDiv({
    cls: [
      "fyc-cards-panel",
      opts.spacious ? "is-spacious" : "",
      isSingleFocus ? "is-single-focus" : "",
    ]
      .filter(Boolean)
      .join(" "),
  });

  // Sticky Header
  const header = panel.createDiv({ cls: "fyc-cards-header" });
  const headerLeft = header.createDiv({ cls: "fyc-cards-title-wrap" });
  const dateEl = headerLeft.createSpan({
    cls: opts.onGoToToday ? "fyc-cards-date is-interactive" : "fyc-cards-date",
    text: formatMonthDay(month, day),
    attr: opts.onGoToToday ? { title: strings.doubleClickTodayTitle } : undefined,
  });
  if (opts.onGoToToday) {
    bindDoubleTap(dateEl, () => opts.onGoToToday?.());
  }

  const progressEl = headerLeft.createSpan({ cls: "fyc-cards-progress" });

  const openNoteBtn = header.createEl("button", {
    cls: "fyc-icon-btn",
    attr: {
      type: "button",
      title: strings.openDayNoteTitle,
    },
  });
  setIcon(openNoteBtn, "file-symlink");
  openNoteBtn.addEventListener("click", () => {
    void index.openDayNote(month, day, focusYear);
  });

  const updatePanelProgress = () => {
    const latestEntry = index.getEntry(month, day);
    const filledCount = configuredYears.filter((y) => latestEntry?.sections.get(y)?.hasContent).length;
    progressEl.setText(strings.yearsFilledProgress(filledCount, configuredYears.length));
  };
  updatePanelProgress();

  // Cards List
  const list = panel.createDiv({ cls: "fyc-cards-list" });

  for (const year of visibleYears) {
    const slot = getYearSlotIndex(year, configuredYears);
    const relation = getYearRelationBadge(year, focusYear);
    const initialSection = initialEntry?.sections.get(year);
    const weekday = initialSection?.weekdayLabel || getLocalizedWeekday(year, month, day, locale);

    const card = list.createDiv({
      cls: ["fyc-year-card", `fyc-year-slot-${slot}`, year === focusYear ? "is-focus-year" : ""]
        .filter(Boolean)
        .join(" "),
    });

    const cardHeader = card.createDiv({ cls: "fyc-year-card-header" });
    const cardTitleGroup = cardHeader.createDiv({ cls: "fyc-year-card-title-group" });
    const yearEl = cardTitleGroup.createSpan({
      cls: "fyc-year-card-year",
      text: String(year),
      attr: { title: strings.yearJumpHint(year) },
    });
    yearEl.addEventListener("click", (evt) => {
      if (evt.metaKey || evt.ctrlKey) {
        evt.stopPropagation();
        void index.openDayNote(month, day, year);
      }
    });

    cardTitleGroup.createSpan({ cls: "fyc-year-card-weekday", text: weekday });
    if (relation) {
      cardTitleGroup.createSpan({
        cls: `fyc-badge ${year === focusYear ? "is-accent" : ""}`,
        text: relation,
      });
    }

    const cardActions = cardHeader.createDiv({ cls: "fyc-year-card-actions" });
    const statusEl = cardActions.createSpan({ cls: "fyc-char-count" });

    const cardBody = card.createDiv({ cls: "fyc-year-card-body" });

    let activeEditCleanup: (() => void) | null = null;
    renderComponent.register(() => {
      activeEditCleanup?.();
      activeEditCleanup = null;
    });

    const applyCardHeatClasses = (level: number, hasContent: boolean) => {
      for (let i = 0; i <= 4; i++) {
        card.removeClass(`fyc-level-${i}`);
      }
      card.addClass(`fyc-level-${level}`);
      card.toggleClass("has-content", hasContent);
      card.toggleClass("is-empty", !hasContent);
    };

    const renderReadMode = () => {
      card.removeClass("is-editing");
      cardBody.empty();

      const latestEntry = index.getEntry(month, day);
      const section = latestEntry?.sections.get(year);
      const hasContent = Boolean(section?.hasContent);
      const level = getSectionHeatLevel(latestEntry, year, heatmapThresholds);

      applyCardHeatClasses(level, hasContent);
      statusEl.setText(hasContent && section ? strings.charCount(section.charCount) : "");
      updatePanelProgress();

      if (hasContent && section) {
        const mdEl = cardBody.createDiv({ cls: "fyc-card-markdown markdown-rendered" });
        void MarkdownRenderer.render(
          app,
          section.content,
          mdEl,
          latestEntry?.filePath ?? "",
          renderComponent
        );
      } else {
        cardBody.createDiv({
          cls: "fyc-card-placeholder",
          text: strings.cardPlaceholder(year),
        });
      }
    };

    const enterEditMode = () => {
      if (card.hasClass("is-editing")) return;
      activeEditCleanup?.();
      activeEditCleanup = null;

      card.addClass("is-editing");
      cardBody.empty();

      const latestEntry = index.getEntry(month, day);
      const currentContent = latestEntry?.sections.get(year)?.content ?? "";
      const entryAf = latestEntry?.filePath
        ? app.vault.getAbstractFileByPath(latestEntry.filePath)
        : null;
      const entryFile = entryAf instanceof TFile ? entryAf : null;

      let latestDraft = currentContent;
      let lastSavedContent = currentContent;
      let isClosing = false;
      let debounceTimer: number | null = null;
      let blurCheckTimer: number | null = null;
      let outsideTimer: number | null = null;
      let activeSavePromise: Promise<void> | null = null;
      let pendingTap: { x: number; y: number; time: number; pointerId: number } | null = null;
      let sectionEditor: EmbeddedSectionEditor | null = null;

      const OUTSIDE_IGNORE_SELECTOR =
        ".mobile-toolbar, .suggestion-container, .prompt, .menu, .modal-container, .popover";

      const isVisibleOverlayOpen = (): boolean => {
        const nodes = activeDocument.body.querySelectorAll(
          ".suggestion-container, .prompt, .menu, .modal-container"
        );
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
      };

      const clearDebounce = () => {
        if (debounceTimer !== null) {
          window.clearTimeout(debounceTimer);
          debounceTimer = null;
        }
      };

      const clearBlurCheck = () => {
        if (blurCheckTimer !== null) {
          window.clearTimeout(blurCheckTimer);
          blurCheckTimer = null;
        }
      };

      const updateEditingStatus = (stateText?: string) => {
        const { charCount } = computeContentMetrics(latestDraft);
        statusEl.setText(
          stateText ? strings.charCountWithState(charCount, stateText) : strings.charCount(charCount)
        );
      };

      const performSave = async (): Promise<void> => {
        if (activeSavePromise) {
          await activeSavePromise;
        }
        const snapshot = latestDraft;
        if (snapshot === lastSavedContent) return;

        updateEditingStatus(strings.stateSaving);
        const saveTask = index
          .saveYearContent(month, day, year, snapshot, { silent: true })
          .then(() => {
            lastSavedContent = snapshot;
            const latestAfterSave = index.getEntry(month, day);
            if (latestAfterSave?.filePath && sectionEditor) {
              const af = app.vault.getAbstractFileByPath(latestAfterSave.filePath);
              if (af instanceof TFile) {
                sectionEditor.setFile(af);
              }
            }
            const { charCount } = computeContentMetrics(latestDraft);
            if (!isClosing && latestDraft === snapshot) {
              statusEl.setText(strings.charCountWithState(charCount, strings.stateSaved));
            }
            updatePanelProgress();
            opts.onContentSaved?.();
          })
          .catch((err) => {
            console.error("Failed to save card content:", err);
            new Notice(strings.noticeSaveFailed);
            if (!isClosing) {
              updateEditingStatus(strings.stateSaveFailed);
            }
          })
          .finally(() => {
            if (activeSavePromise === saveTask) {
              activeSavePromise = null;
            }
          });

        activeSavePromise = saveTask;
        await saveTask;
      };

      const scheduleAutoSave = () => {
        clearDebounce();
        debounceTimer = window.setTimeout(() => {
          debounceTimer = null;
          void performSave();
        }, 500);
      };

      const cleanupListeners = () => {
        clearDebounce();
        clearBlurCheck();
        if (outsideTimer !== null) {
          window.clearTimeout(outsideTimer);
          outsideTimer = null;
        }
        window.removeEventListener("keydown", onWindowKeyDown, true);
        activeDocument.removeEventListener("pointerdown", onOutsidePointerDown, true);
        activeDocument.removeEventListener("pointerdown", onMobilePointerDown, true);
        activeDocument.removeEventListener("pointerup", onMobilePointerUp, true);
        pendingTap = null;
        if (sectionEditor) {
          sectionEditor.destroy();
          sectionEditor = null;
        }
        if (activeEditCleanup === cleanupListeners) {
          activeEditCleanup = null;
        }
      };

      const finishEditing = async () => {
        if (isClosing) return;
        isClosing = true;
        if (sectionEditor) {
          latestDraft = sectionEditor.getValue();
        }
        cleanupListeners();
        await performSave();
        renderReadMode();
        opts.onEditEnd?.();
      };

      const onOutsidePointerDown = (evt: PointerEvent) => {
        if (isClosing || Platform.isMobile) return;
        const target = evt.target as HTMLElement | null;
        if (!target) return;
        if (card.contains(target)) return;
        if (target.closest(OUTSIDE_IGNORE_SELECTOR)) return;
        void finishEditing();
      };

      const onMobilePointerDown = (evt: PointerEvent) => {
        if (isClosing || !Platform.isMobile) return;
        const target = evt.target as HTMLElement | null;
        if (!target || card.contains(target) || target.closest(OUTSIDE_IGNORE_SELECTOR)) {
          pendingTap = null;
          return;
        }
        pendingTap = {
          x: evt.clientX,
          y: evt.clientY,
          time: Date.now(),
          pointerId: evt.pointerId,
        };
      };

      const onMobilePointerUp = (evt: PointerEvent) => {
        if (!pendingTap || isClosing || evt.pointerId !== pendingTap.pointerId) return;
        const tap = pendingTap;
        pendingTap = null;
        const target = evt.target as HTMLElement | null;
        if (!target || card.contains(target) || target.closest(OUTSIDE_IGNORE_SELECTOR)) {
          return;
        }
        const dx = evt.clientX - tap.x;
        const dy = evt.clientY - tap.y;
        const dt = Date.now() - tap.time;
        if (Math.hypot(dx, dy) < 10 && dt < 450) {
          void finishEditing();
        }
      };

      const onWindowKeyDown = (evt: KeyboardEvent) => {
        if (!sectionEditor || evt.isComposing) return;
        const focusedInside =
          sectionEditor.containsTarget(document.activeElement) ||
          sectionEditor.containsTarget(evt.target);
        if (!focusedInside) return;
        if (isVisibleOverlayOpen()) return;
        if (((evt.metaKey || evt.ctrlKey) && evt.key === "Enter") || evt.key === "Escape") {
          evt.preventDefault();
          evt.stopImmediatePropagation();
          void finishEditing();
        }
      };

      activeEditCleanup = cleanupListeners;
      window.addEventListener("keydown", onWindowKeyDown, true);
      outsideTimer = window.setTimeout(() => {
        outsideTimer = null;
        if (isClosing) return;
        if (Platform.isMobile) {
          activeDocument.addEventListener("pointerdown", onMobilePointerDown, true);
          activeDocument.addEventListener("pointerup", onMobilePointerUp, true);
        } else {
          activeDocument.addEventListener("pointerdown", onOutsidePointerDown, true);
        }
      }, 0);

      sectionEditor = new EmbeddedSectionEditor({
        app,
        containerEl: cardBody,
        file: entryFile,
        value: currentContent,
        placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-inline" : "desktop"),
        sourceMode: false,
        minHeightPx: isSingleFocus ? (Platform.isMobile ? 168 : 240) : 116,
        onChange: (value, composing) => {
          latestDraft = value;
          if (!composing) {
            updateEditingStatus(strings.stateEditing);
            scheduleAutoSave();
          }
        },
        onCompositionEnd: (value) => {
          latestDraft = value;
          updateEditingStatus(strings.stateEditing);
          scheduleAutoSave();
        },
        onFocus: () => {
          clearBlurCheck();
        },
        onBlur: (evt) => {
          if (Platform.isMobile) {
            // On iOS WKWebView, blur happens during IME switching / keyboard dismiss / copy-paste menus.
            // Never destroy the editor on blur; flush silently instead.
            clearDebounce();
            void performSave();
            return;
          }
          clearBlurCheck();
          const related = evt.relatedTarget as HTMLElement | null;
          if (
            related &&
            (sectionEditor?.containsTarget(related) ||
              related.closest(".suggestion-container, .prompt, .menu"))
          ) {
            return;
          }
          blurCheckTimer = window.setTimeout(() => {
            blurCheckTimer = null;
            if (isClosing || !sectionEditor) return;
            if (
              sectionEditor.containsTarget(activeDocument.activeElement) ||
              isVisibleOverlayOpen()
            ) {
              return;
            }
            void finishEditing();
          }, 20);
        },
        onSubmitOrEscape: () => {
          void finishEditing();
        },
      });

      updateEditingStatus();

      if (Platform.isMobile) {
        sectionEditor.focus(true);
      } else {
        window.requestAnimationFrame(() => {
          if (!isClosing && sectionEditor) {
            sectionEditor.focus(true);
          }
        });
      }
    };

    renderReadMode();

    cardBody.addEventListener("click", (evt) => {
      const target = evt.target as HTMLElement | null;
      if (target && target.closest("a")) return; // allow internal/external links to work
      enterEditMode();
    });
  }

  if (yearFilter !== "all" && visibleYears.length < configuredYears.length && opts.onExpandAllYears) {
    const showAllBtn = list.createEl("button", {
      cls: "fyc-btn fyc-btn-subtle fyc-show-all-btn",
      text: strings.showAllYears(configuredYears.length),
      attr: { type: "button" },
    });
    showAllBtn.addEventListener("click", () => opts.onExpandAllYears?.());
  }
}
