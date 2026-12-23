import type { YearColorId } from "../palette";

export interface Strings {
  appName: string;
  ribbonOpenTitle: string;
  statusBarAria: string;
  cmdOpenMain: string;
  cmdOpenSidebar: string;
  cmdOpenToday: string;
  cmdCycleLayout: string;
  cmdToggleFocusMode: string;
  noticePhoneCompactOnly: string;
  noticeLayoutSwitched: (label: string) => string;

  layoutAuto: string;
  layoutCompact: string;
  layoutLarge: string;
  layoutAutoTitle: string;
  layoutCompactTitle: string;
  layoutLargeTitle: string;

  filterFocus: string;
  filterAll: string;
  focusModeBtn: string;
  focusModeEnterTitle: string;
  focusModeExitTitle: string;
  prevDay: string;
  nextDay: string;
  focusFooterHint: string;
  focusFooterHintMobile: string;
  densityFocused: string;
  densityAll: string;

  prevPeriod: string;
  nextPeriod: string;
  today: string;
  yearMenuTriggerTitle: string;
  yearMenuItem: (year: number) => string;
  openSettingsTitle: string;
  doubleClickTodayTitle: string;
  weekNumberTitle: (weekYear: number, week: number) => string;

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
  heatTooltipTitle: (year: number) => string;
  heatTooltipRange: (t1: number, t2: number, t3: number) => string;
  heatLess: string;
  heatMore: string;
  leapDayPillCompact: string;
  leapDayBtnLarge: string;
  largeOpenNoteTitle: string;
  largeEmptyFocusPrompt: string;

  openDayNoteTitle: string;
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
  showAllYears: (total: number) => string;

  popoverAriaLabel: (monthDay: string) => string;
  toggleSourceModeTitle: string;
  toggleLivePreviewTitle: string;
  openHeadingTitle: string;
  closeTitle: string;
  popoverFooterHint: string;
  popoverFooterHintMobile: string;
  rightPageFooterHint: string;
  flipToRightPageTitle: string;
  flipToLeftPageTitle: string;
  expandToFocusTitle: string;
  zenSpreadOpenTitle: string;
  zenSpreadCloseTitle: string;
  rightPageBadge: string;
  rightPagePlaceholder: string;
  previewEmptyHint: string;
  otherYearsRefTitle: string;
  noticePopoverSaveFailed: string;

  imagePlaceholder: string;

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
  langJa: string;
  settingWeekStartsOnName: string;
  settingWeekStartsOnDesc: string;
  weekdayMonday: string;
  weekdaySunday: string;
  settingLayoutModeName: string;
  settingLayoutModeDesc: string;
  layoutOptAuto: string;
  layoutOptCompact: string;
  layoutOptLarge: string;
  settingYearFilterName: string;
  settingYearFilterDesc: string;
  filterOptFocus: string;
  filterOptAll: string;
  settingLargeDensityName: string;
  settingLargeDensityDesc: string;
  densityOptFocused: string;
  densityOptAll: string;
  settingHeatmapName: string;
  settingHeatmapDesc: string;
  settingEditorModeName: string;
  settingEditorModeDesc: string;
  editorModeLivePreview: string;
  editorModeSource: string;
  settingBlurName: string;
  settingBlurDesc: string;
  settingShowCardCharCountName: string;
  settingShowCardCharCountDesc: string;
  settingYearColorsName: string;
  settingYearColorsDesc: string;
  settingYearColorsReset: string;
  settingYearColorsEditing: (year: number, colorName: string) => string;
  settingYearColorsUsedBy: (year: number) => string;
  paletteColorNames: Record<YearColorId, string>;

  headingStartupSync: string;
  settingSyncName: string;
  settingSyncDesc: string;
  settingStartupName: string;
  settingStartupDesc: string;
  startupOptNone: string;
  startupOptCalendar: string;
  startupOptFocus: string;
  startupOptTodayNote: string;
  settingStatusBarName: string;
  settingStatusBarDesc: string;
  settingHotkeyName: string;
  settingHotkeyDesc: (recommended: string) => string;
  settingHotkeyUnset: string;
  settingHotkeyBtn: string;

  settingInitAllName: string;
  settingInitAllDesc: string;
  settingInitAllBtn: string;

  initModalTitle: string;
  initModalFolder: string;
  initModalPattern: string;
  initModalYears: string;
  initModalSafeNote: string;
  initModalCancel: string;
  initModalConfirm: string;
  initModalRunning: (done: number, total: number) => string;
  initModalDoneNotice: (created: number, skipped: number) => string;
  initModalErrorNotice: string;
  vaultRootLabel: string;

  onboardingTitle: string;
  onboardingDesc: (folder: string) => string;
  onboardingInitBtn: string;
  onboardingSettingsBtn: string;
  onboardingDismissTitle: string;
}

