import { App, TFile, TFolder, normalizePath, setIcon } from "obsidian";
import { t } from "../../i18n";
import type { FiveYearIndex } from "../../index/FiveYearIndex";
import {
  ParsedImageRef,
  computeNextImageSequence,
  extractImagesFromMarkdown,
  formatDateImagePrefix,
  isImageFileName,
  isPathInsideFolder,
  isSvgImagePath,
} from "../../parser/imageUtils";
import { DayEntry } from "../../types";
import { LightboxImageItem, openImageLightbox } from "./ImageLightbox";

const RECENT_IMAGE_TTL_MS = 20_000;
const recentlyCreatedImages = new Map<string, number>();
const archivingImagePaths = new Set<string>();

function pruneExpiredRecentImages(now = Date.now()): void {
  for (const [filePath, ts] of recentlyCreatedImages.entries()) {
    if (now - ts > RECENT_IMAGE_TTL_MS) {
      recentlyCreatedImages.delete(filePath);
    }
  }
}

export function trackRecentlyCreatedImage(filePath: string): void {
  const normalized = normalizePath(filePath);
  if (!normalized || archivingImagePaths.has(normalized)) return;
  pruneExpiredRecentImages();
  recentlyCreatedImages.set(normalized, Date.now());
}

export function getRecentlyCreatedImagePaths(): string[] {
  pruneExpiredRecentImages();
  return Array.from(recentlyCreatedImages.keys());
}

export function claimRecentlyCreatedImage(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  pruneExpiredRecentImages();
  if (!recentlyCreatedImages.has(normalized) || archivingImagePaths.has(normalized)) {
    return false;
  }
  recentlyCreatedImages.delete(normalized);
  archivingImagePaths.add(normalized);
  return true;
}

export function releaseArchivingImage(filePath: string): void {
  archivingImagePaths.delete(normalizePath(filePath));
}

export function resetRecentImageTracker(): void {
  recentlyCreatedImages.clear();
  archivingImagePaths.clear();
}

export interface ImageSaveOptions {
  imagesFolderPath: string;
  date: { year: number; month: number; day: number };
}

export interface ResolvedImageItem {
  ref: ParsedImageRef;
  src: string | null;
  alt: string;
}

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/tiff": "tiff",
  "image/x-icon": "ico",
};

export function resolveImageRefFile(
  app: App,
  ref: ParsedImageRef,
  sourcePath: string
): TFile | null {
  if (ref.isExternal) {
    return null;
  }

  const linkPath = ref.target.split("#")[0].trim();
  if (!linkPath) return null;

  const direct = app.metadataCache.getFirstLinkpathDest(linkPath, sourcePath);
  if (direct instanceof TFile) {
    return direct;
  }

  let decoded = linkPath;
  try {
    decoded = decodeURIComponent(linkPath);
  } catch {
    decoded = linkPath;
  }

  if (decoded !== linkPath) {
    const decodedDest = app.metadataCache.getFirstLinkpathDest(decoded, sourcePath);
    if (decodedDest instanceof TFile) {
      return decodedDest;
    }
  }

  const normalizedDecoded = normalizePath(decoded);
  const vaultFile = app.vault.getAbstractFileByPath(normalizedDecoded);
  if (vaultFile instanceof TFile) {
    return vaultFile;
  }

  const targetBaseName = decoded.split("/").pop() ?? decoded;
  for (const recentPath of getRecentlyCreatedImagePaths()) {
    const recentBaseName = recentPath.split("/").pop() ?? recentPath;
    if (
      recentPath === normalizedDecoded ||
      recentBaseName === decoded ||
      recentBaseName === targetBaseName
    ) {
      const recentAf = app.vault.getAbstractFileByPath(recentPath);
      if (recentAf instanceof TFile) {
        return recentAf;
      }
    }
  }

  return null;
}

function resolveImageRefSrc(
  app: App,
  ref: ParsedImageRef,
  sourcePath: string
): string | null {
  if (ref.isExternal) {
    return ref.target;
  }
  const file = resolveImageRefFile(app, ref, sourcePath);
  return file ? app.vault.getResourcePath(file) : null;
}

