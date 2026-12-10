import { App, Component, Notice, Platform, TFile, setIcon } from "obsidian";
import { getEditorPlaceholder } from "../../constants";
import { formatMonthDay, getActiveLocale, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import { computeContentMetrics } from "../../parser/sectionParser";
import { EmbeddedSectionEditor } from "./EmbeddedMarkdownEditor";
import { getYearRelationBadge, getYearSlotIndex } from "./yearVisuals";

export interface FocusWritingController {
  flushAndDestroy: () => Promise<void>;
  destroyWithoutAwait: () => void;
  focusEditor: () => void;
}

export interface FocusWritingPanelOptions {
  app: App;
  index: FiveYearIndex;
  month: number;
  day: number;
  focusYear: number;
  configuredYears: number[];
  renderComponent: Component;
  initialSourceMode?: boolean;
  autoFocus?: boolean;
  onSourceModeChange?: (sourceMode: boolean) => void;
  onExitFocusMode: () => void;
}

export function renderFocusWritingPanel(
  container: HTMLElement,
  opts: FocusWritingPanelOptions
): FocusWritingController {
  const { app, index, month, day, focusYear, configuredYears, renderComponent } = opts;
  const strings = t();
  const locale = getActiveLocale();
  const slot = getYearSlotIndex(focusYear, configuredYears);
  const initialEntry = index.getEntry(month, day);
  const initialSection = initialEntry?.sections.get(focusYear);
  const weekday =
    initialSection?.weekdayLabel || getLocalizedWeekday(focusYear, month, day, locale);
  const relation = getYearRelationBadge(focusYear, focusYear);

  const stage = container.createDiv({ cls: "fyc-focus-stage" });
  const sheet = stage.createDiv({ cls: `fyc-focus-sheet fyc-year-slot-${slot}` });

  // Sheet header: date + focus year + source/open actions (no other years shown)
  const header = sheet.createDiv({ cls: "fyc-focus-header" });
  const titleGroup = header.createDiv({ cls: "fyc-focus-title-group" });
  titleGroup.createSpan({ cls: "fyc-focus-date", text: formatMonthDay(month, day) });
  titleGroup.createSpan({ cls: "fyc-focus-year", text: String(focusYear) });
  titleGroup.createSpan({ cls: "fyc-focus-weekday", text: weekday });
  if (relation) {
    titleGroup.createSpan({ cls: "fyc-badge is-accent", text: relation });
  }

  const actions = header.createDiv({ cls: "fyc-focus-actions" });

  let sourceMode = Boolean(opts.initialSourceMode);
  const toggleBtn = actions.createEl("button", {
    cls: "fyc-icon-btn fyc-source-toggle-btn",
    attr: { type: "button" },
  });
  setIcon(toggleBtn, "code-2");

  const syncSourceToggleBtn = () => {
    toggleBtn.toggleClass("is-active", sourceMode);
    toggleBtn.setAttr("aria-pressed", String(sourceMode));
    toggleBtn.setAttr(
      "title",
      sourceMode ? strings.toggleLivePreviewTitle : strings.toggleSourceModeTitle
    );
  };
  syncSourceToggleBtn();

  const openNoteBtn = actions.createEl("button", {
    cls: "fyc-icon-btn",
    attr: {
      type: "button",
      title: strings.openHeadingTitle,
    },
  });
  setIcon(openNoteBtn, "file-symlink");

  const bodyEl = sheet.createDiv({ cls: "fyc-focus-body" });

  const footer = sheet.createDiv({ cls: "fyc-focus-footer" });
  const statusEl = footer.createSpan({ cls: "fyc-focus-status" });
  footer.createSpan({
    cls: "fyc-focus-hint",
    text: Platform.isMobile ? strings.focusFooterHintMobile : strings.focusFooterHint,
  });

  const currentContent = initialSection?.content ?? "";
  const entryAf = initialEntry?.filePath
    ? app.vault.getAbstractFileByPath(initialEntry.filePath)
    : null;
  const entryFile = entryAf instanceof TFile ? entryAf : null;

  let latestDraft = currentContent;
  let lastSavedContent = currentContent;
  let isDestroyed = false;
  let debounceTimer: number | null = null;
  let activeSavePromise: Promise<void> | null = null;
  let sectionEditor: EmbeddedSectionEditor | null = null;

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

  const updateStatus = (stateText?: string) => {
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

    if (!isDestroyed) {
      updateStatus(strings.stateSaving);
    }

    const saveTask = index
      .saveYearContent(month, day, focusYear, snapshot, { silent: true })
      .then(() => {
        lastSavedContent = snapshot;
        if (!isDestroyed && sectionEditor) {
          const latestAfterSave = index.getEntry(month, day);
          if (latestAfterSave?.filePath) {
            const af = app.vault.getAbstractFileByPath(latestAfterSave.filePath);
            if (af instanceof TFile) {
              sectionEditor.setFile(af);
            }
          }
          if (latestDraft === snapshot) {
            updateStatus(strings.stateSaved);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to save focus writing content:", err);
        new Notice(strings.noticeSaveFailed);
        if (!isDestroyed) {
          updateStatus(strings.stateSaveFailed);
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

  const onWindowKeyDown = (evt: KeyboardEvent) => {
    if (isDestroyed || evt.isComposing || evt.key !== "Escape") return;
    if (isVisibleOverlayOpen()) return;
    const active = activeDocument.activeElement;
    const evtNode = evt.target as Node | null;
    const focusedInside =
      Boolean(active && sheet.contains(active)) ||
      Boolean(evtNode && evtNode.instanceOf(Node) && sheet.contains(evtNode)) ||
      Boolean(sectionEditor?.containsTarget(active));
    if (!focusedInside) return;
    evt.preventDefault();
    evt.stopImmediatePropagation();
    opts.onExitFocusMode();
  };

  const teardownSync = () => {
    if (isDestroyed) return;
    isDestroyed = true;
    clearDebounce();
    window.removeEventListener("keydown", onWindowKeyDown, true);
    if (sectionEditor) {
      latestDraft = sectionEditor.getValue();
      sectionEditor.destroy();
      sectionEditor = null;
    }
  };

  const flushAndDestroy = async (): Promise<void> => {
    teardownSync();
    await performSave();
  };

  const destroyWithoutAwait = (): void => {
    teardownSync();
    void performSave();
  };

  toggleBtn.addEventListener("click", () => {
    sourceMode = !sourceMode;
    syncSourceToggleBtn();
    opts.onSourceModeChange?.(sourceMode);
    sectionEditor?.setSourceMode(sourceMode);
  });

  openNoteBtn.addEventListener("click", () => {
    void (async () => {
      clearDebounce();
      if (sectionEditor) {
        latestDraft = sectionEditor.getValue();
      }
      await performSave();
      await index.openDayNote(month, day, focusYear);
    })();
  });

  bodyEl.addEventListener("click", (evt) => {
    const target = evt.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest("a") || target.closest(".cm-content")) return;
    sectionEditor?.focus(true);
  });

  window.addEventListener("keydown", onWindowKeyDown, true);
  renderComponent.register(destroyWithoutAwait);

  sectionEditor = new EmbeddedSectionEditor({
    app,
    containerEl: bodyEl,
    file: entryFile,
    value: currentContent,
    placeholder: getEditorPlaceholder(locale, Platform.isMobile ? "mobile-focus" : "desktop-focus"),
    sourceMode,
    minHeightPx: Platform.isMobile ? 260 : 380,
    onChange: (value, composing) => {
      latestDraft = value;
      if (!composing) {
        updateStatus(strings.stateEditing);
        scheduleAutoSave();
      }
    },
    onCompositionEnd: (value) => {
      latestDraft = value;
      updateStatus(strings.stateEditing);
      scheduleAutoSave();
    },
    onBlur: () => {
      clearDebounce();
      void performSave();
    },
    onSubmitOrEscape: () => {
      clearDebounce();
      void performSave();
    },
  });

  updateStatus();

  if (opts.autoFocus !== false && !Platform.isMobile) {
    window.requestAnimationFrame(() => {
      if (!isDestroyed && sectionEditor) {
        sectionEditor.focus(true);
      }
    });
  }

  return {
    flushAndDestroy,
    destroyWithoutAwait,
    focusEditor: () => {
      if (!isDestroyed) {
        sectionEditor?.focus(true);
      }
    },
  };
}
