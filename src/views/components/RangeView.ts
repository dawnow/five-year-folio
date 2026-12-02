import { App, Component } from "obsidian";
import { formatMonthDay, getLocalizedWeekday, t } from "../../i18n";
import { FiveYearIndex, getVisibleYearsForEntry } from "../../index/FiveYearIndex";
import {
  getToday,
  getWeekDays,
  isSameCalendarDate,
  stripMarkdownForPreview,
} from "../../parser/dateUtils";
import { CalendarDate, CompactGranularity, OriginRect, YearFilter } from "../../types";
import { renderYearCardsPanel } from "./YearCardsPanel";
import { getSectionHeatLevel, getYearSlotIndex, renderYearDotsRow } from "./yearVisuals";

export interface RangeViewOptions {
  app: App;
  index: FiveYearIndex;
  granularity: Exclude<CompactGranularity, "month">;
  selectedDate: CalendarDate;
  focusYear: number;
  configuredYears: number[];
  weekStartsOn: 0 | 1;
  yearFilter: YearFilter;
  heatmapThresholds: [number, number, number];
  renderComponent: Component;
  onSelectDate: (date: CalendarDate) => void;
  onOpenPopover: (originRect: OriginRect, month: number, day: number, initialYear: number) => void;
  onExpandAllYears: () => void;
}

export function renderRangeView(container: HTMLElement, opts: RangeViewOptions): void {
  const { granularity } = opts;

  if (granularity === "day") {
    const dayWrap = container.createDiv({ cls: "fyc-day-spread" });
    renderYearCardsPanel(dayWrap, {
      app: opts.app,
      index: opts.index,
      month: opts.selectedDate.month,
      day: opts.selectedDate.day,
      focusYear: opts.focusYear,
      configuredYears: opts.configuredYears,
      yearFilter: opts.yearFilter,
      heatmapThresholds: opts.heatmapThresholds,
      renderComponent: opts.renderComponent,
      spacious: true,
      onExpandAllYears: opts.onExpandAllYears,
    });
    return;
  }

  renderWeekList(container, opts);
}

function renderWeekList(container: HTMLElement, opts: RangeViewOptions): void {
  const {
    index,
    selectedDate,
    focusYear,
    configuredYears,
    weekStartsOn,
    yearFilter,
    heatmapThresholds,
  } = opts;
  const strings = t();
  const today = getToday();
  const weekDays = getWeekDays(selectedDate, weekStartsOn);

  const list = container.createDiv({ cls: "fyc-week-list" });

  for (const d of weekDays) {
    const entry = index.getEntry(d.month, d.day);
    const isSelected = isSameCalendarDate(d, selectedDate);
    const isToday = isSameCalendarDate(d, today);
    const weekday = getLocalizedWeekday(focusYear, d.month, d.day);

    const row = list.createDiv({
      cls: ["fyc-week-row", isSelected ? "is-selected" : "", isToday ? "is-today" : ""]
        .filter(Boolean)
        .join(" "),
    });

    const left = row.createDiv({ cls: "fyc-week-row-left" });
    const dateLine = left.createDiv({ cls: "fyc-week-date-line" });
    dateLine.createSpan({ cls: "fyc-week-date", text: formatMonthDay(d.month, d.day) });
    dateLine.createSpan({ cls: "fyc-week-weekday", text: weekday });
    if (isToday) {
      dateLine.createSpan({ cls: "fyc-badge is-accent", text: strings.today });
    }
    renderYearDotsRow(left, entry, configuredYears, focusYear, heatmapThresholds, "sm");

    const right = row.createDiv({ cls: "fyc-week-row-previews" });
    const visibleYears = getVisibleYearsForEntry(entry, focusYear, configuredYears, yearFilter);
    const filledPreviews = visibleYears.filter((y) => entry?.sections.get(y)?.hasContent);

    if (filledPreviews.length > 0) {
      for (const y of filledPreviews) {
        const sec = entry?.sections.get(y);
        if (!sec) continue;
        const slot = getYearSlotIndex(y, configuredYears);
        const level = getSectionHeatLevel(entry, y, heatmapThresholds);
        const line = right.createDiv({
          cls: `fyc-week-preview-line fyc-year-slot-${slot} fyc-level-${level}`,
        });
        line.createSpan({ cls: "fyc-mini-year-tag", text: String(y).slice(-2) });
        line.createSpan({
          cls: "fyc-week-preview-text",
          text: stripMarkdownForPreview(sec.content, strings.imagePlaceholder),
        });
        line.addEventListener("click", (evt) => {
          evt.stopPropagation();
          const r = line.getBoundingClientRect();
          const rect: OriginRect = { left: r.left, top: r.top, width: r.width, height: r.height };
          opts.onSelectDate(d);
          opts.onOpenPopover(rect, d.month, d.day, y);
        });
      }
    } else {
      right.createDiv({
        cls: "fyc-week-empty",
        text: strings.weekEmptyHint(focusYear),
      });
    }

    row.addEventListener("click", () => {
      opts.onSelectDate(d);
    });
  }
}
