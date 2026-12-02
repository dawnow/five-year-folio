export interface Strings {
  appName: string;
  ribbonOpenTitle: string;
  statusBarAria: string;
  cmdOpenMain: string;
  cmdOpenSidebar: string;
  cmdOpenToday: string;
  cmdCycleLayout: string;
  noticePhoneCompactOnly: string;
  noticeLayoutSwitched: (label: string) => string;

  layoutAuto: string;
  layoutCompact: string;
  layoutLarge: string;
  layoutAutoTitle: string;
  layoutCompactTitle: string;
  layoutLargeTitle: string;

  granMonth: string;
  granWeek: string;
  granDay: string;
  filterAll: string;
  filterFilled: string;
  densityFocused: string;
  densityAll: string;

  prevPeriod: string;
  nextPeriod: string;
  today: string;
  yearMenuTriggerTitle: string;
  yearMenuItem: (year: number) => string;

  badgeThisYear: string;
  badgeLastYear: string;
  dotFilledTitle: (year: number, chars: number) => string;
  dotEmptyTitle: (year: number) => string;

  compactCellTitleFilled: (monthDay: string, year: number, chars: number) => string;
  compactCellTitleMissing: (monthDay: string, year: number) => string;
  compactCellTitleFuture: (monthDay: string) => string;
  compactCellTitleEmpty: (monthDay: string, year: number) => string;

  statsYearAndMonth: (
    yearFilled: number,
    yearTotal: number,
    monthFilled: number,
    monthTotal: number
  ) => string;
  missingDaysPill: (count: number) => string;
  missingDaysTitleCompact: string;
  missingDaysTitleLarge: string;
  missingDotTitle: (year: number) => string;
  heatLegendTitle: (year: number, t1: number, t2: number, t3: number) => string;
  heatLess: string;
  heatMore: string;
  leapDayPillCompact: string;
  leapDayBtnLarge: string;
  largeOpenNoteTitle: string;
  largeEmptyFocusPrompt: string;

  openDayNoteTitle: string;
  openNote: string;
  createNote: string;
  yearsFilledProgress: (filled: number, total: number) => string;
  yearJumpHint: (year: number) => string;
  charCount: (chars: number) => string;
  charCountWithState: (chars: number, state: string) => string;
  cardPlaceholder: (year: number) => string;
  stateSaving: string;
  stateSaved: string;
  stateAutoSaved: string;
  stateEditing: string;
  stateSaveFailed: string;
  noticeSaveFailed: string;
  btnDone: string;
  showAllYears: (total: number) => string;

  popoverAriaLabel: (monthDay: string) => string;
  togglePreviewTitle: string;
  toggleEditTitle: string;
  openHeadingTitle: string;
  closeTitle: string;
  popoverFooterHint: string;
  previewEmptyHint: string;
  otherYearsRefTitle: string;
  noticePopoverSaveFailed: string;

  weekEmptyHint: (year: number) => string;
  imagePlaceholder: string;

  settingsTitle: string;
  settingFolderName: string;
  settingFolderDesc: string;
  settingPatternName: string;
  settingPatternDesc: string;
  settingStartYearName: string;
  settingStartYearDesc: string;
  settingYearSpanName: string;
  settingYearSpanDesc: string;
  settingHeadingLevelName: string;
  settingHeadingLevelDesc: string;

  headingLayoutDisplay: string;
  settingLanguageName: string;
  settingLanguageDesc: string;
  langAuto: string;
  langZhCN: string;
  langZhTW: string;
  langEn: string;
  settingWeekStartsOnName: string;
  settingWeekStartsOnDesc: string;
  weekdayMonday: string;
  weekdaySunday: string;
  settingLayoutModeName: string;
  settingLayoutModeDesc: string;
  layoutOptAuto: string;
  layoutOptCompact: string;
  layoutOptLarge: string;
  settingGranularityName: string;
  settingGranularityDesc: string;
  granOptMonth: string;
  granOptWeek: string;
  granOptDay: string;
  settingYearFilterName: string;
  settingYearFilterDesc: string;
  filterOptAll: string;
  filterOptFilled: string;
  settingLargeDensityName: string;
  settingLargeDensityDesc: string;
  densityOptFocused: string;
  densityOptAll: string;
  settingHeatmapName: string;
  settingHeatmapDesc: string;
  settingBlurName: string;
  settingBlurDesc: string;

  headingStartupSync: string;
  settingSyncName: string;
  settingSyncDesc: string;
  settingStartupName: string;
  settingStartupDesc: string;
  startupOptNone: string;
  startupOptCalendar: string;
  startupOptTodayNote: string;
  settingStatusBarName: string;
  settingStatusBarDesc: string;
}

