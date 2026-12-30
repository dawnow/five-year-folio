import { App, Component, MarkdownRenderer, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex, getVisibleYearsForEntry } from "../../index/FiveYearIndex";
import {
  composeSectionWithImages,
  extractImagesFromMarkdown,
  stripImagesFromMarkdown,
} from "../../parser/imageUtils";
import { computeContentMetrics } from "../../parser/sectionParser";
import { YearFilter } from "../../types";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import {
  EditMediaTrayController,
  hasExternalOverlayOpen,
  isExternalOverlayTarget,
  mountCardMediaTray,
  renderPolaroidStack,
} from "./imageMedia";
import {
  CardHeightAnimEntry,
  animateCardHeightTransitions,
  bindDoubleTap,
  createMobileKeyboardAligner,
  getYearRelationBadge,
  getYearSlotIndex,
  playPageTurnIn,
  playPageTurnOut,
  stopCardHeightAnimEntry,
} from "./yearVisuals";

export interface YearCardsPanelOptions {
  app: App;
  index: FiveYearIndex;
  month: number;
  day: number;
  focusYear: number;
  configuredYears: number[];
  yearFilter: YearFilter;
  renderComponent: Component;
  sourceMode?: boolean;
  showCardCharCount?: boolean;
  enableBackdropBlur?: boolean;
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
    renderComponent,
  } = opts;
  const strings = t();
  const locale = getActiveLocale();
  const showCardCharCount = opts.showCardCharCount !== false;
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

  const openNoteBtn = headerLeft.createEl("button", {
    cls: "fyc-icon-btn fyc-inline-open-note-btn",
    attr: {
      type: "button",
      title: strings.openDayNoteTitle,
    },
  });
  setIcon(openNoteBtn, "file-symlink");

  const progressEl = headerLeft.createSpan({ cls: "fyc-cards-progress" });

  const headerRight = header.createDiv({ cls: "fyc-cards-header-actions" });

  const flipPageBtn = headerRight.createEl("button", {
    cls: "fyc-icon-btn fyc-flip-page-btn",
    attr: { type: "button", title: strings.flipToRightPageTitle, "aria-pressed": "false" },
  });

  const editorSourceMode = Boolean(opts.sourceMode);
  let isRightPage = false;
  let isTogglingPage = false;
  let activeEditingYear: number | null = null;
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
    const nextIcon = isRightPage ? "panel-right-close" : "panel-right-open";
    if (flipPageBtn.dataset.fycIcon !== nextIcon) {
      flipPageBtn.dataset.fycIcon = nextIcon;
      setIcon(flipPageBtn, nextIcon);
    }
    flipPageBtn.toggleClass("is-active", isRightPage);
    flipPageBtn.toggleClass("has-right-page", !isRightPage && hasRightContent());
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

  const cardMap = new Map<number, CardHeightAnimEntry>();

  const getMobileScrollContainer = (): HTMLElement | null => {
    const ws = panel.closest(".fyc-workspace");
    return ws && ws.instanceOf(HTMLElement) ? ws : null;
  };

  const mobileAligner = createMobileKeyboardAligner({
    getScrollContainer: getMobileScrollContainer,
    getTargetEl: () =>
      activeEditingYear !== null ? (cardMap.get(activeEditingYear)?.cardEl ?? null) : null,
    isActive: () => activeEditingYear !== null,
    reducedMotion: prefersReducedMotion,
  });

  const syncListEditingState = () => {
    list.toggleClass("has-editing-card", activeEditingYear !== null);
    if (Platform.isMobile) {
      getMobileScrollContainer()?.toggleClass("is-mobile-editing", activeEditingYear !== null);
    }
  };

  const stopCardHeightAnimation = (cardYear: number) => {
    const nodes = cardMap.get(cardYear);
    if (!nodes) return;
    stopCardHeightAnimEntry(nodes);
  };

  const snapshotAllCardHeights = (): Map<number, number> => {
    const heights = new Map<number, number>();
    for (const [cardYear, nodes] of cardMap.entries()) {
      heights.set(cardYear, nodes.cardEl.getBoundingClientRect().height);
    }
    for (const cardYear of cardMap.keys()) {
      stopCardHeightAnimation(cardYear);
    }
    return heights;
  };

  const refreshAllCardTruncations = () => {
    window.requestAnimationFrame(() => {
      if (!list.isConnected) return;
      for (const [cardYear, nodes] of cardMap.entries()) {
        if (activeEditingYear === cardYear) {
          nodes.bodyEl.removeClass("is-preview-truncated");
          continue;
        }
        const mdEl = nodes.bodyEl.querySelector<HTMLElement>(".fyc-card-markdown");
        if (!mdEl || !mdEl.isConnected) {
          nodes.bodyEl.removeClass("is-preview-truncated");
          continue;
        }
        const availableH = Math.min(
          mdEl.clientHeight,
          nodes.bodyEl.clientHeight || mdEl.clientHeight
        );
        const isOverflowing =
          !isSingleFocus && availableH > 0 && mdEl.scrollHeight > availableH + 2;
        nodes.bodyEl.toggleClass("is-preview-truncated", isOverflowing);
      }
    });
  };

  const animateAllCardHeights = (
    beforeHeights: Map<number, number>,
    durationMs: number,
    options?: {
      alignToNextFrame?: boolean;
      revealEl?: Element | null;
      revealFromOpacity?: number;
      revealTranslateY?: number;
    }
  ): Promise<void> =>
    animateCardHeightTransitions(cardMap.entries(), beforeHeights, {
      durationMs,
      reducedMotion: prefersReducedMotion(),
      alignToNextFrame: options?.alignToNextFrame,
      revealEl: options?.revealEl,
      revealFromOpacity: options?.revealFromOpacity,
      revealTranslateY: options?.revealTranslateY,
      onComplete: refreshAllCardTruncations,
    });

  const mobileScrollEl = Platform.isMobile ? getMobileScrollContainer() : null;
  if (Platform.isMobile) {
    mobileScrollEl?.addEventListener("touchmove", mobileAligner.handleTouchMove, {
      passive: true,
    });
  }

  renderComponent.register(() => {
    mobileAligner.destroy();
    if (Platform.isMobile) {
      mobileScrollEl?.removeEventListener("touchmove", mobileAligner.handleTouchMove);
      mobileScrollEl?.removeClass("is-mobile-editing");
    }
    for (const cardYear of cardMap.keys()) {
      stopCardHeightAnimation(cardYear);
    }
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
          ensureFile: () => index.ensureDayFile(month, day),
          disallowImages: true,
          lightboxTitle: `${formatMonthDay(month, day)} · ${strings.rightPageBadge}`,
          enableBackdropBlur: opts.enableBackdropBlur,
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
    const targetYear = isRightPage ? undefined : (activeEditingYear ?? focusYear);
    void (async () => {
      if (isRightPage) {
        clearRightDebounce();
        await performRightSave(true);
      } else {
        await activeYearFinishEdit?.();
      }
      await index.openDayNote(month, day, targetYear);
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
    card.createDiv({
      cls: "fyc-year-card-accent",
      attr: { "aria-hidden": "true" },
    });
    cardMap.set(year, { cardEl: card, bodyEl: cardBody, heightAnim: null });

    let activeEditCleanup: (() => void) | null = null;
    renderComponent.register(() => {
      stopCardHeightAnimation(year);
      activeEditCleanup?.();
      activeEditCleanup = null;
    });

    const applyCardContentState = (hasContent: boolean) => {
      card.toggleClass("has-content", hasContent);
      card.toggleClass("is-empty", !hasContent);
    };

    const renderReadMode = async (): Promise<void> => {
      card.removeClass("is-editing");
      cardBody.removeClass("is-preview-truncated");
      cardBody.removeClass("has-media-preview");
      cardBody.empty();

      const latestEntry = index.getEntry(month, day);
      const section = latestEntry?.sections.get(year);
      const hasContent = Boolean(section?.hasContent);
      const images = hasContent && section ? extractImagesFromMarkdown(section.content) : [];
      const textOnlyMarkdown =
        hasContent && section ? stripImagesFromMarkdown(section.content) : "";

      applyCardContentState(hasContent);
      statusEl.setText(
        showCardCharCount && hasContent && section
          ? section.charCount > 0
            ? strings.charCount(section.charCount)
            : images.length > 0
              ? strings.imageCountShort(images.length)
              : ""
          : ""
      );
      updatePanelProgress();

      if (images.length > 0) {
        const hasText = textOnlyMarkdown.trim().length > 0;
        cardBody.addClass("has-media-preview");
        const previewRow = cardBody.createDiv({
          cls: hasText ? "fyc-card-preview-row" : "fyc-card-preview-row is-media-only",
        });
        if (hasText) {
          const mainCol = previewRow.createDiv({ cls: "fyc-card-preview-main" });
          const mdEl = mainCol.createDiv({ cls: "fyc-card-markdown markdown-rendered" });
          await MarkdownRenderer.render(
            app,
            textOnlyMarkdown,
            mdEl,
            latestEntry?.filePath ?? "",
            renderComponent
          );
        }
        renderPolaroidStack(previewRow, {
          app,
          refs: images,
          sourcePath: latestEntry?.filePath ?? "",
          mediaOnly: !hasText,
          lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
          enableBackdropBlur: opts.enableBackdropBlur,
        });
      } else if (hasContent && section) {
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
      refreshAllCardTruncations();
    };

    const enterEditMode = () => {
      if (card.hasClass("is-editing")) return;
      const beforeHeights = snapshotAllCardHeights();
      activeEditCleanup?.();
      activeEditCleanup = null;

      card.addClass("is-editing");
      activeEditingYear = year;
      syncListEditingState();
      cardBody.removeClass("is-preview-truncated");
      cardBody.removeClass("has-media-preview");
      cardBody.empty();

      const latestEntry = index.getEntry(month, day);
      const currentContent = latestEntry?.sections.get(year)?.content ?? "";
      const initialImages = extractImagesFromMarkdown(currentContent).map((ref) => ref.raw);
      const initialText = stripImagesFromMarkdown(currentContent);
      const entryAf = latestEntry?.filePath
        ? app.vault.getAbstractFileByPath(latestEntry.filePath)
        : null;
      const entryFile = entryAf instanceof TFile ? entryAf : null;

      let latestTextDraft = initialText;
      let latestImageLinks = [...initialImages];
      let latestDraft = composeSectionWithImages(latestTextDraft, latestImageLinks);
      let lastSavedContent = latestDraft;
      let isClosing = false;
      let debounceTimer: number | null = null;
      let blurCheckTimer: number | null = null;
      let outsideTimer: number | null = null;
      let activeSavePromise: Promise<void> | null = null;
      let pendingTap: { x: number; y: number; time: number; pointerId: number } | null = null;
      let sectionEditor: EmbeddedSectionEditor | null = null;
      let mediaTray: EditMediaTrayController | null = null;

      const OUTSIDE_IGNORE_SELECTOR =
        ".mobile-toolbar, .suggestion-container, .prompt, .menu, .modal-container, .popover, .fyc-flip-page-btn, .fyc-lightbox-backdrop";

      const isVisibleOverlayOpen = (): boolean => hasExternalOverlayOpen();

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
        if (!showCardCharCount) {
          statusEl.setText("");
          return;
        }
        const { charCount, imageCount } = computeContentMetrics(latestDraft);
        if (stateText) {
          statusEl.setText(strings.charCountWithState(charCount, stateText));
        } else if (charCount > 0) {
          statusEl.setText(strings.charCount(charCount));
        } else if (imageCount > 0) {
          statusEl.setText(strings.imageCountShort(imageCount));
        } else {
          statusEl.setText(strings.charCount(0));
        }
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
            mediaTray?.refresh();
            const { charCount } = computeContentMetrics(latestDraft);
            if (!isClosing && latestDraft === snapshot) {
              statusEl.setText(
                showCardCharCount ? strings.charCountWithState(charCount, strings.stateSaved) : ""
              );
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
        if (mediaTray) {
          mediaTray.destroy();
          mediaTray = null;
        }
        if (activeEditCleanup === cleanupListeners) {
          activeEditCleanup = null;
        }
        if (activeYearFinishEdit === finishEditing) {
          activeYearFinishEdit = null;
        }
        if (activeEditingYear === year) {
          activeEditingYear = null;
        }
      };

      const finishEditing = async (options?: {
        durationMs?: number;
        awaitAnimation?: boolean;
      }) => {
        if (isClosing) return;
        isClosing = true;
        mobileAligner.cancel();
        const beforeHeights = snapshotAllCardHeights();
        if (sectionEditor) {
          latestTextDraft = sectionEditor.getValue();
        }
        latestDraft = composeSectionWithImages(latestTextDraft, latestImageLinks);
        cleanupListeners();
        await performSave();
        await renderReadMode();
        syncListEditingState();
        const durationMs = options?.durationMs ?? 190;
        const animDone = animateAllCardHeights(beforeHeights, durationMs, {
          alignToNextFrame: false,
          revealEl: cardBody.firstElementChild,
          revealFromOpacity: 0.45,
        });
        if (options?.awaitAnimation) {
          await animDone;
        }
        opts.onEditEnd?.();
      };

      const onOutsidePointerDown = (evt: PointerEvent) => {
        if (isClosing || Platform.isMobile) return;
        const target = evt.target as HTMLElement | null;
        if (!target) return;
        if (card.contains(target)) return;
        if (target.closest(OUTSIDE_IGNORE_SELECTOR) || isExternalOverlayTarget(target)) return;
        if (isVisibleOverlayOpen()) return;
        void finishEditing();
      };

      const onMobilePointerDown = (evt: PointerEvent) => {
        if (isClosing || !Platform.isMobile) return;
        const target = evt.target as HTMLElement | null;
        if (
          !target ||
          card.contains(target) ||
          target.closest(OUTSIDE_IGNORE_SELECTOR) ||
          isExternalOverlayTarget(target) ||
          isVisibleOverlayOpen()
        ) {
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
        if (
          !target ||
          card.contains(target) ||
          target.closest(OUTSIDE_IGNORE_SELECTOR) ||
          isExternalOverlayTarget(target) ||
          isVisibleOverlayOpen()
        ) {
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
        value: initialText,
        placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-inline" : "desktop"),
        sourceMode: editorSourceMode,
        minHeightPx: isSingleFocus ? (Platform.isMobile ? 168 : 240) : 116,
        ensureFile: () => index.ensureDayFile(month, day),
        imageSaveOptions: {
          imagesFolderPath: index.getImagesFolderPath(),
          date: { year, month, day },
        },
        onImagesInserted: (links) => {
          mediaTray?.appendLinks(links);
        },
        lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
        enableBackdropBlur: opts.enableBackdropBlur,
        onChange: (value, composing) => {
          latestTextDraft = value;
          latestDraft = composeSectionWithImages(latestTextDraft, latestImageLinks);
          if (!composing) {
            updateEditingStatus(strings.stateEditing);
            scheduleAutoSave();
          }
        },
        onCompositionEnd: (value) => {
          latestTextDraft = value;
          latestDraft = composeSectionWithImages(latestTextDraft, latestImageLinks);
          updateEditingStatus(strings.stateEditing);
          scheduleAutoSave();
        },
        onFocus: () => {
          clearBlurCheck();
          if (Platform.isMobile && activeEditingYear === year) {
            mobileAligner.schedule();
          }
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
            sectionEditor?.isFilePickerOpen() ||
            (related &&
              (card.contains(related) ||
                isExternalOverlayTarget(related) ||
                related.closest(
                  ".suggestion-container, .prompt, .menu, .fyc-flip-page-btn, .fyc-lightbox-backdrop"
                )))
          ) {
            return;
          }
          blurCheckTimer = window.setTimeout(() => {
            blurCheckTimer = null;
            if (isClosing || !sectionEditor) return;
            const activeEl = activeDocument.activeElement;
            if (
              sectionEditor.isFilePickerOpen() ||
              card.contains(activeEl) ||
              isExternalOverlayTarget(activeEl) ||
              activeEl?.closest(".fyc-flip-page-btn") ||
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

      mediaTray = mountCardMediaTray({
        app,
        index,
        month,
        day,
        year,
        containerEl: cardBody,
        initialRawLinks: initialImages,
        lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
        enableBackdropBlur: opts.enableBackdropBlur,
        getEditor: () => sectionEditor,
        shouldRestoreFocus: () => !isClosing,
        onLinksChange: (nextLinks) => {
          latestImageLinks = nextLinks;
          latestDraft = composeSectionWithImages(latestTextDraft, latestImageLinks);
          updateEditingStatus(strings.stateEditing);
          scheduleAutoSave();
        },
        onBeforeTrashSave: async () => {
          clearDebounce();
          await performSave();
        },
      });

      updateEditingStatus();

      void animateAllCardHeights(beforeHeights, 220, {
        alignToNextFrame: true,
        revealEl: cardBody.firstElementChild,
        revealFromOpacity: 0.4,
        revealTranslateY: 3,
      });

      if (Platform.isMobile) {
        sectionEditor.focus(true);
        mobileAligner.schedule();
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
      if (target && target.closest("a, .fyc-polaroid-stack, .fyc-polaroid-fan")) return;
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
