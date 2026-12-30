import { EditorSelection, EditorState, Extension, Prec } from "@codemirror/state";
import { EditorView, ViewUpdate, keymap } from "@codemirror/view";
import {
  App,
  Editor,
  EditorPosition,
  EditorRange,
  EditorSelection as ObsidianEditorSelection,
  HoverPopover,
  MarkdownFileInfo,
  Notice,
  Platform,
  TFile,
  editorLivePreviewField,
} from "obsidian";
import { t } from "../../i18n";
import {
  extractImagesFromMarkdown,
  isPathInsideFolder,
} from "../../parser/imageUtils";
import { openImageLightbox } from "./ImageLightbox";
import {
  ImageSaveOptions,
  archiveExistingImageFile,
  claimRecentlyCreatedImage,
  collectDataTransferImages,
  filterImageFiles,
  getRecentlyCreatedImagePaths,
  releaseArchivingImage,
  resolveImageItems,
  resolveImageRefFile,
  saveImageFilesToVault,
} from "./imageMedia";

export interface EmbeddedSectionEditorOptions {
  app: App;
  containerEl: HTMLElement;
  file: TFile | null;
  value: string;
  placeholder: string;
  sourceMode?: boolean;
  minHeightPx?: number;
  ensureFile?: () => Promise<TFile>;
  disallowImages?: boolean;
  imageSaveOptions?: ImageSaveOptions;
  onImagesInserted?: (links: string[]) => void;
  lightboxTitle?: string;
  enableBackdropBlur?: boolean;
  onChange: (value: string, isComposing: boolean) => void;
  onCompositionEnd?: (value: string) => void;
  onFocus?: () => void;
  onBlur?: (evt: FocusEvent) => void;
  onSubmitOrEscape?: () => void;
}

interface InternalScrollableEditor {
  cm?: EditorView;
  editor?: Editor;
  editorEl?: HTMLElement;
  containerEl?: HTMLElement;
  sourceMode?: boolean;
  set?: (data: string, clear?: boolean) => void;
  get?: () => string;
  setSourceMode?: (enabled: boolean) => void;
  updateOptions?: () => void;
  focus?: () => void;
  destroy?: () => void;
  buildLocalExtensions?(): Extension[];
}

type ScrollableEditorConstructor = new (
  app: App,
  containerEl: HTMLElement,
  owner: MarkdownFileInfo
) => InternalScrollableEditor;

let cachedEditorCtor: ScrollableEditorConstructor | null | undefined;

function findScrollableEditorCtorFromEditMode(editMode: unknown): ScrollableEditorConstructor | null {
  let proto: unknown =
    editMode && typeof editMode === "object" ? Object.getPrototypeOf(editMode) : null;
  const chain: object[] = [];
  while (proto && typeof proto === "object" && proto !== Object.prototype) {
    chain.push(proto);
    proto = Object.getPrototypeOf(proto);
  }
  // EmbedWidget's editMode typically inherits from ScrollableMarkdownEditor (1–2 hops up).
  if (chain.length >= 2) {
    const candidate = chain[1] as { constructor?: unknown };
    if (typeof candidate.constructor === "function") {
      return candidate.constructor as ScrollableEditorConstructor;
    }
  }
  for (const item of chain) {
    const candidate = item as { constructor?: unknown; buildLocalExtensions?: unknown };
    if (
      typeof candidate.buildLocalExtensions === "function" &&
      typeof candidate.constructor === "function"
    ) {
      return candidate.constructor as ScrollableEditorConstructor;
    }
  }
  return null;
}

function resolveScrollableEditorCtor(app: App, file: TFile | null): ScrollableEditorConstructor | null {
  if (cachedEditorCtor !== undefined) {
    return cachedEditorCtor;
  }

  try {
    interface EmbedFileLike {
      path: string;
      extension: string;
      basename: string;
      name: string;
    }
    const embedRegistry = (
      app as unknown as {
        embedRegistry?: {
          embedByExtension?: {
            md?: (
              ctx: { app: App; containerEl: HTMLElement },
              file: EmbedFileLike,
              subpath?: string
            ) => {
              editable?: boolean;
              showEditor?: () => void;
              editMode?: unknown;
              unload?: () => void;
            };
          };
        };
      }
    ).embedRegistry;

    const mdFactory = embedRegistry?.embedByExtension?.md;
    if (typeof mdFactory !== "function") {
      cachedEditorCtor = null;
      return null;
    }

    const dummyFile: EmbedFileLike =
      file ??
      app.workspace.getActiveFile() ?? {
        path: "",
        extension: "md",
        basename: "note",
        name: "note.md",
      };
    const tempEl = activeDocument.body.createDiv({ cls: "fyc-editor-probe" });
    try {
      const widget = mdFactory({ app, containerEl: tempEl }, dummyFile, "");
      if (!widget) {
        cachedEditorCtor = null;
        return null;
      }

      widget.editable = true;
      widget.showEditor?.();

      const ctor = findScrollableEditorCtorFromEditMode(widget.editMode);
      widget.unload?.();
      cachedEditorCtor = ctor;
      return ctor;
    } finally {
      tempEl.remove();
    }
  } catch (err) {
    console.warn("Five-Year Folio: failed to resolve native embedded Markdown editor, falling back.", err);
    cachedEditorCtor = null;
    return null;
  }
}