export const zhCN: Strings = {
  appName: "五年日记板",
  ribbonOpenTitle: "打开五年日记板",
  statusBarAria: "打开五年日记板",
  cmdOpenMain: "打开五年日记板（主视图）",
  cmdOpenSidebar: "在右侧边栏打开五年日记板",
  cmdOpenToday: "打开今日五年日记并定位当年标题",
  cmdCycleLayout: "切换五年日记板布局（自动 / 紧凑 / 大格）",
  noticePhoneCompactOnly: "手机端固定使用紧凑视图",
  noticeLayoutSwitched: (label) => `五年日记板已切换为：${label}`,

  layoutAuto: "自动",
  layoutCompact: "紧凑",
  layoutLarge: "大格",
  layoutAutoTitle: "随视图宽度自动切换紧凑/大格",
  layoutCompactTitle: "紧凑月历 + 侧边5年卡片",
  layoutLargeTitle: "大格子月历 + 浮层编辑",

  granMonth: "月",
  granWeek: "周",
  granDay: "天",
  filterAll: "5年",
  filterFilled: "已写",
  densityFocused: "聚焦",
  densityAll: "全5年",

  prevPeriod: "上一时段",
  nextPeriod: "下一时段",
  today: "今天",
  yearMenuTriggerTitle: "点击快速切换五年中的任意年份",
  yearMenuItem: (year) => `${year} 年`,

  badgeThisYear: "今年",
  badgeLastYear: "去年",
  dotFilledTitle: (year, chars) => `${year}：${chars} 字`,
  dotEmptyTitle: (year) => `${year}：暂无记录`,

  compactCellTitleFilled: (monthDay, year, chars) => `${monthDay} · ${year}年 ${chars} 字`,
  compactCellTitleMissing: (monthDay, year) => `${monthDay} · ${year}年 待补写`,
  compactCellTitleFuture: (monthDay) => `${monthDay} · 未到日期`,
  compactCellTitleEmpty: (monthDay, year) => `${monthDay} · ${year}年 暂无记录`,

  statsYearAndMonth: (yearFilled, yearTotal, monthFilled, monthTotal) =>
    `今年已记 ${yearFilled}/${yearTotal} 天 · 本月已记 ${monthFilled}/${monthTotal} 天`,
  missingDaysPill: (count) => `待补 ${count} 天`,
  missingDaysTitleCompact: "点击按倒序跳转到待补写日期",
  missingDaysTitleLarge: "点击按倒序定位到待补写日期",
  missingDotTitle: (year) => `${year}年这一天待补写`,
  heatLegendTitle: (year, t1, t2, t3) =>
    `按 ${year} 年字数深浅：≤${t1} / ≤${t2} / ≤${t3} / >${t3} 字`,
  heatLess: "少",
  heatMore: "多",
  leapDayPillCompact: "02月29日 (闰日)",
  leapDayBtnLarge: "查看或编辑 02月29日（闰日）",
  largeOpenNoteTitle: "在编辑器中打开笔记",
  largeEmptyFocusPrompt: "记点什么…",

  openDayNoteTitle: "在 Obsidian 编辑器中打开当日笔记",
  openNote: "打开笔记",
  createNote: "创建笔记",
  yearsFilledProgress: (filled, total) => `${filled}/${total} 年已记`,
  yearJumpHint: (year) => `⌘+点击打开笔记并跳转到 ## ${year}`,
  charCount: (chars) => `${chars} 字`,
  charCountWithState: (chars, state) => `${chars} 字 · ${state}`,
  cardPlaceholder: (year) => `点击写下 ${year} 年这一天…`,
  stateSaving: "保存中…",
  stateSaved: "已保存",
  stateAutoSaved: "已自动保存",
  stateEditing: "编辑中…",
  stateSaveFailed: "保存失败",
  noticeSaveFailed: "保存失败，请检查文件权限。",
  btnDone: "完成",
  showAllYears: (total) => `显示全部 ${total} 年`,

  popoverAriaLabel: (monthDay) => `${monthDay} 编辑卡片`,
  togglePreviewTitle: "预览 Markdown",
  toggleEditTitle: "切换回编辑",
  openHeadingTitle: "在笔记中打开该年份标题",
  closeTitle: "关闭 (Esc)",
  popoverFooterHint: "自动保存 · ⌘↵ / Esc 关闭",
  previewEmptyHint: "这一天暂无内容，点击右上角铅笔开始记录。",
  otherYearsRefTitle: "同日其他年份回顾",
  noticePopoverSaveFailed: "保存五年日记失败，请检查文件权限。",

  weekEmptyHint: (year) => `暂无记录 · 点击查看或写下 ${year}`,
  imagePlaceholder: "[图片]",

  settingsTitle: "五年日记板设置",
  settingFolderName: "五年日记文件夹",
  settingFolderDesc: "存放五年日记 Markdown 文件的根目录（例如 Journal 26-30）。",
  settingPatternName: "文件路径命名格式",
  settingPatternDesc: "相对于上方文件夹的路径格式（不含 .md），支持 MM、M、DD、D，例如 MM/MM月DD日 或 MM-DD。",
  settingStartYearName: "起始年份",
  settingStartYearDesc: "五年日记的起始年份，例如 2026。",
  settingYearSpanName: "记录跨度（年）",
  settingYearSpanDesc: "每个文件内包含的连续年份数量，默认为 5 年。",
  settingHeadingLevelName: "年份标题级别",
  settingHeadingLevelDesc: "文件中年份标题对应的 Markdown 标题级别（默认二级标题 ## 2026）。",

  headingLayoutDisplay: "布局与显示",
  settingLanguageName: "界面语言",
  settingLanguageDesc: "默认跟随 Obsidian 界面语言，也可手动固定为简体中文、繁體中文或 English。",
  langAuto: "跟随 Obsidian 语言",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  settingWeekStartsOnName: "每周起始日",
  settingWeekStartsOnDesc: "设置月历和周视图的第一列是周一还是周日。",
  weekdayMonday: "周一",
  weekdaySunday: "周日",
  settingLayoutModeName: "默认布局模式",
  settingLayoutModeDesc: "自动模式会根据视图宽度在紧凑排布与大格子月历之间平滑切换。",
  layoutOptAuto: "自动响应窗口宽度",
  layoutOptCompact: "紧凑月历 + 5 年卡片",
  layoutOptLarge: "大格子月历",
  settingGranularityName: "紧凑模式默认粒度",
  settingGranularityDesc: "紧凑模式下默认展示的时间粒度。",
  granOptMonth: "月历",
  granOptWeek: "周视图",
  granOptDay: "单日视图",
  settingYearFilterName: "年份卡片过滤默认项",
  settingYearFilterDesc: "侧边 5 年卡片与天视图默认展示哪些年份。",
  filterOptAll: "全部年份",
  filterOptFilled: "仅已写年份",
  settingLargeDensityName: "大格子显示密度",
  settingLargeDensityDesc: "聚焦模式仅显示已写年份与当年入口；全五年模式固定显示全部五年条目。",
  densityOptFocused: "聚焦（已写 + 当年）",
  densityOptAll: "全五年展开",
  settingHeatmapName: "字数热力分档阈值",
  settingHeatmapDesc: "用 3 个递增数字划分 L1–L4 颜色深浅，例如 40, 120, 260（分别对应简记、常规、详记、长篇上限）。",
  settingBlurName: "弹窗背景虚化",
  settingBlurDesc: "大格子点击弹出编辑卡片时对背景启用轻度毛玻璃虚化；在关闭硬件加速或老旧设备上可关闭以换取更流畅的动效。",

  headingStartupSync: "启动与联动",
  settingSyncName: "跟随当前打开的日记日期",
  settingSyncDesc: "在编辑器中切换或启动打开某天日记时，日历视图自动定位到该日期。",
  settingStartupName: "启动时自动动作",
  settingStartupDesc: "若已使用 Templater startup.md 自动打开今日日记，可保持为「不执行」，或由本插件接管。",
  startupOptNone: "不执行（兼容现有 startup.md）",
  startupOptCalendar: "自动打开五年日记板",
  startupOptTodayNote: "自动打开今日日记并定位当年标题",
  settingStatusBarName: "状态栏快捷入口",
  settingStatusBarDesc: "在右下角状态栏显示「五年日记板」快捷按钮，隐藏左侧 Ribbon 时也能一键打开。",
};

