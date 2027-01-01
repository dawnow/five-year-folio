import * as assert from "node:assert/strict";
import { KIERKEGAARD_QUOTE_DA, getEditorPlaceholder } from "../src/constants";
import {
  YEAR_COLOR_PALETTE,
  getDefaultYearColors,
  isDefaultYearColors,
  resolveYearColors,
} from "../src/palette";
import {
  formatMonthDay,
  getLocalizedWeekday,
  getLocalizedWeekdayHeaders,
  getStrings,
  resolveLocale,
} from "../src/i18n";
import {
  buildDefaultFolderPath,
  buildExpectedFilePath,
  compareCalendarDates,
  computeSyncedDefaultFolderPath,
  formatTwoDigitYear,
  getDaysInMonth,
  getIsoWeekInfo,
  getMonthGridDays,
  getNextMissingDay,
  isDateAfter,
  isDateBefore,
  isDateOnOrBefore,
  isLeapYear,
  parseMonthDayFromPath,
  stripMarkdownForPreview,
} from "../src/parser/dateUtils";
import {
  computeContentMetrics,
  generateDayTemplate,
  normalizeFiveYearMarkdown,
  parseDayNoteFromMarkdown,
  parseRightPageFromMarkdown,
  parseSectionsFromMarkdown,
  replaceRightPageSection,
  replaceYearSection,
} from "../src/parser/sectionParser";
import {
  composeSectionWithImages,
  computeNextImageSequence,
  detectYearAtLine,
  extractImagesFromMarkdown,
  formatDateImagePrefix,
  isImageFileName,
  isLineInRightPage,
  isPathInsideFolder,
  isSvgImagePath,
  stripImagesFromMarkdown,
} from "../src/parser/imageUtils";

