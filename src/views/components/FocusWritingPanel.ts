import { App, Component, MarkdownRenderer, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import {
  composeSectionWithImages,
  extractImagesFromMarkdown,
  stripImagesFromMarkdown,
} from "../../parser/imageUtils";
import { computeContentMetrics } from "../../parser/sectionParser";
import { OriginRect, YearFilter } from "../../types";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import {
  EditMediaTrayController,
  hasExternalOverlayOpen,
  isExternalOverlayTarget,
  mountCardMediaTray,
  renderPolaroidStack,
} from "./imageMedia";
import {
  animateCardHeightTransitions,
  createMobileKeyboardAligner,
  getYearRelationBadge,
  getYearSlotIndex,
  playPageTurnIn,
  playPageTurnOut,
  sampleSpringProgress,
  stopCardHeightAnimEntry,
} from "./yearVisuals";

const NARROW_SPREAD_BREAKPOINT = 820;

export interface FocusWritingController {
  flushSaves: () => Promise<void>;
  flushAndDestroy: () => Promise<void>;
  destroyWithoutAwait: () => void;
  focusEditor: (pane?: "left" | "right") => void;
  setContainerWidth: (width: number) => void;
  getState: () => {
    activeYear: number | null;
    lastActiveYear: number;
    isSpreadOpen: boolean;
    isNarrow: boolean;
  };
  playExitAnimation: (targetRect: OriginRect | null, returnToRightPage?: boolean) => Promise<void>;
}

export interface FocusWritingPanelOptions {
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
  enableVisualEffects?: boolean;
  spreadOpen?: boolean;
  containerWidth?: number;
  initialEditingYear?: number | null;
  focusRightPage?: boolean;
  expandOriginRect?: OriginRect | null;
  expandFromRightPage?: boolean;
  onSpreadChange?: (open: boolean) => void;
  onExitFocusMode: () => void;
}

interface FocusYearCardNodes {
  year: number;
  cardEl: HTMLElement;
  statusEl: HTMLElement;
  bodyEl: HTMLElement;
  heightAnim: Animation | null;
  cancelPendingHeightAnim?: (() => void) | null;
}

export function renderFocusWritingPanel(
  container: HTMLElement,
  opts: FocusWritingPanelOptions
): FocusWritingController {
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
  const slot = getYearSlotIndex(focusYear, configuredYears);
  const visibleYears = yearFilter === "focus" ? [focusYear] : configuredYears;
  const isSingleFocus = visibleYears.length === 1;
  const sourceMode = Boolean(opts.sourceMode);
  const showCardCharCount = opts.showCardCharCount !== false;

  const computeNarrow = (width: number): boolean =>
    Platform.isMobile || (width > 0 && width < NARROW_SPREAD_BREAKPOINT);

  const prefersReducedMotion = (): boolean =>
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const getEntryFile = (): TFile | null => {
    const latest = index.getEntry(month, day);
    if (!latest?.filePath) return null;
    const af = app.vault.getAbstractFileByPath(latest.filePath);
    return af instanceof TFile ? af : null;
  };

  const stage = container.createDiv({ cls: "fyc-focus-stage" });
  const book = stage.createDiv({ cls: `fyc-focus-book fyc-year-slot-${slot}` });

  // Left page: 5-year (or single-year) cards for this date
  const leftPage = book.createDiv({ cls: "fyc-focus-page fyc-focus-left-page" });
  const leftInner = leftPage.createDiv({ cls: "fyc-focus-page-inner fyc-focus-left-inner" });
  const leftShade = leftPage.createDiv({
    cls: "fyc-page-turn-shade",
    attr: { "aria-hidden": "true" },
  });
  const header = leftInner.createDiv({ cls: "fyc-focus-header" });
  const titleGroup = header.createDiv({ cls: "fyc-focus-title-group" });
  titleGroup.createSpan({ cls: "fyc-focus-date", text: formatMonthDay(month, day) });

  const openNoteBtn = titleGroup.createEl("button", {
    cls: "fyc-icon-btn fyc-inline-open-note-btn",
    attr: {
      type: "button",
      title: strings.openHeadingTitle,
    },
  });
  setIcon(openNoteBtn, "file-symlink");

  const progressEl = titleGroup.createSpan({ cls: "fyc-cards-progress" });

  const actions = header.createDiv({ cls: "fyc-focus-actions fyc-focus-left-actions" });
  const spreadBtn = actions.createEl("button", {
    cls: "fyc-icon-btn fyc-flip-page-btn",
    attr: { type: "button", "aria-pressed": "false" },
  });
  setIcon(spreadBtn, "book-open");

  const leftMinimizeBtn = actions.createEl("button", {
    cls: "fyc-icon-btn fyc-minimize-focus-btn",
    attr: {
      type: "button",
      title: strings.focusModeExitTitle,
    },
  });
  setIcon(leftMinimizeBtn, "minimize-2");

  const leftBodyEl = leftInner.createDiv({ cls: "fyc-focus-left-body" });
  const cardsList = leftBodyEl.createDiv({
    cls: `fyc-focus-cards-list ${isSingleFocus ? "is-single-focus" : ""}`.trim(),
  });

  // Right page: Hobonichi-style free blank spread (distraction-free, no footer or word count)
  const rightPage = book.createDiv({ cls: "fyc-focus-page fyc-focus-right-page is-hidden" });
  const rightInner = rightPage.createDiv({ cls: "fyc-focus-page-inner fyc-focus-right-inner" });
  const rightShade = rightPage.createDiv({
    cls: "fyc-page-turn-shade",
    attr: { "aria-hidden": "true" },
  });
  const rightHeader = rightInner.createDiv({ cls: "fyc-focus-header fyc-focus-right-header" });

  const rightActions = rightHeader.createDiv({ cls: "fyc-focus-actions fyc-focus-right-actions" });

  const rightSpreadBtn = rightActions.createEl("button", {
    cls: "fyc-icon-btn fyc-flip-page-btn is-active",
    attr: {
      type: "button",
      "aria-pressed": "true",
      title: strings.zenSpreadCloseTitle,
    },
  });
  setIcon(rightSpreadBtn, "book-open");

  const rightMinimizeBtn = rightActions.createEl("button", {
    cls: "fyc-icon-btn fyc-minimize-focus-btn",
    attr: {
      type: "button",
      title: strings.focusModeExitTitle,
    },
  });
  setIcon(rightMinimizeBtn, "minimize-2");

  const rightBodyEl = rightInner.createDiv({ cls: "fyc-focus-body fyc-focus-right-body" });

  const initialEntry = index.getEntry(month, day);
  const initialRightContent = initialEntry?.rightPage?.content ?? "";

  let activeYear: number | null = null;
  let lastActiveYear = visibleYears.includes(focusYear) ? focusYear : (visibleYears[0] ?? focusYear);
  let activeEditor: EmbeddedSectionEditor | null = null;
  let activeMediaTray: EditMediaTrayController | null = null;
  let activeTextDraft = "";
  let activeImageLinks: string[] = [];
  let activeDraft = "";
  let activeLastSaved = "";
  let rightDraft = initialRightContent;
  let rightLastSaved = initialRightContent;

  let isDestroyed = false;
  let isSpreadOpen = Boolean(opts.spreadOpen);
  let isNarrow = computeNarrow(opts.containerWidth ?? container.clientWidth);
  let isTogglingSpread = false;
  let switchToken = 0;

  let leftDebounceTimer: number | null = null;
  let rightDebounceTimer: number | null = null;
  let saveChain: Promise<void> = Promise.resolve();
  let rightEditor: EmbeddedSectionEditor | null = null;
  let activeSpreadAnims: Animation[] = [];

  const cardMap = new Map<number, FocusYearCardNodes>();

  const mobileAligner = createMobileKeyboardAligner({
    getScrollContainer: () => container,
    getTargetEl: () => (activeYear !== null ? (cardMap.get(activeYear)?.cardEl ?? null) : null),
    isActive: () => !isDestroyed && activeYear !== null,
    reducedMotion: prefersReducedMotion,
  });

  const clearUnfoldState = () => {
    stage.removeClass("is-turning-spread");
    book.removeClass("is-turning-spread");
    book.removeClass("is-unfolding-left");
    book.removeClass("is-returning-right");
    book.removeClass("is-unfolding");
    leftPage.removeClass("is-unfolding");
    rightPage.removeClass("is-unfolding");
    leftPage.setCssProps({ "--fyc-unfold-width": "" });
    rightPage.setCssProps({ "--fyc-unfold-width": "" });
  };

  const cancelSpreadAnims = () => {
    for (const anim of activeSpreadAnims) {
      anim.cancel();
    }
    activeSpreadAnims = [];
    clearUnfoldState();
  };

  const stopCardHeightAnimation = (year: number) => {
    const nodes = cardMap.get(year);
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

  const animateAllCardHeights = (
    beforeHeights: Map<number, number>,
    durationMs: number,
    options?: {
      alignToNextFrame?: boolean;
      revealEl?: Element | null;
      revealFromOpacity?: number;
      revealTranslateY?: number;
      onComplete?: () => void;
    }
  ): Promise<void> =>
    animateCardHeightTransitions(cardMap.entries(), beforeHeights, {
      durationMs,
      reducedMotion: prefersReducedMotion(),
      alignToNextFrame: options?.alignToNextFrame,
      revealEl: options?.revealEl,
      revealFromOpacity: options?.revealFromOpacity,
      revealTranslateY: options?.revealTranslateY,
      onComplete: () => {
        refreshAllCardTruncations();
        options?.onComplete?.();
      },
    });

  const isVisibleOverlayOpen = (): boolean => hasExternalOverlayOpen();

  const clearLeftDebounce = () => {
    if (leftDebounceTimer !== null) {
      window.clearTimeout(leftDebounceTimer);
      leftDebounceTimer = null;
    }
  };

  const clearRightDebounce = () => {
    if (rightDebounceTimer !== null) {
      window.clearTimeout(rightDebounceTimer);
      rightDebounceTimer = null;
    }
  };

  const syncEditorFiles = () => {
    const af = getEntryFile();
    if (!af) return;
    activeEditor?.setFile(af);
    rightEditor?.setFile(af);
  };

  const enqueueSave = (task: () => Promise<void>): Promise<void> => {
    const next = saveChain.then(task, task);
    saveChain = next.catch(() => undefined);
    return next;
  };

  const updateProgress = () => {
    const latestEntry = index.getEntry(month, day);
    const filledCount = configuredYears.filter((y) => {
      if (y === activeYear && activeEditor) {
        return computeContentMetrics(activeDraft).hasContent;
      }
      return Boolean(latestEntry?.sections.get(y)?.hasContent);
    }).length;
    progressEl.setText(strings.yearsFilledProgress(filledCount, configuredYears.length));
  };

  const updateActiveCardStatus = (stateText?: string) => {
    if (activeYear === null) return;
    const nodes = cardMap.get(activeYear);
    if (!nodes) return;
    if (!showCardCharCount) {
      nodes.statusEl.setText("");
      return;
    }
    const { charCount, imageCount } = computeContentMetrics(activeDraft);
    if (stateText) {
      nodes.statusEl.setText(strings.charCountWithState(charCount, stateText));
    } else if (charCount > 0) {
      nodes.statusEl.setText(strings.charCount(charCount));
    } else if (imageCount > 0) {
      nodes.statusEl.setText(strings.imageCountShort(imageCount));
    } else {
      nodes.statusEl.setText(strings.charCount(0));
    }
  };

  const updateSpreadButtons = () => {
    const hasRight =
      isSpreadOpen && rightEditor
        ? computeContentMetrics(rightEditor.getValue()).hasContent
        : Boolean(index.getEntry(month, day)?.rightPage?.hasContent);
    spreadBtn.removeClass("is-active");
    spreadBtn.toggleClass("has-right-page", hasRight);
    spreadBtn.setAttr("aria-pressed", "false");
    spreadBtn.setAttr("title", strings.zenSpreadOpenTitle);

    rightSpreadBtn.addClass("is-active");
    rightSpreadBtn.removeClass("has-right-page");
    rightSpreadBtn.setAttr("aria-pressed", "true");
    rightSpreadBtn.setAttr("title", strings.zenSpreadCloseTitle);
  };

  const applyCardContentState = (cardEl: HTMLElement, hasContent: boolean) => {
    cardEl.toggleClass("has-content", hasContent);
    cardEl.toggleClass("is-empty", !hasContent);
  };

  const performYearSave = (
    year: number,
    explicitSnapshot?: string,
    compareExpected?: string
  ): Promise<void> =>
    enqueueSave(async () => {
      const snapshot =
        explicitSnapshot !== undefined
          ? explicitSnapshot
          : year === activeYear && activeEditor && !isDestroyed
            ? composeSectionWithImages(activeEditor.getValue(), activeImageLinks)
            : activeDraft;
      if (year === activeYear) {
        if (explicitSnapshot === undefined && activeEditor && !isDestroyed) {
          activeTextDraft = activeEditor.getValue();
        }
        activeDraft = snapshot;
        if (snapshot === activeLastSaved) return;
      } else if (compareExpected !== undefined && snapshot === compareExpected) {
        return;
      }

      if (!isDestroyed && year === activeYear) {
        updateActiveCardStatus(strings.stateSaving);
      }

      try {
        await index.saveYearContent(month, day, year, snapshot, { silent: true });
        if (year === activeYear) {
          activeLastSaved = snapshot;
        }
        if (!isDestroyed) {
          syncEditorFiles();
          activeMediaTray?.refresh();
          updateProgress();
          if (year === activeYear && activeDraft === snapshot) {
            updateActiveCardStatus(strings.stateSaved);
          }
        }
      } catch (err) {
        console.error("Failed to save focus year content:", err);
        new Notice(strings.noticeSaveFailed);
        if (!isDestroyed && year === activeYear) {
          updateActiveCardStatus(strings.stateSaveFailed);
        }
      }
    });

  const performRightSave = (): Promise<void> =>
    enqueueSave(async () => {
      if (!isDestroyed && rightEditor) {
        rightDraft = rightEditor.getValue();
      }
      const snapshot = rightDraft;
      if (snapshot === rightLastSaved) return;

      try {
        await index.saveRightPageContent(month, day, snapshot, { silent: true });
        rightLastSaved = snapshot;
        if (!isDestroyed) {
          syncEditorFiles();
          updateSpreadButtons();
        }
      } catch (err) {
        console.error("Failed to save focus right page content:", err);
        new Notice(strings.noticeSaveFailed);
      }
    });

  const scheduleLeftAutoSave = (year: number) => {
    clearLeftDebounce();
    leftDebounceTimer = window.setTimeout(() => {
      leftDebounceTimer = null;
      if (activeYear === year) {
        void performYearSave(year);
      }
    }, 500);
  };

  const scheduleRightAutoSave = () => {
    clearRightDebounce();
    rightDebounceTimer = window.setTimeout(() => {
      rightDebounceTimer = null;
      void performRightSave();
    }, 500);
  };

  const syncListEditingState = (keepMobileEditingStage = false) => {
    cardsList.toggleClass("has-editing-card", activeYear !== null);
    if (Platform.isMobile) {
      stage.toggleClass("is-mobile-editing", activeYear !== null || keepMobileEditingStage);
    }
  };

  const refreshAllCardTruncations = () => {
    if (isDestroyed) return;
    window.requestAnimationFrame(() => {
      if (isDestroyed) return;
      for (const [cardYear, nodes] of cardMap.entries()) {
        if (activeYear === cardYear) {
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

  const renderCardPreview = async (year: number): Promise<void> => {
    const nodes = cardMap.get(year);
    if (!nodes || isDestroyed) return;
    nodes.cardEl.removeClass("is-editing");
    nodes.bodyEl.removeClass("is-preview-truncated");
    nodes.bodyEl.removeClass("has-media-preview");
    nodes.bodyEl.empty();

    const latestEntry = index.getEntry(month, day);
    const section = latestEntry?.sections.get(year);
    const hasContent = Boolean(section?.hasContent);
    const images = hasContent && section ? extractImagesFromMarkdown(section.content) : [];
    const textOnlyMarkdown =
      hasContent && section ? stripImagesFromMarkdown(section.content) : "";

    applyCardContentState(nodes.cardEl, hasContent);
    nodes.statusEl.setText(
      showCardCharCount && hasContent && section
        ? section.charCount > 0
          ? strings.charCount(section.charCount)
          : images.length > 0
            ? strings.imageCountShort(images.length)
            : ""
        : ""
    );
    updateProgress();

    if (images.length > 0) {
      const hasText = textOnlyMarkdown.trim().length > 0;
      nodes.bodyEl.addClass("has-media-preview");
      const previewRow = nodes.bodyEl.createDiv({
        cls: hasText ? "fyc-card-preview-row" : "fyc-card-preview-row is-media-only",
      });
      let mdEl: HTMLElement | null = null;
      if (hasText) {
        const mainCol = previewRow.createDiv({ cls: "fyc-card-preview-main" });
        mdEl = mainCol.createDiv({ cls: "fyc-card-markdown markdown-rendered" });
        await MarkdownRenderer.render(
          app,
          textOnlyMarkdown,
          mdEl,
          latestEntry?.filePath ?? "",
          renderComponent
        );
      }
      if (isDestroyed || activeYear === year) return;
      renderPolaroidStack(previewRow, {
        app,
        refs: images,
        sourcePath: latestEntry?.filePath ?? "",
        mediaOnly: !hasText,
        lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
        enableBackdropBlur: opts.enableVisualEffects,
      });
      if (mdEl) {
        const renderedEl = mdEl;
        const updateTruncation = () => {
          if (isDestroyed || activeYear === year || !renderedEl.isConnected) return;
          const availableH = Math.min(
            renderedEl.clientHeight,
            nodes.bodyEl.clientHeight || renderedEl.clientHeight
          );
          const isOverflowing =
            !isSingleFocus && availableH > 0 && renderedEl.scrollHeight > availableH + 2;
          nodes.bodyEl.toggleClass("is-preview-truncated", isOverflowing);
        };
        updateTruncation();
        window.requestAnimationFrame(updateTruncation);
      }
    } else if (hasContent && section) {
      const mdEl = nodes.bodyEl.createDiv({ cls: "fyc-card-markdown markdown-rendered" });
      await MarkdownRenderer.render(
        app,
        section.content,
        mdEl,
        latestEntry?.filePath ?? "",
        renderComponent
      );
      if (isDestroyed || activeYear === year) return;
      const updateTruncation = () => {
        if (isDestroyed || activeYear === year || !mdEl.isConnected) return;
        const availableH = Math.min(
          mdEl.clientHeight,
          nodes.bodyEl.clientHeight || mdEl.clientHeight
        );
        const isOverflowing =
          !isSingleFocus && availableH > 0 && mdEl.scrollHeight > availableH + 2;
        nodes.bodyEl.toggleClass("is-preview-truncated", isOverflowing);
      };
      updateTruncation();
      window.requestAnimationFrame(updateTruncation);
    } else {
      nodes.bodyEl.createDiv({
        cls: "fyc-card-placeholder",
        text: strings.cardPlaceholder(year),
      });
    }
  };

  const destroyActiveEditorSync = (
    keepMobileEditingStage = false
  ): { year: number; snapshot: string; lastSaved: string } | null => {
    clearLeftDebounce();
    if (activeYear === null) return null;
    const year = activeYear;
    if (activeEditor) {
      activeTextDraft = activeEditor.getValue();
      activeDraft = composeSectionWithImages(activeTextDraft, activeImageLinks);
      activeEditor.destroy();
      activeEditor = null;
    }
    if (activeMediaTray) {
      activeMediaTray.destroy();
      activeMediaTray = null;
    }
    const snapshot = activeDraft;
    const lastSaved = activeLastSaved;
    activeTextDraft = "";
    activeImageLinks = [];
    activeYear = null;
    syncListEditingState(keepMobileEditingStage);
    return { year, snapshot, lastSaved };
  };

  const collapseActiveCard = async (options?: {
    durationMs?: number;
    awaitAnimation?: boolean;
    keepToken?: boolean;
    skipHeightAnimation?: boolean;
  }): Promise<void> => {
    if (isDestroyed || activeYear === null) return;
    const durationMs = options?.durationMs ?? 190;
    const token = options?.keepToken ? switchToken : ++switchToken;
    const closingYear = activeYear;
    const nodes = cardMap.get(closingYear);
    if (!nodes) return;

    if (!options?.keepToken) {
      mobileAligner.cancel();
    }

    const beforeHeights = options?.skipHeightAnimation ? null : snapshotAllCardHeights();
    const flushed = destroyActiveEditorSync(Boolean(options?.keepToken));
    if (flushed && flushed.snapshot !== flushed.lastSaved) {
      await performYearSave(flushed.year, flushed.snapshot, flushed.lastSaved);
    }
    if (isDestroyed || token !== switchToken) return;

    await renderCardPreview(closingYear);
    if (isDestroyed || token !== switchToken) return;

    const animDone = beforeHeights
      ? animateAllCardHeights(beforeHeights, durationMs, { alignToNextFrame: false })
      : Promise.resolve();
    if (options?.awaitAnimation) {
      await animDone;
    }
  };

  const openYearCard = async (
    year: number,
    cursorPos: boolean | "start" | "end" = "end",
    animate = true
  ): Promise<void> => {
    if (isDestroyed) return;
    const nodes = cardMap.get(year);
    if (!nodes) return;

    if (activeYear === year && activeEditor) {
      activeEditor.focus(cursorPos);
      if (Platform.isMobile) {
        mobileAligner.schedule();
      }
      return;
    }

    const token = ++switchToken;
    const beforeHeights = animate ? snapshotAllCardHeights() : null;

    if (activeYear !== null && activeYear !== year) {
      await collapseActiveCard({
        durationMs: 0,
        awaitAnimation: false,
        keepToken: true,
        skipHeightAnimation: true,
      });
      if (isDestroyed || token !== switchToken) return;
    }

    const latestEntry = index.getEntry(month, day);
    const currentContent = latestEntry?.sections.get(year)?.content ?? "";
    const hasContent = Boolean(latestEntry?.sections.get(year)?.hasContent);

    activeYear = year;
    lastActiveYear = year;
    syncListEditingState();
    activeImageLinks = extractImagesFromMarkdown(currentContent).map((ref) => ref.raw);
    activeTextDraft = stripImagesFromMarkdown(currentContent);
    activeDraft = composeSectionWithImages(activeTextDraft, activeImageLinks);
    activeLastSaved = activeDraft;

    applyCardContentState(nodes.cardEl, hasContent);
    nodes.cardEl.addClass("is-editing");
    nodes.bodyEl.removeClass("is-preview-truncated");
    nodes.bodyEl.removeClass("has-media-preview");
    nodes.bodyEl.empty();
    updateActiveCardStatus();

    const editor = new EmbeddedSectionEditor({
      app,
      containerEl: nodes.bodyEl,
      file: getEntryFile(),
      value: activeTextDraft,
      placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-inline" : "desktop"),
      sourceMode,
      minHeightPx: isSingleFocus
        ? Platform.isMobile
          ? 160
          : 240
        : Platform.isMobile
          ? 110
          : 140,
      ensureFile: () => index.ensureDayFile(month, day),
      imageSaveOptions: {
        imagesFolderPath: index.getImagesFolderPath(),
        date: { year, month, day },
      },
      onImagesInserted: (links) => {
        activeMediaTray?.appendLinks(links);
      },
      lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
      enableBackdropBlur: opts.enableVisualEffects,
      onChange: (value, composing) => {
        activeTextDraft = value;
        activeDraft = composeSectionWithImages(activeTextDraft, activeImageLinks);
        updateProgress();
        if (!composing) {
          updateActiveCardStatus(strings.stateEditing);
          scheduleLeftAutoSave(year);
        }
      },
      onCompositionEnd: (value) => {
        activeTextDraft = value;
        activeDraft = composeSectionWithImages(activeTextDraft, activeImageLinks);
        updateProgress();
        updateActiveCardStatus(strings.stateEditing);
        scheduleLeftAutoSave(year);
      },
      onFocus: () => {
        if (Platform.isMobile && activeYear === year) {
          mobileAligner.schedule();
        }
      },
      onBlur: () => {
        clearLeftDebounce();
        if (activeYear === year) {
          void performYearSave(year);
        }
      },
      onSubmitOrEscape: () => {
        clearLeftDebounce();
        if (activeYear === year) {
          void performYearSave(year);
        }
      },
    });
    activeEditor = editor;

    activeMediaTray = mountCardMediaTray({
      app,
      index,
      month,
      day,
      year,
      containerEl: nodes.bodyEl,
      initialRawLinks: activeImageLinks,
      lightboxTitle: `${year} · ${formatMonthDay(month, day)}`,
      enableBackdropBlur: opts.enableVisualEffects,
      getEditor: () => activeEditor,
      shouldRestoreFocus: () => !isDestroyed && activeYear === year,
      onLinksChange: (nextLinks) => {
        activeImageLinks = nextLinks;
        activeDraft = composeSectionWithImages(activeTextDraft, activeImageLinks);
        updateProgress();
        updateActiveCardStatus(strings.stateEditing);
        scheduleLeftAutoSave(year);
      },
      onBeforeTrashSave: async () => {
        clearLeftDebounce();
        await performYearSave(year);
      },
    });

    if (animate && beforeHeights) {
      void animateAllCardHeights(beforeHeights, 220, {
        alignToNextFrame: true,
        revealEl: nodes.bodyEl.firstElementChild,
        revealFromOpacity: 0.4,
        revealTranslateY: 3,
        onComplete: () => {
          if (
            !isDestroyed &&
            !Platform.isMobile &&
            leftBodyEl.scrollHeight > leftBodyEl.clientHeight + 2
          ) {
            nodes.cardEl.scrollIntoView({ block: "nearest", behavior: "auto" });
          }
        },
      });
    }

    if (Platform.isMobile) {
      editor.focus(cursorPos);
      mobileAligner.schedule();
    } else {
      window.requestAnimationFrame(() => {
        if (!isDestroyed && activeYear === year && activeEditor === editor) {
          editor.focus(cursorPos);
        }
      });
    }
  };

  // Build 5-year (or single-year) cards on the left page
  for (const year of visibleYears) {
    const cardSlot = getYearSlotIndex(year, configuredYears);
    const relation = getYearRelationBadge(year, focusYear);
    const initialSection = initialEntry?.sections.get(year);
    const weekday = initialSection?.weekdayLabel || getLocalizedWeekday(year, month, day, locale);

    const cardEl = cardsList.createDiv({
      cls: ["fyc-year-card", `fyc-year-slot-${cardSlot}`, year === focusYear ? "is-focus-year" : ""]
        .filter(Boolean)
        .join(" "),
    });

    const cardHeader = cardEl.createDiv({ cls: "fyc-year-card-header" });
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

    const bodyEl = cardEl.createDiv({ cls: "fyc-year-card-body" });
    cardEl.createDiv({
      cls: "fyc-year-card-accent",
      attr: { "aria-hidden": "true" },
    });

    cardEl.addEventListener("click", (evt) => {
      evt.stopPropagation();
      const target = evt.target;
      if (
        target instanceof HTMLElement &&
        target.closest("a, .fyc-polaroid-stack, .fyc-polaroid-fan")
      ) {
        return;
      }
      if (activeYear === year) return;
      void openYearCard(year, "end", true);
    });

    cardMap.set(year, {
      year,
      cardEl,
      statusEl,
      bodyEl,
      heightAnim: null,
    });
  }

  const destroyRightEditor = () => {
    clearRightDebounce();
    if (rightEditor) {
      rightDraft = rightEditor.getValue();
      rightEditor.destroy();
      rightEditor = null;
    }
    rightBodyEl.empty();
  };

  const mountRightEditor = () => {
    destroyRightEditor();
    rightEditor = new EmbeddedSectionEditor({
      app,
      containerEl: rightBodyEl,
      file: getEntryFile(),
      value: rightDraft,
      placeholder: strings.rightPagePlaceholder,
      sourceMode,
      minHeightPx: Platform.isMobile ? 260 : 380,
      ensureFile: () => index.ensureDayFile(month, day),
      disallowImages: true,
      lightboxTitle: `${formatMonthDay(month, day)} · ${strings.rightPageBadge}`,
      enableBackdropBlur: opts.enableVisualEffects,
      onChange: (value, composing) => {
        rightDraft = value;
        updateSpreadButtons();
        if (!composing) {
          scheduleRightAutoSave();
        }
      },
      onCompositionEnd: (value) => {
        rightDraft = value;
        updateSpreadButtons();
        scheduleRightAutoSave();
      },
      onBlur: () => {
        clearRightDebounce();
        void performRightSave();
      },
      onSubmitOrEscape: () => {
        clearRightDebounce();
        void performRightSave();
      },
    });
  };

  const setSpreadOpen = async (nextOpen: boolean, animate = true): Promise<void> => {
    if (isDestroyed || isTogglingSpread || nextOpen === isSpreadOpen) return;
    isTogglingSpread = true;
    cancelSpreadAnims();

    try {
      const measuredWidth = stage.clientWidth || opts.containerWidth || 0;
      isNarrow = computeNarrow(measuredWidth);
      const reduceMotion = prefersReducedMotion();

      if (nextOpen) {
        const latestRight = index.getEntry(month, day)?.rightPage?.content ?? "";
        rightDraft = latestRight;
        rightLastSaved = latestRight;

        if (!animate || reduceMotion) {
          isSpreadOpen = true;
          book.addClass("is-spread");
          book.toggleClass("is-narrow-spread", isNarrow);
          rightPage.removeClass("is-hidden");
          mountRightEditor();
          updateSpreadButtons();
          opts.onSpreadChange?.(true);
          return;
        }

        if (isNarrow) {
          await collapseActiveCard({ durationMs: 160, awaitAnimation: true, keepToken: true });
          if (isDestroyed) return;
          await playPageTurnOut(leftPage, "to-right", () => {
            if (isDestroyed) return;
            isSpreadOpen = true;
            book.addClass("is-spread");
            book.addClass("is-narrow-spread");
            rightPage.removeClass("is-hidden");
          });
          if (isDestroyed) return;
          mountRightEditor();
          updateSpreadButtons();
          opts.onSpreadChange?.(true);
          playPageTurnIn(rightPage, "to-right");
          if (!Platform.isMobile) {
            rightEditor?.focus("end");
          }
          return;
        }

        const closedRect = book.getBoundingClientRect();
        isSpreadOpen = true;
        book.addClass("is-spread");
        book.removeClass("is-narrow-spread");
        rightPage.removeClass("is-hidden");
        mountRightEditor();
        updateSpreadButtons();
        opts.onSpreadChange?.(true);
        const openLeftRect = leftPage.getBoundingClientRect();

        if (
          typeof book.animate === "function" &&
          closedRect.width > 0 &&
          openLeftRect.width > 0
        ) {
          const spineDx = closedRect.left - openLeftRect.left;
          stage.addClass("is-turning-spread");
          book.addClass("is-turning-spread");

          const turnDuration = 460;
          const turnEase = "cubic-bezier(0.2, 0.88, 0.28, 1)";
          const bookAnim = book.animate(
            [
              { transform: `translate3d(${spineDx.toFixed(2)}px, 0, 0)` },
              { transform: "translate3d(0, 0, 0)" },
            ],
            { duration: turnDuration, easing: turnEase }
          );
          const rightTurnAnim = rightPage.animate(
            [
              { transform: "perspective(1800px) rotateY(84deg)" },
              { transform: "perspective(1800px) rotateY(0deg)" },
            ],
            { duration: turnDuration, easing: turnEase }
          );
          const rightFadeAnim = rightPage.animate(
            [{ opacity: 0 }, { opacity: 1 }],
            { duration: 130, easing: "ease-out" }
          );
          const rightShadeAnim = rightShade.animate(
            [{ opacity: 0.95 }, { opacity: 0 }],
            { duration: turnDuration, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
          const leftShadeAnim = leftShade.animate(
            [{ opacity: 0 }, { opacity: 0.28, offset: 0.22 }, { opacity: 0 }],
            { duration: turnDuration, easing: "ease-out" }
          );
          activeSpreadAnims = [
            bookAnim,
            rightTurnAnim,
            rightFadeAnim,
            rightShadeAnim,
            leftShadeAnim,
          ];
          await Promise.all(activeSpreadAnims.map((a) => a.finished)).catch(() => undefined);
          activeSpreadAnims = [];
          clearUnfoldState();
        }

        if (!isDestroyed && !Platform.isMobile) {
          rightEditor?.focus("end");
        }
        return;
      }

      // Closing right page / spread
      clearRightDebounce();
      if (rightEditor) {
        rightDraft = rightEditor.getValue();
      }
      await performRightSave();
      if (isDestroyed) return;

      if (!animate || reduceMotion) {
        destroyRightEditor();
        isSpreadOpen = false;
        book.removeClass("is-spread");
        book.toggleClass("is-narrow-spread", isNarrow);
        rightPage.addClass("is-hidden");
        updateSpreadButtons();
        opts.onSpreadChange?.(false);
        return;
      }

      if (isNarrow) {
        await playPageTurnOut(rightPage, "to-left", () => {
          if (isDestroyed) return;
          destroyRightEditor();
          isSpreadOpen = false;
          book.removeClass("is-spread");
          rightPage.addClass("is-hidden");
        });
        if (isDestroyed) return;
        updateSpreadButtons();
        opts.onSpreadChange?.(false);
        playPageTurnIn(leftPage, "to-left");
        return;
      }

      const openLeftRect = leftPage.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const targetLeft = stageRect.left + (stageRect.width - openLeftRect.width) / 2;
      const endDx = targetLeft - openLeftRect.left;

      if (typeof book.animate === "function" && openLeftRect.width > 0) {
        stage.addClass("is-turning-spread");
        book.addClass("is-turning-spread");

        const closeDuration = 380;
        const closeEase = "cubic-bezier(0.32, 0.72, 0, 1)";
        const bookAnim = book.animate(
          [
            { transform: "translate3d(0, 0, 0)" },
            { transform: `translate3d(${endDx.toFixed(2)}px, 0, 0)` },
          ],
          { duration: closeDuration, easing: closeEase, fill: "forwards" }
        );
        const rightTurnAnim = rightPage.animate(
          [
            { transform: "perspective(1800px) rotateY(0deg)" },
            { transform: "perspective(1800px) rotateY(84deg)" },
          ],
          { duration: closeDuration, easing: closeEase, fill: "forwards" }
        );
        const rightFadeAnim = rightPage.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          {
            delay: 190,
            duration: 190,
            easing: "cubic-bezier(0.4, 0, 0.6, 1)",
            fill: "forwards",
          }
        );
        const rightShadeAnim = rightShade.animate(
          [{ opacity: 0 }, { opacity: 0.95 }],
          { duration: closeDuration, easing: closeEase, fill: "forwards" }
        );
        const leftShadeAnim = leftShade.animate(
          [{ opacity: 0 }, { opacity: 0.26, offset: 0.45 }, { opacity: 0 }],
          { duration: closeDuration, easing: "ease-out" }
        );
        activeSpreadAnims = [
          bookAnim,
          rightTurnAnim,
          rightFadeAnim,
          rightShadeAnim,
          leftShadeAnim,
        ];
        await Promise.all(activeSpreadAnims.map((a) => a.finished)).catch(() => undefined);
        cancelSpreadAnims();
      }
      if (isDestroyed) return;

      destroyRightEditor();
      isSpreadOpen = false;
      book.removeClass("is-spread");
      rightPage.addClass("is-hidden");
      updateSpreadButtons();
      opts.onSpreadChange?.(false);
    } finally {
      isTogglingSpread = false;
    }
  };

  const onWindowKeyDown = (evt: KeyboardEvent) => {
    if (isDestroyed || evt.isComposing) return;
    if (isVisibleOverlayOpen()) return;

    const active = activeDocument.activeElement;
    const evtNode = evt.target as Node | null;
    const focusedInside =
      Boolean(active && book.contains(active)) ||
      Boolean(evtNode && evtNode.instanceOf(Node) && book.contains(evtNode)) ||
      Boolean(activeEditor?.containsTarget(active)) ||
      Boolean(rightEditor?.containsTarget(active));

    if (evt.key === "Escape") {
      if (activeYear !== null) {
        evt.preventDefault();
        evt.stopImmediatePropagation();
        void collapseActiveCard();
        return;
      }
      if (rightEditor?.containsTarget(active)) {
        clearRightDebounce();
        void performRightSave();
        if (active && active.instanceOf(HTMLElement)) {
          active.blur();
        }
        evt.preventDefault();
        evt.stopImmediatePropagation();
        return;
      }
      if (!focusedInside) return;
      evt.preventDefault();
      evt.stopImmediatePropagation();
      opts.onExitFocusMode();
      return;
    }

    if (
      visibleYears.length > 1 &&
      (evt.key === "ArrowUp" || evt.key === "ArrowDown") &&
      !evt.shiftKey
    ) {
      if (rightEditor?.containsTarget(active)) return;
      const isForceShortcut = evt.altKey && !evt.metaKey && !evt.ctrlKey;
      const isPlainArrow = !evt.altKey && !evt.metaKey && !evt.ctrlKey;
      if (!isForceShortcut && !isPlainArrow) return;
      if (activeYear === null && !focusedInside) return;

      let shouldSwitch = isForceShortcut;
      if (!shouldSwitch && activeYear !== null) {
        const editorFocused = Boolean(activeEditor?.containsTarget(active));
        if (!editorFocused) {
          shouldSwitch = true;
        } else if (evt.key === "ArrowUp") {
          shouldSwitch = Boolean(activeEditor?.isCursorOnFirstVisualLine());
        } else {
          shouldSwitch = Boolean(activeEditor?.isCursorOnLastVisualLine());
        }
      } else if (activeYear === null) {
        shouldSwitch = true;
      }

      if (!shouldSwitch) return;

      const baseYear = activeYear ?? lastActiveYear;
      const idx = visibleYears.indexOf(baseYear);
      const delta = evt.key === "ArrowUp" ? -1 : 1;
      const nextIdx = activeYear === null ? Math.min(Math.max(0, (idx >= 0 ? idx : 0) + delta), visibleYears.length - 1) : idx + delta;
      if (nextIdx >= 0 && nextIdx < visibleYears.length) {
        evt.preventDefault();
        evt.stopImmediatePropagation();
        void openYearCard(visibleYears[nextIdx], delta > 0 ? "start" : "end", true);
      } else if (isForceShortcut) {
        evt.preventDefault();
      }
    }
  };

  const rootCandidate = container.closest(".fyc-root");
  const rootEl =
    rootCandidate && rootCandidate.instanceOf(HTMLElement) ? rootCandidate : null;
  const ROOT_BLANK_IGNORE_SELECTOR =
    ".fyc-focus-book, button, a, input, select, textarea, label, [role='button'], .mobile-toolbar, .suggestion-container, .prompt, .menu, .modal-container";
  let pendingRootBlankTap: {
    x: number;
    y: number;
    time: number;
    pointerId: number;
  } | null = null;

  const onRootBlankClick = (evt: MouseEvent) => {
    if (isDestroyed || activeYear === null || isVisibleOverlayOpen()) return;
    const target = evt.target as Node | null;
    if (!target || !target.instanceOf(HTMLElement)) return;
    if (
      target.closest(`.fyc-focus-stage, ${ROOT_BLANK_IGNORE_SELECTOR}`) ||
      isExternalOverlayTarget(target)
    ) {
      return;
    }
    const sel = window.getSelection();
    if (sel && sel.type === "Range" && sel.toString().length > 0) return;
    void collapseActiveCard();
  };

  const onRootMobilePointerDown = (evt: PointerEvent) => {
    if (isDestroyed || activeYear === null || isVisibleOverlayOpen()) {
      pendingRootBlankTap = null;
      return;
    }
    const target = evt.target as Node | null;
    if (
      !target ||
      !target.instanceOf(HTMLElement) ||
      target.closest(ROOT_BLANK_IGNORE_SELECTOR) ||
      isExternalOverlayTarget(target)
    ) {
      pendingRootBlankTap = null;
      return;
    }
    pendingRootBlankTap = {
      x: evt.clientX,
      y: evt.clientY,
      time: Date.now(),
      pointerId: evt.pointerId,
    };
  };

  const onRootMobilePointerUp = (evt: PointerEvent) => {
    const tap = pendingRootBlankTap;
    if (!tap || isDestroyed || activeYear === null || evt.pointerId !== tap.pointerId) return;
    pendingRootBlankTap = null;
    if (isVisibleOverlayOpen()) return;
    const target = evt.target as Node | null;
    if (
      !target ||
      !target.instanceOf(HTMLElement) ||
      target.closest(ROOT_BLANK_IGNORE_SELECTOR) ||
      isExternalOverlayTarget(target)
    ) {
      return;
    }
    if (Math.hypot(evt.clientX - tap.x, evt.clientY - tap.y) < 10 && Date.now() - tap.time < 450) {
      void collapseActiveCard();
    }
  };

  const teardownSync = () => {
    if (isDestroyed) return;
    isDestroyed = true;
    if (activeMediaTray) {
      activeMediaTray.destroy();
      activeMediaTray = null;
    }
    clearLeftDebounce();
    clearRightDebounce();
    mobileAligner.destroy();
    pendingRootBlankTap = null;
    stage.removeClass("is-mobile-editing");
    cancelSpreadAnims();
    for (const year of cardMap.keys()) {
      stopCardHeightAnimation(year);
    }
    window.removeEventListener("keydown", onWindowKeyDown, true);
    if (Platform.isMobile) {
      container.removeEventListener("touchmove", mobileAligner.handleTouchMove);
      rootEl?.removeEventListener("pointerdown", onRootMobilePointerDown);
      rootEl?.removeEventListener("pointerup", onRootMobilePointerUp);
    } else {
      rootEl?.removeEventListener("click", onRootBlankClick);
    }
    const flushed = destroyActiveEditorSync();
    if (flushed && flushed.snapshot !== flushed.lastSaved) {
      void performYearSave(flushed.year, flushed.snapshot, flushed.lastSaved);
    }
    if (rightEditor) {
      rightDraft = rightEditor.getValue();
      rightEditor.destroy();
      rightEditor = null;
    }
  };

  const flushSaves = async (): Promise<void> => {
    clearLeftDebounce();
    clearRightDebounce();
    if (!isDestroyed) {
      if (activeYear !== null && activeEditor) {
        activeDraft = activeEditor.getValue();
        await performYearSave(activeYear, activeDraft, activeLastSaved);
      }
      if (rightEditor) {
        rightDraft = rightEditor.getValue();
        await performRightSave();
      }
    }
    await enqueueSave(async () => undefined);
  };

  const flushAndDestroy = async (): Promise<void> => {
    teardownSync();
    await enqueueSave(async () => undefined);
    await performRightSave();
  };

  const destroyWithoutAwait = (): void => {
    teardownSync();
    void performRightSave();
  };

  // Blank area clicks on left page or stage outside book collapse editing cards to preview
  const collapseOnBlankClick = (evt: MouseEvent, ignoreSelector: string) => {
    const target = evt.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest(ignoreSelector)) return;
    void collapseActiveCard();
  };

  header.addEventListener("click", (evt) => collapseOnBlankClick(evt, "button, a"));
  rightHeader.addEventListener("click", (evt) => collapseOnBlankClick(evt, "button, a"));
  leftBodyEl.addEventListener("click", (evt) =>
    collapseOnBlankClick(evt, ".fyc-year-card, button, a")
  );
  stage.addEventListener("click", (evt) =>
    collapseOnBlankClick(evt, ".fyc-focus-book, button, a")
  );

  spreadBtn.addEventListener("click", () => {
    void setSpreadOpen(true, true);
  });

  rightSpreadBtn.addEventListener("click", () => {
    void setSpreadOpen(false, true);
  });

  leftMinimizeBtn.addEventListener("click", () => {
    opts.onExitFocusMode();
  });

  rightMinimizeBtn.addEventListener("click", () => {
    opts.onExitFocusMode();
  });

  const openNoteAfterFlush = (targetYear?: number) => {
    void (async () => {
      clearLeftDebounce();
      clearRightDebounce();
      if (activeYear !== null && activeEditor) {
        activeDraft = activeEditor.getValue();
        await performYearSave(activeYear, activeDraft, activeLastSaved);
      }
      if (rightEditor) {
        rightDraft = rightEditor.getValue();
      }
      await performRightSave();
      await index.openDayNote(month, day, targetYear);
    })();
  };

  openNoteBtn.addEventListener("click", () => {
    openNoteAfterFlush(activeYear ?? lastActiveYear);
  });

  rightBodyEl.addEventListener("pointerdown", () => {
    if (activeYear !== null) {
      void collapseActiveCard();
    }
  });

  rightBodyEl.addEventListener("click", (evt) => {
    const target = evt.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest("a") || target.closest(".cm-content")) return;
    rightEditor?.focus(true);
  });

  window.addEventListener("keydown", onWindowKeyDown, true);
  if (Platform.isMobile) {
    container.addEventListener("touchmove", mobileAligner.handleTouchMove, { passive: true });
    rootEl?.addEventListener("pointerdown", onRootMobilePointerDown);
    rootEl?.addEventListener("pointerup", onRootMobilePointerUp);
  } else {
    rootEl?.addEventListener("click", onRootBlankClick);
  }
  renderComponent.register(destroyWithoutAwait);

  // Initial card rendering: all collapsed in rendered preview by default
  for (const year of visibleYears) {
    void renderCardPreview(year);
  }
  updateProgress();

  book.toggleClass("is-narrow-spread", isNarrow);
  if (isSpreadOpen) {
    book.addClass("is-spread");
    rightPage.removeClass("is-hidden");
    mountRightEditor();
  }
  updateSpreadButtons();

  if (
    opts.initialEditingYear !== null &&
    opts.initialEditingYear !== undefined &&
    visibleYears.includes(opts.initialEditingYear)
  ) {
    void openYearCard(opts.initialEditingYear, "end", false);
  }

  // Dia-style seamless underdamped spring expand from Large Peek + 3D spread page-turn
  const origin = opts.expandOriginRect;
  if (origin && origin.width > 0 && origin.height > 0) {
    window.requestAnimationFrame(() => {
      if (isDestroyed) return;
      if (
        !prefersReducedMotion() &&
        opts.enableVisualEffects !== false &&
        typeof book.animate === "function"
      ) {
        const toolbarEl = rootEl?.querySelector(".fyc-toolbar");
        if (toolbarEl && toolbarEl.instanceOf(HTMLElement) && typeof toolbarEl.animate === "function") {
          toolbarEl.animate(
            [
              { opacity: 0.45, transform: "translate3d(0, -5px, 0)" },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ],
            { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }

        const targetRect = book.getBoundingClientRect();
        if (targetRect.width > 0 && targetRect.height > 0) {
          const anims: Animation[] = [];
          const springSamples = sampleSpringProgress(28, 300, 26, 0.46);
          const originCenterX = origin.left + origin.width / 2;
          const originCenterY = origin.top + origin.height / 2;
          const bookCenterX = targetRect.left + targetRect.width / 2;
          const bookCenterY = targetRect.top + targetRect.height / 2;

          if (!isNarrow && isSpreadOpen) {
            const anchorPage = opts.expandFromRightPage ? rightPage : leftPage;
            const unfoldPage = opts.expandFromRightPage ? leftPage : rightPage;
            const unfoldShade = opts.expandFromRightPage ? leftShade : rightShade;
            const anchorShade = opts.expandFromRightPage ? rightShade : leftShade;
            const anchorRect = anchorPage.getBoundingClientRect();

            if (anchorRect.width > 0 && anchorRect.height > 0) {
              const anchorCenterX = anchorRect.left + anchorRect.width / 2;
              const anchorCenterY = anchorRect.top + anchorRect.height / 2;
              const relAnchorX = anchorCenterX - bookCenterX;
              const relAnchorY = anchorCenterY - bookCenterY;
              const startScaleX = Math.max(0.72, Math.min(1.18, origin.width / anchorRect.width));
              const startScaleY = Math.max(0.72, Math.min(1.12, origin.height / anchorRect.height));

              stage.addClass("is-turning-spread");
              book.addClass("is-turning-spread");
              book.toggleClass("is-unfolding-left", Boolean(opts.expandFromRightPage));

              const bookKeyframes: Keyframe[] = springSamples.map((p, idx) => {
                const progress = idx / (springSamples.length - 1);
                const curSX = startScaleX + (1 - startScaleX) * p;
                const curSY = startScaleY + (1 - startScaleY) * p;
                const curAnchorCenterX = originCenterX + (anchorCenterX - originCenterX) * p;
                const curAnchorCenterY = originCenterY + (anchorCenterY - originCenterY) * p;
                const curX = curAnchorCenterX - bookCenterX - curSX * relAnchorX;
                const curY = curAnchorCenterY - bookCenterY - curSY * relAnchorY;
                const opacity = Math.min(1, 0.82 + progress * 1.4);
                return {
                  transform: `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curSX.toFixed(4)}, ${curSY.toFixed(4)})`,
                  opacity,
                  offset: progress,
                };
              });
              anims.push(
                book.animate(bookKeyframes, {
                  duration: 460,
                  easing: "linear",
                })
              );

              const startAngle = opts.expandFromRightPage ? "-84deg" : "84deg";
              const turnEase = "cubic-bezier(0.18, 0.89, 0.28, 1)";
              anims.push(
                unfoldPage.animate(
                  [
                    { transform: `perspective(1800px) rotateY(${startAngle})` },
                    { transform: "perspective(1800px) rotateY(0deg)" },
                  ],
                  { duration: 440, delay: 40, easing: turnEase, fill: "backwards" }
                ),
                unfoldPage.animate(
                  [{ opacity: 0 }, { opacity: 1 }],
                  { duration: 130, delay: 40, easing: "ease-out", fill: "backwards" }
                ),
                unfoldShade.animate(
                  [{ opacity: 0.9 }, { opacity: 0 }],
                  {
                    duration: 440,
                    delay: 40,
                    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                    fill: "backwards",
                  }
                ),
                anchorShade.animate(
                  [{ opacity: 0 }, { opacity: 0.42, offset: 0.28 }, { opacity: 0 }],
                  { duration: 440, delay: 40, easing: "ease-out" }
                )
              );
            }
          }

          if (anims.length === 0) {
            const dx = originCenterX - bookCenterX;
            const dy = originCenterY - bookCenterY;
            const startScaleX = Math.max(0.72, Math.min(1.14, origin.width / targetRect.width));
            const startScaleY = Math.max(0.72, Math.min(1.14, origin.height / targetRect.height));

            const bookKeyframes: Keyframe[] = springSamples.map((p, idx) => {
              const progress = idx / (springSamples.length - 1);
              const curX = dx * (1 - p);
              const curY = dy * (1 - p);
              const curSX = startScaleX + (1 - startScaleX) * p;
              const curSY = startScaleY + (1 - startScaleY) * p;
              const opacity = Math.min(1, 0.78 + progress * 1.5);
              return {
                transform: `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curSX.toFixed(4)}, ${curSY.toFixed(4)})`,
                opacity,
                offset: progress,
              };
            });
            anims.push(
              book.animate(bookKeyframes, {
                duration: 440,
                easing: "linear",
              })
            );
          }

          activeSpreadAnims = anims;
          void Promise.all(anims.map((a) => a.finished))
            .catch(() => undefined)
            .finally(() => {
              activeSpreadAnims = [];
              clearUnfoldState();
            });
        }
      }

      if (opts.focusRightPage && rightEditor && !Platform.isMobile) {
        rightEditor.focus("end");
      }
    });
  } else if (opts.focusRightPage && rightEditor && !Platform.isMobile) {
    window.requestAnimationFrame(() => {
      if (!isDestroyed) {
        rightEditor?.focus("end");
      }
    });
  }

  const playExitAnimation = async (
    targetRect: OriginRect | null,
    returnToRightPage = false
  ): Promise<void> => {
    if (
      isDestroyed ||
      prefersReducedMotion() ||
      opts.enableVisualEffects === false ||
      typeof book.animate !== "function"
    ) {
      return;
    }

    cancelSpreadAnims();

    // Beat 1: Fold the open spread back into the centered single page
    if (!isNarrow && isSpreadOpen) {
      const anchorPage = returnToRightPage ? rightPage : leftPage;
      const foldPage = returnToRightPage ? leftPage : rightPage;
      const foldShade = returnToRightPage ? leftShade : rightShade;
      const anchorRect = anchorPage.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      if (anchorRect.width > 0 && stageRect.width > 0) {
        const targetLeft = stageRect.left + (stageRect.width - anchorRect.width) / 2;
        const endDx = targetLeft - anchorRect.left;
        const foldAngle = returnToRightPage ? "-84deg" : "84deg";

        stage.addClass("is-turning-spread");
        book.addClass("is-turning-spread");
        book.toggleClass("is-unfolding-left", returnToRightPage);

        const foldDuration = 260;
        const foldEase = "cubic-bezier(0.32, 0.72, 0, 1)";
        const beat1Anims: Animation[] = [
          book.animate(
            [
              { transform: "translate3d(0, 0, 0)" },
              { transform: `translate3d(${endDx.toFixed(2)}px, 0, 0)` },
            ],
            { duration: foldDuration, easing: foldEase, fill: "forwards" }
          ),
          foldPage.animate(
            [
              { transform: "perspective(1800px) rotateY(0deg)" },
              { transform: `perspective(1800px) rotateY(${foldAngle})` },
            ],
            { duration: foldDuration, easing: foldEase, fill: "forwards" }
          ),
          foldPage.animate(
            [{ opacity: 1 }, { opacity: 0 }],
            {
              delay: 120,
              duration: 140,
              easing: "cubic-bezier(0.4, 0, 0.6, 1)",
              fill: "forwards",
            }
          ),
          foldShade.animate(
            [{ opacity: 0 }, { opacity: 0.95 }],
            { duration: foldDuration, easing: foldEase, fill: "forwards" }
          ),
        ];

        activeSpreadAnims = beat1Anims;
        await Promise.all(beat1Anims.map((a) => a.finished)).catch(() => undefined);
        if (isDestroyed) return;

        if (rightEditor) {
          rightDraft = rightEditor.getValue();
        }
        cancelSpreadAnims();
        foldPage.addClass("is-hidden");
        if (returnToRightPage) {
          book.addClass("is-returning-right");
        }
        book.removeClass("is-spread");

        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 40);
        });
        if (isDestroyed) return;
      }
    }

    // Beat 2: If already aligned with Peek, skip motion so the veil blossoms cleanly behind it
    if (targetRect && targetRect.width > 0 && targetRect.height > 0) {
      const bookRect = book.getBoundingClientRect();
      if (bookRect.width > 0 && bookRect.height > 0) {
        const targetCenterX = targetRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top + targetRect.height / 2;
        const bookCenterX = bookRect.left + bookRect.width / 2;
        const bookCenterY = bookRect.top + bookRect.height / 2;
        const endX = targetCenterX - bookCenterX;
        const endY = targetCenterY - bookCenterY;
        const endScaleX = Math.max(0.72, Math.min(1.18, targetRect.width / bookRect.width));
        const endScaleY = Math.max(0.72, Math.min(1.14, targetRect.height / bookRect.height));

        if (
          Math.abs(endX) <= 3 &&
          Math.abs(endY) <= 3 &&
          Math.abs(endScaleX - 1) <= 0.03 &&
          Math.abs(endScaleY - 1) <= 0.03
        ) {
          return;
        }

        const beat2Anims: Animation[] = [];
        const toolbarEl = rootEl?.querySelector(".fyc-toolbar");
        if (
          toolbarEl &&
          toolbarEl.instanceOf(HTMLElement) &&
          typeof toolbarEl.animate === "function"
        ) {
          beat2Anims.push(
            toolbarEl.animate(
              [{ opacity: 1 }, { opacity: 0.78 }],
              { duration: 220, easing: "ease-out", fill: "forwards" }
            )
          );
        }
        beat2Anims.push(
          book.animate(
            [
              { transform: "translate3d(0, 0, 0) scale(1, 1)", opacity: 1 },
              {
                transform: `translate3d(${endX.toFixed(2)}px, ${endY.toFixed(2)}px, 0) scale(${endScaleX.toFixed(4)}, ${endScaleY.toFixed(4)})`,
                opacity: 0.94,
              },
            ],
            {
              duration: 250,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "forwards",
            }
          )
        );
        activeSpreadAnims = beat2Anims;
        await Promise.all(beat2Anims.map((a) => a.finished)).catch(() => undefined);
      }
      return;
    }

    const beat2Anims: Animation[] = [
      book.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(0.95)", opacity: 0 },
        ],
        {
          duration: 220,
          easing: "cubic-bezier(0.32, 0.72, 0, 1)",
          fill: "forwards",
        }
      ),
    ];
    activeSpreadAnims = beat2Anims;
    await Promise.all(beat2Anims.map((a) => a.finished)).catch(() => undefined);
  };

  return {
    flushSaves,
    flushAndDestroy,
    destroyWithoutAwait,
    focusEditor: (pane) => {
      if (isDestroyed) return;
      if (pane === "right" || (pane === undefined && isSpreadOpen && isNarrow)) {
        rightEditor?.focus("end");
        return;
      }
      const targetYear =
        activeYear ?? (visibleYears.includes(focusYear) ? focusYear : visibleYears[0]);
      if (targetYear !== undefined) {
        void openYearCard(targetYear, "end", true);
      }
    },
    setContainerWidth: (width: number) => {
      if (isDestroyed) return;
      isNarrow = computeNarrow(width);
      book.toggleClass("is-narrow-spread", isNarrow);
      refreshAllCardTruncations();
    },
    getState: () => ({
      activeYear,
      lastActiveYear,
      isSpreadOpen,
      isNarrow,
    }),
    playExitAnimation,
  };
}