export const zhTW: Strings = {
  appName: "五年日記板",
  ribbonOpenTitle: "開啟五年日記板",
  statusBarAria: "開啟五年日記板",
  cmdOpenMain: "開啟五年日記板（主檢視）",
  cmdOpenSidebar: "在右側邊欄開啟五年日記板",
  cmdOpenToday: "開啟今日五年日記並定位當年標題",
  cmdCycleLayout: "切換五年日記板版面（自動 / 緊湊 / 大格）",
  noticePhoneCompactOnly: "手機端固定使用緊湊檢視",
  noticeLayoutSwitched: (label) => `五年日記板已切換為：${label}`,

  layoutAuto: "自動",
  layoutCompact: "緊湊",
  layoutLarge: "大格",
  layoutAutoTitle: "隨檢視寬度自動切換緊湊/大格",
  layoutCompactTitle: "緊湊月曆 + 側邊5年卡片",
  layoutLargeTitle: "大格子月曆 + 浮層編輯",

  granMonth: "月",
  granWeek: "週",
  granDay: "日",
  filterAll: "5年",
  filterFilled: "已寫",
  densityFocused: "聚焦",
  densityAll: "全5年",

  prevPeriod: "上一時段",
  nextPeriod: "下一時段",
  today: "今天",
  yearMenuTriggerTitle: "點擊快速切換五年中的任意年份",
  yearMenuItem: (year) => `${year} 年`,

  badgeThisYear: "今年",
  badgeLastYear: "去年",
  dotFilledTitle: (year, chars) => `${year}：${chars} 字`,
  dotEmptyTitle: (year) => `${year}：暫無記錄`,

  compactCellTitleFilled: (monthDay, year, chars) => `${monthDay} · ${year}年 ${chars} 字`,
  compactCellTitleMissing: (monthDay, year) => `${monthDay} · ${year}年 待補寫`,
  compactCellTitleFuture: (monthDay) => `${monthDay} · 未到日期`,
  compactCellTitleEmpty: (monthDay, year) => `${monthDay} · ${year}年 暫無記錄`,

  statsYearAndMonth: (yearFilled, yearTotal, monthFilled, monthTotal) =>
    `今年已記 ${yearFilled}/${yearTotal} 天 · 本月已記 ${monthFilled}/${monthTotal} 天`,
  missingDaysPill: (count) => `待補 ${count} 天`,
  missingDaysTitleCompact: "點擊按倒序跳轉到待補寫日期",
  missingDaysTitleLarge: "點擊按倒序定位到待補寫日期",
  missingDotTitle: (year) => `${year}年這一天待補寫`,
  heatLegendTitle: (year, t1, t2, t3) =>
    `按 ${year} 年字數深淺：≤${t1} / ≤${t2} / ≤${t3} / >${t3} 字`,
  heatLess: "少",
  heatMore: "多",
  leapDayPillCompact: "02月29日 (閏日)",
  leapDayBtnLarge: "檢視或編輯 02月29日（閏日）",
  largeOpenNoteTitle: "在編輯器中開啟筆記",
  largeEmptyFocusPrompt: "記點什麼…",

  openDayNoteTitle: "在 Obsidian 編輯器中開啟當日筆記",
  openNote: "開啟筆記",
  createNote: "建立筆記",
  yearsFilledProgress: (filled, total) => `${filled}/${total} 年已記`,
  yearJumpHint: (year) => `⌘+點擊開啟筆記並跳轉到 ## ${year}`,
  charCount: (chars) => `${chars} 字`,
  charCountWithState: (chars, state) => `${chars} 字 · ${state}`,
  cardPlaceholder: (year) => `點擊寫下 ${year} 年這一天…`,
  stateSaving: "儲存中…",
  stateSaved: "已儲存",
  stateAutoSaved: "已自動儲存",
  stateEditing: "編輯中…",
  stateSaveFailed: "儲存失敗",
  noticeSaveFailed: "儲存失敗，請檢查檔案權限。",
  btnDone: "完成",
  showAllYears: (total) => `顯示全部 ${total} 年`,

  popoverAriaLabel: (monthDay) => `${monthDay} 編輯卡片`,
  togglePreviewTitle: "預覽 Markdown",
  toggleEditTitle: "切換回編輯",
  openHeadingTitle: "在筆記中開啟該年份標題",
  closeTitle: "關閉 (Esc)",
  popoverFooterHint: "自動儲存 · ⌘↵ / Esc 關閉",
  previewEmptyHint: "這一天暫無內容，點擊右上角鉛筆開始記錄。",
  otherYearsRefTitle: "同日其他年份回顧",
  noticePopoverSaveFailed: "儲存五年日記失敗，請檢查檔案權限。",

  weekEmptyHint: (year) => `暫無記錄 · 點擊檢視或寫下 ${year}`,
  imagePlaceholder: "[圖片]",

  settingsTitle: "五年日記板設定",
  settingFolderName: "五年日記資料夾",
  settingFolderDesc: "存放五年日記 Markdown 檔案的根目錄（例如 Journal 26-30）。",
  settingPatternName: "檔案路徑命名格式",
  settingPatternDesc: "相對於上方資料夾的路徑格式（不含 .md），支援 MM、M、DD、D，例如 MM/MM月DD日 或 MM-DD。",
  settingStartYearName: "起始年份",
  settingStartYearDesc: "五年日記的起始年份，例如 2026。",
  settingYearSpanName: "記錄跨度（年）",
  settingYearSpanDesc: "每個檔案內包含的連續年份數量，預設為 5 年。",
  settingHeadingLevelName: "年份標題層級",
  settingHeadingLevelDesc: "檔案中年份標題對應的 Markdown 標題層級（預設二級標題 ## 2026）。",

  headingLayoutDisplay: "版面與顯示",
  settingLanguageName: "介面語言",
  settingLanguageDesc: "預設跟隨 Obsidian 介面語言，也可手動固定為簡體中文、繁體中文或 English。",
  langAuto: "跟隨 Obsidian 語言",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  settingWeekStartsOnName: "每週起始日",
  settingWeekStartsOnDesc: "設定月曆和週檢視的第一欄是週一還是週日。",
  weekdayMonday: "週一",
  weekdaySunday: "週日",
  settingLayoutModeName: "預設版面模式",
  settingLayoutModeDesc: "自動模式會根據檢視寬度在緊湊排布與大格子月曆之間平滑切換。",
  layoutOptAuto: "自動回應視窗寬度",
  layoutOptCompact: "緊湊月曆 + 5 年卡片",
  layoutOptLarge: "大格子月曆",
  settingGranularityName: "緊湊模式預設粒度",
  settingGranularityDesc: "緊湊模式下預設顯示的時間粒度。",
  granOptMonth: "月曆",
  granOptWeek: "週檢視",
  granOptDay: "單日檢視",
  settingYearFilterName: "年份卡片過濾預設項",
  settingYearFilterDesc: "側邊 5 年卡片與單日檢視預設顯示哪些年份。",
  filterOptAll: "全部年份",
  filterOptFilled: "僅已寫年份",
  settingLargeDensityName: "大格子顯示密度",
  settingLargeDensityDesc: "聚焦模式僅顯示已寫年份與當年入口；全五年模式固定顯示全部五年條目。",
  densityOptFocused: "聚焦（已寫 + 當年）",
  densityOptAll: "全五年展開",
  settingHeatmapName: "字數熱力分檔閾值",
  settingHeatmapDesc: "用 3 個遞增數字劃分 L1–L4 顏色深淺，例如 40, 120, 260（分別對應簡記、常規、詳記、長篇上限）。",
  settingBlurName: "彈窗背景模糊",
  settingBlurDesc: "大格子點擊彈出編輯卡片時對背景啟用輕度毛玻璃模糊；在關閉硬體加速或老舊裝置上可關閉以換取更流暢的動效。",

  headingStartupSync: "啟動與聯動",
  settingSyncName: "跟隨目前開啟的日記日期",
  settingSyncDesc: "在編輯器中切換或啟動開啟某天日記時，日曆檢視自動定位到該日期。",
  settingStartupName: "啟動時自動動作",
  settingStartupDesc: "若已使用 Templater startup.md 自動開啟今日日記，可保持為「不執行」，或由本外掛接管。",
  startupOptNone: "不執行（相容現有 startup.md）",
  startupOptCalendar: "自動開啟五年日記板",
  startupOptTodayNote: "自動開啟今日日記並定位當年標題",
  settingStatusBarName: "狀態列快捷入口",
  settingStatusBarDesc: "在右下角狀態列顯示「五年日記板」快捷按鈕，隱藏左側 Ribbon 時也能一鍵開啟。",
};