export function resolveImageItems(
  app: App,
  refs: ParsedImageRef[],
  sourcePath: string
): ResolvedImageItem[] {
  return refs.map((ref) => ({
    ref,
    src: resolveImageRefSrc(app, ref, sourcePath),
    alt: ref.alt,
  }));
}

export function filterImageFiles(files: Iterable<File>): File[] {
  const result: File[] = [];
  for (const file of files) {
    if (file.type.startsWith("image/") || isImageFileName(file.name)) {
      result.push(file);
    }
  }
  return result;
}

export function collectDataTransferImages(data: DataTransfer | null): File[] {
  if (!data) return [];
  const seen = new Set<File>();
  const collected: File[] = [];
  if (data.items) {
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file && !seen.has(file)) {
          seen.add(file);
          collected.push(file);
        }
      }
    }
  }
  if (data.files) {
    for (let i = 0; i < data.files.length; i++) {
      const file = data.files[i];
      if (file && !seen.has(file)) {
        seen.add(file);
        collected.push(file);
      }
    }
  }
  return filterImageFiles(collected);
}

function pad2(num: number): string {
  return String(num).padStart(2, "0");
}

function formatAttachmentTimestamp(date: Date): string {
  return (
    String(date.getFullYear()) +
    pad2(date.getMonth() + 1) +
    pad2(date.getDate()) +
    pad2(date.getHours()) +
    pad2(date.getMinutes()) +
    pad2(date.getSeconds())
  );
}

function deriveImageExtension(file: File): string {
  if (file.name) {
    const dot = file.name.lastIndexOf(".");
    if (dot >= 0 && dot < file.name.length - 1) {
      const ext = file.name.slice(dot + 1).toLowerCase();
      if (isImageFileName(`a.${ext}`)) {
        return ext;
      }
    }
  }
  const fromMime = MIME_EXTENSION_MAP[file.type.toLowerCase()];
  return fromMime ?? "png";
}

async function ensureFolderPath(app: App, folderPath: string): Promise<void> {
  const normalizedTarget = normalizePath(folderPath);
  if (!normalizedTarget || normalizedTarget === ".") return;
  const parts = normalizedTarget.split("/").filter(Boolean);
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const normalized = normalizePath(current);
    const existing = app.vault.getAbstractFileByPath(normalized);
    if (!existing) {
      await app.vault.createFolder(normalized);
    } else if (!(existing instanceof TFolder)) {
      throw new Error(`Expected folder at ${normalized}`);
    }
  }
}

export async function saveImageFilesToVault(
  app: App,
  files: File[],
  noteFile: TFile,
  saveOpts?: ImageSaveOptions
): Promise<string[]> {
  const links: string[] = [];

  if (saveOpts) {
    const targetFolder = normalizePath(saveOpts.imagesFolderPath);
    await ensureFolderPath(app, targetFolder);
    const folderAf = app.vault.getAbstractFileByPath(targetFolder);
    const existingNames =
      folderAf instanceof TFolder ? folderAf.children.map((child) => child.name) : [];
    const datePrefix = formatDateImagePrefix(
      saveOpts.date.year,
      saveOpts.date.month,
      saveOpts.date.day
    );
    let seq = computeNextImageSequence(existingNames, datePrefix);

    for (const file of files) {
      const ext = deriveImageExtension(file);
      let targetPath = normalizePath(`${targetFolder}/${datePrefix}-${seq}.${ext}`);
      while (app.vault.getAbstractFileByPath(targetPath)) {
        seq++;
        targetPath = normalizePath(`${targetFolder}/${datePrefix}-${seq}.${ext}`);
      }
      seq++;
      const buffer = await file.arrayBuffer();
      const created = await app.vault.createBinary(targetPath, buffer);
      const rawLink = app.fileManager.generateMarkdownLink(created, noteFile.path);
      links.push(rawLink.startsWith("!") ? rawLink : `!${rawLink}`);
    }

    return links;
  }

  const timestamp = formatAttachmentTimestamp(new Date());

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = deriveImageExtension(file);
    const useGeneratedName = !file.name || /^image\.[a-z0-9]+$/i.test(file.name);
    const fileName = useGeneratedName
      ? `Pasted image ${timestamp}${i > 0 ? `-${i + 1}` : ""}.${ext}`
      : file.name;

    const targetPath = await app.fileManager.getAvailablePathForAttachment(
      fileName,
      noteFile.path
    );
    const buffer = await file.arrayBuffer();
    const created = await app.vault.createBinary(targetPath, buffer);
    const rawLink = app.fileManager.generateMarkdownLink(created, noteFile.path);
    links.push(rawLink.startsWith("!") ? rawLink : `!${rawLink}`);
  }

  return links;
}