export const zhCN: Strings = {
  appName: "五年日记板",
  ribbonOpenTitle: "打开五年日记板",
  statusBarAria: "打开五年日记板",
  cmdOpenMain: "打开五年日记板（主视图）",
  cmdOpenSidebar: "在右侧边栏打开五年日记板",
  cmdOpenToday: "打开今日五年日记并定位当年标题",
  cmdCycleLayout: "切换五年日记板布局（自动 / 紧凑 / 大格）",
  cmdToggleFocusMode: "切换专注写作模式",
  noticePhoneCompactOnly: "手机端固定使用紧凑视图",
  noticeLayoutSwitched: (label) => `五年日记板已切换为：${label}`,

  layoutAuto: "自动",
  layoutCompact: "紧凑",
  layoutLarge: "大格",
  layoutAutoTitle: "随视图宽度自动切换紧凑/大格",
  layoutCompactTitle: "紧凑月历 + 侧边5年卡片",
  layoutLargeTitle: "大格子月历 + 浮层编辑",

  filterFocus: "今年",
  filterAll: "五年",
  focusModeBtn: "专注",
  focusModeEnterTitle: "专注模式：隐藏月历与往年，居中纯粹写作",
  focusModeExitTitle: "退出专注模式 (Esc)",
  prevDay: "前一天",
  nextDay: "后一天",
  focusFooterHint: "自动保存 · ↑↓ 切年 · 点击空白收起预览 · Esc 退出专注",
  focusFooterHintMobile: "自动保存",
  densityFocused: "今年",
  densityAll: "五年",

  prevPeriod: "上一时段",
  nextPeriod: "下一时段",
  today: "今天",
  yearMenuTriggerTitle: "点击快速切换五年中的任意年份",
  yearMenuItem: (year) => `${year} 年`,
  openSettingsTitle: "打开插件设置",
  doubleClickTodayTitle: "双击回到今天",
  weekNumberTitle: (weekYear, week) => `${weekYear} 年第 ${week} 周`,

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
  heatTooltipTitle: (year) => `${year} 年字数深浅`,
  heatTooltipRange: (t1, t2, t3) => `≤${t1} / ≤${t2} / ≤${t3} / >${t3} 字`,
  heatLess: "少",
  heatMore: "多",
  leapDayPillCompact: "02月29日 (闰日)",
  leapDayBtnLarge: "查看或编辑 02月29日（闰日）",
  largeOpenNoteTitle: "在编辑器中打开笔记",
  largeEmptyFocusPrompt: "记点什么…",

  openDayNoteTitle: "在 Obsidian 编辑器中打开当日笔记",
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
  showAllYears: (total) => `显示全部 ${total} 年`,

  popoverAriaLabel: (monthDay) => `${monthDay} 编辑卡片`,
  toggleSourceModeTitle: "切换源码模式",
  toggleLivePreviewTitle: "切换实时预览",
  openHeadingTitle: "在笔记中打开该年份标题",
  closeTitle: "关闭 (Esc)",
  popoverFooterHint: "自动保存 · ↑↓ 切年 · ⌘↵ / Esc / 点击卡片外关闭",
  popoverFooterHintMobile: "自动保存 · 点击卡片外或 × 关闭",
  rightPageFooterHint: "自动保存 · ⌘↵ / Esc / 点击卡片外关闭",
  flipToRightPageTitle:
    "翻到右页：如 Hobonichi 空白右页般自由记录回溯感想（保存在同文档末尾 --- 分隔线下方，建议正文中避免使用 ---）",
  flipToLeftPageTitle: "翻回左页（五年记录）",
  expandToFocusTitle: "扩展至专注模式",
  zenSpreadOpenTitle:
    "展开对折页：在右侧并排呈现 Hobonichi 自由右页（保存在同文档末尾 --- 分隔线下方，建议正文中避免使用 ---）",
  zenSpreadCloseTitle: "收起对折页（回到单页专注）",
  rightPageBadge: "自由右页",
  rightPagePlaceholder: "记忆让你认出「穿越时间的同一个我」，承诺让你「尽管变迁仍保持恒定」。",
  previewEmptyHint: "这一天暂无内容，点击右上角铅笔开始记录。",
  otherYearsRefTitle: "同日其他年份回顾",
  noticePopoverSaveFailed: "保存五年日记失败，请检查文件权限。",

  imagePlaceholder: "[图片]",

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
  settingLanguageDesc: "默认跟随 Obsidian 界面语言，也可手动固定为简体中文、繁體中文、English 或日本語。",
  langAuto: "跟随 Obsidian 语言",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  langJa: "日本語",
  settingWeekStartsOnName: "每周起始日",
  settingWeekStartsOnDesc: "设置月历的第一列是周一还是周日。",
  weekdayMonday: "周一",
  weekdaySunday: "周日",
  settingLayoutModeName: "默认布局模式",
  settingLayoutModeDesc: "自动模式会根据视图宽度在紧凑排布与大格子月历之间平滑切换。",
  layoutOptAuto: "自动响应窗口宽度",
  layoutOptCompact: "紧凑月历 + 5 年卡片",
  layoutOptLarge: "大格子月历",
  settingYearFilterName: "年份卡片过滤默认项",
  settingYearFilterDesc: "侧边 5 年卡片默认展示哪些年份。",
  filterOptFocus: "今年（仅当前年份）",
  filterOptAll: "五年（全部年份）",
  settingLargeDensityName: "大格子显示密度",
  settingLargeDensityDesc: "「今年」模式仅显示已写年份与当年入口；「五年」模式固定显示全部五年条目。",
  densityOptFocused: "今年（已写 + 当年）",
  densityOptAll: "五年（全五年展开）",
  settingHeatmapName: "字数热力分档阈值",
  settingHeatmapDesc: "用 3 个递增数字划分 L1–L4 颜色深浅，例如 40, 120, 260（分别对应简记、常规、详记、长篇上限）。",
  settingEditorModeName: "编辑模式",
  settingEditorModeDesc:
    "控制紧凑卡片、大格弹窗、自由右页与专注模式中嵌入式编辑器的默认呈现方式。",
  editorModeLivePreview: "实时预览",
  editorModeSource: "源码模式",
  settingBlurName: "弹窗视效与背景缩放",
  settingBlurDesc: "大格子弹出编辑卡片时启用背景毛玻璃虚化与景深缩放动画；在关闭硬件加速或老旧设备上可关闭以换取更轻快的体验。",
  settingShowCardCharCountName: "显示卡片字数统计",
  settingShowCardCharCountDesc: "在紧凑视图、大格弹窗与专注页面的年份卡片右上角显示字数与保存状态。",
  settingYearColorsName: "年份配色",
  settingYearColorsDesc: "为每一年从 15 款莫兰迪配色中挑选专属主题色，已选颜色不可重复使用。",
  settingYearColorsReset: "恢复默认",
  settingYearColorsEditing: (year, colorName) => `为 ${year} 年选择颜色 · 当前：${colorName}`,
  settingYearColorsUsedBy: (year) => `已被 ${year} 年使用`,
  paletteColorNames: {
    wisteria: "雾紫",
    amber: "暖琥珀",
    sage: "鼠尾草",
    "mist-blue": "雾蓝",
    "dusty-rose": "灰玫瑰",
    terracotta: "赤陶",
    ochre: "姜黄",
    olive: "橄榄",
    pine: "松绿",
    teal: "青瓷",
    indigo: "靛蓝",
    plum: "梅紫",
    linen: "亚麻",
    cocoa: "可可",
    slate: "岩灰",
  },

  headingStartupSync: "启动与联动",
  settingSyncName: "跟随当前打开的日记日期",
  settingSyncDesc: "在编辑器中切换或启动打开某天日记时，日历视图自动定位到该日期。",
  settingStartupName: "启动时自动动作",
  settingStartupDesc: "若已使用 Templater startup.md 自动打开今日日记，可保持为「不执行」，或由本插件接管。",
  startupOptNone: "不执行（兼容现有 startup.md）",
  startupOptCalendar: "自动打开五年日记板",
  startupOptFocus: "自动打开今日专注页（移动端打开日记板）",
  startupOptTodayNote: "自动打开今日日记并定位当年标题",
  settingStatusBarName: "状态栏快捷入口",
  settingStatusBarDesc: "在右下角状态栏显示「五年日记板」快捷按钮，隐藏左侧 Ribbon 时也能一键打开。",
  settingHotkeyName: "打开五年日记板快捷键",
  settingHotkeyDesc: (recommended) =>
    `在 Obsidian 原生快捷键设置中为本插件绑定全局组合键（推荐 ${recommended}），避免与其他插件冲突。`,
  settingHotkeyUnset: "未设置",
  settingHotkeyBtn: "自定义快捷键",

  settingInitAllName: "初始化全年 366 天空白日记",
  settingInitAllDesc:
    "点击任意日期写字时会自动按需创建文件（无需 Templater）；如需像实体手账一样预先建好全年 366 天空白模板，可点此一键补建，绝不覆盖已有内容。",
  settingInitAllBtn: "一键生成 366 天",

  initModalTitle: "初始化全年 366 天空白日记",
  initModalFolder: "目标文件夹",
  initModalPattern: "文件命名格式",
  initModalYears: "年份跨度",
  initModalSafeNote: "仅补建尚不存在的空白文件；已有的日记会被安全跳过，绝不覆盖或修改任何内容。",
  initModalCancel: "取消",
  initModalConfirm: "开始生成",
  initModalRunning: (done, total) => `正在生成… ${done} / ${total}`,
  initModalDoneNotice: (created, skipped) =>
    `初始化完成：新建 ${created} 篇空白日记，跳过 ${skipped} 篇已有文件。`,
  initModalErrorNotice: "生成空白日记失败，请检查文件夹路径与权限。",
  vaultRootLabel: "仓库根目录",

  onboardingTitle: "欢迎使用五年日记板",
  onboardingDesc: (folder) =>
    `当前目录「${folder}」中还没有五年日记。你可以直接点击任意日期开始书写（插件会自动建目录和文件，无需 Templater），或一键生成全年 366 天模板。`,
  onboardingInitBtn: "一键生成 366 天",
  onboardingSettingsBtn: "前往设置",
  onboardingDismissTitle: "关闭引导",
};