export const en: Strings = {
  appName: "Five-Year Folio",
  ribbonOpenTitle: "Open Five-Year Folio",
  statusBarAria: "Open Five-Year Folio",
  cmdOpenMain: "Open Five-Year Folio",
  cmdOpenSidebar: "Open Five-Year Folio in right sidebar",
  cmdOpenToday: "Open today's five-year note at current year",
  cmdCycleLayout: "Cycle Five-Year Folio layout (Auto / Compact / Large)",
  noticePhoneCompactOnly: "Compact view is always used on phones",
  noticeLayoutSwitched: (label) => `Five-Year Folio layout: ${label}`,

  layoutAuto: "Auto",
  layoutCompact: "Compact",
  layoutLarge: "Large",
  layoutAutoTitle: "Automatically switch between compact and large grid by width",
  layoutCompactTitle: "Compact calendar + 5-year cards",
  layoutLargeTitle: "Large month grid + Peek editor",

  granMonth: "M",
  granWeek: "W",
  granDay: "D",
  filterAll: "5Y",
  filterFilled: "Filled",
  densityFocused: "Focus",
  densityAll: "All 5Y",

  prevPeriod: "Previous period",
  nextPeriod: "Next period",
  today: "Today",
  yearMenuTriggerTitle: "Click to switch between the five years",
  yearMenuItem: (year) => String(year),

  badgeThisYear: "Current",
  badgeLastYear: "Last yr",
  dotFilledTitle: (year, chars) => `${year}: ${chars} chars`,
  dotEmptyTitle: (year) => `${year}: No entry`,

  compactCellTitleFilled: (monthDay, year, chars) => `${monthDay} · ${year}: ${chars} chars`,
  compactCellTitleMissing: (monthDay, year) => `${monthDay} · ${year}: Missing`,
  compactCellTitleFuture: (monthDay) => `${monthDay} · Future date`,
  compactCellTitleEmpty: (monthDay, year) => `${monthDay} · ${year}: Empty`,

  statsYearAndMonth: (yearFilled, yearTotal, monthFilled, monthTotal) =>
    `Year ${yearFilled}/${yearTotal} · Month ${monthFilled}/${monthTotal}`,
  missingDaysPill: (count) => `${count} missing`,
  missingDaysTitleCompact: "Click to cycle through missing days (newest first)",
  missingDaysTitleLarge: "Click to jump through missing days (newest first)",
  missingDotTitle: (year) => `Missing entry for ${year}`,
  heatLegendTitle: (year, t1, t2, t3) =>
    `${year} length tiers: ≤${t1} / ≤${t2} / ≤${t3} / >${t3} chars`,
  heatLess: "Less",
  heatMore: "More",
  leapDayPillCompact: "Feb 29 (Leap)",
  leapDayBtnLarge: "View / Edit Feb 29 (Leap Day)",
  largeOpenNoteTitle: "Open note in editor",
  largeEmptyFocusPrompt: "Write something…",

  openDayNoteTitle: "Open this day's note in Obsidian",
  openNote: "Open note",
  createNote: "Create note",
  yearsFilledProgress: (filled, total) => `${filled}/${total} yrs`,
  yearJumpHint: (year) => `⌘+Click to open note at ## ${year}`,
  charCount: (chars) => `${chars} chars`,
  charCountWithState: (chars, state) => `${chars} chars · ${state}`,
  cardPlaceholder: (year) => `Click to write for ${year}…`,
  stateSaving: "Saving…",
  stateSaved: "Saved",
  stateAutoSaved: "Auto-saved",
  stateEditing: "Editing…",
  stateSaveFailed: "Save failed",
  noticeSaveFailed: "Failed to save diary entry. Check file permissions.",
  btnDone: "Done",
  showAllYears: (total) => `Show all ${total} years`,

  popoverAriaLabel: (monthDay) => `${monthDay} editor`,
  togglePreviewTitle: "Preview Markdown",
  toggleEditTitle: "Back to edit",
  openHeadingTitle: "Open this year heading in note",
  closeTitle: "Close (Esc)",
  popoverFooterHint: "Auto-saves · ⌘↵ / Esc to close",
  previewEmptyHint: "Nothing written for this day yet. Switch to edit mode to start writing.",
  otherYearsRefTitle: "Other years on this date",
  noticePopoverSaveFailed: "Failed to save five-year diary section. Check file permissions.",

  weekEmptyHint: (year) => `No entries yet · Click to write for ${year}`,
  imagePlaceholder: "[Image]",

  settingsTitle: "Five-Year Folio settings",
  settingFolderName: "Five-year diary folder",
  settingFolderDesc: "Root folder containing your five-year diary Markdown files (e.g. Journal 26-30).",
  settingPatternName: "File path pattern",
  settingPatternDesc: "Path format relative to the root folder (without .md). Supports MM, M, DD, D (e.g. MM/MM月DD日 or MM-DD).",
  settingStartYearName: "Start year",
  settingStartYearDesc: "First year of your five-year span (e.g. 2026).",
  settingYearSpanName: "Year span",
  settingYearSpanDesc: "Number of consecutive years in each daily file (default: 5).",
  settingHeadingLevelName: "Year heading level",
  settingHeadingLevelDesc: "Markdown heading level used for year sections (default: H2 ## 2026).",

  headingLayoutDisplay: "Layout & display",
  settingLanguageName: "Interface language",
  settingLanguageDesc: "Follows Obsidian's language by default, or lock to English, Simplified Chinese, or Traditional Chinese.",
  langAuto: "Follow Obsidian language",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  settingWeekStartsOnName: "Week starts on",
  settingWeekStartsOnDesc: "Choose whether month and week views start on Monday or Sunday.",
  weekdayMonday: "Monday",
  weekdaySunday: "Sunday",
  settingLayoutModeName: "Default layout mode",
  settingLayoutModeDesc: "Auto switches smoothly between compact and large grid layouts based on view width.",
  layoutOptAuto: "Auto (responsive to width)",
  layoutOptCompact: "Compact calendar + 5-year cards",
  layoutOptLarge: "Large month grid",
  settingGranularityName: "Default compact granularity",
  settingGranularityDesc: "Default time granularity in compact mode.",
  granOptMonth: "Month",
  granOptWeek: "Week",
  granOptDay: "Day",
  settingYearFilterName: "Default year card filter",
  settingYearFilterDesc: "Which years to show by default in the 5-year cards panel and day view.",
  filterOptAll: "All years",
  filterOptFilled: "Filled years only",
  settingLargeDensityName: "Large grid density",
  settingLargeDensityDesc: "Focus shows filled years plus the current focus year; All 5Y always shows all five years.",
  densityOptFocused: "Focus (filled + current)",
  densityOptAll: "All 5 years",
  settingHeatmapName: "Word-count heatmap thresholds",
  settingHeatmapDesc: "Three ascending numbers dividing L1–L4 color intensity, e.g. 40, 120, 260.",
  settingBlurName: "Peek backdrop blur",
  settingBlurDesc: "Apply a subtle glass blur behind the Peek editor modal. Disable on older devices or when hardware acceleration is off for smoother animations.",

  headingStartupSync: "Startup & sync",
  settingSyncName: "Follow active diary note",
  settingSyncDesc: "Automatically jump to the matching date when opening a five-year note in the editor.",
  settingStartupName: "On Obsidian startup",
  settingStartupDesc: "Keep disabled if you already open today's note via Templater startup.md, or let Five-Year Folio handle it.",
  startupOptNone: "Do nothing (compatible with startup.md)",
  startupOptCalendar: "Open Five-Year Folio",
  startupOptTodayNote: "Open today's note at current year",
  settingStatusBarName: "Status bar shortcut",
  settingStatusBarDesc: "Show a Five-Year Folio shortcut in the bottom-right status bar.",
};