export async function archiveExistingImageFile(
  app: App,
  sourceFile: TFile,
  noteFile: TFile,
  saveOpts: ImageSaveOptions
): Promise<string> {
  const targetFolder = normalizePath(saveOpts.imagesFolderPath);
  await ensureFolderPath(app, targetFolder);

  if (isPathInsideFolder(sourceFile.path, targetFolder)) {
    const existingLink = app.fileManager.generateMarkdownLink(sourceFile, noteFile.path);
    return existingLink.startsWith("!") ? existingLink : `!${existingLink}`;
  }

  const folderAf = app.vault.getAbstractFileByPath(targetFolder);
  const existingNames =
    folderAf instanceof TFolder ? folderAf.children.map((child) => child.name) : [];
  const datePrefix = formatDateImagePrefix(
    saveOpts.date.year,
    saveOpts.date.month,
    saveOpts.date.day
  );
  let seq = computeNextImageSequence(existingNames, datePrefix);
  const ext = sourceFile.extension.toLowerCase() || "png";
  let targetPath = normalizePath(`${targetFolder}/${datePrefix}-${seq}.${ext}`);
  while (app.vault.getAbstractFileByPath(targetPath)) {
    seq++;
    targetPath = normalizePath(`${targetFolder}/${datePrefix}-${seq}.${ext}`);
  }

  await app.fileManager.renameFile(sourceFile, targetPath);
  const rawLink = app.fileManager.generateMarkdownLink(sourceFile, noteFile.path);
  return rawLink.startsWith("!") ? rawLink : `!${rawLink}`;
}

export interface TrashDiaryImageOptions {
  app: App;
  removedRawLink: string;
  sourcePath: string;
  imagesFolderPath: string;
  currentDayEntry?: DayEntry;
  editingYear: number;
  remainingYearRawLinks: string[];
}

export async function trashDiaryImageIfUnused(
  options: TrashDiaryImageOptions
): Promise<boolean> {
  const ref = extractImagesFromMarkdown(options.removedRawLink)[0];
  if (!ref || ref.isExternal) return false;

  const targetFile = resolveImageRefFile(options.app, ref, options.sourcePath);
  if (!targetFile) return false;

  // Gate 1: Only trash files strictly inside the diary images folder
  if (!isPathInsideFolder(targetFile.path, options.imagesFolderPath)) {
    return false;
  }

  // Gate 2: Keep if still referenced in remaining links of the current editing year
  for (const raw of options.remainingYearRawLinks) {
    const remainingRef = extractImagesFromMarkdown(raw)[0];
    if (!remainingRef || remainingRef.isExternal) continue;
    const remainingFile = resolveImageRefFile(options.app, remainingRef, options.sourcePath);
    if (remainingFile?.path === targetFile.path) {
      return false;
    }
  }

  // Gate 3: Keep if referenced in another year section or the right page of the same day note
  if (options.currentDayEntry) {
    for (const [secYear, sec] of options.currentDayEntry.sections) {
      if (secYear === options.editingYear) continue;
      for (const secRef of extractImagesFromMarkdown(sec.content)) {
        if (secRef.isExternal) continue;
        const secFile = resolveImageRefFile(options.app, secRef, options.sourcePath);
        if (secFile?.path === targetFile.path) {
          return false;
        }
      }
    }
    if (options.currentDayEntry.rightPage?.content) {
      for (const rightRef of extractImagesFromMarkdown(options.currentDayEntry.rightPage.content)) {
        if (rightRef.isExternal) continue;
        const rightFile = resolveImageRefFile(options.app, rightRef, options.sourcePath);
        if (rightFile?.path === targetFile.path) {
          return false;
        }
      }
    }
  }

  // Gate 4: Keep if referenced by any other note in the vault
  const resolvedLinks = options.app.metadataCache.resolvedLinks;
  for (const [notePath, targets] of Object.entries(resolvedLinks)) {
    if (notePath === options.sourcePath) continue;
    if (targets && (targets[targetFile.path] ?? 0) > 0) {
      return false;
    }
  }

  try {
    await options.app.fileManager.trashFile(targetFile);
    return true;
  } catch (err) {
    console.warn("Five-Year Folio: failed to trash removed diary image:", err);
    return false;
  }
}