export const zhTW: Strings = {
  appName: "五年日記板",
  ribbonOpenTitle: "開啟五年日記板",
  statusBarAria: "開啟五年日記板",
  cmdOpenMain: "開啟五年日記板（主檢視）",
  cmdOpenSidebar: "在右側邊欄開啟五年日記板",
  cmdOpenToday: "開啟今日五年日記並定位當年標題",
  cmdCycleLayout: "切換五年日記板版面（自動 / 緊湊 / 大格）",
  cmdToggleFocusMode: "切換專注寫作模式",
  noticePhoneCompactOnly: "手機端固定使用緊湊檢視",
  noticeLayoutSwitched: (label) => `五年日記板已切換為：${label}`,

  layoutAuto: "自動",
  layoutCompact: "緊湊",
  layoutLarge: "大格",
  layoutAutoTitle: "隨檢視寬度自動切換緊湊/大格",
  layoutCompactTitle: "緊湊月曆 + 側邊5年卡片",
  layoutLargeTitle: "大格子月曆 + 浮層編輯",

  filterFocus: "今年",
  filterAll: "五年",
  focusModeBtn: "專注",
  focusModeEnterTitle: "專注模式：隱藏月曆與往年，置中純粹寫作",
  focusModeExitTitle: "退出專注模式 (Esc)",
  prevDay: "前一天",
  nextDay: "後一天",
  focusFooterHint: "自動儲存 · ↑↓ 切年 · 點擊空白收起預覽 · Esc 退出專注",
  focusFooterHintMobile: "自動儲存",
  densityFocused: "今年",
  densityAll: "五年",

  prevPeriod: "上一時段",
  nextPeriod: "下一時段",
  today: "今天",
  yearMenuTriggerTitle: "點擊快速切換五年中的任意年份",
  yearMenuItem: (year) => `${year} 年`,
  openSettingsTitle: "開啟外掛設定",
  doubleClickTodayTitle: "雙擊回到今天",
  weekNumberTitle: (weekYear, week) => `${weekYear} 年第 ${week} 週`,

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
  heatTooltipTitle: (year) => `${year} 年字數深淺`,
  heatTooltipRange: (t1, t2, t3) => `≤${t1} / ≤${t2} / ≤${t3} / >${t3} 字`,
  heatLess: "少",
  heatMore: "多",
  leapDayPillCompact: "02月29日 (閏日)",
  leapDayBtnLarge: "檢視或編輯 02月29日（閏日）",
  largeOpenNoteTitle: "在編輯器中開啟筆記",
  largeEmptyFocusPrompt: "記點什麼…",

  openDayNoteTitle: "在 Obsidian 編輯器中開啟當日筆記",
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
  showAllYears: (total) => `顯示全部 ${total} 年`,

  popoverAriaLabel: (monthDay) => `${monthDay} 編輯卡片`,
  toggleSourceModeTitle: "切換原始碼模式",
  toggleLivePreviewTitle: "切換即時預覽",
  openHeadingTitle: "在筆記中開啟該年份標題",
  closeTitle: "關閉 (Esc)",
  popoverFooterHint: "自動儲存 · ↑↓ 切年 · ⌘↵ / Esc / 點擊卡片外關閉",
  popoverFooterHintMobile: "自動儲存 · 點擊卡片外或 × 關閉",
  rightPageFooterHint: "自動儲存 · ⌘↵ / Esc / 點擊卡片外關閉",
  flipToRightPageTitle:
    "翻到右頁：如 Hobonichi 空白右頁般自由記錄回溯感想（儲存在同文件末尾 --- 分隔線下方，建議正文中避免使用 ---）",
  flipToLeftPageTitle: "翻回左頁（五年記錄）",
  expandToFocusTitle: "擴展至專注模式",
  zenSpreadOpenTitle:
    "展開對折頁：在右側並排呈現 Hobonichi 自由右頁（儲存在同文件末尾 --- 分隔線下方，建議正文中避免使用 ---）",
  zenSpreadCloseTitle: "收起對折頁（回到單頁專注）",
  rightPageBadge: "自由右頁",
  rightPagePlaceholder: "記憶讓你認出「穿越時間的同一個我」，承諾讓你「儘管變遷仍保持恆定」。",
  previewEmptyHint: "這一天暫無內容，點擊右上角鉛筆開始記錄。",
  otherYearsRefTitle: "同日其他年份回顧",
  noticePopoverSaveFailed: "儲存五年日記失敗，請檢查檔案權限。",

  imagePlaceholder: "[圖片]",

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
  settingLanguageDesc: "預設跟隨 Obsidian 介面語言，也可手動固定為簡體中文、繁體中文、English 或日本語。",
  langAuto: "跟隨 Obsidian 語言",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  langJa: "日本語",
  settingWeekStartsOnName: "每週起始日",
  settingWeekStartsOnDesc: "設定月曆的第一欄是週一還是週日。",
  weekdayMonday: "週一",
  weekdaySunday: "週日",
  settingLayoutModeName: "預設版面模式",
  settingLayoutModeDesc: "自動模式會根據檢視寬度在緊湊排布與大格子月曆之間平滑切換。",
  layoutOptAuto: "自動回應視窗寬度",
  layoutOptCompact: "緊湊月曆 + 5 年卡片",
  layoutOptLarge: "大格子月曆",
  settingYearFilterName: "年份卡片過濾預設項",
  settingYearFilterDesc: "側邊 5 年卡片預設顯示哪些年份。",
  filterOptFocus: "今年（僅目前年份）",
  filterOptAll: "五年（全部年份）",
  settingLargeDensityName: "大格子顯示密度",
  settingLargeDensityDesc: "「今年」模式僅顯示已寫年份與當年入口；「五年」模式固定顯示全部五年條目。",
  densityOptFocused: "今年（已寫 + 當年）",
  densityOptAll: "五年（全五年展開）",
  settingHeatmapName: "字數熱力分檔閾值",
  settingHeatmapDesc: "用 3 個遞增數字劃分 L1–L4 顏色深淺，例如 40, 120, 260（分別對應簡記、常規、詳記、長篇上限）。",
  settingEditorModeName: "編輯模式",
  settingEditorModeDesc:
    "控制緊湊卡片、大格彈窗、自由右頁與專注模式中嵌入式編輯器的預設呈現方式。",
  editorModeLivePreview: "即時預覽",
  editorModeSource: "原始碼模式",
  settingBlurName: "彈窗視效與背景縮放",
  settingBlurDesc: "大格子彈出編輯卡片時啟用背景毛玻璃模糊與景深縮放動畫；在關閉硬體加速或老舊裝置上可關閉以換取更輕快的體驗。",
  settingShowCardCharCountName: "顯示卡片字數統計",
  settingShowCardCharCountDesc: "在緊湊檢視、大格彈窗與專注頁面的年份卡片右上角顯示字數與儲存狀態。",
  settingYearColorsName: "年份配色",
  settingYearColorsDesc: "為每一年從 15 款莫蘭迪配色中挑選專屬主題色，已選顏色不可重複使用。",
  settingYearColorsReset: "恢復預設",
  settingYearColorsEditing: (year, colorName) => `為 ${year} 年選擇顏色 · 目前：${colorName}`,
  settingYearColorsUsedBy: (year) => `已被 ${year} 年使用`,
  paletteColorNames: {
    wisteria: "霧紫",
    amber: "暖琥珀",
    sage: "鼠尾草",
    "mist-blue": "霧藍",
    "dusty-rose": "灰玫瑰",
    terracotta: "赤陶",
    ochre: "薑黃",
    olive: "橄欖",
    pine: "松綠",
    teal: "青瓷",
    indigo: "靛藍",
    plum: "梅紫",
    linen: "亞麻",
    cocoa: "可可",
    slate: "岩灰",
  },

  headingStartupSync: "啟動與聯動",
  settingSyncName: "跟隨目前開啟的日記日期",
  settingSyncDesc: "在編輯器中切換或啟動開啟某天日記時，日曆檢視自動定位到該日期。",
  settingStartupName: "啟動時自動動作",
  settingStartupDesc: "若已使用 Templater startup.md 自動開啟今日日記，可保持為「不執行」，或由本外掛接管。",
  startupOptNone: "不執行（相容現有 startup.md）",
  startupOptCalendar: "自動開啟五年日記板",
  startupOptFocus: "自動開啟今日專注頁（行動端開啟日記板）",
  startupOptTodayNote: "自動開啟今日日記並定位當年標題",
  settingStatusBarName: "狀態列快捷入口",
  settingStatusBarDesc: "在右下角狀態列顯示「五年日記板」快捷按鈕，隱藏左側 Ribbon 時也能一鍵開啟。",
  settingHotkeyName: "開啟五年日記板快捷鍵",
  settingHotkeyDesc: (recommended) =>
    `在 Obsidian 原生快捷鍵設定中為本外掛綁定全域組合鍵（推薦 ${recommended}），避免與其他外掛衝突。`,
  settingHotkeyUnset: "未設定",
  settingHotkeyBtn: "自訂快捷鍵",

  settingInitAllName: "初始化全年 366 天空白日記",
  settingInitAllDesc:
    "點擊任意日期寫字時會自動按需建立檔案（無需 Templater）；如需像實體手帳一樣預先建好全年 366 天空白範本，可點此一鍵補建，絕不覆蓋既有內容。",
  settingInitAllBtn: "一鍵生成 366 天",

  initModalTitle: "初始化全年 366 天空白日記",
  initModalFolder: "目標資料夾",
  initModalPattern: "檔案命名格式",
  initModalYears: "年份跨度",
  initModalSafeNote: "僅補建尚不存在的空白檔案；既有的日記會被安全跳過，絕不覆蓋或修改任何內容。",
  initModalCancel: "取消",
  initModalConfirm: "開始生成",
  initModalRunning: (done, total) => `正在生成… ${done} / ${total}`,
  initModalDoneNotice: (created, skipped) =>
    `初始化完成：新建 ${created} 篇空白日記，跳過 ${skipped} 篇既有檔案。`,
  initModalErrorNotice: "生成空白日記失敗，請檢查資料夾路徑與權限。",
  vaultRootLabel: "Vault 根目錄",

  onboardingTitle: "歡迎使用五年日記板",
  onboardingDesc: (folder) =>
    `目前目錄「${folder}」中還沒有五年日記。你可以直接點擊任意日期開始書寫（外掛會自動建目錄和檔案，無需 Templater），或一鍵生成全年 366 天範本。`,
  onboardingInitBtn: "一鍵生成 366 天",
  onboardingSettingsBtn: "前往設定",
  onboardingDismissTitle: "關閉引導",
};

