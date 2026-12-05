import { t } from "../../i18n";
import { getCharCountLevel } from "../../parser/dateUtils";
import { DayEntry, HeatLevel } from "../../types";

export function getYearSlotIndex(year: number, configuredYears: number[]): number {
  const idx = configuredYears.indexOf(year);
  return idx >= 0 ? idx % 5 : 0;
}

export function getYearRelationBadge(year: number, focusYear: number): string | null {
  const strings = t();
  if (year === focusYear) return strings.badgeThisYear;
  if (year === focusYear - 1) return strings.badgeLastYear;
  return null;
}

export function getSectionHeatLevel(
  entry: DayEntry | undefined,
  year: number,
  thresholds: [number, number, number]
): HeatLevel {
  const section = entry?.sections.get(year);
  const chars = section?.hasContent ? section.charCount : 0;
  return getCharCountLevel(chars, thresholds);
}

export function renderYearDotsRow(
  container: HTMLElement,
  entry: DayEntry | undefined,
  configuredYears: number[],
  focusYear: number,
  thresholds: [number, number, number],
  size: "sm" | "xs" = "sm"
): void {
  const strings = t();
  const dotsEl = container.createDiv({
    cls: `fyc-year-dots ${size === "xs" ? "fyc-year-dots-xs" : ""}`,
  });

  for (const year of configuredYears) {
    const section = entry?.sections.get(year);
    const hasContent = Boolean(section?.hasContent);
    const slot = getYearSlotIndex(year, configuredYears);
    const isFocus = year === focusYear;
    const level = getSectionHeatLevel(entry, year, thresholds);

    const dot = dotsEl.createSpan({
      cls: [
        "fyc-dot",
        `fyc-year-slot-${slot}`,
        `fyc-level-${level}`,
        hasContent ? "is-filled" : "is-empty",
        isFocus ? "is-focus-year" : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
    const label = hasContent
      ? strings.dotFilledTitle(year, section?.charCount ?? 0)
      : strings.dotEmptyTitle(year);
    dot.setAttr("aria-label", label);
    dot.setAttr("title", label);
  }
}

/**
 * Triggers a callback on desktop double-click or mobile double-tap while preventing text selection.
 */
export function bindDoubleTap(el: HTMLElement, onDoubleActivate: () => void): void {
  let lastTriggerAt = 0;
  let lastTouchTapAt = 0;

  const fire = () => {
    const now = Date.now();
    if (now - lastTriggerAt < 350) return;
    lastTriggerAt = now;
    onDoubleActivate();
  };

  el.addEventListener("dblclick", (evt) => {
    evt.preventDefault();
    fire();
  });

  el.addEventListener("pointerup", (evt) => {
    if (evt.pointerType !== "touch") return;
    const now = Date.now();
    if (now - lastTouchTapAt <= 320) {
      lastTouchTapAt = 0;
      evt.preventDefault();
      fire();
    } else {
      lastTouchTapAt = now;
    }
  });
}