export function isExternalOverlayTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  if (
    target.closest(
      ".suggestion-container, .prompt, .menu, .modal-container, .popover, .fyc-lightbox-backdrop"
    )
  ) {
    return true;
  }
  if (!target.closest(".app-container, .fyc-peek-backdrop")) {
    return true;
  }
  return false;
}

export function hasExternalOverlayOpen(): boolean {
  const nodes = activeDocument.body.querySelectorAll(
    ".suggestion-container, .prompt, .menu, .modal-container, .fyc-lightbox-backdrop"
  );
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    if (!el.instanceOf(HTMLElement) || el.getClientRects().length === 0) continue;
    if (window.getComputedStyle(el).display !== "none") {
      return true;
    }
  }

  const children = activeDocument.body.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (!child.instanceOf(HTMLElement)) continue;
    const tag = child.tagName;
    if (
      tag === "SCRIPT" ||
      tag === "STYLE" ||
      tag === "LINK" ||
      tag === "NOSCRIPT" ||
      tag === "TEMPLATE"
    ) {
      continue;
    }
    if (child.childElementCount === 0 && !child.textContent?.trim()) continue;
    if (
      child.hasClass("app-container") ||
      child.hasClass("fyc-peek-backdrop") ||
      child.hasClass("fyc-hidden-file-input") ||
      child.hasClass("fyc-editor-probe") ||
      child.hasClass("notice-container") ||
      child.hasClass("status-bar") ||
      child.hasClass("titlebar") ||
      child.hasClass("workspace-ribbon")
    ) {
      continue;
    }
    const style = window.getComputedStyle(child);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) <= 0.05 ||
      style.position !== "fixed"
    ) {
      continue;
    }
    const rect = child.getBoundingClientRect();
    if (rect.width >= 120 && rect.height >= 120) {
      return true;
    }
  }

  return false;
}

export interface EditMediaTrayOptions {
  app: App;
  containerEl: HTMLElement;
  getSourcePath: () => string;
  initialRawLinks: string[];
  lightboxTitle?: string;
  enableBackdropBlur?: boolean;
  onChange: (nextRawLinks: string[]) => void;
  onRemove?: (removedRawLink: string, nextRawLinks: string[]) => void;
  onAddClick: () => void;
  onDropFiles?: (files: File[]) => void;
  onLightboxClose?: () => void;
}

export interface EditMediaTrayController {
  el: HTMLElement;
  getLinks: () => string[];
  appendLinks: (newLinks: string[]) => void;
  refresh: () => void;
  destroy: () => void;
}