export const en: Strings = {
  appName: "Five-Year Folio",
  ribbonOpenTitle: "Open Five-Year Folio",
  statusBarAria: "Open Five-Year Folio",
  cmdOpenMain: "Open board",
  cmdOpenSidebar: "Open in right sidebar",
  cmdOpenToday: "Open today's note at current year",
  cmdCycleLayout: "Cycle layout (auto / compact / large)",
  cmdToggleFocusMode: "Toggle focus writing mode",
  noticePhoneCompactOnly: "Compact view is always used on phones",
  noticeLayoutSwitched: (label) => `Layout switched to: ${label}`,

  layoutAuto: "Auto",
  layoutCompact: "Compact",
  layoutLarge: "Large",
  layoutAutoTitle: "Automatically switch between compact and large grid by width",
  layoutCompactTitle: "Compact calendar + 5-year cards",
  layoutLargeTitle: "Large month grid + peek editor",

  filterFocus: "1Y",
  filterAll: "5Y",
  focusModeBtn: "Zen",
  focusModeEnterTitle: "Focus writing mode: distraction-free centered editor",
  focusModeExitTitle: "Exit focus writing mode (Esc)",
  prevDay: "Previous day",
  nextDay: "Next day",
  focusFooterHint: "Auto-saves · ↑↓ switch year · click blank area to collapse · Esc to exit",
  focusFooterHintMobile: "Auto-saves",
  densityFocused: "1Y",
  densityAll: "5Y",

  prevPeriod: "Previous period",
  nextPeriod: "Next period",
  today: "Today",
  yearMenuTriggerTitle: "Click to switch between the five years",
  yearMenuItem: (year) => String(year),
  openSettingsTitle: "Open plugin settings",
  doubleClickTodayTitle: "Double-click to jump to today",
  weekNumberTitle: (weekYear, week) => `Week ${week}, ${weekYear}`,

  badgeThisYear: "Current",
  badgeLastYear: "Last yr",
  dotFilledTitle: (year, chars) => `${year}: ${chars} chars`,
  dotEmptyTitle: (year) => `${year}: no entry`,

  compactCellTitleFilled: (monthDay, year, chars) => `${monthDay} · ${year}: ${chars} chars`,
  compactCellTitleMissing: (monthDay, year) => `${monthDay} · ${year}: missing`,
  compactCellTitleFuture: (monthDay) => `${monthDay} · future date`,
  compactCellTitleEmpty: (monthDay, year) => `${monthDay} · ${year}: empty`,

  statsYearAndMonth: (yearFilled, yearTotal, monthFilled, monthTotal) =>
    `Year ${yearFilled}/${yearTotal} · Month ${monthFilled}/${monthTotal}`,
  missingDaysPill: (count) => `${count} missing`,
  missingDaysTitleCompact: "Click to cycle through missing days (newest first)",
  missingDaysTitleLarge: "Click to jump through missing days (newest first)",
  missingDotTitle: (year) => `Missing entry for ${year}`,
  heatLegendTitle: (year, t1, t2, t3) =>
    `${year} length tiers: ≤${t1} / ≤${t2} / ≤${t3} / >${t3} chars`,
  heatTooltipTitle: (year) => `${year} entry length`,
  heatTooltipRange: (t1, t2, t3) => `≤${t1} / ≤${t2} / ≤${t3} / >${t3} chars`,
  heatLess: "Less",
  heatMore: "More",
  leapDayPillCompact: "Feb 29 (leap)",
  leapDayBtnLarge: "View / edit Feb 29 (leap day)",
  largeOpenNoteTitle: "Open note in editor",
  largeEmptyFocusPrompt: "Write something…",

  openDayNoteTitle: "Open this day's note in Obsidian",
  yearsFilledProgress: (filled, total) => `${filled}/${total} yrs`,
  yearJumpHint: (year) => `⌘+click to open note at ## ${year}`,
  charCount: (chars) => `${chars} chars`,
  charCountWithState: (chars, state) => `${chars} chars · ${state}`,
  cardPlaceholder: (year) => `Click to write for ${year}…`,
  stateSaving: "Saving…",
  stateSaved: "Saved",
  stateAutoSaved: "Auto-saved",
  stateEditing: "Editing…",
  stateSaveFailed: "Save failed",
  noticeSaveFailed: "Failed to save diary entry. Check file permissions.",
  showAllYears: (total) => `Show all ${total} years`,

  popoverAriaLabel: (monthDay) => `${monthDay} editor`,
  toggleSourceModeTitle: "Switch to source mode",
  toggleLivePreviewTitle: "Switch to live preview",
  openHeadingTitle: "Open this year heading in note",
  closeTitle: "Close (Esc)",
  popoverFooterHint: "Auto-save · ↑↓ switch year · ⌘↵ / Esc / click outside",
  popoverFooterHintMobile: "Auto-saves · tap outside or × to close",
  rightPageFooterHint: "Auto-save · ⌘↵ / Esc / click outside",
  flipToRightPageTitle:
    "Flip to right page: a Hobonichi-style free blank page for reflections (saved below --- at the end of this note; avoid using --- in daily entries)",
  flipToLeftPageTitle: "Flip back to left page (five-year entries)",
  expandToFocusTitle: "Expand to Focus mode",
  zenSpreadOpenTitle:
    "Open book spread: unfold the Hobonichi free right page beside this entry (saved below --- at the end of this note; avoid using --- in daily entries)",
  zenSpreadCloseTitle: "Close book spread (single-page focus)",
  rightPageBadge: "Free page",
  rightPagePlaceholder:
    "Memory lets you recognize “the same self across time”; promise lets you “remain constant despite change.”",
  previewEmptyHint: "Nothing written for this day yet. Switch to edit mode to start writing.",
  otherYearsRefTitle: "Other years on this date",
  noticePopoverSaveFailed: "Failed to save five-year diary section. Check file permissions.",

  imagePlaceholder: "[Image]",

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
  settingLanguageDesc: "Follows Obsidian's language by default, or lock to English, Simplified Chinese, Traditional Chinese, or Japanese.",
  langAuto: "Follow Obsidian language",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  langJa: "日本語",
  settingWeekStartsOnName: "Week starts on",
  settingWeekStartsOnDesc: "Choose whether month view starts on Monday or Sunday.",
  weekdayMonday: "Monday",
  weekdaySunday: "Sunday",
  settingLayoutModeName: "Default layout mode",
  settingLayoutModeDesc: "Auto switches smoothly between compact and large grid layouts based on view width.",
  layoutOptAuto: "Auto (responsive to width)",
  layoutOptCompact: "Compact calendar + 5-year cards",
  layoutOptLarge: "Large month grid",
  settingYearFilterName: "Default year card filter",
  settingYearFilterDesc: "Which years to show by default in the 5-year cards panel.",
  filterOptFocus: "1Y (current year only)",
  filterOptAll: "5Y (all years)",
  settingLargeDensityName: "Large grid density",
  settingLargeDensityDesc: "1Y shows filled years plus the current focus year; 5Y always shows all five years.",
  densityOptFocused: "1Y (filled + current)",
  densityOptAll: "5Y (all 5 years)",
  settingHeatmapName: "Word-count heatmap thresholds",
  settingHeatmapDesc: "Three ascending numbers dividing L1–L4 color intensity, e.g. 40, 120, 260.",
  settingEditorModeName: "Editor mode",
  settingEditorModeDesc:
    "Choose how embedded editors render across compact cards, peek modals, free right pages, and focus mode.",
  editorModeLivePreview: "Live preview",
  editorModeSource: "Source mode",
  settingBlurName: "Peek visual effects",
  settingBlurDesc: "Enable frosted backdrop blur and background depth scaling when opening the peek card. Disable on older devices or when hardware acceleration is off.",
  settingShowCardCharCountName: "Show card word count",
  settingShowCardCharCountDesc: "Display character count and save status in the top-right corner of year cards across Compact, Peek, and Focus views.",
  settingYearColorsName: "Year colors",
  settingYearColorsDesc: "Assign a unique Morandi color to each year. Colors used by another year are locked.",
  settingYearColorsReset: "Reset defaults",
  settingYearColorsEditing: (year, colorName) => `Color for ${year} · Current: ${colorName}`,
  settingYearColorsUsedBy: (year) => `Used by ${year}`,
  paletteColorNames: {
    wisteria: "Wisteria",
    amber: "Warm amber",
    sage: "Sage",
    "mist-blue": "Mist blue",
    "dusty-rose": "Dusty rose",
    terracotta: "Terracotta",
    ochre: "Warm ochre",
    olive: "Olive",
    pine: "Pine",
    teal: "Celadon teal",
    indigo: "Dusk indigo",
    plum: "Muted plum",
    linen: "Warm linen",
    cocoa: "Cocoa",
    slate: "Mist slate",
  },

  headingStartupSync: "Startup & sync",
  settingSyncName: "Follow active diary note",
  settingSyncDesc: "Automatically jump to the matching date when opening a five-year note in the editor.",
  settingStartupName: "On Obsidian startup",
  settingStartupDesc: "Keep disabled if you already open today's note via Templater startup.md, or let Five-Year Folio handle it.",
  startupOptNone: "Do nothing (compatible with startup.md)",
  startupOptCalendar: "Open board",
  startupOptFocus: "Open today's focus page (board on mobile)",
  startupOptTodayNote: "Open today's note at current year",
  settingStatusBarName: "Status bar shortcut",
  settingStatusBarDesc: "Show a board shortcut in the bottom-right status bar.",
  settingHotkeyName: "Open board hotkey",
  settingHotkeyDesc: (recommended) =>
    `Assign a global shortcut in Obsidian's native hotkeys settings (recommended: ${recommended}) to avoid conflicts.`,
  settingHotkeyUnset: "Not set",
  settingHotkeyBtn: "Customize",

  settingInitAllName: "Initialize all 366 daily notes",
  settingInitAllDesc:
    "Daily notes are created automatically on demand when you write (no Templater needed). Use this button if you prefer pre-generating all 366 blank files upfront — existing notes are never overwritten.",
  settingInitAllBtn: "Generate 366 days",

  initModalTitle: "Initialize all 366 daily notes",
  initModalFolder: "Target folder",
  initModalPattern: "File path pattern",
  initModalYears: "Year span",
  initModalSafeNote:
    "Only missing daily files will be created. Any existing notes are safely skipped and never modified.",
  initModalCancel: "Cancel",
  initModalConfirm: "Generate notes",
  initModalRunning: (done, total) => `Creating notes… ${done} / ${total}`,
  initModalDoneNotice: (created, skipped) =>
    `Initialization complete: created ${created} notes, skipped ${skipped} existing files.`,
  initModalErrorNotice: "Failed to initialize daily notes. Please check the folder path and permissions.",
  vaultRootLabel: "Vault root",

  onboardingTitle: "Welcome to Five-Year Folio",
  onboardingDesc: (folder) =>
    `No five-year diary notes were found in "${folder}" yet. Click any date to start writing right away (files are created on demand, no Templater needed), or generate all 366 daily templates upfront.`,
  onboardingInitBtn: "Generate 366 days",
  onboardingSettingsBtn: "Open settings",
  onboardingDismissTitle: "Dismiss guide",
};

