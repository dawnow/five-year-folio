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
  playPageTurnIn,
  playPageTurnOut,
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
  sourceMode?: boolean;
  spacious?: boolean;
  onContentSaved?: () => void;
  onEditEnd?: () => void;
  onExpandAllYears?: () => void;
  onGoToToday?: () => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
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

  const headerRight = header.createDiv({ cls: "fyc-cards-header-actions" });

  const flipPageBtn = headerRight.createEl("button", {
    cls: "fyc-icon-btn fyc-flip-page-btn",
    attr: { type: "button", title: strings.flipToRightPageTitle, "aria-pressed": "false" },
  });
  setIcon(flipPageBtn, "panel-right");

  const openNoteBtn = headerRight.createEl("button", {
    cls: "fyc-icon-btn",
    attr: {
      type: "button",
      title: strings.openDayNoteTitle,
    },
  });
  setIcon(openNoteBtn, "file-symlink");

  const editorSourceMode = Boolean(opts.sourceMode);
  let isRightPage = false;
  let isTogglingPage = false;
  let rightDraft = initialEntry?.rightPage?.content ?? "";
  let rightLastSaved = rightDraft;
  let rightDebounceTimer: number | null = null;
  let rightActiveSave: Promise<void> | null = null;
  let rightEditor: EmbeddedSectionEditor | null = null;
  let activeYearFinishEdit:
    | ((options?: { durationMs?: number; awaitAnimation?: boolean }) => Promise<void>)
    | null = null;

  const hasRightContent = (): boolean => {
    if (isRightPage && rightEditor) {
      return computeContentMetrics(rightEditor.getValue()).hasContent;
    }
    return Boolean(index.getEntry(month, day)?.rightPage?.hasContent);
  };

  const updateFlipButton = () => {
    setIcon(flipPageBtn, isRightPage ? "panel-left" : "panel-right");
    flipPageBtn.toggleClass("is-active", isRightPage);
    flipPageBtn.toggleClass("has-right-page", hasRightContent());
    flipPageBtn.setAttr("aria-pressed", String(isRightPage));
    flipPageBtn.setAttr(
      "title",
      isRightPage ? strings.flipToLeftPageTitle : strings.flipToRightPageTitle
    );
  };

  const updatePanelProgress = () => {
    if (isRightPage) {
      progressEl.setText(strings.rightPageBadge);
      return;
    }
    const latestEntry = index.getEntry(month, day);
    const filledCount = configuredYears.filter((y) => latestEntry?.sections.get(y)?.hasContent).length;
    progressEl.setText(strings.yearsFilledProgress(filledCount, configuredYears.length));
  };
  updatePanelProgress();
  updateFlipButton();

  // Page Host (Left: 5-year cards, Right: Hobonichi blank page)
  const pageHost = panel.createDiv({ cls: "fyc-cards-page-host" });
  const list = pageHost.createDiv({ cls: "fyc-cards-list" });
  const rightPageSheet = pageHost.createDiv({ cls: "fyc-right-page-sheet is-hidden" });

  const clearRightDebounce = () => {
    if (rightDebounceTimer !== null) {
      window.clearTimeout(rightDebounceTimer);
      rightDebounceTimer = null;
    }
  };

  const performRightSave = async (silent = true): Promise<void> => {
    if (rightActiveSave) {
      await rightActiveSave;
    }
    if (rightEditor) {
      rightDraft = rightEditor.getValue();
    }
    const snapshot = rightDraft;
    if (snapshot === rightLastSaved) return;

    const task = index
      .saveRightPageContent(month, day, snapshot, { silent })
      .then(() => {
        rightLastSaved = snapshot;
        updateFlipButton();
      })
      .catch((err) => {
        console.error("Failed to save right page content:", err);
        new Notice(strings.noticeSaveFailed);
      })
      .finally(() => {
        if (rightActiveSave === task) {
          rightActiveSave = null;
        }
      });

    rightActiveSave = task;
    await task;
  };

  const scheduleRightAutoSave = () => {
    clearRightDebounce();
    rightDebounceTimer = window.setTimeout(() => {
      rightDebounceTimer = null;
      void performRightSave(true);
    }, 500);
  };

  const destroyRightPageEditor = () => {
    clearRightDebounce();
    if (rightEditor) {
      rightEditor.destroy();
      rightEditor = null;
    }
  };

  renderComponent.register(() => {
    clearRightDebounce();
    if (rightEditor) {
      rightDraft = rightEditor.getValue();
      const snapshot = rightDraft;
      rightEditor.destroy();
      rightEditor = null;
      if (snapshot !== rightLastSaved) {
        void index.saveRightPageContent(month, day, snapshot, { silent: false });
      }
    }
  });

  const setRightPage = async (nextRight: boolean): Promise<void> => {
    if (nextRight === isRightPage || isTogglingPage) return;
    isTogglingPage = true;
    try {
      if (nextRight) {
        await activeYearFinishEdit?.({ durationMs: 170, awaitAnimation: true });
        const latestRight = index.getEntry(month, day)?.rightPage?.content ?? "";
        rightDraft = latestRight;
        rightLastSaved = latestRight;

        const leftHeight = Math.round(list.getBoundingClientRect().height);
        const targetSheetHeight = Math.max(Platform.isMobile ? 220 : 260, leftHeight);

        await playPageTurnOut(list, "to-right", () => {
          list.addClass("is-hidden");
        });

        isRightPage = true;
        rightPageSheet.removeClass("is-hidden");
        rightPageSheet.empty();
        rightPageSheet.setCssProps({
          "--fyc-right-page-min-height": `${targetSheetHeight}px`,
        });
        updateFlipButton();
        updatePanelProgress();

        const latestEntry = index.getEntry(month, day);
        const entryAf = latestEntry?.filePath
          ? app.vault.getAbstractFileByPath(latestEntry.filePath)
          : null;
        const entryFile = entryAf instanceof TFile ? entryAf : null;

        const ed = new EmbeddedSectionEditor({
          app,
          containerEl: rightPageSheet,
          file: entryFile,
          value: rightDraft,
          placeholder: strings.rightPagePlaceholder,
          sourceMode: editorSourceMode,
          minHeightPx: Math.max(180, targetSheetHeight - 26),
          onChange: (value, composing) => {
            rightDraft = value;
            updateFlipButton();
            if (!composing) {
              scheduleRightAutoSave();
            }
          },
          onCompositionEnd: (value) => {
            rightDraft = value;
            updateFlipButton();
            scheduleRightAutoSave();
          },
          onBlur: () => {
            clearRightDebounce();
            void performRightSave(true);
          },
          onSubmitOrEscape: () => {
            void setRightPage(false);
          },
        });
        rightEditor = ed;

        playPageTurnIn(rightPageSheet, "to-right");

        if (Platform.isMobile) {
          ed.focus(true);
        } else {
          window.requestAnimationFrame(() => {
            if (isRightPage && rightEditor === ed) {
              ed.focus(true);
            }
          });
        }
      } else {
        clearRightDebounce();
        await performRightSave(true);

        await playPageTurnOut(rightPageSheet, "to-left", () => {
          destroyRightPageEditor();
          rightPageSheet.empty();
          rightPageSheet.addClass("is-hidden");
        });

        isRightPage = false;
        list.removeClass("is-hidden");
        updateFlipButton();
        updatePanelProgress();

        playPageTurnIn(list, "to-left");
      }
    } finally {
      isTogglingPage = false;
    }
  };

  flipPageBtn.addEventListener("click", () => {
    void setRightPage(!isRightPage);
  });

  openNoteBtn.addEventListener("click", () => {
    void (async () => {
      if (isRightPage) {
        clearRightDebounce();
        await performRightSave(true);
      } else {
        await activeYearFinishEdit?.();
      }
      await index.openDayNote(month, day, isRightPage ? undefined : focusYear);
    })();
  });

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

    let activeHeightAnim: Animation | null = null;
    const stopHeightAnimation = () => {
      if (activeHeightAnim) {
        activeHeightAnim.cancel();
        activeHeightAnim = null;
      }
      cardBody.removeClass("is-height-animating");
    };

    const animateBodyHeight = (
      fromHeight: number,
      toHeight: number,
      durationMs: number
    ): Animation | null => {
      stopHeightAnimation();
      if (
        prefersReducedMotion() ||
        typeof cardBody.animate !== "function" ||
        fromHeight <= 0 ||
        toHeight <= 0 ||
        Math.abs(toHeight - fromHeight) < 2
      ) {
        return null;
      }
      cardBody.addClass("is-height-animating");
      const anim = cardBody.animate(
        [{ height: `${fromHeight.toFixed(1)}px` }, { height: `${toHeight.toFixed(1)}px` }],
        {
          duration: durationMs,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }
      );
      activeHeightAnim = anim;
      const cleanup = () => {
        if (activeHeightAnim === anim) {
          activeHeightAnim = null;
        }
        cardBody.removeClass("is-height-animating");
      };
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
      return anim;
    };

    let activeEditCleanup: (() => void) | null = null;
    renderComponent.register(() => {
      stopHeightAnimation();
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

    const renderReadMode = async (): Promise<void> => {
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
        await MarkdownRenderer.render(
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
      stopHeightAnimation();
      const startBodyHeight = cardBody.getBoundingClientRect().height;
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
        ".mobile-toolbar, .suggestion-container, .prompt, .menu, .modal-container, .popover, .fyc-flip-page-btn";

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
        if (activeYearFinishEdit === finishEditing) {
          activeYearFinishEdit = null;
        }
      };

      const finishEditing = async (options?: {
        durationMs?: number;
        awaitAnimation?: boolean;
      }) => {
        if (isClosing) return;
        isClosing = true;
        stopHeightAnimation();
        const startBodyHeight = cardBody.getBoundingClientRect().height;
        if (sectionEditor) {
          latestDraft = sectionEditor.getValue();
        }
        cleanupListeners();
        await performSave();
        await renderReadMode();
        const durationMs = options?.durationMs ?? 240;
        const endBodyHeight = cardBody.getBoundingClientRect().height;
        const anim = animateBodyHeight(startBodyHeight, endBodyHeight, durationMs);
        const previewEl = cardBody.firstElementChild;
        if (!prefersReducedMotion() && previewEl && typeof previewEl.animate === "function") {
          previewEl.animate([{ opacity: 0.45 }, { opacity: 1 }], {
            duration: Math.min(180, durationMs),
            easing: "ease-out",
          });
        }
        if (options?.awaitAnimation && anim) {
          await anim.finished.catch(() => undefined);
        }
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
      activeYearFinishEdit = finishEditing;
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
        sourceMode: editorSourceMode,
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
              related.closest(".suggestion-container, .prompt, .menu, .fyc-flip-page-btn"))
          ) {
            return;
          }
          blurCheckTimer = window.setTimeout(() => {
            blurCheckTimer = null;
            if (isClosing || !sectionEditor) return;
            if (
              sectionEditor.containsTarget(activeDocument.activeElement) ||
              activeDocument.activeElement?.closest(".fyc-flip-page-btn") ||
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

      const endBodyHeight = cardBody.getBoundingClientRect().height;
      animateBodyHeight(startBodyHeight, endBodyHeight, 280);
      const editorEl = cardBody.firstElementChild;
      if (!prefersReducedMotion() && editorEl && typeof editorEl.animate === "function") {
        editorEl.animate(
          [
            { opacity: 0.35, transform: "translate3d(0, 4px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 210,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          }
        );
      }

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

    void renderReadMode();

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