export function prewarmEmbeddedEditor(app: App): void {
  if (cachedEditorCtor !== undefined) return;
  resolveScrollableEditorCtor(app, null);
}

export function resetEmbeddedEditorCache(): void {
  cachedEditorCtor = undefined;
}

function hasSuggestionPopupOpen(): boolean {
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

/**
 * Lightweight Obsidian Editor adapter backed directly by a CodeMirror 6 EditorView.
 * Used when Source Mode is rendered via a standalone CM6 view so commands & plugins like PanGu still work.
 */
function createCmEditorAdapter(cm: EditorView): Editor {
  const posToOffset = (pos: EditorPosition): number => {
    const lineNum = Math.max(1, Math.min(cm.state.doc.lines, pos.line + 1));
    const line = cm.state.doc.line(lineNum);
    return Math.max(line.from, Math.min(line.to, line.from + Math.max(0, pos.ch)));
  };

  const offsetToPos = (offset: number): EditorPosition => {
    const clamped = Math.max(0, Math.min(cm.state.doc.length, offset));
    const line = cm.state.doc.lineAt(clamped);
    return { line: line.number - 1, ch: clamped - line.from };
  };

  const adapter = {
    cm,
    getDoc(this: Editor): Editor {
      return this;
    },
    refresh() {
      cm.requestMeasure();
    },
    getValue(): string {
      return cm.state.doc.toString();
    },
    setValue(content: string): void {
      cm.dispatch({
        changes: { from: 0, to: cm.state.doc.length, insert: content },
      });
    },
    getLine(lineIndex: number): string {
      const lineNum = Math.max(1, Math.min(cm.state.doc.lines, lineIndex + 1));
      return cm.state.doc.line(lineNum).text;
    },
    setLine(lineIndex: number, text: string): void {
      const lineNum = Math.max(1, Math.min(cm.state.doc.lines, lineIndex + 1));
      const line = cm.state.doc.line(lineNum);
      cm.dispatch({ changes: { from: line.from, to: line.to, insert: text } });
    },
    lineCount(): number {
      return cm.state.doc.lines;
    },
    lastLine(): number {
      return Math.max(0, cm.state.doc.lines - 1);
    },
    getSelection(): string {
      const main = cm.state.selection.main;
      return cm.state.sliceDoc(main.from, main.to);
    },
    somethingSelected(): boolean {
      return cm.state.selection.ranges.some((r) => !r.empty);
    },
    getRange(from: EditorPosition, to: EditorPosition): string {
      return cm.state.sliceDoc(posToOffset(from), posToOffset(to));
    },
    replaceSelection(replacement: string): void {
      cm.dispatch(cm.state.replaceSelection(replacement));
    },
    replaceRange(replacement: string, from: EditorPosition, to?: EditorPosition): void {
      const fromOff = posToOffset(from);
      const toOff = to ? posToOffset(to) : fromOff;
      cm.dispatch({
        changes: { from: fromOff, to: toOff, insert: replacement },
      });
    },
    getCursor(side?: "from" | "to" | "head" | "anchor"): EditorPosition {
      const main = cm.state.selection.main;
      if (side === "from") return offsetToPos(main.from);
      if (side === "to") return offsetToPos(main.to);
      if (side === "anchor") return offsetToPos(main.anchor);
      return offsetToPos(main.head);
    },
    listSelections(): ObsidianEditorSelection[] {
      return cm.state.selection.ranges.map((r) => ({
        anchor: offsetToPos(r.anchor),
        head: offsetToPos(r.head),
      }));
    },
    setCursor(pos: EditorPosition | number, ch?: number): void {
      const targetPos: EditorPosition =
        typeof pos === "number" ? { line: pos, ch: ch ?? 0 } : pos;
      const offset = posToOffset(targetPos);
      cm.dispatch({ selection: EditorSelection.cursor(offset) });
    },
    setSelection(anchor: EditorPosition, head?: EditorPosition): void {
      const anchorOff = posToOffset(anchor);
      const headOff = head ? posToOffset(head) : anchorOff;
      cm.dispatch({ selection: EditorSelection.single(anchorOff, headOff) });
    },
    setSelections(ranges: ObsidianEditorSelection[]): void {
      if (ranges.length === 0) return;
      cm.dispatch({
        selection: EditorSelection.create(
          ranges.map((r) =>
            EditorSelection.range(posToOffset(r.anchor), posToOffset(r.head))
          )
        ),
      });
    },
    focus(): void {
      cm.focus();
    },
    blur(): void {
      cm.contentDOM.blur();
    },
    hasFocus(): boolean {
      return cm.hasFocus;
    },
    getScrollInfo() {
      return {
        top: cm.scrollDOM.scrollTop,
        left: cm.scrollDOM.scrollLeft,
      };
    },
    scrollTo(x?: number | null, y?: number | null): void {
      cm.scrollDOM.scrollTo(x ?? cm.scrollDOM.scrollLeft, y ?? cm.scrollDOM.scrollTop);
    },
    posToOffset,
    offsetToPos,
    getSearchCursor() {
      return null;
    },
    wordAt(pos: EditorPosition): EditorRange | null {
      const off = posToOffset(pos);
      const line = cm.state.doc.lineAt(off);
      const rel = off - line.from;
      const text = line.text;
      let start = rel;
      let end = rel;
      while (start > 0 && /\w/.test(text[start - 1])) start--;
      while (end < text.length && /\w/.test(text[end])) end++;
      if (start === end) return null;
      return {
        from: { line: line.number - 1, ch: start },
        to: { line: line.number - 1, ch: end },
      };
    },
  };

  return adapter as unknown as Editor;
}

export class EmbeddedSectionEditor {
  private app: App;
  private options: EmbeddedSectionEditorOptions;
  private hostEl: HTMLElement;
  private editorMountEl: HTMLElement;
  private placeholderEl: HTMLElement;
  private sourceMode: boolean;
  private isComposing = false;
  private destroyed = false;
  private suppressOnChange = false;

  private owner: MarkdownFileInfo & {
    hoverPopover: HoverPopover | null;
    editMode?: unknown;
    sourceMode?: boolean;
    getMode?: () => "source";
    getViewType?: () => string;
    getState?: () => { mode: "source"; source: boolean };
  };

  private nativeEditor: InternalScrollableEditor | null = null;
  private pureCmView: EditorView | null = null;
  private fallbackTextarea: HTMLTextAreaElement | null = null;
  private activeEditorRestoreTimer: number | null = null;
  private pickingFiles = false;
  private pickerResetTimer: number | null = null;
  private activeFileInput: HTMLInputElement | null = null;
  private hostTeardowns: Array<() => void> = [];

  constructor(options: EmbeddedSectionEditorOptions) {
    this.app = options.app;
    this.options = options;
    this.sourceMode = Boolean(options.sourceMode);

    this.hostEl = options.containerEl.createDiv({ cls: "fyc-embedded-editor" });
    if (options.minHeightPx) {
      this.hostEl.style.setProperty("--fyc-editor-min-height", `${options.minHeightPx}px`);
    }
    this.editorMountEl = this.hostEl.createDiv({ cls: "fyc-editor-mount" });
    this.placeholderEl = this.hostEl.createDiv({
      cls: "fyc-editor-placeholder",
      text: options.placeholder,
      attr: { "aria-hidden": "true" },
    });

    this.owner = {
      app: this.app,
      file: options.file,
      hoverPopover: null,
      sourceMode: this.sourceMode,
      // In Obsidian, both Live Preview and Source mode are editing modes ("source").
      // Returning "preview" marks the view as read-only Reading View and blocks MD/plugin commands.
      getMode: () => "source",
      getViewType: () => "markdown",
      getState: () => ({ mode: "source", source: this.sourceMode }),
    };

    this.bindHostActiveEditorSync();
    this.bindMediaHandlers();
    this.mountEditor(options.value);
  }

  private bindHostActiveEditorSync(): void {
    const scheduleRestore = () => {
      this.setActiveEditor();
      if (this.activeEditorRestoreTimer !== null) {
        window.clearTimeout(this.activeEditorRestoreTimer);
      }
      this.activeEditorRestoreTimer = window.setTimeout(() => {
        this.activeEditorRestoreTimer = null;
        this.setActiveEditor();
      }, 0);
    };

    const onFocusIn = () => this.setActiveEditor();
    const onMouseDown = () => scheduleRestore();
    const onMouseUp = () => scheduleRestore();
    const onKeyDown = () => this.setActiveEditor();

    this.hostEl.addEventListener("focusin", onFocusIn, true);
    this.hostEl.addEventListener("mousedown", onMouseDown, false);
    this.hostEl.addEventListener("mouseup", onMouseUp, false);
    this.hostEl.addEventListener("keydown", onKeyDown, true);

    this.hostTeardowns.push(() => {
      this.hostEl.removeEventListener("focusin", onFocusIn, true);
      this.hostEl.removeEventListener("mousedown", onMouseDown, false);
      this.hostEl.removeEventListener("mouseup", onMouseUp, false);
      this.hostEl.removeEventListener("keydown", onKeyDown, true);
    });
  }

  private bindMediaHandlers(): void {
    const onPaste = (evt: ClipboardEvent) => {
      const imageFiles = collectDataTransferImages(evt.clipboardData);
      if (imageFiles.length === 0) return;
      evt.preventDefault();
      evt.stopImmediatePropagation();
      if (this.options.disallowImages) {
        new Notice(t().noticeRightPageTextOnly);
        return;
      }
      void this.insertImageFiles(imageFiles);
    };

    const onDragOver = (evt: DragEvent) => {
      const types = evt.dataTransfer?.types;
      if (types && Array.from(types).includes("Files")) {
        evt.preventDefault();
        if (!this.options.disallowImages) {
          this.hostEl.addClass("is-drag-over");
        }
      }
    };

    const onDragLeave = (evt: DragEvent) => {
      const related = evt.relatedTarget;
      if (!related || !(related instanceof Node) || !this.hostEl.contains(related)) {
        this.hostEl.removeClass("is-drag-over");
      }
    };

    const onDrop = (evt: DragEvent) => {
      this.hostEl.removeClass("is-drag-over");
      const imageFiles = filterImageFiles(Array.from(evt.dataTransfer?.files ?? []));
      if (imageFiles.length === 0) return;
      evt.preventDefault();
      evt.stopImmediatePropagation();
      if (this.options.disallowImages) {
        new Notice(t().noticeRightPageTextOnly);
        return;
      }
      void this.insertImageFiles(imageFiles);
    };

    const onDblClick = (evt: MouseEvent) => {
      const target = evt.target;
      if (!(target instanceof HTMLImageElement) || target.hasClass("cm-widgetBuffer")) return;
      const clickedSrc = target.currentSrc || target.src;
      if (!clickedSrc) return;
      evt.preventDefault();
      evt.stopPropagation();

      const sourcePath = this.options.file?.path ?? "";
      const refs = extractImagesFromMarkdown(this.getValue());
      const resolved = resolveImageItems(this.app, refs, sourcePath).filter(
        (item): item is { ref: typeof item.ref; src: string; alt: string } => item.src !== null
      );
      if (resolved.length === 0) {
        openImageLightbox({
          images: [{ src: clickedSrc, alt: target.alt }],
          initialIndex: 0,
          getOriginEl: () => target,
          title: this.options.lightboxTitle,
          enableBackdropBlur: this.options.enableBackdropBlur,
          onClose: () => {
            if (!this.destroyed) {
              this.focus(false);
            }
          },
        });
        return;
      }

      const matchIdx = resolved.findIndex(
        (item) => item.src === clickedSrc || clickedSrc.endsWith(item.src)
      );
      const images = resolved.map((item) => ({ src: item.src, alt: item.alt }));
      const startIdx = matchIdx >= 0 ? matchIdx : 0;
      const findOriginEl = (i: number): HTMLElement | null => {
        if (i === startIdx) return target;
        const wanted = images[i]?.src;
        if (!wanted) return null;
        const candidates = Array.from(this.editorMountEl.querySelectorAll("img"));
        return (
          candidates.find((img) => {
            const src = img.currentSrc || img.src;
            return src === wanted || src.endsWith(wanted);
          }) ?? null
        );
      };
      openImageLightbox({
        images,
        initialIndex: startIdx,
        getOriginEl: findOriginEl,
        title: this.options.lightboxTitle,
        enableBackdropBlur: this.options.enableBackdropBlur,
        onClose: () => {
          if (!this.destroyed) {
            this.focus(false);
          }
        },
      });
    };

    this.editorMountEl.addEventListener("paste", onPaste, true);
    this.hostEl.addEventListener("dragover", onDragOver, false);
    this.hostEl.addEventListener("dragleave", onDragLeave, false);
    this.hostEl.addEventListener("drop", onDrop, true);
    this.editorMountEl.addEventListener("dblclick", onDblClick, false);

    this.hostTeardowns.push(() => {
      this.editorMountEl.removeEventListener("paste", onPaste, true);
      this.hostEl.removeEventListener("dragover", onDragOver, false);
      this.hostEl.removeEventListener("dragleave", onDragLeave, false);
      this.hostEl.removeEventListener("drop", onDrop, true);
      this.editorMountEl.removeEventListener("dblclick", onDblClick, false);
    });
  }

  private clearFilePicker(): void {
    if (this.pickerResetTimer !== null) {
      window.clearTimeout(this.pickerResetTimer);
      this.pickerResetTimer = null;
    }
    if (this.activeFileInput) {
      this.activeFileInput.remove();
      this.activeFileInput = null;
    }
    this.pickingFiles = false;
  }

  isFilePickerOpen(): boolean {
    return this.pickingFiles;
  }

  private insertMarkdownBlock(block: string): void {
    const cm = this.nativeEditor?.cm ?? this.pureCmView;
    if (cm) {
      const sel = cm.state.selection.main;
      const fromLine = cm.state.doc.lineAt(sel.from);
      const toLine = cm.state.doc.lineAt(sel.to);
      const before = cm.state.sliceDoc(fromLine.from, sel.from);
      const after = cm.state.sliceDoc(sel.to, toLine.to);
      const prefix = before.trim().length > 0 ? "\n" : "";
      const suffix = after.trim().length > 0 ? "\n" : "";
      const insertion = `${prefix}${block}${suffix}`;
      const cursorPos = sel.from + insertion.length;
      cm.dispatch({
        changes: { from: sel.from, to: sel.to, insert: insertion },
        selection: EditorSelection.cursor(cursorPos),
      });
      return;
    }
    if (this.fallbackTextarea) {
      const ta = this.fallbackTextarea;
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? start;
      const lineStart = ta.value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const nextNl = ta.value.indexOf("\n", end);
      const lineEnd = nextNl === -1 ? ta.value.length : nextNl;
      const before = ta.value.slice(lineStart, start);
      const after = ta.value.slice(end, lineEnd);
      const prefix = before.trim().length > 0 ? "\n" : "";
      const suffix = after.trim().length > 0 ? "\n" : "";
      const insertion = `${prefix}${block}${suffix}`;
      const nextVal = ta.value.slice(0, start) + insertion + ta.value.slice(end);
      ta.value = nextVal;
      const cursorPos = start + insertion.length;
      ta.setSelectionRange(cursorPos, cursorPos);
      this.syncPlaceholder(nextVal);
      this.options.onChange(nextVal, false);
    }
  }

  async insertImageFiles(files: File[]): Promise<void> {
    if (this.options.disallowImages) {
      new Notice(t().noticeRightPageTextOnly);
      return;
    }
    const imageFiles = filterImageFiles(files);
    if (imageFiles.length === 0 || this.destroyed) return;

    let noteFile = this.options.file;
    if (!noteFile && this.options.ensureFile) {
      try {
        noteFile = await this.options.ensureFile();
      } catch (err) {
        console.error("Five-Year Folio: failed to ensure day file for image insert:", err);
        new Notice(t().noticeImageInsertFailed);
        return;
      }
    }
    if (this.destroyed) return;
    if (!noteFile) {
      new Notice(t().noticeImageInsertFailed);
      return;
    }
    this.setFile(noteFile);

    let links: string[] = [];
    try {
      links = await saveImageFilesToVault(
        this.app,
        imageFiles,
        noteFile,
        this.options.imageSaveOptions
      );
    } catch (err) {
      console.error("Five-Year Folio: failed to save image attachment:", err);
      new Notice(t().noticeImageInsertFailed);
      return;
    }
    if (this.destroyed || links.length === 0) return;

    if (this.options.onImagesInserted) {
      this.options.onImagesInserted(links);
    } else {
      this.insertMarkdownBlock(links.join("\n"));
    }
    this.focus(false);
  }

  openImagePicker(): void {
    if (this.options.disallowImages) {
      new Notice(t().noticeRightPageTextOnly);
      return;
    }
    if (this.destroyed) return;
    this.clearFilePicker();
    this.pickingFiles = true;

    const input = activeDocument.body.createEl("input", {
      cls: "fyc-hidden-file-input",
      attr: {
        type: "file",
        accept: "image/*",
        multiple: "true",
      },
    });
    this.activeFileInput = input;

    let handled = false;
    const onWindowFocus = () => {
      if (this.pickerResetTimer !== null) {
        window.clearTimeout(this.pickerResetTimer);
      }
      this.pickerResetTimer = window.setTimeout(() => {
        this.pickerResetTimer = null;
        if (handled) return;
        handled = true;
        window.removeEventListener("focus", onWindowFocus);
        this.clearFilePicker();
        if (!this.destroyed) {
          this.focus(false);
        }
      }, 300);
    };

    const finalize = (selected: File[]) => {
      if (handled) return;
      handled = true;
      window.removeEventListener("focus", onWindowFocus);
      this.clearFilePicker();
      if (selected.length > 0) {
        void this.insertImageFiles(selected);
      } else if (!this.destroyed) {
        this.focus(false);
      }
    };

    input.addEventListener("change", () => {
      finalize(Array.from(input.files ?? []));
    });
    input.addEventListener("cancel", () => {
      finalize([]);
    });
    window.addEventListener("focus", onWindowFocus, { once: true });

    input.click();
  }

  setFile(file: TFile | null): void {
    this.options.file = file;
    (this.owner as { file: TFile | null }).file = file;
  }

  private setActiveEditor(): void {
    if (this.destroyed) return;
    if (this.owner.editor) {
      (this.app.workspace as unknown as { activeEditor: MarkdownFileInfo | null }).activeEditor =
        this.owner;
    }
  }

  private clearActiveEditorIfOwned(): void {
    const ws = this.app.workspace as unknown as { activeEditor: MarkdownFileInfo | null };
    if (ws.activeEditor === this.owner) {
      ws.activeEditor = null;
    }
  }

  private syncPlaceholder(value?: string): void {
    const text = value ?? this.getValue();
    this.placeholderEl.toggleClass("is-visible", !this.isComposing && text.length === 0);
  }

  private replaceRawSnippetInEditor(targetRaw: string, replacement: string): void {
    const cm = this.nativeEditor?.cm ?? this.pureCmView;
    if (cm) {
      const docText = cm.state.doc.toString();
      const idx = docText.indexOf(targetRaw);
      if (idx === -1) return;
      let from = idx;
      let to = idx + targetRaw.length;
      if (replacement === "") {
        const line = cm.state.doc.lineAt(from);
        const endLine = cm.state.doc.lineAt(to);
        if (line.number === endLine.number) {
          const before = docText.slice(line.from, from);
          const after = docText.slice(to, line.to);
          if (before.trim() === "" && after.trim() === "") {
            from = line.from;
            to = line.to;
            if (to < docText.length && docText[to] === "\n") {
              to += 1;
            } else if (from > 0 && docText[from - 1] === "\n") {
              from -= 1;
            }
          }
        }
      }
      cm.dispatch({
        changes: { from, to, insert: replacement },
      });
      return;
    }
    if (this.fallbackTextarea) {
      const ta = this.fallbackTextarea;
      const idx = ta.value.indexOf(targetRaw);
      if (idx === -1) return;
      const nextVal = ta.value.slice(0, idx) + replacement + ta.value.slice(idx + targetRaw.length);
      ta.value = nextVal;
      this.syncPlaceholder(nextVal);
      this.options.onChange(nextVal, false);
    }
  }

  private async reconcileNativeInsertedImages(text: string): Promise<void> {
    const saveOpts = this.options.imageSaveOptions;
    if (!saveOpts || this.destroyed) return;
    const refs = extractImagesFromMarkdown(text);
    for (const ref of refs) {
      if (ref.isExternal) continue;
      const targetFile = resolveImageRefFile(this.app, ref, this.options.file?.path ?? "");
      if (!targetFile || isPathInsideFolder(targetFile.path, saveOpts.imagesFolderPath)) {
        continue;
      }
      if (!claimRecentlyCreatedImage(targetFile.path)) continue;
      try {
        let noteFile = this.options.file;
        if (!noteFile && this.options.ensureFile) {
          noteFile = await this.options.ensureFile();
        }
        if (!noteFile || this.destroyed) continue;
        this.setFile(noteFile);

        const archivedLink = await archiveExistingImageFile(
          this.app,
          targetFile,
          noteFile,
          saveOpts
        );
        if (this.destroyed) return;

        if (this.options.onImagesInserted) {
          this.replaceRawSnippetInEditor(ref.raw, "");
          this.options.onImagesInserted([archivedLink]);
        } else {
          this.replaceRawSnippetInEditor(ref.raw, archivedLink);
        }
      } catch (err) {
        console.error("Five-Year Folio: failed to archive native inserted image:", err);
        new Notice(t().noticeImageInsertFailed);
      } finally {
        releaseArchivingImage(targetFile.path);
      }
    }
  }

  private async reconcileDisallowedNativeImages(text: string): Promise<void> {
    if (!this.options.disallowImages || this.destroyed) return;
    const refs = extractImagesFromMarkdown(text);
    const currentFilePath = this.options.file?.path ?? "";
    let notified = false;
    for (const ref of refs) {
      if (ref.isExternal) continue;
      const targetFile = resolveImageRefFile(this.app, ref, currentFilePath);
      if (!targetFile || !claimRecentlyCreatedImage(targetFile.path)) continue;
      try {
        if (this.destroyed) return;
        this.replaceRawSnippetInEditor(ref.raw, "");
        if (!notified) {
          notified = true;
          new Notice(t().noticeRightPageTextOnly);
        }
        const resolvedLinks = this.app.metadataCache.resolvedLinks;
        let usedElsewhere = false;
        for (const [notePath, targets] of Object.entries(resolvedLinks)) {
          if (currentFilePath && notePath === currentFilePath) continue;
          if (targets && targets[targetFile.path]) {
            usedElsewhere = true;
            break;
          }
        }
        if (!usedElsewhere) {
          try {
            await this.app.fileManager.trashFile(targetFile);
          } catch (err) {
            console.warn("Five-Year Folio: failed to trash disallowed right-page image:", err);
          }
        }
      } finally {
        releaseArchivingImage(targetFile.path);
      }
    }
  }

  private buildExtensions(): Extension[] {
    const exts: Extension[] = [
      EditorView.lineWrapping,
      EditorView.updateListener.of((update: ViewUpdate) => {
        if (update.docChanged && !this.suppressOnChange && !this.destroyed) {
          const text = update.state.doc.toString();
          this.syncPlaceholder(text);
          this.options.onChange(text, this.isComposing);
          if (getRecentlyCreatedImagePaths().length > 0) {
            if (this.options.disallowImages) {
              void this.reconcileDisallowedNativeImages(text);
            } else if (this.options.imageSaveOptions) {
              void this.reconcileNativeInsertedImages(text);
            }
          }
        }
      }),
      EditorView.domEventHandlers({
        focus: () => {
          this.setActiveEditor();
          this.options.onFocus?.();
        },
        blur: (evt) => {
          if (this.destroyed) return;
          this.options.onBlur?.(evt);
        },
        compositionstart: () => {
          this.isComposing = true;
          this.syncPlaceholder();
        },
        compositionend: () => {
          this.isComposing = false;
          if (!this.destroyed) {
            const text = this.getValue();
            this.syncPlaceholder(text);
            this.options.onCompositionEnd?.(text);
          }
        },
      }),
      Prec.highest(
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              if (this.isComposing || hasSuggestionPopupOpen()) return false;
              this.options.onSubmitOrEscape?.();
              return true;
            },
          },
          {
            key: "Escape",
            run: () => {
              if (this.isComposing || hasSuggestionPopupOpen()) return false;
              this.options.onSubmitOrEscape?.();
              return true;
            },
          },
        ])
      ),
    ];
    return exts;
  }

  private mountEditor(initialValue: string): void {
    this.unmountActiveInstance();
    this.editorMountEl.empty();

    if (this.sourceMode) {
      // Try native first; if native keeps livePreview locked on, switch to pure CM6 source view
      const mountedNative = this.tryMountNative(initialValue, true);
      if (mountedNative) {
        const cm = this.nativeEditor?.cm;
        const isLive = cm?.state?.field?.(editorLivePreviewField, false);
        if (isLive === false) {
          this.syncPlaceholder(initialValue);
          return;
        }
        // Native editor ignored sourceMode; replace with clean pure-CM6 source view
        this.unmountActiveInstance();
        this.editorMountEl.empty();
      }
      this.mountPureCmSource(initialValue);
      this.syncPlaceholder(initialValue);
      return;
    }

    if (this.tryMountNative(initialValue, false)) {
      this.syncPlaceholder(initialValue);
      return;
    }

    this.mountFallbackTextarea(initialValue);
    this.syncPlaceholder(initialValue);
  }

  private tryMountNative(initialValue: string, asSourceMode: boolean): boolean {
    const BaseCtor = resolveScrollableEditorCtor(this.app, this.options.file);
    if (!BaseCtor) return false;

    const extensions = this.buildExtensions();
    const owner = this.owner;
    owner.sourceMode = asSourceMode;

    class DynamicEmbeddedEditor extends BaseCtor {
      buildLocalExtensions(): Extension[] {
        const base = typeof super.buildLocalExtensions === "function" ? super.buildLocalExtensions() : [];
        return [...base, ...extensions];
      }
    }

    try {
      const instance: InternalScrollableEditor = new DynamicEmbeddedEditor(
        this.app,
        this.editorMountEl,
        owner
      );

      this.nativeEditor = instance;
      owner.editMode = instance;
      owner.editor = instance.editor ?? (instance.cm ? createCmEditorAdapter(instance.cm) : undefined);

      instance.sourceMode = asSourceMode;
      instance.setSourceMode?.(asSourceMode);
      instance.updateOptions?.();
      this.syncLivePreviewClass(asSourceMode);

      this.suppressOnChange = true;
      try {
        if (typeof instance.set === "function") {
          instance.set(initialValue, true);
        } else if (instance.cm) {
          instance.cm.dispatch({
            changes: { from: 0, to: instance.cm.state.doc.length, insert: initialValue },
          });
        }
      } finally {
        this.suppressOnChange = false;
      }

      return true;
    } catch (err) {
      console.warn("Five-Year Folio: failed to initialize native Markdown editor, falling back.", err);
      this.unmountActiveInstance();
      this.editorMountEl.empty();
      return false;
    }
  }

  private mountPureCmSource(initialValue: string): void {
    try {
      const wrapper = this.editorMountEl.createDiv({
        cls: "markdown-source-view mod-cm6 is-source-only",
      });
      const cm = new EditorView({
        state: EditorState.create({
          doc: initialValue,
          extensions: this.buildExtensions(),
        }),
        parent: wrapper,
      });

      this.pureCmView = cm;
      const adapter = createCmEditorAdapter(cm);
      this.owner.editor = adapter;
      this.owner.editMode = this;
      this.owner.sourceMode = true;
    } catch (err) {
      console.warn("Five-Year Folio: failed to mount CM6 source view, falling back to textarea.", err);
      this.pureCmView = null;
      this.mountFallbackTextarea(initialValue);
    }
  }

  private mountFallbackTextarea(initialValue: string): void {
    const textarea = this.editorMountEl.createEl("textarea", {
      cls: "fyc-fallback-textarea",
      attr: {
        placeholder: "",
        rows: "6",
      },
    });
    textarea.value = initialValue;
    this.fallbackTextarea = textarea;
    this.owner.editor = undefined;

    textarea.addEventListener("compositionstart", () => {
      this.isComposing = true;
      this.syncPlaceholder(textarea.value);
    });
    textarea.addEventListener("compositionend", () => {
      this.isComposing = false;
      if (!this.destroyed) {
        this.syncPlaceholder(textarea.value);
        this.options.onCompositionEnd?.(textarea.value);
      }
    });
    textarea.addEventListener("input", () => {
      if (!this.destroyed && !this.suppressOnChange) {
        this.syncPlaceholder(textarea.value);
        this.options.onChange(textarea.value, this.isComposing);
      }
    });
    textarea.addEventListener("focus", () => {
      this.options.onFocus?.();
    });
    textarea.addEventListener("blur", (evt) => {
      if (!this.destroyed) {
        this.options.onBlur?.(evt);
      }
    });
  }

  private syncLivePreviewClass(sourceMode: boolean): void {
    const target =
      this.nativeEditor?.editorEl ??
      this.hostEl.querySelector<HTMLElement>(".markdown-source-view");
    if (!target) return;
    target.toggleClass("is-live-preview", !sourceMode);
    target.toggleClass("is-source-mode", sourceMode);
  }

  private unmountActiveInstance(): void {
    if (this.nativeEditor) {
      try {
        this.nativeEditor.destroy?.();
      } catch {
        // Ignore cleanup errors from internal widget
      }
      this.nativeEditor = null;
    }
    if (this.pureCmView) {
      try {
        this.pureCmView.destroy();
      } catch {
        // Ignore CM6 cleanup errors
      }
      this.pureCmView = null;
    }
    if (this.fallbackTextarea) {
      this.fallbackTextarea.remove();
      this.fallbackTextarea = null;
    }
    this.owner.editor = undefined;
  }

  getValue(): string {
    if (this.nativeEditor?.cm) {
      return this.nativeEditor.cm.state.doc.toString();
    }
    if (typeof this.nativeEditor?.get === "function") {
      return this.nativeEditor.get();
    }
    if (this.pureCmView) {
      return this.pureCmView.state.doc.toString();
    }
    if (this.fallbackTextarea) {
      return this.fallbackTextarea.value;
    }
    return this.options.value;
  }

  setValue(value: string): void {
    this.suppressOnChange = true;
    try {
      if (this.nativeEditor?.cm) {
        this.nativeEditor.cm.dispatch({
          changes: { from: 0, to: this.nativeEditor.cm.state.doc.length, insert: value },
        });
      } else if (typeof this.nativeEditor?.set === "function") {
        this.nativeEditor.set(value, true);
      } else if (this.pureCmView) {
        this.pureCmView.dispatch({
          changes: { from: 0, to: this.pureCmView.state.doc.length, insert: value },
        });
      } else if (this.fallbackTextarea) {
        this.fallbackTextarea.value = value;
      }
    } finally {
      this.suppressOnChange = false;
    }
    this.syncPlaceholder(value);
  }

  isSourceMode(): boolean {
    return this.sourceMode;
  }

  isNativeMarkdownEditor(): boolean {
    return Boolean(this.nativeEditor || this.pureCmView);
  }

  setSourceMode(enabled: boolean): void {
    if (this.destroyed || this.sourceMode === enabled) return;

    const currentText = this.getValue();
    const activeCm = this.nativeEditor?.cm ?? this.pureCmView;
    const prevAnchor = activeCm?.state.selection.main.anchor ?? currentText.length;
    const prevHead = activeCm?.state.selection.main.head ?? prevAnchor;

    this.sourceMode = enabled;
    this.owner.sourceMode = enabled;

    // Fast path: if already on native editor and switching via updateOptions succeeds cleanly
    if (this.nativeEditor?.cm) {
      this.nativeEditor.sourceMode = enabled;
      this.nativeEditor.setSourceMode?.(enabled);
      this.nativeEditor.updateOptions?.();
      this.syncLivePreviewClass(enabled);

      const isLive = this.nativeEditor.cm.state.field(editorLivePreviewField, false);
      if (typeof isLive === "boolean" && isLive === !enabled) {
        this.focus(false);
        return;
      }
    }

    // Fallback path: rebuild into pure CM6 Source Mode or Live Preview while keeping text & cursor
    this.mountEditor(currentText);
    const nextCm = this.nativeEditor?.cm ?? this.pureCmView;
    if (nextCm) {
      const maxLen = nextCm.state.doc.length;
      const safeAnchor = Math.max(0, Math.min(maxLen, prevAnchor));
      const safeHead = Math.max(0, Math.min(maxLen, prevHead));
      nextCm.dispatch({ selection: EditorSelection.single(safeAnchor, safeHead) });
    }
    this.focus(false);
  }

  focus(position: boolean | "start" | "end" = true): void {
    if (this.destroyed) return;

    const mode: "keep" | "start" | "end" =
      position === true ? "end" : position === false ? "keep" : position;

    const focusCm = (cm: EditorView, preventScroll: boolean) => {
      if (mode === "end") {
        const end = cm.state.doc.length;
        cm.dispatch({ selection: EditorSelection.cursor(end) });
      } else if (mode === "start") {
        cm.dispatch({ selection: EditorSelection.cursor(0) });
      }
      if (preventScroll && typeof cm.contentDOM.focus === "function") {
        cm.contentDOM.focus({ preventScroll: true });
      } else {
        cm.focus();
      }
      this.setActiveEditor();
    };

    if (Platform.isMobile) {
      if (this.nativeEditor?.cm) {
        focusCm(this.nativeEditor.cm, false);
      } else if (this.pureCmView) {
        focusCm(this.pureCmView, false);
      } else if (this.fallbackTextarea) {
        this.fallbackTextarea.focus({ preventScroll: true });
      }
      return;
    }

    if (this.nativeEditor?.cm) {
      focusCm(this.nativeEditor.cm, true);
    } else if (this.pureCmView) {
      focusCm(this.pureCmView, true);
    } else if (this.fallbackTextarea) {
      this.fallbackTextarea.focus({ preventScroll: true });
      if (mode === "end") {
        const len = this.fallbackTextarea.value.length;
        this.fallbackTextarea.setSelectionRange(len, len);
      } else if (mode === "start") {
        this.fallbackTextarea.setSelectionRange(0, 0);
      }
    }
  }

  private isCursorOnVisualEdge(isLast: boolean): boolean {
    if (this.destroyed) return false;
    const cm = this.nativeEditor?.cm ?? this.pureCmView;
    if (cm) {
      const sel = cm.state.selection.main;
      if (!sel.empty) return false;
      if (cm.state.doc.length === 0) return true;
      const head = sel.head;
      const moved = cm.moveVertically(sel, isLast);
      if (moved.head === head) return true;
      const before = cm.coordsAtPos(head);
      const after = cm.coordsAtPos(moved.head);
      if (before && after) {
        return Math.abs(after.top - before.top) <= 2;
      }
      const lineNo = cm.state.doc.lineAt(head).number;
      return isLast ? lineNo === cm.state.doc.lines : lineNo === 1;
    }
    if (this.fallbackTextarea) {
      const ta = this.fallbackTextarea;
      if (ta.selectionStart !== ta.selectionEnd) return false;
      return isLast
        ? !ta.value.slice(ta.selectionEnd).includes("\n")
        : !ta.value.slice(0, ta.selectionStart).includes("\n");
    }
    return false;
  }

  isCursorOnFirstVisualLine(): boolean {
    return this.isCursorOnVisualEdge(false);
  }

  isCursorOnLastVisualLine(): boolean {
    return this.isCursorOnVisualEdge(true);
  }

  containsTarget(target: EventTarget | null): boolean {
    return target instanceof Node ? this.hostEl.contains(target) : false;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearFilePicker();
    if (this.activeEditorRestoreTimer !== null) {
      window.clearTimeout(this.activeEditorRestoreTimer);
      this.activeEditorRestoreTimer = null;
    }
    for (const teardown of this.hostTeardowns) {
      teardown();
    }
    this.hostTeardowns = [];
    this.clearActiveEditorIfOwned();
    this.unmountActiveInstance();
    this.hostEl.remove();
  }
}
