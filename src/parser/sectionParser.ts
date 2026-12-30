import { RightPageSection, YearSection } from "../types";
import { getChineseWeekday, stripMarkdownForPreview } from "./dateUtils";
import { extractImagesFromMarkdown, stripImagesFromMarkdown } from "./imageUtils";

const HEADING_REGEX = /^(#{1,6})\s+(.+?)\s*$/;
const YEAR_HEADING_REGEX = /^(\d{4})(?:\s+(.*))?$/;
const FENCE_REGEX = /^\s*(`{3,}|~{3,})/;
const RIGHT_PAGE_DIVIDER_REGEX = /^\s*---\s*$/;

interface ParsedHeadingLine {
  lineIndex: number;
  level: number;
  rawLine: string;
  headingText: string;
  year: number | null;
  weekdayLabel: string;
}

function splitLines(markdown: string): { lines: string[]; eol: "\r\n" | "\n" } {
  const eol: "\r\n" | "\n" = markdown.includes("\r\n") ? "\r\n" : "\n";
  const lines = markdown.split(/\r\n|\n/);
  return { lines, eol };
}

function scanHeadings(lines: string[], targetHeadingLevel: number): ParsedHeadingLine[] {
  const headings: ParsedHeadingLine[] = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = FENCE_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
      }
      continue;
    }

    if (inFence) continue;

    const headingMatch = HEADING_REGEX.exec(line);
    if (!headingMatch) continue;

    const level = headingMatch[1].length;
    const headingText = headingMatch[2].trim();
    let year: number | null = null;
    let weekdayLabel = "";

    if (level === targetHeadingLevel) {
      const yearMatch = YEAR_HEADING_REGEX.exec(headingText);
      if (yearMatch) {
        year = Number.parseInt(yearMatch[1], 10);
        weekdayLabel = (yearMatch[2] ?? "").trim();
      }
    }

    headings.push({
      lineIndex: i,
      level,
      rawLine: line,
      headingText,
      year,
      weekdayLabel,
    });
  }

  return headings;
}

function trimBlankEdgeLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") {
    start++;
  }
  while (end > start && lines[end - 1].trim() === "") {
    end--;
  }
  return lines.slice(start, end);
}

function findRightPageDividerLine(
  lines: string[],
  headings: ParsedHeadingLine[],
  targetHeadingLevel: number
): number {
  let lastYearLine = -1;
  for (let i = headings.length - 1; i >= 0; i--) {
    const h = headings[i];
    if (h.level === targetHeadingLevel && h.year !== null) {
      lastYearLine = h.lineIndex;
      break;
    }
  }
  if (lastYearLine === -1) return -1;

  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (let i = lastYearLine + 1; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = FENCE_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
      }
      continue;
    }
    if (inFence) continue;

    if (RIGHT_PAGE_DIVIDER_REGEX.test(line)) {
      return i;
    }
  }

  return -1;
}

export function computeContentMetrics(content: string): {
  hasContent: boolean;
  charCount: number;
  imageCount: number;
} {
  const withoutComments = content.replace(/<!--[\s\S]*?-->/g, "");
  const images = extractImagesFromMarkdown(withoutComments);
  const textOnly = stripImagesFromMarkdown(withoutComments).replace(/\s+/g, "");
  return {
    hasContent: textOnly.length > 0 || images.length > 0,
    charCount: textOnly.length,
    imageCount: images.length,
  };
}

function parseSectionsFromLines(
  lines: string[],
  headings: ParsedHeadingLine[],
  dividerLine: number,
  headingLevel: number,
  configuredYears?: number[]
): Map<number, YearSection> {
  const scanLimit = dividerLine !== -1 ? dividerLine : lines.length;
  const sections = new Map<number, YearSection>();

  const yearSet = configuredYears ? new Set(configuredYears) : null;

  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    if (h.lineIndex >= scanLimit) break;
    if (h.level !== headingLevel || h.year === null) continue;
    if (yearSet && !yearSet.has(h.year)) continue;

    let endLine = scanLimit;
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].lineIndex >= scanLimit) break;
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const bodyLines = trimBlankEdgeLines(lines.slice(h.lineIndex + 1, endLine));
    const content = bodyLines.join("\n");
    const { hasContent, charCount, imageCount } = computeContentMetrics(content);
    const previewText = hasContent ? stripMarkdownForPreview(content, "") : "";

    sections.set(h.year, {
      year: h.year,
      rawHeading: h.rawLine,
      headingText: h.headingText,
      weekdayLabel: h.weekdayLabel,
      content,
      hasContent,
      charCount,
      imageCount,
      previewText,
      startLine: h.lineIndex,
      endLine,
    });
  }

  return sections;
}

function parseRightPageFromLines(lines: string[], dividerLine: number): RightPageSection {
  if (dividerLine === -1) {
    return { content: "", hasContent: false, charCount: 0, dividerLine: -1 };
  }

  const bodyLines = trimBlankEdgeLines(lines.slice(dividerLine + 1));
  const content = bodyLines.join("\n");
  const { hasContent, charCount } = computeContentMetrics(content);
  return { content, hasContent, charCount, dividerLine };
}

/**
 * Single-pass parser returning both year sections and the optional free right page.
 * Avoids splitting lines, scanning headings, and locating `---` twice per note.
 */
export function parseDayNoteFromMarkdown(
  markdown: string,
  headingLevel: number,
  configuredYears?: number[]
): { sections: Map<number, YearSection>; rightPage: RightPageSection } {
  const { lines } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  return {
    sections: parseSectionsFromLines(lines, headings, dividerLine, headingLevel, configuredYears),
    rightPage: parseRightPageFromLines(lines, dividerLine),
  };
}

/**
 * Parses year sections (e.g. `## 2026 周二`) from markdown content.
 * Ignores headings inside fenced code blocks and supports CRLF/LF.
 */
export function parseSectionsFromMarkdown(
  markdown: string,
  headingLevel: number,
  configuredYears?: number[]
): Map<number, YearSection> {
  const { lines } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  return parseSectionsFromLines(lines, headings, dividerLine, headingLevel, configuredYears);
}

/**
 * Parses the Hobonichi-style free right page located below a standalone `---`
 * divider following the last year heading in the same daily note.
 */
export function parseRightPageFromMarkdown(
  markdown: string,
  headingLevel: number
): RightPageSection {
  const { lines } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  return parseRightPageFromLines(lines, dividerLine);
}

/**
 * Atomically replaces the body under a target year heading while preserving
 * the exact original heading line (e.g. `## 2026 周三`), sibling sections,
 * any trailing right-page block below `---`, and original line endings (CRLF vs LF).
 */
export function replaceYearSection(
  markdown: string,
  year: number,
  newContent: string,
  headingLevel: number,
  fallbackWeekday?: string
): string {
  const { lines, eol } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  const scanLimit = dividerLine !== -1 ? dividerLine : lines.length;

  const normalizedBodyLines = trimBlankEdgeLines(newContent.split(/\r\n|\n/));
  const hasNewBody = normalizedBodyLines.length > 0;

  const targetIdx = headings.findIndex(
    (h) => h.lineIndex < scanLimit && h.level === headingLevel && h.year === year
  );

  if (targetIdx !== -1) {
    const target = headings[targetIdx];
    let endLine = scanLimit;
    for (let j = targetIdx + 1; j < headings.length; j++) {
      if (headings[j].lineIndex >= scanLimit) break;
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const replacementBlock: string[] = [target.rawLine];

    if (hasNewBody) {
      replacementBlock.push("", ...normalizedBodyLines, "");
    } else if (endLine === dividerLine) {
      replacementBlock.push("");
    } else {
      replacementBlock.push("", "");
    }

    const updatedLines = [
      ...lines.slice(0, target.lineIndex),
      ...replacementBlock,
      ...lines.slice(endLine),
    ];

    return updatedLines.join(eol);
  }

  // Target year heading does not exist yet: insert in ascending year order
  const hashes = "#".repeat(headingLevel);
  const newHeadingLine = fallbackWeekday ? `${hashes} ${year} ${fallbackWeekday}` : `${hashes} ${year}`;

  const insertBlock: string[] = [newHeadingLine];
  if (hasNewBody) {
    insertBlock.push("", ...normalizedBodyLines, "");
  } else {
    insertBlock.push("", "");
  }

  const nextYearHeading = headings.find(
    (h) => h.lineIndex < scanLimit && h.level === headingLevel && h.year !== null && h.year > year
  );

  if (nextYearHeading) {
    const updatedLines = [
      ...lines.slice(0, nextYearHeading.lineIndex),
      ...insertBlock,
      ...lines.slice(nextYearHeading.lineIndex),
    ];
    return updatedLines.join(eol);
  }

  const baseLines = lines.slice(0, scanLimit);
  while (baseLines.length > 0 && baseLines[baseLines.length - 1].trim() === "") {
    baseLines.pop();
  }
  if (baseLines.length > 0) {
    baseLines.push("");
  }
  if (!hasNewBody && dividerLine !== -1) {
    baseLines.push(newHeadingLine, "");
  } else {
    baseLines.push(...insertBlock);
  }
  if (dividerLine !== -1) {
    baseLines.push(...lines.slice(dividerLine));
  }
  return baseLines.join(eol);
}

/**
 * Replaces or removes the Hobonichi-style free right page below `---`,
 * maintaining strictly 1 blank line above and 1 blank line below `---`.
 */
export function replaceRightPageSection(
  markdown: string,
  newContent: string,
  headingLevel: number
): string {
  const { lines, eol } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  const bodyLines = trimBlankEdgeLines(newContent.split(/\r\n|\n/));

  if (bodyLines.length === 0) {
    if (dividerLine === -1) return markdown;
    const leftLines = lines.slice(0, dividerLine);
    while (leftLines.length > 0 && leftLines[leftLines.length - 1].trim() === "") {
      leftLines.pop();
    }
    return leftLines.length > 0 ? [...leftLines, "", ""].join(eol) : "";
  }

  const leftLines = dividerLine !== -1 ? lines.slice(0, dividerLine) : [...lines];
  while (leftLines.length > 0 && leftLines[leftLines.length - 1].trim() === "") {
    leftLines.pop();
  }
  const prefix = leftLines.length > 0 ? [...leftLines, ""] : [];
  return [...prefix, "---", "", ...bodyLines, ""].join(eol);
}

/**
 * Normalizes every year section in a five-year diary markdown string so that
 * filled sections have strictly 1 blank line before and 1 blank line after content,
 * while preserving original headings, internal paragraph spacing, right page, and CRLF/LF.
 */
export function normalizeFiveYearMarkdown(markdown: string, headingLevel: number): string {
  const { lines, eol } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const dividerLine = findRightPageDividerLine(lines, headings, headingLevel);
  const scanLimit = dividerLine !== -1 ? dividerLine : lines.length;
  const yearHeadingIndices = headings
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => h.lineIndex < scanLimit && h.level === headingLevel && h.year !== null);

  if (yearHeadingIndices.length === 0) {
    return markdown;
  }

  const outLines: string[] = [];
  let cursor = 0;

  for (const { h, idx } of yearHeadingIndices) {
    if (h.lineIndex > cursor) {
      outLines.push(...lines.slice(cursor, h.lineIndex));
    }

    let endLine = scanLimit;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].lineIndex >= scanLimit) break;
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const bodyLines = trimBlankEdgeLines(lines.slice(h.lineIndex + 1, endLine));
    outLines.push(h.rawLine);
    if (bodyLines.length > 0) {
      outLines.push("", ...bodyLines, "");
    } else if (endLine === dividerLine) {
      outLines.push("");
    } else {
      outLines.push("", "");
    }

    cursor = endLine;
  }

  if (cursor < lines.length) {
    outLines.push(...lines.slice(cursor));
  }

  return outLines.join(eol);
}

/**
 * Generates a fresh Hobonichi five-year diary markdown file with year headings.
 */
export function generateDayTemplate(
  month: number,
  day: number,
  years: number[],
  headingLevel: number,
  getWeekday: (year: number, month: number, day: number) => string = getChineseWeekday
): string {
  const hashes = "#".repeat(headingLevel);
  const chunks: string[] = [];

  for (const year of years) {
    const weekday = getWeekday(year, month, day);
    chunks.push(`${hashes} ${year} ${weekday}\n\n`);
  }

  return chunks.join("\n");
}