export function createEditMediaTray(options: EditMediaTrayOptions): EditMediaTrayController {
  const strings = t();
  let links = [...options.initialRawLinks];
  let destroyed = false;

  const trayEl = options.containerEl.createDiv({ cls: "fyc-edit-media-tray" });

  const renderTray = () => {
    if (destroyed) return;
    trayEl.empty();
    trayEl.toggleClass("is-empty", links.length === 0);
    if (links.length === 0) return;

    const sourcePath = options.getSourcePath();
    const resolvedItems = links.map((raw) => {
      const ref = extractImagesFromMarkdown(raw)[0];
      const src = ref ? resolveImageRefSrc(options.app, ref, sourcePath) : null;
      return { raw, ref, src, alt: ref?.alt ?? "" };
    });

    const lightboxImages: LightboxImageItem[] = [];
    const lightboxOriginEls: HTMLElement[] = [];
    const itemToLightboxIdx = new Map<number, number>();
    resolvedItems.forEach((item, idx) => {
      if (item.src) {
        itemToLightboxIdx.set(idx, lightboxImages.length);
        lightboxImages.push({
          src: item.src,
          alt: item.alt,
          isSvg: isSvgImagePath(item.ref?.target ?? item.src),
        });
      }
    });

    resolvedItems.forEach((item, idx) => {
      const thumbWrap = trayEl.createDiv({ cls: "fyc-edit-media-thumb" });
      const thumbBtn = thumbWrap.createEl("button", {
        cls: "fyc-edit-media-thumb-btn",
        attr: {
          type: "button",
          title: strings.viewImagesTitle(resolvedItems.length),
          "aria-label": strings.viewImagesTitle(resolvedItems.length),
        },
      });

      const lightboxIdx = itemToLightboxIdx.get(idx);
      if (lightboxIdx !== undefined) lightboxOriginEls[lightboxIdx] = thumbBtn;

      const renderFallback = () => {
        thumbBtn.empty();
        const fb = thumbBtn.createDiv({ cls: "fyc-polaroid-fallback" });
        setIcon(fb, "image-off");
      };

      if (item.src) {
        const isSvg = isSvgImagePath(item.ref?.target ?? item.src);
        const img = thumbBtn.createEl("img", {
          cls: isSvg ? "fyc-edit-media-img is-vector-svg" : "fyc-edit-media-img",
          attr: {
            src: item.src,
            alt: item.alt,
            loading: "lazy",
            decoding: "async",
            draggable: "false",
          },
        });
        img.addEventListener("error", renderFallback, { once: true });
      } else {
        renderFallback();
      }

      thumbBtn.addEventListener("mousedown", (evt) => {
        evt.preventDefault();
      });
      thumbBtn.addEventListener("pointerdown", (evt) => {
        evt.stopPropagation();
      });
      thumbBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        if (lightboxImages.length === 0) return;
        const initialIndex = itemToLightboxIdx.get(idx) ?? 0;
        openImageLightbox({
          images: lightboxImages,
          initialIndex,
          title: options.lightboxTitle,
          enableBackdropBlur: options.enableBackdropBlur,
          onClose: options.onLightboxClose,
          getOriginEl: (i) => lightboxOriginEls[i] ?? null,
        });
      });

      const removeBtn = thumbWrap.createEl("button", {
        cls: "fyc-edit-media-remove",
        attr: {
          type: "button",
          title: strings.removeImageTitle,
          "aria-label": strings.removeImageTitle,
        },
      });
      setIcon(removeBtn, "x");
      removeBtn.addEventListener("mousedown", (evt) => {
        evt.preventDefault();
      });
      removeBtn.addEventListener("pointerdown", (evt) => {
        evt.stopPropagation();
      });
      removeBtn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        if (destroyed) return;
        const [removedRaw] = links.splice(idx, 1);
        const nextLinks = [...links];
        renderTray();
        options.onChange(nextLinks);
        if (removedRaw) {
          options.onRemove?.(removedRaw, nextLinks);
        }
      });
    });

    const addBtn = trayEl.createEl("button", {
      cls: "fyc-edit-media-add",
      attr: {
        type: "button",
        title: strings.insertImageTitle,
        "aria-label": strings.insertImageTitle,
      },
    });
    setIcon(addBtn, "plus");
    addBtn.addEventListener("mousedown", (evt) => {
      evt.preventDefault();
    });
    addBtn.addEventListener("pointerdown", (evt) => {
      evt.stopPropagation();
    });
    addBtn.addEventListener("click", (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      options.onAddClick();
    });
  };

  const onDragOver = (evt: DragEvent) => {
    const types = evt.dataTransfer?.types;
    if (types && Array.from(types).includes("Files")) {
      evt.preventDefault();
      trayEl.addClass("is-drag-over");
    }
  };

  const onDragLeave = (evt: DragEvent) => {
    const related = evt.relatedTarget;
    if (!related || !(related instanceof Node) || !trayEl.contains(related)) {
      trayEl.removeClass("is-drag-over");
    }
  };

  const onDrop = (evt: DragEvent) => {
    trayEl.removeClass("is-drag-over");
    const dropped = filterImageFiles(Array.from(evt.dataTransfer?.files ?? []));
    if (dropped.length === 0) return;
    evt.preventDefault();
    evt.stopImmediatePropagation();
    options.onDropFiles?.(dropped);
  };

  trayEl.addEventListener("dragover", onDragOver, false);
  trayEl.addEventListener("dragleave", onDragLeave, false);
  trayEl.addEventListener("drop", onDrop, true);

  renderTray();

  return {
    el: trayEl,
    getLinks: () => [...links],
    appendLinks: (newLinks: string[]) => {
      if (destroyed || newLinks.length === 0) return;
      links = [...links, ...newLinks];
      renderTray();
      options.onChange([...links]);
    },
    refresh: () => {
      renderTray();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      trayEl.removeEventListener("dragover", onDragOver, false);
      trayEl.removeEventListener("dragleave", onDragLeave, false);
      trayEl.removeEventListener("drop", onDrop, true);
      trayEl.remove();
    },
  };
}

