import { setIcon } from "obsidian";
import { formatMonthDayShort, getLocalizedWeekdayHeaders, t } from "../../i18n";
import { FiveYearIndex } from "../../index/FiveYearIndex";
import {
  formatMonthDayKey,
  getDaysInMonth,
  getMonthGridDays,
  getNextMissingDay,
  getToday,
  isDateAfter,
  isDateBefore,
  isLeapYear,
  isSameCalendarDate,
} from "../../parser/dateUtils";
import { CalendarDate, LargeCellDensity, OriginRect } from "../../types";
import { getYearSlotIndex, renderYearDotsRow } from "./yearVisuals";

function snapshotRect(el: HTMLElement): OriginRect {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

export interface LargeMonthGridOptions {
  index: FiveYearIndex;
  viewYear: number;
  viewMonth: number;
  selectedDate: CalendarDate;
  focusYear: number;
  configuredYears: number[];
  weekStartsOn: 0 | 1;
  density: LargeCellDensity;
  onSelectDate: (date: CalendarDate, options?: { skipRender?: boolean }) => void;
  onOpenPopover: (originRect: OriginRect, month: number, day: number, initialYear: number) => void;
  onOpenNote: (month: number, day: number, year?: number) => void;
}

export function renderLargeMonthGrid(container: HTMLElement, opts: LargeMonthGridOptions): void {
  const {
    index,
    viewYear,
    viewMonth,
    selectedDate,
    focusYear,
    configuredYears,
    weekStartsOn,
    density,
  } = opts;
  const strings = t();

  const wrapper = container.createDiv({ cls: "fyc-large-month-wrap" });
  const scrollArea = wrapper.createDiv({ cls: "fyc-large-scroll" });

  // Header row
  const headersEl = scrollArea.createDiv({ cls: "fyc-large-headers" });
  for (const label of getLocalizedWeekdayHeaders(weekStartsOn, "large")) {
    headersEl.createDiv({ cls: "fyc-large-header-cell", text: label });
  }

  // Grid body
  const gridEl = scrollArea.createDiv({ cls: "fyc-large-grid" });
  const days = getMonthGridDays(viewYear, viewMonth, weekStartsOn);
  const today = getToday();

  for (const cell of days) {
    const entry = index.getEntryByKey(cell.key);
    const isSelected = isSameCalendarDate(cell, selectedDate);
    const focusSection = entry?.sections.get(focusYear);
    const isMissing =
      cell.isCurrentMonth &&
      viewYear === focusYear &&
      isDateBefore(cell, today) &&
      !focusSection?.hasContent;
    const isFuture = cell.isCurrentMonth && isDateAfter(cell, today);

    const cellEl = gridEl.createDiv({
      cls: [
        "fyc-large-cell",
        cell.isCurrentMonth ? "is-current-month" : "is-outside-month",
        cell.isToday ? "is-today" : "",
        isSelected ? "is-selected" : "",
        isMissing ? "is-missing" : "",
        isFuture ? "is-future" : "",
      ]
        .filter(Boolean)
        .join(" "),
    });

    // Cell top bar
    const cellTop = cellEl.createDiv({ cls: "fyc-large-cell-top" });
    const dayWrap = cellTop.createDiv({ cls: "fyc-large-day-wrap" });
    const dayBadge = dayWrap.createSpan({
      cls: cell.day === 1 ? "fyc-large-day-num is-first-day" : "fyc-large-day-num",
    });
    dayBadge.setText(cell.day === 1 ? formatMonthDayShort(cell.month, 1) : String(cell.day));
    if (isMissing) {
      dayWrap.createSpan({
        cls: "fyc-missing-dot",
        attr: { title: strings.missingDotTitle(focusYear) },
      });
    }

    const openBtn = dayWrap.createEl("button", {
      cls: "fyc-icon-btn fyc-large-open-btn",
      attr: { type: "button", title: strings.largeOpenNoteTitle },
    });
    setIcon(openBtn, "file-symlink");
    openBtn.addEventListener("click", (evt) => {
      evt.stopPropagation();
      opts.onOpenNote(cell.month, cell.day, focusYear);
    });

    const topRight = cellTop.createDiv({ cls: "fyc-large-cell-top-right" });
    renderYearDotsRow(topRight, entry, configuredYears, focusYear, "xs");

    // Year rows inside cell
    const entriesEl = cellEl.createDiv({ cls: "fyc-large-entries" });
    const yearsToShow =
      density === "all"
        ? configuredYears
        : configuredYears.filter(
            (y) => y === focusYear || Boolean(entry?.sections.get(y)?.hasContent)
          );

    for (const year of yearsToShow) {
      const sec = entry?.sections.get(year);
      const hasContent = Boolean(sec?.hasContent);
      const slot = getYearSlotIndex(year, configuredYears);

      const row = entriesEl.createDiv({
        cls: [
          "fyc-large-entry",
          `fyc-year-slot-${slot}`,
          hasContent ? "has-content" : "is-empty",
          year === focusYear ? "is-focus-year" : "",
        ]
          .filter(Boolean)
          .join(" "),
      });

      row.createSpan({ cls: "fyc-mini-year-tag", text: String(year).slice(-2) });
      const textEl = row.createSpan({ cls: "fyc-large-entry-text" });

      if (hasContent && sec) {
        const cleanText = sec.previewText;
        textEl.setText(cleanText);
        if (!cleanText && sec.imageCount > 0) {
          textEl.addClass("is-empty-text");
          const mediaEl = row.createSpan({
            cls: "fyc-large-entry-media is-solo",
            attr: { title: strings.imageCountTitle(sec.imageCount) },
          });
          const mediaIcon = mediaEl.createSpan({ cls: "fyc-large-entry-media-icon" });
          setIcon(mediaIcon, "image");
          if (sec.imageCount > 1) {
            mediaEl.createSpan({
              cls: "fyc-large-entry-media-count",
              text: String(sec.imageCount),
            });
          }
        }
      } else {
        textEl.setText(year === focusYear ? strings.largeEmptyFocusPrompt : "—");
      }

      row.addEventListener("click", (evt) => {
        evt.stopPropagation();
        const rect = snapshotRect(cellEl);
        gridEl.querySelectorAll(".fyc-large-cell.is-selected").forEach((el) => el.removeClass("is-selected"));
        cellEl.addClass("is-selected");
        opts.onSelectDate({ year: cell.year, month: cell.month, day: cell.day }, { skipRender: true });
        opts.onOpenPopover(rect, cell.month, cell.day, year);
      });
    }

    cellEl.addEventListener("click", () => {
      const rect = snapshotRect(cellEl);
      gridEl.querySelectorAll(".fyc-large-cell.is-selected").forEach((el) => el.removeClass("is-selected"));
      cellEl.addClass("is-selected");
      opts.onSelectDate({ year: cell.year, month: cell.month, day: cell.day }, { skipRender: true });
      opts.onOpenPopover(rect, cell.month, cell.day, focusYear);
    });
  }

  // Footer bar: month stats + clickable missing-days pill + optional leap-day button
  const footerBar = wrapper.createDiv({ cls: "fyc-large-footer" });
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const yearStats = index.getYearStats(focusYear);
  const monthStats = index.getMonthStats(focusYear, viewMonth, daysInMonth);
  const leftGroup = footerBar.createDiv({ cls: "fyc-footer-stats-group" });
  leftGroup.createSpan({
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
      const missingBtn = leftGroup.createEl("button", {
        cls: "fyc-missing-pill",
        text: strings.missingDaysPill(missingDays.length),
        attr: {
          type: "button",
          title: strings.missingDaysTitleLarge,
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

  if (viewMonth === 2 && !isLeapYear(viewYear)) {
    const leapEntry = index.getEntryByKey(formatMonthDayKey(2, 29));
    const leapBtn = footerBar.createEl("button", {
      cls: "fyc-btn fyc-btn-subtle",
      text: strings.leapDayBtnLarge,
      attr: { type: "button" },
    });
    if (configuredYears.some((y) => leapEntry?.sections.get(y)?.hasContent)) {
      leapBtn.addClass("has-content");
    }
    leapBtn.addEventListener("click", () => {
      const rect = snapshotRect(leapBtn);
      opts.onSelectDate({ year: 2028, month: 2, day: 29 }, { skipRender: true });
      opts.onOpenPopover(rect, 2, 29, focusYear);
    });
  }
}
