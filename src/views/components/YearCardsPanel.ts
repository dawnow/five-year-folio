import { App, Component, MarkdownRenderer, Notice, Platform, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex, getVisibleYearsForEntry } from "../../index/FiveYearIndex";
import { computeContentMetrics } from "../../parser/sectionParser";
import { YearFilter } from "../../types";
import { getSectionHeatLevel, getYearRelationBadge, getYearSlotIndex } from "./yearVisuals";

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
  const visibleYears = getVisibleYearsForEntry(initialEntry, focusYear, configuredYears, yearFilter);

  const panel = container.createDiv({
    cls: `fyc-cards-panel ${opts.spacious ? "is-spacious" : ""}`,
  });

  // Sticky Header
  const header = panel.createDiv({ cls: "fyc-cards-header" });
  const headerLeft = header.createDiv({ cls: "fyc-cards-title-wrap" });
  headerLeft.createSpan({
    cls: "fyc-cards-date",
    text: formatMonthDay(month, day),
  });

  const progressEl = headerLeft.createSpan({ cls: "fyc-cards-progress" });

  const openNoteBtn = header.createEl("button", {
    cls: "fyc-btn fyc-btn-subtle",
    attr: { type: "button", title: strings.openDayNoteTitle },
  });
  const btnIcon = openNoteBtn.createSpan({ cls: "fyc-btn-icon" });
  setIcon(btnIcon, "file-text");
  const openBtnLabel = openNoteBtn.createSpan({
    text: initialEntry ? strings.openNote : strings.createNote,
  });
  openNoteBtn.addEventListener("click", () => {
    void index.openDayNote(month, day, focusYear);
  });

  const updatePanelProgress = () => {
    const latestEntry = index.getEntry(month, day);
    const filledCount = configuredYears.filter((y) => latestEntry?.sections.get(y)?.hasContent).length;
    progressEl.setText(strings.yearsFilledProgress(filledCount, configuredYears.length));
    openBtnLabel.setText(latestEntry ? strings.openNote : strings.createNote);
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

      const textarea = cardBody.createEl("textarea", {
        cls: "fyc-inline-textarea",
        attr: {
          placeholder: getEditorPlaceholder(locale),
          rows: "5",
        },
      });
      textarea.value = currentContent;

      let lastSavedContent = currentContent;
      let isComposing = false;
      let isClosing = false;
      let debounceTimer: number | null = null;
      let activeSavePromise: Promise<void> | null = null;
      let lastAppliedHeight = 0;
      let doneBtn: HTMLButtonElement | null = null;

      const clearDebounce = () => {
        if (debounceTimer !== null) {
          window.clearTimeout(debounceTimer);
          debounceTimer = null;
        }
      };

      const updateEditingStatus = (stateText?: string) => {
        const { charCount } = computeContentMetrics(textarea.value);
        statusEl.setText(
          stateText ? strings.charCountWithState(charCount, stateText) : strings.charCount(charCount)
        );
      };

      const autoResize = () => {
        if (!textarea.isConnected) return;
        textarea.style.height = "auto";
        const nextHeight = Math.max(116, textarea.scrollHeight + 4);
        if (Math.abs(nextHeight - lastAppliedHeight) >= 2) {
          textarea.style.height = `${nextHeight}px`;
          lastAppliedHeight = nextHeight;
        } else if (lastAppliedHeight > 0) {
          textarea.style.height = `${lastAppliedHeight}px`;
        }
      };

      const performSave = async (): Promise<void> => {
        if (activeSavePromise) {
          await activeSavePromise;
        }
        const snapshot = textarea.value;
        if (snapshot === lastSavedContent) return;

        updateEditingStatus(strings.stateSaving);
        const saveTask = index
          .saveYearContent(month, day, year, snapshot, { silent: true })
          .then(() => {
            lastSavedContent = snapshot;
            const { charCount } = computeContentMetrics(textarea.value);
            if (textarea.value === snapshot) {
              statusEl.setText(strings.charCountWithState(charCount, strings.stateSaved));
            }
            updatePanelProgress();
            opts.onContentSaved?.();
          })
          .catch((err) => {
            console.error("Failed to save card content:", err);
            new Notice(strings.noticeSaveFailed);
            updateEditingStatus(strings.stateSaveFailed);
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
        window.removeEventListener("keydown", onWindowKeyDown, true);
        if (doneBtn) {
          doneBtn.remove();
          doneBtn = null;
        }
        if (activeEditCleanup === cleanupListeners) {
          activeEditCleanup = null;
        }
      };

      const finishEditing = async () => {
        if (isClosing) return;
        isClosing = true;
        cleanupListeners();
        await performSave();
        renderReadMode();
        opts.onEditEnd?.();
      };

      const onWindowKeyDown = (evt: KeyboardEvent) => {
        if (document.activeElement !== textarea || evt.isComposing) return;
        if (((evt.metaKey || evt.ctrlKey) && evt.key === "Enter") || evt.key === "Escape") {
          evt.preventDefault();
          evt.stopImmediatePropagation();
          void finishEditing();
        }
      };

      activeEditCleanup = cleanupListeners;
      window.addEventListener("keydown", onWindowKeyDown, true);

      if (Platform.isMobile) {
        doneBtn = cardActions.createEl("button", {
          cls: "fyc-done-btn",
          text: strings.btnDone,
          attr: { type: "button" },
        });
        doneBtn.addEventListener("click", (evt) => {
          evt.stopPropagation();
          void finishEditing();
        });
      }

      textarea.addEventListener("compositionstart", () => {
        isComposing = true;
        clearDebounce();
      });

      textarea.addEventListener("compositionend", () => {
        isComposing = false;
        updateEditingStatus(strings.stateEditing);
        scheduleAutoSave();
      });

      textarea.addEventListener("input", () => {
        autoResize();
        if (!isComposing) {
          updateEditingStatus(strings.stateEditing);
          scheduleAutoSave();
        }
      });

      textarea.addEventListener("blur", () => {
        if (Platform.isMobile) {
          // On iOS WKWebView, blur happens during IME switching / keyboard dismiss / copy-paste menus.
          // Never destroy the textarea on blur; flush silently instead.
          clearDebounce();
          void performSave();
          return;
        }
        void finishEditing();
      });

      updateEditingStatus();

      if (Platform.isMobile) {
        // Focus synchronously inside the user's click gesture so iOS WKWebView opens the software keyboard reliably.
        autoResize();
        textarea.focus({ preventScroll: true });
      } else {
        window.requestAnimationFrame(() => {
          autoResize();
          textarea.focus({ preventScroll: true });
          const len = textarea.value.length;
          textarea.setSelectionRange(len, len);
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