function fillPolaroidFrame(frameEl: HTMLElement, item: ResolvedImageItem): void {
  const renderFallback = () => {
    frameEl.empty();
    const fb = frameEl.createDiv({ cls: "fyc-polaroid-fallback" });
    setIcon(fb, "image-off");
  };

  if (!item.src) {
    renderFallback();
    return;
  }

  const isSvg = isSvgImagePath(item.ref.target || item.src);
  const img = frameEl.createEl("img", {
    cls: isSvg ? "fyc-polaroid-img is-vector-svg" : "fyc-polaroid-img",
    attr: {
      src: item.src,
      alt: item.alt,
      loading: "lazy",
      decoding: "async",
      draggable: "false",
    },
  });
  img.addEventListener("error", renderFallback, { once: true });
}

export interface RenderPolaroidStackOptions {
  app: App;
  refs: ParsedImageRef[];
  sourcePath: string;
  mediaOnly?: boolean;
  lightboxTitle?: string;
  enableBackdropBlur?: boolean;
}

export function renderPolaroidStack(
  container: HTMLElement,
  options: RenderPolaroidStackOptions
): HTMLElement | null {
  const items = resolveImageItems(options.app, options.refs, options.sourcePath);
  if (items.length === 0) return null;

  const strings = t();
  const lightboxImages: LightboxImageItem[] = [];
  const itemToLightboxIndex = new Map<number, number>();
  items.forEach((item, idx) => {
    if (item.src) {
      itemToLightboxIndex.set(idx, lightboxImages.length);
      lightboxImages.push({
        src: item.src,
        alt: item.alt,
        isSvg: isSvgImagePath(item.ref.target || item.src),
      });
    }
  });

  const lightboxOriginEls: HTMLElement[] = [];
  const registerOrigin = (itemIdx: number, el: HTMLElement) => {
    const lightboxIdx = itemToLightboxIndex.get(itemIdx);
    if (lightboxIdx !== undefined) lightboxOriginEls[lightboxIdx] = el;
  };

  const openAt = (idx: number) => {
    if (lightboxImages.length === 0) return;
    const initialIndex = itemToLightboxIndex.get(idx) ?? 0;
    openImageLightbox({
      images: lightboxImages,
      initialIndex,
      title: options.lightboxTitle,
      enableBackdropBlur: options.enableBackdropBlur,
      getOriginEl: (i) => lightboxOriginEls[i] ?? null,
    });
  };

  if (options.mediaOnly) {
    const fanEl = container.createDiv({ cls: "fyc-polaroid-fan" });
    const visibleCount = Math.min(3, items.length);
    for (let idx = 0; idx < visibleCount; idx++) {
      const btn = fanEl.createEl("button", {
        cls: `fyc-polaroid-fan-item is-tilt-${idx}`,
        attr: {
          type: "button",
          title: strings.viewImagesTitle(items.length),
          "aria-label": strings.viewImagesTitle(items.length),
        },
      });
      fillPolaroidFrame(btn, items[idx]);
      registerOrigin(idx, btn);
      if (idx === 2 && items.length > 3) {
        btn.createSpan({
          cls: "fyc-polaroid-more",
          text: `+${items.length - 3}`,
        });
      }
      btn.addEventListener("pointerdown", (evt) => evt.stopPropagation());
      btn.addEventListener("click", (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        openAt(idx);
      });
    }
    return fanEl;
  }

  const stackBtn = container.createEl("button", {
    cls: items.length >= 2 ? "fyc-polaroid-stack is-stacked" : "fyc-polaroid-stack",
    attr: {
      type: "button",
      title: strings.viewImagesTitle(items.length),
      "aria-label": strings.viewImagesTitle(items.length),
    },
  });

  if (items.length >= 3) {
    const back2 = stackBtn.createSpan({ cls: "fyc-polaroid-card is-back-2" });
    fillPolaroidFrame(back2, items[2]);
  }
  if (items.length >= 2) {
    const back1 = stackBtn.createSpan({ cls: "fyc-polaroid-card is-back-1" });
    fillPolaroidFrame(back1, items[1]);
  }
  const front = stackBtn.createSpan({ cls: "fyc-polaroid-card is-front" });
  fillPolaroidFrame(front, items[0]);
  registerOrigin(0, front);

  if (items.length >= 2) {
    stackBtn.createSpan({
      cls: "fyc-polaroid-badge",
      text: String(items.length),
    });
  }

  stackBtn.addEventListener("pointerdown", (evt) => evt.stopPropagation());
  stackBtn.addEventListener("click", (evt) => {
    evt.preventDefault();
    evt.stopPropagation();
    openAt(0);
  });

  return stackBtn;
}

