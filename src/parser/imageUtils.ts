export interface ParsedImageRef {
  raw: string;
  target: string;
  alt: string;
  isWiki: boolean;
  isExternal: boolean;
}

export const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "bmp",
  "avif",
  "heic",
  "heif",
  "ico",
  "jfif",
  "tif",
  "tiff",
]);

const FENCE_REGEX = /^\s*(`{3,}|~{3,})/;
const INLINE_CODE_REGEX = /(`+)([^`]*?)\1/g;
const IMAGE_EMBED_REGEX =
  /!\[\[([^\]]+)\]\]|!\[([^\]]*)\]\((<[^>\n]+>|[^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
const SIZE_ALIAS_REGEX = /^\d+(?:x\d+)?$/i;
const EXTERNAL_URL_REGEX = /^(?:https?:\/\/|data:image\/)/i;

export function isImageFileName(rawPath: string): boolean {
  let clean = rawPath.trim();
  if (clean.startsWith("<") && clean.endsWith(">")) {
    clean = clean.slice(1, -1).trim();
  }
  const hashIdx = clean.indexOf("#");
  if (hashIdx >= 0) {
    clean = clean.slice(0, hashIdx);
  }
  const queryIdx = clean.indexOf("?");
  if (queryIdx >= 0) {
    clean = clean.slice(0, queryIdx);
  }
  const lastDot = clean.lastIndexOf(".");
  if (lastDot < 0 || lastDot === clean.length - 1) return false;
  const ext = clean.slice(lastDot + 1).toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

export function isExternalImageUrl(target: string): boolean {
  return EXTERNAL_URL_REGEX.test(target.trim());
}

function updateFenceState(
  line: string,
  state: { inFence: boolean; fenceChar: string; fenceLen: number }
): boolean {
  const match = FENCE_REGEX.exec(line);
  if (!match) return false;
  const marker = match[1];
  if (!state.inFence) {
    state.inFence = true;
    state.fenceChar = marker[0];
    state.fenceLen = marker.length;
  } else if (marker[0] === state.fenceChar && marker.length >= state.fenceLen) {
    state.inFence = false;
    state.fenceChar = "";
    state.fenceLen = 0;
  }
  return true;
}

function maskInlineCode(line: string): string {
  return line.replace(INLINE_CODE_REGEX, (m) => " ".repeat(m.length));
}

function parseWikiImageMatch(raw: string, inner: string): ParsedImageRef | null {
  const parts = inner.split("|");
  const rawTarget = (parts[0] ?? "").trim();
  if (!rawTarget || !isImageFileName(rawTarget)) return null;
  let alt = "";
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i].trim();
    if (part && !SIZE_ALIAS_REGEX.test(part)) {
      alt = part;
      break;
    }
  }
  return {
    raw,
    target: rawTarget,
    alt,
    isWiki: true,
    isExternal: false,
  };
}

function parseMarkdownImageMatch(
  raw: string,
  rawAlt: string,
  rawTarget: string
): ParsedImageRef {
  let target = rawTarget.trim();
  if (target.startsWith("<") && target.endsWith(">")) {
    target = target.slice(1, -1).trim();
  }
  return {
    raw,
    target,
    alt: rawAlt.trim(),
    isWiki: false,
    isExternal: isExternalImageUrl(target),
  };
}

export function extractImagesFromMarkdown(markdown: string): ParsedImageRef[] {
  const lines = markdown.split(/\r\n|\n/);
  const images: ParsedImageRef[] = [];
  const fenceState = { inFence: false, fenceChar: "", fenceLen: 0 };

  for (const line of lines) {
    if (updateFenceState(line, fenceState) || fenceState.inFence) {
      continue;
    }
    const masked = maskInlineCode(line);
    IMAGE_EMBED_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = IMAGE_EMBED_REGEX.exec(masked)) !== null) {
      const raw = line.slice(match.index, match.index + match[0].length);
      if (match[1] !== undefined) {
        const inner = line.slice(match.index + 3, match.index + match[0].length - 2);
        const parsed = parseWikiImageMatch(raw, inner);
        if (parsed) {
          images.push(parsed);
        }
      } else {
        const parsed = parseMarkdownImageMatch(raw, match[2] ?? "", match[3] ?? "");
        images.push(parsed);
      }
    }
  }

  return images;
}

function stripImagesFromLineOutsideCode(line: string): { text: string; removedAny: boolean } {
  const codeSpans: Array<{ start: number; end: number }> = [];
  INLINE_CODE_REGEX.lastIndex = 0;
  let codeMatch: RegExpExecArray | null;
  while ((codeMatch = INLINE_CODE_REGEX.exec(line)) !== null) {
    codeSpans.push({ start: codeMatch.index, end: codeMatch.index + codeMatch[0].length });
  }

  const isInsideCode = (idx: number): boolean =>
    codeSpans.some((span) => idx >= span.start && idx < span.end);

  let removedAny = false;
  let out = "";
  let lastIndex = 0;
  IMAGE_EMBED_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMAGE_EMBED_REGEX.exec(line)) !== null) {
    if (isInsideCode(match.index)) continue;
    const isWiki = match[1] !== undefined;
    if (isWiki) {
      const inner = match[1];
      const rawTarget = (inner.split("|")[0] ?? "").trim();
      if (!isImageFileName(rawTarget)) {
        continue;
      }
    }
    out += line.slice(lastIndex, match.index);
    lastIndex = match.index + match[0].length;
    removedAny = true;
  }
  out += line.slice(lastIndex);
  return { text: out, removedAny };
}

export function stripImagesFromMarkdown(markdown: string): string {
  const eol = markdown.includes("\r\n") ? "\r\n" : "\n";
  const lines = markdown.split(/\r\n|\n/);
  const fenceState = { inFence: false, fenceChar: "", fenceLen: 0 };
  const resultLines: string[] = [];

  for (const line of lines) {
    if (updateFenceState(line, fenceState) || fenceState.inFence) {
      resultLines.push(line);
      continue;
    }
    const { text, removedAny } = stripImagesFromLineOutsideCode(line);
    if (removedAny && text.trim() === "") {
      continue;
    }
    resultLines.push(removedAny ? text.replace(/[ \t]{2,}/g, " ").trimEnd() : line);
  }

  const collapsed: string[] = [];
  let blankRun = 0;
  for (const line of resultLines) {
    if (line.trim() === "") {
      blankRun++;
      if (blankRun <= 2) {
        collapsed.push(line);
      }
    } else {
      blankRun = 0;
      collapsed.push(line);
    }
  }

  let start = 0;
  let end = collapsed.length;
  while (start < end && collapsed[start].trim() === "") start++;
  while (end > start && collapsed[end - 1].trim() === "") end--;
  return collapsed.slice(start, end).join(eol);
}

export function composeSectionWithImages(text: string, imageLinks: string[]): string {
  const lines = text.split(/\r\n|\n/);
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start++;
  while (end > start && lines[end - 1].trim() === "") end--;
  const cleanText = lines.slice(start, end).join("\n");
  const cleanLinks = imageLinks.map((link) => link.trim()).filter(Boolean);

  if (cleanText && cleanLinks.length > 0) {
    return `${cleanText}\n\n${cleanLinks.join("\n")}`;
  }
  if (cleanText) {
    return cleanText;
  }
  if (cleanLinks.length > 0) {
    return cleanLinks.join("\n");
  }
  return "";
}

export function formatDateImagePrefix(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function computeNextImageSequence(
  existingFileNames: Iterable<string>,
  datePrefix: string
): number {
  const escaped = datePrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`^${escaped}-(\\d+)\\.[^.]+$`, "i");
  let maxSeq = 0;
  for (const name of existingFileNames) {
    const match = regex.exec(name.trim());
    if (!match) continue;
    const num = Number.parseInt(match[1], 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return maxSeq + 1;
}

export function detectYearAtLine(
  markdown: string,
  cursorLineIndex: number,
  headingLevel: number
): number | null {
  const lines = markdown.split(/\r\n|\n/);
  if (lines.length === 0) return null;
  const limit = Math.min(Math.max(0, cursorLineIndex), lines.length - 1);
  const headingRegex = /^(#{1,6})\s+(.+?)\s*$/;
  const yearHeadingRegex = /^(\d{4})(?:\s+.*)?$/;
  const dividerRegex = /^\s*---\s*$/;
  const fenceState = { inFence: false, fenceChar: "", fenceLen: 0 };

  let currentYear: number | null = null;
  let seenYearHeading = false;

  for (let i = 0; i <= limit; i++) {
    const line = lines[i];
    if (updateFenceState(line, fenceState) || fenceState.inFence) {
      continue;
    }

    if (seenYearHeading && dividerRegex.test(line)) {
      return null;
    }

    const headingMatch = headingRegex.exec(line);
    if (!headingMatch) continue;
    const level = headingMatch[1].length;
    if (level !== headingLevel) continue;

    const yearMatch = yearHeadingRegex.exec(headingMatch[2].trim());
    if (yearMatch) {
      currentYear = Number.parseInt(yearMatch[1], 10);
      seenYearHeading = true;
    }
  }

  return currentYear;
}

export function isLineInRightPage(
  markdown: string,
  lineIndex: number,
  headingLevel: number
): boolean {
  const lines = markdown.split(/\r\n|\n/);
  if (lines.length === 0) return false;
  const limit = Math.min(Math.max(0, lineIndex), lines.length - 1);
  const headingRegex = /^(#{1,6})\s+(.+?)\s*$/;
  const yearHeadingRegex = /^(\d{4})(?:\s+.*)?$/;
  const dividerRegex = /^\s*---\s*$/;
  const fenceState = { inFence: false, fenceChar: "", fenceLen: 0 };

  let seenYearHeading = false;

  for (let i = 0; i <= limit; i++) {
    const line = lines[i];
    if (updateFenceState(line, fenceState) || fenceState.inFence) {
      continue;
    }

    if (seenYearHeading && dividerRegex.test(line)) {
      return true;
    }

    const headingMatch = headingRegex.exec(line);
    if (!headingMatch) continue;
    if (headingMatch[1].length !== headingLevel) continue;

    if (yearHeadingRegex.test(headingMatch[2].trim())) {
      seenYearHeading = true;
    }
  }

  return false;
}

export function isPathInsideFolder(filePath: string, folderPath: string): boolean {
  const normFile = filePath.replace(/^\/+|\/+$/g, "");
  const normFolder = folderPath.replace(/^\/+|\/+$/g, "");
  if (!normFolder) return false;
  return normFile.startsWith(`${normFolder}/`);
}

export function isSvgImagePath(rawPath: string): boolean {
  let clean = rawPath.trim();
  if (clean.startsWith("<") && clean.endsWith(">")) {
    clean = clean.slice(1, -1).trim();
  }
  const hashIdx = clean.indexOf("#");
  if (hashIdx >= 0) {
    clean = clean.slice(0, hashIdx);
  }
  const queryIdx = clean.indexOf("?");
  if (queryIdx >= 0) {
    clean = clean.slice(0, queryIdx);
  }
  return clean.toLowerCase().endsWith(".svg");
}