function runTests(): void {
  // 1. Path matching against five-year diary folder structure
  const dec1 = parseMonthDayFromPath("Journal 26-30/12/12月01日.md", "Journal 26-30", "MM/MM月DD日");
  assert.deepEqual(dec1, { month: 12, day: 1, key: "12-01" });

  const feb29 = parseMonthDayFromPath("Journal 26-30/02/02月29日.md", "Journal 26-30", "MM/MM月DD日");
  assert.deepEqual(feb29, { month: 2, day: 29, key: "02-29" });

  // Non-markdown files and mismatched repeated month folder must be ignored
  assert.equal(
    parseMonthDayFromPath("Journal 26-30/helper.py", "Journal 26-30", "MM/MM月DD日"),
    null
  );
  assert.equal(
    parseMonthDayFromPath("Journal 26-30/11/12月01日.md", "Journal 26-30", "MM/MM月DD日"),
    null
  );
  assert.equal(
    parseMonthDayFromPath("Other Folder/12/12月01日.md", "Journal 26-30", "MM/MM月DD日"),
    null
  );

  // Alternative pattern MM-DD
  assert.deepEqual(parseMonthDayFromPath("Diary/05-18.md", "Diary", "MM-DD"), {
    month: 5,
    day: 18,
    key: "05-18",
  });

  // Expected file path generation
  assert.equal(
    buildExpectedFilePath("Journal 26-30", "MM/MM月DD日", 2, 4),
    "Journal 26-30/02/02月04日.md"
  );

  // 2. Parsing real Hobonichi markdown (CRLF & LF, weekdays, code fences, comments)
  const sampleCRLF = [
    "## 2026 周二",
    "",
    "午后下了小雨，整理了桌面并读完两章书。",
    "",
    "## 2027 周三",
    "",
    "<!-- 待写 -->",
    "",
    "## 2028 周五",
    "",
    "```markdown",
    "## 2029 假标题",
    "```",
    "",
    "## 2029 周六",
    "",
    "",
    "## 2030 周日",
    "",
  ].join("\r\n");

  const parsed = parseSectionsFromMarkdown(sampleCRLF, 2, [2026, 2027, 2028, 2029, 2030]);
  assert.equal(parsed.size, 5);
  assert.equal(parsed.get(2026)?.weekdayLabel, "周二");
  assert.equal(parsed.get(2026)?.hasContent, true);
  assert.equal(parsed.get(2026)?.content, "午后下了小雨，整理了桌面并读完两章书。");
  assert.equal(parsed.get(2027)?.hasContent, false);
  assert.equal(parsed.get(2028)?.hasContent, true);
  assert.equal(parsed.get(2029)?.weekdayLabel, "周六");
  assert.equal(parsed.get(2029)?.hasContent, false);

  // 3. Preserving heading text, CRLF line endings, and sibling sections on write-back
  const updatedCRLF = replaceYearSection(
    sampleCRLF,
    2027,
    "明年今日再去散散步。\n\n第二段记录。",
    2,
    "周三"
  );
  assert.equal(updatedCRLF.includes("\r\n"), true);
  assert.ok(
    updatedCRLF.includes(
      "## 2027 周三\r\n\r\n明年今日再去散散步。\r\n\r\n第二段记录。\r\n\r\n## 2028 周五"
    )
  );
  const reparsedCRLF = parseSectionsFromMarkdown(updatedCRLF, 2, [2026, 2027, 2028, 2029, 2030]);
  assert.equal(reparsedCRLF.get(2026)?.content, "午后下了小雨，整理了桌面并读完两章书。");
  assert.equal(reparsedCRLF.get(2027)?.rawHeading, "## 2027 周三");
  assert.equal(reparsedCRLF.get(2027)?.content, "明年今日再去散散步。\n\n第二段记录。");
  assert.equal(reparsedCRLF.get(2029)?.rawHeading, "## 2029 周六");

  // Normalization of mixed blank-line spacing (0 lines, 2-3 lines, CRLF/LF)
  const messyCRLF = [
    "## 2026 周三",
    "无空行开头。",
    "",
    "",
    "## 2027 周四",
    "",
    "",
    "两空行开头。",
    "",
    "第二段。",
    "",
    "",
    "",
    "## 2028 周六",
    "",
    "",
    "## 2029 周日",
    "",
    "## 2030 周一",
    "",
  ].join("\r\n");

  const normalizedCRLF = normalizeFiveYearMarkdown(messyCRLF, 2);
  assert.equal(
    normalizedCRLF,
    [
      "## 2026 周三",
      "",
      "无空行开头。",
      "",
      "## 2027 周四",
      "",
      "两空行开头。",
      "",
      "第二段。",
      "",
      "## 2028 周六",
      "",
      "",
      "## 2029 周日",
      "",
      "",
      "## 2030 周一",
      "",
      "",
    ].join("\r\n")
  );

  const messyLF = "## 2026 周二\n内容。\n\n\n## 2027 周三\n\n\n";
  assert.equal(
    normalizeFiveYearMarkdown(messyLF, 2),
    "## 2026 周二\n\n内容。\n\n## 2027 周三\n\n"
  );

  // Clearing a section leaves heading intact and marks hasContent=false
  const cleared = replaceYearSection(updatedCRLF, 2027, "   \n ", 2, "周三");
  const reparsedCleared = parseSectionsFromMarkdown(cleared, 2, [2026, 2027, 2028, 2029, 2030]);
  assert.equal(reparsedCleared.get(2027)?.hasContent, false);
  assert.equal(reparsedCleared.get(2027)?.rawHeading, "## 2027 周三");

  // Inserting missing year section in sorted order (LF)
  const partialLF = "## 2026 周二\n\n第一年\n\n## 2028 周五\n\n第三年\n";
  const insertedLF = replaceYearSection(partialLF, 2027, "补写第二年", 2, "周三");
  assert.equal(insertedLF.includes("\r\n"), false);
  const idx26 = insertedLF.indexOf("## 2026");
  const idx27 = insertedLF.indexOf("## 2027 周三");
  const idx28 = insertedLF.indexOf("## 2028");
  assert.ok(idx26 < idx27 && idx27 < idx28);

  // Template generation (default Chinese + localized weekdays)
  const tmpl = generateDayTemplate(12, 2, [2026, 2027, 2028, 2029, 2030], 2);
  assert.ok(tmpl.includes("## 2026 周三"));
  assert.ok(tmpl.includes("## 2030 周一"));

  const tmplTW = generateDayTemplate(12, 2, [2026, 2027], 2, (y, m, d) =>
    getLocalizedWeekday(y, m, d, "zh-TW")
  );
  assert.ok(tmplTW.includes("## 2026 週三"));

  const tmplEN = generateDayTemplate(12, 2, [2026, 2027], 2, (y, m, d) =>
    getLocalizedWeekday(y, m, d, "en")
  );
  assert.ok(tmplEN.includes("## 2026 Wed"));

  const tmplJA = generateDayTemplate(12, 2, [2026, 2027], 2, (y, m, d) =>
    getLocalizedWeekday(y, m, d, "ja")
  );
  assert.ok(tmplJA.includes("## 2026 (水)"));
  assert.ok(tmplJA.includes("## 2027 (木)"));
  const parsedJA = parseSectionsFromMarkdown(tmplJA, 2, [2026, 2027]);
  assert.equal(parsedJA.get(2026)?.weekdayLabel, "(水)");
  assert.equal(parsedJA.get(2027)?.weekdayLabel, "(木)");

  // Leap-year full calendar count for 366-day initializer
  let totalLeapDays = 0;
  for (let m = 1; m <= 12; m++) {
    totalLeapDays += getDaysInMonth(2028, m);
  }
  assert.equal(totalLeapDays, 366);

  // 4. Calendar grid math
  assert.equal(isLeapYear(2028), true);
  assert.equal(isLeapYear(2026), false);

  const dec2026 = getMonthGridDays(2026, 12, 1);
  assert.equal(dec2026.length % 7, 0);
  assert.equal(dec2026.filter((d) => d.isCurrentMonth).length, 31);

  // 5. Date comparisons & missing-day cycling
  const todayRef = { year: 2026, month: 12, day: 2 };
  assert.equal(compareCalendarDates({ year: 2026, month: 11, day: 30 }, todayRef), -1);
  assert.equal(compareCalendarDates({ year: 2026, month: 12, day: 2 }, todayRef), 0);
  assert.equal(compareCalendarDates({ year: 2026, month: 12, day: 3 }, todayRef), 1);
  assert.equal(isDateBefore({ year: 2026, month: 12, day: 1 }, todayRef), true);
  assert.equal(isDateBefore({ year: 2026, month: 12, day: 2 }, todayRef), false);
  assert.equal(isDateBefore({ year: 2026, month: 12, day: 3 }, todayRef), false);
  assert.equal(isDateOnOrBefore({ year: 2026, month: 12, day: 2 }, todayRef), true);
  assert.equal(isDateOnOrBefore({ year: 2026, month: 12, day: 3 }, todayRef), false);
  assert.equal(isDateAfter({ year: 2026, month: 12, day: 3 }, todayRef), true);
  assert.equal(isDateAfter({ year: 2026, month: 12, day: 2 }, todayRef), false);

  assert.equal(getNextMissingDay([], 5), null);
  assert.equal(getNextMissingDay([2, 8, 15], null), 15);
  assert.equal(getNextMissingDay([2, 8, 15], 15), 8);
  assert.equal(getNextMissingDay([2, 8, 15], 8), 2);
  assert.equal(getNextMissingDay([2, 8, 15], 2), 15);
  assert.equal(getNextMissingDay([2, 8, 15], 10), 8);
  assert.equal(getNextMissingDay([2, 8, 15], 1), 15);

  // 7. i18n locale resolution, date formatting, and verbatim Kierkegaard placeholder
  assert.equal(resolveLocale("zh"), "zh-CN");
  assert.equal(resolveLocale("zh-CN"), "zh-CN");
  assert.equal(resolveLocale("zh-TW"), "zh-TW");
  assert.equal(resolveLocale("zh-HK"), "zh-TW");
  assert.equal(resolveLocale("zh_Hant"), "zh-TW");
  assert.equal(resolveLocale("en"), "en");
  assert.equal(resolveLocale("en-US"), "en");
  assert.equal(resolveLocale("ja"), "ja");
  assert.equal(resolveLocale("ja-JP"), "ja");
  assert.equal(resolveLocale("fr"), "en");
  assert.equal(resolveLocale(null), "en");
  assert.equal(resolveLocale(undefined), "en");

  const sCN = getStrings("zh-CN");
  const sTW = getStrings("zh-TW");
  const sEN = getStrings("en");
  const sJA = getStrings("ja");
  assert.equal(sCN.appName, "五年日记板");
  assert.equal(sTW.appName, "五年日記板");
  assert.equal(sEN.appName, "Five-Year Folio");
  assert.equal(sJA.appName, "5年日記ボード");
  assert.ok(sCN.today && sTW.today && sEN.today && sJA.today);
  assert.ok(sCN.openSettingsTitle && sTW.openSettingsTitle && sEN.openSettingsTitle);
  assert.ok(sCN.settingHotkeyName && sTW.settingHotkeyName && sEN.settingHotkeyName);
  assert.ok(
    sCN.settingHotkeyDesc("⌘ ⇧ Y").includes("⌘ ⇧ Y") &&
      sTW.settingHotkeyDesc("⌘ ⇧ Y").includes("⌘ ⇧ Y") &&
      sEN.settingHotkeyDesc("⌘ ⇧ Y").includes("⌘ ⇧ Y")
  );
  assert.ok(sCN.settingHotkeyUnset && sTW.settingHotkeyUnset && sEN.settingHotkeyUnset);
  assert.ok(sCN.settingHotkeyBtn && sTW.settingHotkeyBtn && sEN.settingHotkeyBtn);

  assert.equal(formatMonthDay(12, 2, "zh-CN"), "12月02日");
  assert.equal(formatMonthDay(12, 2, "zh-TW"), "12月02日");
  assert.equal(formatMonthDay(12, 2, "en"), "Dec 2");
  assert.equal(formatMonthDay(12, 2, "ja"), "12月02日");

  assert.equal(getLocalizedWeekday(2026, 12, 2, "zh-CN"), "周三");
  assert.equal(getLocalizedWeekday(2026, 12, 2, "zh-TW"), "週三");
  assert.equal(getLocalizedWeekday(2026, 12, 2, "en"), "Wed");
  assert.equal(getLocalizedWeekday(2026, 12, 2, "ja"), "(水)");

  assert.deepEqual(getLocalizedWeekdayHeaders(1, "large", "zh-TW").slice(0, 2), ["週一", "週二"]);
  assert.deepEqual(getLocalizedWeekdayHeaders(0, "compact", "en").slice(0, 2), ["Sun", "Mon"]);
  assert.deepEqual(getLocalizedWeekdayHeaders(1, "large", "ja").slice(0, 2), ["月", "火"]);
  assert.deepEqual(getLocalizedWeekdayHeaders(0, "compact", "ja").slice(0, 2), ["日", "月"]);

  for (const loc of ["zh", "zh-CN", "zh-TW", "en", "ja"] as const) {
    for (const ctx of ["desktop", "mobile-inline", "mobile-peek", "desktop-focus", "mobile-focus"] as const) {
      assert.ok(getEditorPlaceholder(loc, ctx).startsWith(KIERKEGAARD_QUOTE_DA));
    }
  }
  assert.ok(getEditorPlaceholder("zh-CN", "desktop").includes("点击编辑区外"));
  assert.ok(getEditorPlaceholder("zh-CN", "mobile-inline").includes("点击编辑区外"));
  assert.ok(getEditorPlaceholder("zh-CN", "mobile-peek").includes("点击卡片外"));
  assert.ok(getEditorPlaceholder("zh-CN", "desktop-focus").includes("Esc"));
  assert.ok(getEditorPlaceholder("zh-CN", "mobile-focus").includes("自动保存"));
  assert.ok(getEditorPlaceholder("en", "desktop").includes("click outside"));
  assert.ok(getEditorPlaceholder("en", "mobile-inline").includes("tap outside"));
  assert.ok(getEditorPlaceholder("en", "desktop-focus").includes("Esc"));
  assert.ok(getEditorPlaceholder("ja", "desktop").includes("自動保存"));
  assert.ok(getEditorPlaceholder("ja", "desktop-focus").includes("Esc"));
  assert.equal(sCN.filterFocus, "今年");
  assert.equal(sCN.filterAll, "五年");
  assert.equal(sCN.densityFocused, "今年");
  assert.equal(sCN.densityAll, "五年");
  assert.equal(sTW.filterFocus, "今年");
  assert.equal(sTW.filterAll, "五年");
  assert.equal(sTW.densityFocused, "今年");
  assert.equal(sTW.densityAll, "五年");
  assert.equal(sEN.filterFocus, "1Y");
  assert.equal(sEN.filterAll, "5Y");
  assert.equal(sEN.densityFocused, "1Y");
  assert.equal(sEN.densityAll, "5Y");
  assert.equal(sJA.filterFocus, "今年");
  assert.equal(sJA.filterAll, "5年");
  assert.equal(sJA.densityFocused, "今年");
  assert.equal(sJA.densityAll, "5年");
  assert.equal(sJA.langJa, "日本語");
  assert.ok(sCN.filterOptFocus && sTW.filterOptFocus && sEN.filterOptFocus);
  assert.ok(sCN.focusModeExitTitle && sTW.focusModeExitTitle && sEN.focusModeExitTitle);
  assert.ok(sCN.cmdToggleFocusMode && sTW.cmdToggleFocusMode && sEN.cmdToggleFocusMode);

  assert.equal(
    stripMarkdownForPreview("- [x] 去看了 [[南京路|南京路61号]] **早茶** ![[img.png]]"),
    "去看了 南京路61号 早茶 [图片]"
  );
  assert.equal(
    stripMarkdownForPreview("- [x] Walked past ![[photo.png]]", "[Image]"),
    "Walked past [Image]"
  );

  // Palette curation, uniqueness resolution, and 4-locale color names
  assert.equal(YEAR_COLOR_PALETTE.length, 15);
  assert.equal(new Set(YEAR_COLOR_PALETTE.map((c) => c.id)).size, 15);
  assert.deepEqual(getDefaultYearColors(5), [
    "wisteria",
    "amber",
    "sage",
    "mist-blue",
    "dusty-rose",
  ]);
  const deduped = resolveYearColors(["teal", "teal", "invalid-color", "slate"], 5);
  assert.equal(deduped.length, 5);
  assert.equal(new Set(deduped).size, 5);
  assert.equal(deduped[0], "teal");
  assert.equal(deduped[3], "slate");
  assert.equal(resolveYearColors(undefined, 10).length, 10);
  assert.equal(new Set(resolveYearColors(undefined, 10)).size, 10);
  assert.equal(isDefaultYearColors(getDefaultYearColors(5), 5), true);
  assert.equal(isDefaultYearColors(["teal", "amber", "sage", "mist-blue", "dusty-rose"], 5), false);
  for (const locStrings of [sCN, sTW, sEN, sJA]) {
    for (const def of YEAR_COLOR_PALETTE) {
      assert.ok(
        Boolean(locStrings.paletteColorNames[def.id]?.trim()),
        `Missing paletteColorNames[${def.id}]`
      );
    }
    assert.ok(Boolean(locStrings.weekNumberTitle(2026, 50).trim()));
    assert.ok(Boolean(locStrings.flipToRightPageTitle.trim()));
    assert.ok(Boolean(locStrings.flipToLeftPageTitle.trim()));
    assert.ok(Boolean(locStrings.rightPageBadge.trim()));
    assert.ok(Boolean(locStrings.rightPagePlaceholder.trim()));
  }

  // Right-hand free page parsing, isolation, and lossless updates
  const withFrontmatterNoRight = [
    "---",
    "tags: [diary]",
    "---",
    "",
    "## 2026 周六",
    "",
    "```md",
    "---",
    "```",
    "",
    "正文内容",
  ].join("\n");
  assert.equal(parseRightPageFromMarkdown(withFrontmatterNoRight, 2).hasContent, false);
  assert.equal(parseRightPageFromMarkdown(withFrontmatterNoRight, 2).dividerLine, -1);

  const appendedRight = replaceRightPageSection(
    withFrontmatterNoRight,
    "## 感想标题\n\n回头看这几年很有意思。",
    2
  );
  assert.ok(appendedRight.includes("\n\n---\n\n## 感想标题"));
  const rightParsed = parseRightPageFromMarkdown(appendedRight, 2);
  assert.equal(rightParsed.hasContent, true);
  assert.ok(rightParsed.content.includes("回头看这几年很有意思。"));
  assert.equal(parseSectionsFromMarkdown(appendedRight, 2, [2026, 2027]).get(2026)?.content.includes("回头看"), false);

  // Updating year section preserves the right page with 1 blank line before ---
  const updatedYearWithRight = replaceYearSection(appendedRight, 2027, "新的一年", 2, "周日");
  assert.ok(updatedYearWithRight.includes("## 2027 周日\n\n新的一年\n\n---\n\n## 感想标题"));
  assert.equal(normalizeFiveYearMarkdown(updatedYearWithRight, 2).includes("---\n\n## 感想标题"), true);

  // Clearing right page strips the trailing --- cleanly
  const clearedRight = replaceRightPageSection(updatedYearWithRight, "   ", 2);
  assert.equal(parseRightPageFromMarkdown(clearedRight, 2).dividerLine, -1);
  assert.ok(clearedRight.includes("## 2027 周日"));

  // ISO-8601 week calculation across year boundaries
  assert.deepEqual(getIsoWeekInfo(2026, 1, 1), { weekYear: 2026, week: 1 });
  assert.deepEqual(getIsoWeekInfo(2026, 12, 12), { weekYear: 2026, week: 50 });
  assert.deepEqual(getIsoWeekInfo(2026, 12, 13), { weekYear: 2026, week: 50 });
  assert.deepEqual(getIsoWeekInfo(2026, 12, 14), { weekYear: 2026, week: 51 });
  assert.deepEqual(getIsoWeekInfo(2026, 12, 31), { weekYear: 2026, week: 53 });
  assert.deepEqual(getIsoWeekInfo(2027, 1, 1), { weekYear: 2026, week: 53 });
  assert.deepEqual(getIsoWeekInfo(2027, 1, 4), { weekYear: 2027, week: 1 });

  // Image parsing, stripping, metrics, collage layout, and localization
  assert.equal(isImageFileName("photo.PNG"), true);
  assert.equal(isImageFileName("folder/trip.jpg#anchor"), true);
  assert.equal(isImageFileName("https://example.com/a.webp?w=800"), true);
  assert.equal(isImageFileName("note.md"), false);
  assert.equal(isImageFileName("audio.mp3"), false);

  const mixedDoc = [
    "早安！![[coffee.png|300]] 和 ![[morning.jpg|朝阳]]",
    "看看代码示例 `![[not-an-image.png]]`",
    "```md",
    "![[fenced.png]]",
    "```",
    "![外链](https://example.com/sky.webp \"sky\")",
    "![[nested-note]]",
  ].join("\n");
  const extracted = extractImagesFromMarkdown(mixedDoc);
  assert.equal(extracted.length, 3);
  assert.equal(extracted[0].target, "coffee.png");
  assert.equal(extracted[0].alt, "");
  assert.equal(extracted[1].target, "morning.jpg");
  assert.equal(extracted[1].alt, "朝阳");
  assert.equal(extracted[2].target, "https://example.com/sky.webp");
  assert.equal(extracted[2].isExternal, true);

  const strippedDoc = stripImagesFromMarkdown(mixedDoc);
  assert.ok(strippedDoc.includes("`![[not-an-image.png]]`"));
  assert.ok(strippedDoc.includes("![[fenced.png]]"));
  assert.ok(strippedDoc.includes("![[nested-note]]"));
  assert.equal(strippedDoc.includes("coffee.png"), false);
  assert.equal(strippedDoc.includes("sky.webp"), false);

  const imageOnlyMetrics = computeContentMetrics("![[Pasted image 20261229120000.png]]");
  assert.deepEqual(imageOnlyMetrics, { hasContent: true, charCount: 0, imageCount: 1 });
  const textAndImageMetrics = computeContentMetrics("你好 ![[pic.png]] 世界");
  assert.deepEqual(textAndImageMetrics, { hasContent: true, charCount: 4, imageCount: 1 });

  for (const locStrings of [sCN, sTW, sEN, sJA]) {
    assert.ok(Boolean(locStrings.insertImageTitle.trim()));
    assert.ok(Boolean(locStrings.removeImageTitle.trim()));
    assert.ok(Boolean(locStrings.imageCountTitle(2).trim()));
    assert.ok(Boolean(locStrings.imageCountShort(2).trim()));
    assert.ok(Boolean(locStrings.viewImagesTitle(2).trim()));
    assert.ok(Boolean(locStrings.noticeImageInsertFailed.trim()));
    assert.ok(Boolean(locStrings.noticeRightPageTextOnly.trim()));
  }

  // Edit-mode image composition, date-based naming, and cursor year detection
  assert.equal(
    composeSectionWithImages("\n\n今天去了美术馆。\n第二行。\n\n", ["![[2026-12-29-1.jpg]]", "![[2026-12-29-2.png]]"]),
    "今天去了美术馆。\n第二行。\n\n![[2026-12-29-1.jpg]]\n![[2026-12-29-2.png]]"
  );
  assert.equal(composeSectionWithImages("\n\n只有文字\n\n", []), "只有文字");
  assert.equal(composeSectionWithImages("   \n  ", ["![[a.jpg]]"]), "![[a.jpg]]");
  assert.equal(composeSectionWithImages("", []), "");

  assert.equal(formatDateImagePrefix(2026, 3, 7), "2026-03-07");
  assert.equal(computeNextImageSequence([], "2026-12-29"), 1);
  assert.equal(
    computeNextImageSequence(
      ["2026-12-29-1.jpg", "2026-12-29-3.png", "2026-12-28-9.jpg", "notes.md"],
      "2026-12-29"
    ),
    4
  );

  const diaryDoc = [
    "前言",
    "## 2026 周二",
    "```md",
    "## 2099 Fake",
    "```",
    "正文",
    "## 2028 周五",
    "另一年",
    "---",
    "自由右页内容",
  ].join("\n");
  assert.equal(detectYearAtLine(diaryDoc, 0, 2), null);
  assert.equal(detectYearAtLine(diaryDoc, 5, 2), 2026);
  assert.equal(detectYearAtLine(diaryDoc, 7, 2), 2028);
  assert.equal(detectYearAtLine(diaryDoc, 9, 2), null);

  assert.equal(isLineInRightPage(diaryDoc, 0, 2), false);
  assert.equal(isLineInRightPage(diaryDoc, 2, 2), false);
  assert.equal(isLineInRightPage(diaryDoc, 5, 2), false);
  assert.equal(isLineInRightPage(diaryDoc, 7, 2), false);
  assert.equal(isLineInRightPage(diaryDoc, 8, 2), true);
  assert.equal(isLineInRightPage(diaryDoc, 9, 2), true);

  const fencedDividerDoc = [
    "## 2026 周二",
    "```md",
    "---",
    "```",
    "仍在年卡片中",
    "---",
    "自由右页",
  ].join("\n");
  assert.equal(isLineInRightPage(fencedDividerDoc, 2, 2), false);
  assert.equal(isLineInRightPage(fencedDividerDoc, 4, 2), false);
  assert.equal(isLineInRightPage(fencedDividerDoc, 5, 2), true);
  assert.equal(isLineInRightPage(fencedDividerDoc, 6, 2), true);

  assert.equal(isPathInsideFolder("Journal 26-30/images/2026-12-29-1.svg", "Journal 26-30/images"), true);
  assert.equal(isPathInsideFolder("Journal 26-30/images-backup/a.png", "Journal 26-30/images"), false);
  assert.equal(isPathInsideFolder("assets/a.png", "Journal 26-30/images"), false);
  assert.equal(isSvgImagePath("Drawing 2026-12-29.SVG"), true);
  assert.equal(isSvgImagePath("Journal 26-30/images/2026-12-29-1.svg?v=1#top"), true);
  assert.equal(isSvgImagePath("2026-12-29-1.png"), false);

  // Strategy A monotonic numbering after deletion
  assert.equal(
    computeNextImageSequence(["2026-12-29-1.jpg", "2026-12-29-2.svg"], "2026-12-29"),
    3
  );
  assert.equal(
    computeNextImageSequence(["2026-12-29-1.jpg", "2026-12-29-3.svg"], "2026-12-29"),
    4
  );

  // Single-pass day note parser caches imageCount & previewText alongside rightPage
  const parsedNote = parseDayNoteFromMarkdown(
    [
      "## 2026 周二",
      "你好 **世界** ![[2026-12-29-1.jpg]] ![[2026-12-29-2.png]]",
      "## 2027 周三",
      "![[only.png]]",
      "---",
      "右页随笔",
    ].join("\n"),
    2,
    [2026, 2027]
  );
  const s2026 = parsedNote.sections.get(2026);
  const s2027 = parsedNote.sections.get(2027);
  assert.equal(s2026?.hasContent, true);
  assert.equal(s2026?.charCount, 8);
  assert.equal(s2026?.imageCount, 2);
  assert.equal(s2026?.previewText, "你好 世界");
  assert.equal(s2027?.hasContent, true);
  assert.equal(s2027?.charCount, 0);
  assert.equal(s2027?.imageCount, 1);
  assert.equal(s2027?.previewText, "");
  assert.equal(parsedNote.rightPage.hasContent, true);
  assert.equal(parsedNote.rightPage.content, "右页随笔");

  // Year-aware default folder naming, century rollover, and auto-sync
  assert.equal(formatTwoDigitYear(2026), "26");
  assert.equal(formatTwoDigitYear(2027), "27");
  assert.equal(formatTwoDigitYear(2000), "00");
  assert.equal(formatTwoDigitYear(2099), "99");
  assert.equal(formatTwoDigitYear(2100), "00");

  assert.equal(buildDefaultFolderPath(2027, 5), "Journal 27-31");
  assert.equal(buildDefaultFolderPath(2026, 5), "Journal 26-30");
  assert.equal(buildDefaultFolderPath(2027, 3), "Journal 27-29");
  assert.equal(buildDefaultFolderPath(2098, 5), "Journal 98-02");

  assert.equal(
    computeSyncedDefaultFolderPath({
      currentFolderPath: "Journal 27-31",
      prevStartYear: 2027,
      prevYearSpan: 5,
      nextStartYear: 2028,
      nextYearSpan: 5,
      prevFolderExists: false,
    }),
    "Journal 28-32"
  );
  assert.equal(
    computeSyncedDefaultFolderPath({
      currentFolderPath: "Journal 27-31",
      prevStartYear: 2027,
      prevYearSpan: 5,
      nextStartYear: 2027,
      nextYearSpan: 3,
      prevFolderExists: false,
    }),
    "Journal 27-29"
  );
  assert.equal(
    computeSyncedDefaultFolderPath({
      currentFolderPath: "Journal 27-31",
      prevStartYear: 2027,
      prevYearSpan: 5,
      nextStartYear: 2028,
      nextYearSpan: 5,
      prevFolderExists: true,
    }),
    null
  );
  assert.equal(
    computeSyncedDefaultFolderPath({
      currentFolderPath: "My Diary",
      prevStartYear: 2027,
      prevYearSpan: 5,
      nextStartYear: 2028,
      nextYearSpan: 5,
      prevFolderExists: false,
    }),
    null
  );
  assert.equal(
    computeSyncedDefaultFolderPath({
      currentFolderPath: "Journal 27-31",
      prevStartYear: 2027,
      prevYearSpan: 5,
      nextStartYear: 2027,
      nextYearSpan: 5,
      prevFolderExists: false,
    }),
    null
  );

  for (const locStrings of [sCN, sTW, sEN, sJA]) {
    assert.ok(locStrings.settingFolderDesc("Journal 27-31").includes("Journal 27-31"));
    assert.ok(locStrings.settingStartYearDesc(2027).includes("2027"));
    assert.ok(locStrings.settingHeadingLevelDesc(2027).includes("2027"));
  }

  console.log("All five-year-folio unit tests passed!");
}

runTests();