export interface MountCardMediaTrayOptions {
  app: App;
  index: FiveYearIndex;
  month: number;
  day: number;
  year: number;
  containerEl: HTMLElement;
  initialRawLinks: string[];
  lightboxTitle?: string;
  enableBackdropBlur?: boolean;
  getEditor: () => {
    openImagePicker: () => void;
    insertImageFiles: (files: File[]) => Promise<void>;
    focus: (position?: boolean | "start" | "end") => void;
  } | null;
  shouldRestoreFocus: () => boolean;
  onLinksChange: (nextRawLinks: string[]) => void;
  onBeforeTrashSave: () => Promise<void>;
}

export function mountCardMediaTray(options: MountCardMediaTrayOptions): EditMediaTrayController {
  return createEditMediaTray({
    app: options.app,
    containerEl: options.containerEl,
    getSourcePath: () => options.index.getEntry(options.month, options.day)?.filePath ?? "",
    initialRawLinks: options.initialRawLinks,
    lightboxTitle: options.lightboxTitle,
    enableBackdropBlur: options.enableBackdropBlur,
    onChange: options.onLinksChange,
    onRemove: (removedRawLink, nextLinks) => {
      void (async () => {
        await options.onBeforeTrashSave();
        const latest = options.index.getEntry(options.month, options.day);
        await trashDiaryImageIfUnused({
          app: options.app,
          removedRawLink,
          sourcePath: latest?.filePath ?? "",
          imagesFolderPath: options.index.getImagesFolderPath(),
          currentDayEntry: latest,
          editingYear: options.year,
          remainingYearRawLinks: nextLinks,
        });
      })();
    },
    onAddClick: () => {
      options.getEditor()?.openImagePicker();
    },
    onDropFiles: (files) => {
      void options.getEditor()?.insertImageFiles(files);
    },
    onLightboxClose: () => {
      if (options.shouldRestoreFocus()) {
        options.getEditor()?.focus(false);
      }
    },
  });
}
