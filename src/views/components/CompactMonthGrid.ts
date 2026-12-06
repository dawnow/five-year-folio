import { formatMonthDay, getLocalizedWeekdayHeaders, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import {
  formatMonthDayKey,
  getDaysInMonth,
  getMonthGridDays,
  getNextMissingDay,
  getToday,
  isDateAfter,
  isDateOnOrBefore,
  isLeapYear,
  isSameCalendarDate,
} from "../../parser/dateUtils";
import { CalendarDate } from "../../types";
import { getSectionHeatLevel, getYearSlotIndex, renderYearDotsRow } from "./yearVisuals";

export interface CompactMonthGridOptions {
  index: FiveYearIndex;
  viewYear: number;
  viewMonth: number;
  selectedDate: CalendarDate;
  focusYear: number;
  configuredYears: number[];
  weekStartsOn: 0 | 1;
  heatmapThresholds: [number, number, number];
  onSelectDate: (date: CalendarDate) => void;
  onOpenNote: (month: number, day: number) => void;
}

export function renderCompactMonthGrid(
  container: HTMLElement,
  opts: CompactMonthGridOptions
): void {
  const {
    index,
    viewYear,
    viewMonth,
    selectedDate,
    focusYear,
    configuredYears,
    weekStartsOn,
    heatmapThresholds,
  } = opts;
  const strings = t();

  const wrapper = container.createDiv({ cls: "fyc-compact-month" });

  // Weekday headers
  const headersEl = wrapper.createDiv({ cls: "fyc-weekday-headers" });
  for (const label of getLocalizedWeekdayHeaders(weekStartsOn, "compact")) {
    headersEl.createDiv({ cls: "fyc-weekday-header", text: label });
  }

  // Month grid
  const gridEl = wrapper.createDiv({ cls: "fyc-compact-grid" });
  const days = getMonthGridDays(viewYear, viewMonth, weekStartsOn);
  const focusSlot = getYearSlotIndex(focusYear, configuredYears);
  const today = getToday();

  for (const cell of days) {
    const entry = index.getEntryByKey(cell.key);
    const isSelected = isSameCalendarDate(cell, selectedDate);
    const hasAnyContent = configuredYears.some((y) => entry?.sections.get(y)?.hasContent);
    const focusSection = entry?.sections.get(focusYear);
    const focusChars = focusSection?.hasContent ? focusSection.charCount : 0;
    const focusLevel = getSectionHeatLevel(entry, focusYear, heatmapThresholds);

    const isMissing =
      cell.isCurrentMonth && viewYear === focusYear && isDateOnOrBefore(cell, today) && focusChars === 0;
    const isFuture = cell.isCurrentMonth && isDateAfter(cell, today);

    const monthDayLabel = formatMonthDay(cell.month, cell.day);
    let cellTitle = strings.compactCellTitleFilled(monthDayLabel, focusYear, focusChars);
    if (focusChars === 0) {
      cellTitle = isMissing
        ? strings.compactCellTitleMissing(monthDayLabel, focusYear)
        : isFuture
          ? strings.compactCellTitleFuture(monthDayLabel)
          : strings.compactCellTitleEmpty(monthDayLabel, focusYear);
    }

    const cellEl = gridEl.createEl("button", {
      cls: [
        "fyc-compact-cell",
        `fyc-year-slot-${focusSlot}`,
        `fyc-heat-${focusLevel}`,
        cell.isCurrentMonth ? "is-current-month" : "is-outside-month",
        cell.isToday ? "is-today" : "",
        isSelected ? "is-selected" : "",
        hasAnyContent ? "has-any-content" : "",
        isMissing ? "is-missing" : "",
        isFuture ? "is-future" : "",
      ]
        .filter(Boolean)
        .join(" "),
      attr: {
        type: "button",
        title: cellTitle,
      },
    });

    cellEl.createSpan({ cls: "fyc-compact-day-num", text: String(cell.day) });
    renderYearDotsRow(cellEl, entry, configuredYears, focusYear, heatmapThresholds, "sm");

    cellEl.addEventListener("click", () => {
      opts.onSelectDate({ year: cell.year, month: cell.month, day: cell.day });
    });

    cellEl.addEventListener("dblclick", () => {
      opts.onOpenNote(cell.month, cell.day);
    });
  }

  // Footer: focus year stats + missing pill + heatmap scale + year color legend + leap day pill
  const footer = wrapper.createDiv({ cls: "fyc-compact-footer" });

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const yearStats = index.getYearStats(focusYear);
  const monthStats = index.getMonthStats(focusYear, viewMonth, daysInMonth);
  const statsGroup = footer.createDiv({ cls: "fyc-footer-stats-group" });
  statsGroup.createSpan({
    cls: "fyc-month-stat",
    text: strings.statsYearAndMonth(
      yearStats.filled,
      yearStats.total,
      monthStats.filled,
      monthStats.total
    ),
  });

  if (viewYear === focusYear) {
    const missingDays = index.getMonthMissingDays(focusYear, viewMonth, daysInMonth, today);
    if (missingDays.length > 0) {
      const missingBtn = statsGroup.createEl("button", {
        cls: "fyc-missing-pill",
        text: strings.missingDaysPill(missingDays.length),
        attr: {
          type: "button",
          title: strings.missingDaysTitleCompact,
        },
      });
      missingBtn.addEventListener("click", () => {
        const currentDay =
          selectedDate.year === viewYear && selectedDate.month === viewMonth
            ? selectedDate.day
            : null;
        const nextDay = getNextMissingDay(missingDays, currentDay);
        if (nextDay !== null) {
          opts.onSelectDate({ year: viewYear, month: viewMonth, day: nextDay });
        }
      });
    }
  }

  const legendWrap = footer.createDiv({
    cls: "fyc-year-legend-wrap",
    attr: {
      tabindex: "0",
      "aria-label": strings.heatLegendTitle(
        focusYear,
        heatmapThresholds[0],
        heatmapThresholds[1],
        heatmapThresholds[2]
      ),
    },
  });

  const legend = legendWrap.createDiv({ cls: "fyc-year-legend" });
  for (const year of configuredYears) {
    const slot = getYearSlotIndex(year, configuredYears);
    const item = legend.createSpan({
      cls: `fyc-legend-item fyc-year-slot-${slot} ${year === focusYear ? "is-focus" : ""}`,
    });
    item.createSpan({ cls: "fyc-legend-dot" });
    item.createSpan({ text: String(year).slice(-2) });
  }

  const heatTooltip = legendWrap.createDiv({
    cls: `fyc-heat-tooltip fyc-year-slot-${focusSlot}`,
    attr: { role: "tooltip" },
  });
  heatTooltip.createDiv({
    cls: "fyc-heat-tooltip-title",
    text: strings.heatTooltipTitle(focusYear),
  });
  const heatLegend = heatTooltip.createDiv({ cls: "fyc-heat-legend" });
  heatLegend.createSpan({ text: strings.heatLess });
  for (const lvl of [1, 2, 3, 4] as const) {
    heatLegend.createSpan({ cls: `fyc-heat-swatch fyc-heat-${lvl}` });
  }
  heatLegend.createSpan({ text: strings.heatMore });
  heatTooltip.createDiv({
    cls: "fyc-heat-tooltip-range",
    text: strings.heatTooltipRange(
      heatmapThresholds[0],
      heatmapThresholds[1],
      heatmapThresholds[2]
    ),
  });

  const positionTooltip = () => {
    const wrapRect = legendWrap.getBoundingClientRect();
    const tipRect = heatTooltip.getBoundingClientRect();
    const footerRect = footer.getBoundingClientRect();
    const tipW = tipRect.width || 180;
    const minLeft = Math.max(8, footerRect.left);
    const maxRight = Math.min(window.innerWidth - 8, footerRect.right);

    let desiredLeft = wrapRect.right - tipW;
    if (desiredLeft < minLeft) {
      desiredLeft = wrapRect.left;
    }
    if (desiredLeft + tipW > maxRight) {
      desiredLeft = maxRight - tipW;
    }
    if (desiredLeft < minLeft) {
      desiredLeft = minLeft;
    }

    heatTooltip.addClass("is-positioned");
    heatTooltip.setCssProps({
      left: `${Math.round(desiredLeft - wrapRect.left)}px`,
    });
  };

  legendWrap.addEventListener("mouseenter", positionTooltip);
  legendWrap.addEventListener("focusin", positionTooltip);
  legendWrap.addEventListener("click", () => {
    positionTooltip();
    legendWrap.toggleClass("is-tooltip-open", !legendWrap.hasClass("is-tooltip-open"));
  });
  legendWrap.addEventListener("focusout", () => {
    legendWrap.removeClass("is-tooltip-open");
  });
  legendWrap.addEventListener("mouseleave", () => {
    legendWrap.removeClass("is-tooltip-open");
  });

  if (viewMonth === 2 && !isLeapYear(viewYear)) {
    const leapEntry = index.getEntryByKey(formatMonthDayKey(2, 29));
    const leapFilled = configuredYears.some((y) => leapEntry?.sections.get(y)?.hasContent);
    const leapBtn = footer.createEl("button", {
      cls: `fyc-leap-pill ${
        selectedDate.month === 2 && selectedDate.day === 29 ? "is-selected" : ""
      } ${leapFilled ? "has-content" : ""}`,
      text: strings.leapDayPillCompact,
      attr: { type: "button" },
    });
    leapBtn.addEventListener("click", () => {
      opts.onSelectDate({ year: 2028, month: 2, day: 29 });
    });
  }
}
