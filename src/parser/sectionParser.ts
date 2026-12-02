import { YearSection } from "../types";
import { getChineseWeekday } from "./dateUtils";

const HEADING_REGEX = /^(#{1,6})\s+(.+?)\s*$/;
const YEAR_HEADING_REGEX = /^(\d{4})(?:\s+(.*))?$/;
const FENCE_REGEX = /^\s*(`{3,}|~{3,})/;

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

export function computeContentMetrics(content: string): { hasContent: boolean; charCount: number } {
  const stripped = content.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, "");
  return {
    hasContent: stripped.length > 0,
    charCount: stripped.length,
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
  const sections = new Map<number, YearSection>();

  const yearSet = configuredYears ? new Set(configuredYears) : null;

  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    if (h.level !== headingLevel || h.year === null) continue;
    if (yearSet && !yearSet.has(h.year)) continue;

    let endLine = lines.length;
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const bodyLines = trimBlankEdgeLines(lines.slice(h.lineIndex + 1, endLine));
    const content = bodyLines.join("\n");
    const { hasContent, charCount } = computeContentMetrics(content);

    sections.set(h.year, {
      year: h.year,
      rawHeading: h.rawLine,
      headingText: h.headingText,
      weekdayLabel: h.weekdayLabel,
      content,
      hasContent,
      charCount,
      startLine: h.lineIndex,
      endLine,
    });
  }

  return sections;
}

/**
 * Atomically replaces the body under a target year heading while preserving
 * the exact original heading line (e.g. `## 2026 周三`), sibling sections,
 * and original file line endings (CRLF vs LF).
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

  const normalizedBodyLines = trimBlankEdgeLines(newContent.split(/\r\n|\n/));
  const hasNewBody = normalizedBodyLines.length > 0;

  const targetIdx = headings.findIndex((h) => h.level === headingLevel && h.year === year);

  if (targetIdx !== -1) {
    const target = headings[targetIdx];
    let endLine = lines.length;
    for (let j = targetIdx + 1; j < headings.length; j++) {
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const replacementBlock: string[] = [target.rawLine];

    if (hasNewBody) {
      replacementBlock.push("", ...normalizedBodyLines, "");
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
    (h) => h.level === headingLevel && h.year !== null && h.year > year
  );

  if (nextYearHeading) {
    const updatedLines = [
      ...lines.slice(0, nextYearHeading.lineIndex),
      ...insertBlock,
      ...lines.slice(nextYearHeading.lineIndex),
    ];
    return updatedLines.join(eol);
  }

  const baseLines = [...lines];
  while (baseLines.length > 0 && baseLines[baseLines.length - 1].trim() === "") {
    baseLines.pop();
  }
  if (baseLines.length > 0) {
    baseLines.push("");
  }
  baseLines.push(...insertBlock);
  return baseLines.join(eol);
}

/**
 * Normalizes every year section in a five-year diary markdown string so that
 * filled sections have strictly 1 blank line before and 1 blank line after content,
 * while preserving original headings, internal paragraph spacing, and CRLF/LF.
 */
export function normalizeFiveYearMarkdown(markdown: string, headingLevel: number): string {
  const { lines, eol } = splitLines(markdown);
  const headings = scanHeadings(lines, headingLevel);
  const yearHeadingIndices = headings
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => h.level === headingLevel && h.year !== null);

  if (yearHeadingIndices.length === 0) {
    return markdown;
  }

  const outLines: string[] = [];
  let cursor = 0;

  for (const { h, idx } of yearHeadingIndices) {
    if (h.lineIndex > cursor) {
      outLines.push(...lines.slice(cursor, h.lineIndex));
    }

    let endLine = lines.length;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].level <= headingLevel) {
        endLine = headings[j].lineIndex;
        break;
      }
    }

    const bodyLines = trimBlankEdgeLines(lines.slice(h.lineIndex + 1, endLine));
    outLines.push(h.rawLine);
    if (bodyLines.length > 0) {
      outLines.push("", ...bodyLines, "");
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
 * Generates a fresh Hobonichi five-year diary markdown file with `## YYYY 周X` headings.
 */
export function generateDayTemplate(
  month: number,
  day: number,
  years: number[],
  headingLevel: number
): string {
  const hashes = "#".repeat(headingLevel);
  const chunks: string[] = [];

  for (const year of years) {
    let weekday = "";
    if (!(month === 2 && day === 29)) {
      weekday = getChineseWeekday(year, month, day);
    } else {
      // Even on non-leap years, match user's template convention using Date overflow or weekday calc
      weekday = getChineseWeekday(year, month, day);
    }
    chunks.push(`${hashes} ${year} ${weekday}\n\n`);
  }

  return chunks.join("\n");
}