export const ja: Strings = {
  appName: "5年日記ボード",
  ribbonOpenTitle: "5年日記ボードを開く",
  statusBarAria: "5年日記ボードを開く",
  cmdOpenMain: "5年日記ボードを開く",
  cmdOpenSidebar: "右サイドバーで5年日記ボードを開く",
  cmdOpenToday: "今日の日記を今年の項目位置で開く",
  cmdCycleLayout: "レイアウトを切り替え（自動 / コンパクト / ワイド）",
  cmdToggleFocusMode: "集中モードを切り替え",
  noticePhoneCompactOnly: "スマートフォンではコンパクト表示のみ利用できます",
  noticeLayoutSwitched: (label) => `レイアウトを切り替えました：${label}`,

  layoutAuto: "自動",
  layoutCompact: "コンパクト",
  layoutLarge: "ワイド",
  layoutAutoTitle: "ペイン幅に応じてコンパクト／ワイド表示を自動切替",
  layoutCompactTitle: "コンパクト月間カレンダー + 5年カード",
  layoutLargeTitle: "ワイド月間カレンダー + プレビュー編集",

  filterFocus: "今年",
  filterAll: "5年",
  focusModeBtn: "集中",
  focusModeEnterTitle: "集中モード：カレンダーや他年を隠し、中央エディタで執筆",
  focusModeExitTitle: "集中モードを終了 (Esc)",
  prevDay: "前日",
  nextDay: "翌日",
  focusFooterHint: "自動保存 · ↑↓ 年切替 · 余白クリックで折りたたみ · Esc で終了",
  focusFooterHintMobile: "自動保存",
  densityFocused: "今年",
  densityAll: "5年",

  prevPeriod: "前の期間",
  nextPeriod: "次の期間",
  today: "今日",
  yearMenuTriggerTitle: "クリックして5年間の年を切り替え",
  yearMenuItem: (year) => `${year}年`,
  openSettingsTitle: "プラグイン設定を開く",
  doubleClickTodayTitle: "ダブルクリックで今日へ移動",
  weekNumberTitle: (weekYear, week) => `${weekYear} 年 第 ${week} 週`,

  badgeThisYear: "今年",
  badgeLastYear: "昨年",
  dotFilledTitle: (year, chars) => `${year}年：${chars}文字`,
  dotEmptyTitle: (year) => `${year}年：未記入`,

  compactCellTitleFilled: (monthDay, year, chars) => `${monthDay} · ${year}年 ${chars}文字`,
  compactCellTitleMissing: (monthDay, year) => `${monthDay} · ${year}年 未記入`,
  compactCellTitleFuture: (monthDay) => `${monthDay} · 未来の日付`,
  compactCellTitleEmpty: (monthDay, year) => `${monthDay} · ${year}年 記録なし`,

  statsYearAndMonth: (yearFilled, yearTotal, monthFilled, monthTotal) =>
    `今年 ${yearFilled}/${yearTotal}日 · 今月 ${monthFilled}/${monthTotal}日`,
  missingDaysPill: (count) => `未記入 ${count}日`,
  missingDaysTitleCompact: "クリックで未記入の日を新しい順に移動",
  missingDaysTitleLarge: "クリックで未記入の日を新しい順にジャンプ",
  missingDotTitle: (year) => `${year}年のこの日が未記入`,
  heatLegendTitle: (year, t1, t2, t3) =>
    `${year}年の文字数段階：≤${t1} / ≤${t2} / ≤${t3} / >${t3}文字`,
  heatTooltipTitle: (year) => `${year}年の文字数段階`,
  heatTooltipRange: (t1, t2, t3) => `≤${t1} / ≤${t2} / ≤${t3} / >${t3}文字`,
  heatLess: "少",
  heatMore: "多",
  leapDayPillCompact: "02月29日 (うるう日)",
  leapDayBtnLarge: "02月29日（うるう日）を表示／編集",
  largeOpenNoteTitle: "ノートをエディタで開く",
  largeEmptyFocusPrompt: "何か書く…",

  openDayNoteTitle: "Obsidian エディタで当日のノートを開く",
  yearsFilledProgress: (filled, total) => `${filled}/${total}年 記入済み`,
  yearJumpHint: (year) => `⌘+クリックでノートの ## ${year} を開く`,
  charCount: (chars) => `${chars}文字`,
  charCountWithState: (chars, state) => `${chars}文字 · ${state}`,
  cardPlaceholder: (year) => `クリックして ${year}年のこの日を書く…`,
  stateSaving: "保存中…",
  stateSaved: "保存済み",
  stateAutoSaved: "自動保存済み",
  stateEditing: "編集中…",
  stateSaveFailed: "保存に失敗しました",
  noticeSaveFailed: "保存に失敗しました。ファイルの権限を確認してください。",
  showAllYears: (total) => `全${total}年を表示`,

  popoverAriaLabel: (monthDay) => `${monthDay} 編集カード`,
  toggleSourceModeTitle: "ソースモードに切り替え",
  toggleLivePreviewTitle: "ライブプレビューに切り替え",
  openHeadingTitle: "ノートの該当年の見出しを開く",
  closeTitle: "閉じる (Esc)",
  popoverFooterHint: "自動保存 · ↑↓ 年切替 · ⌘↵ / Esc / 枠外クリックで閉じる",
  popoverFooterHintMobile: "自動保存 · 枠外タップまたは × で閉じる",
  rightPageFooterHint: "自動保存 · ⌘↵ / Esc / 枠外クリックで閉じる",
  flipToRightPageTitle:
    "右ページへめくる：ほぼ日手帳のフリーページのように振り返りや感想を自由に記入（同ノート末尾の --- 以下に保存されます／日記本文では --- の使用を控えてください）",
  flipToLeftPageTitle: "左ページ（5年記録）へ戻る",
  expandToFocusTitle: "集中モードに展開",
  zenSpreadOpenTitle:
    "見開きを展開：右側にほぼ日手帳のフリーページを並べて表示（同ノート末尾の --- 以下に保存されます／日記本文では --- の使用を控えてください）",
  zenSpreadCloseTitle: "見開きを閉じる（単ページ集中へ戻る）",
  rightPageBadge: "フリーページ",
  rightPagePlaceholder:
    "記憶は「時を超えて変わらぬ同じ私」を気づかせ、約束は「移ろいのなかでも揺るがぬ私」を保たせる。",
  previewEmptyHint: "この日の記録はまだありません。右上の編集アイコンから書き始められます。",
  otherYearsRefTitle: "同日の他の年の記録",
  noticePopoverSaveFailed: "5年日記の保存に失敗しました。ファイルの権限を確認してください。",

  imagePlaceholder: "[画像]",

  settingFolderName: "5年日記フォルダ",
  settingFolderDesc: "5年日記の Markdown ファイルを保存するルートフォルダ（例：Journal 26-30）。",
  settingPatternName: "ファイルパス形式",
  settingPatternDesc: "上記フォルダからの相対パス形式（.md なし）。MM・M・DD・D に対応（例：MM/MM月DD日 または MM-DD）。",
  settingStartYearName: "開始年",
  settingStartYearDesc: "5年日記の開始年（例：2026）。",
  settingYearSpanName: "収録年数",
  settingYearSpanDesc: "各ファイルに含める連続年数（デフォルト：5年）。",
  settingHeadingLevelName: "年見出しレベル",
  settingHeadingLevelDesc: "ファイル内の年セクションに使う Markdown 見出しレベル（デフォルト：## 2026）。",

  headingLayoutDisplay: "レイアウトと表示",
  settingLanguageName: "表示言語",
  settingLanguageDesc: "デフォルトでは Obsidian の言語に追従します。简体中文・繁體中文・English・日本語から手動で固定もできます。",
  langAuto: "Obsidian の言語に合わせる",
  langZhCN: "简体中文",
  langZhTW: "繁體中文",
  langEn: "English",
  langJa: "日本語",
  settingWeekStartsOnName: "週の始まり",
  settingWeekStartsOnDesc: "月間カレンダーの最初の列を月曜日または日曜日に設定します。",
  weekdayMonday: "月曜日",
  weekdaySunday: "日曜日",
  settingLayoutModeName: "デフォルトのレイアウト",
  settingLayoutModeDesc: "「自動」はペイン幅に応じてコンパクト表示とワイド表示をスムーズに切り替えます。",
  layoutOptAuto: "自動（ペイン幅に合わせる）",
  layoutOptCompact: "コンパクト月間 + 5年カード",
  layoutOptLarge: "ワイド月間カレンダー",
  settingYearFilterName: "デフォルトの年表示範囲",
  settingYearFilterDesc: "サイドの5年カードパネルで初期表示する年を選択します。",
  filterOptFocus: "今年（選択中の年のみ）",
  filterOptAll: "5年（すべての年）",
  settingLargeDensityName: "ワイド表示の密度",
  settingLargeDensityDesc: "「今年」は記入済みの年と選択中の年を表示し、「5年」は常に5年すべてを表示します。",
  densityOptFocused: "今年（記入済み + 当年）",
  densityOptAll: "5年（5年すべて展開）",
  settingHeatmapName: "文字数ヒートマップしきい値",
  settingHeatmapDesc: "L1〜L4 の色の濃さを分ける昇順の数値3つ（例：40, 120, 260）。",
  settingEditorModeName: "編集モード",
  settingEditorModeDesc:
    "コンパクトカード、ポップオーバー、フリー右ページ、集中モードのエディタ表示を切り替えます。",
  editorModeLivePreview: "ライブプレビュー",
  editorModeSource: "ソースモード",
  settingBlurName: "ポップオーバー視覚効果",
  settingBlurDesc: "ワイド表示の編集ポップオーバー展開時に背景のぼかしと奥行きズームを有効にします。ハードウェアアクセラレーション無効時や旧端末ではオフにすると軽快になります。",
  settingShowCardCharCountName: "カードの文字数を表示",
  settingShowCardCharCountDesc: "コンパクト表示・拡大ポップオーバー・集中ページの年カード右上に文字数と保存状態を表示します。",
  settingYearColorsName: "年の配色",
  settingYearColorsDesc: "各年に 15 色のモランディカラーから専用色を設定します。他の年で使用中の色は重複選択できません。",
  settingYearColorsReset: "デフォルトに戻す",
  settingYearColorsEditing: (year, colorName) => `${year} 年の色を選択 · 現在：${colorName}`,
  settingYearColorsUsedBy: (year) => `${year} 年で使用中`,
  paletteColorNames: {
    wisteria: "藤霧",
    amber: "琥珀",
    sage: "セージ",
    "mist-blue": "霧青",
    "dusty-rose": "くすみ薔薇",
    terracotta: "テラコッタ",
    ochre: "黄土",
    olive: "オリーブ",
    pine: "松葉",
    teal: "青磁",
    indigo: "藍鼠",
    plum: "梅紫",
    linen: "生成り",
    cocoa: "ココア",
    slate: "岩灰",
  },

  headingStartupSync: "起動と同期",
  settingSyncName: "開いている日記の日付に追従",
  settingSyncDesc: "エディタで5年日記ファイルを開いた際、カレンダーを自動でその日付に合わせます。",
  settingStartupName: "起動時の自動アクション",
  settingStartupDesc: "Templater などで今日の日記を自動オープンしている場合は「何もしない」のままにしてください。",
  startupOptNone: "何もしない（既存スクリプト優先）",
  startupOptCalendar: "5年日記ボードを開く",
  startupOptFocus: "今日の集中ページを開く（モバイルはボード）",
  startupOptTodayNote: "今日の日記を今年の項目位置で開く",
  settingStatusBarName: "ステータスバーのショートカット",
  settingStatusBarDesc: "右下のステータスバーに「5年日記ボード」ボタンを表示します。",
  settingHotkeyName: "ボードを開くショートカットキー",
  settingHotkeyDesc: (recommended) =>
    `Obsidian のホットキー設定でショートカットを割り当てます（推奨：${recommended}）。他プラグインとの競合を避けられます。`,
  settingHotkeyUnset: "未設定",
  settingHotkeyBtn: "設定する",

  settingInitAllName: "1年分（366日）の空日記を一括作成",
  settingInitAllDesc:
    "任意の日付をクリックして書き始めれば自動でファイルが作成されます（Templater 不要）。ほぼ日5年手帳のようにあらかじめ366日分のテンプレートを作りたい場合はこちらを実行してください（既存の日記は上書きされません）。",
  settingInitAllBtn: "366日分を生成",

  initModalTitle: "1年分（366日）の空日記を初期化",
  initModalFolder: "保存先フォルダ",
  initModalPattern: "ファイル名形式",
  initModalYears: "収録年範囲",
  initModalSafeNote:
    "まだ存在しない日付ファイルのみを作成します。既存の日記は安全にスキップされ、変更や上書きは一切行われません。",
  initModalCancel: "キャンセル",
  initModalConfirm: "作成を開始",
  initModalRunning: (done, total) => `作成中… ${done} / ${total}`,
  initModalDoneNotice: (created, skipped) =>
    `初期化完了：${created}件を新規作成し、既存の${skipped}件をスキップしました。`,
  initModalErrorNotice: "空日記の作成に失敗しました。フォルダパスと権限を確認してください。",
  vaultRootLabel: "保管庫ルート",

  onboardingTitle: "5年日記ボードへようこそ",
  onboardingDesc: (folder) =>
    `フォルダ「${folder}」に5年日記がまだ見つかりませんでした。任意の日付をクリックしてすぐ書き始める（自動作成・Templater 不要）か、366日分のテンプレートを一括作成できます。`,
  onboardingInitBtn: "366日分を生成",
  onboardingSettingsBtn: "設定を開く",
  onboardingDismissTitle: "案内を閉じる",
};
