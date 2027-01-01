# Changelog

All notable changes to **Five-Year Folio** will be documented in this file.

[English](#english) · [简体中文](#简体中文)

---

## English

### [0.7.1] - 2027-01-01

#### Fixed
- **Settings compatibility check**: Adjusted version guards in Settings to stay compatible with older Obsidian releases and pass community plugin review.

### [0.7.0] - 2027-01-01

#### Changed
- **Dynamic default start year & folder**: First-time setup now defaults to the current year and matching folder name (e.g. `2027` and `Journal 27-31`), while keeping existing vaults and cross-year setups safely intact.
- **Start-year-first initialization**: Moved start year and year span to the top of Settings (with automatic folder name syncing before creation), and added an editable start year directly in the 366-day initialization dialog so weekday labels always match.

### [0.6.1] - 2026-12-30

#### Changed
- **Swipe-first image viewer**: Removed the prev/next arrow buttons that covered images on narrow screens; swipe (or drag, trackpad-swipe, ← → keys, bottom thumbnails) to switch images with finger-following motion and rubber-band edges instead of looping.
- **Smoother open, close & switch animations**: Images now zoom out from and back into the thumbnail you tapped, slide smoothly between photos, and can be dismissed on mobile by swiping down.

#### Fixed
- **Close button no longer overlaps the iOS status bar** in the image viewer.
- **Improved paste & drag-and-drop plugin compatibility**: Refined image paste and drop event handling in diary notes to better respect Obsidian plugin review guidelines and avoid conflicts with other editor plugins.

### [0.6.0] - 2026-12-30

#### Added
- **Native image support for 5-year cards**: Insert images into left-page year cards (Compact, Large Peek, Focus Mode, and raw daily notes) using Obsidian's native paste, drag-and-drop, mobile toolbar attachments, or iOS Markdown vector drawings—with no extra upload buttons cluttering the UI.
- **Clean edit tray, Polaroid previews & lightbox**: Attached images stay neatly in a 1:1 thumbnail tray below the text while editing (clicking opens a frosted-glass fullscreen lightbox and returns straight to editing on close), display as corner Polaroid stacks or a centered fan in preview, and appear as a minimalist placeholder icon in the Large Month Grid only on image-only entries.
- **Automatic image archival, renaming & safe cleanup**: Newly attached images (including iOS `.svg` drawings) are automatically archived to `<Diary Folder>/images/` and renamed to `YYYY-MM-DD-N.<ext>` with monotonic numbering; removing an image from the edit tray safely moves it to Obsidian's trash only when unused elsewhere in the vault.

#### Changed
- **Text-only Free Right Page**: Kept the Free Right Page dedicated to written reflection by blocking newly pasted, dragged, or inserted images with a subtle notice (while preserving any pre-existing historical images untouched).
- **Smoother two-stage Large Peek close**: Exiting Large Peek while editing now collapses the active card back to the 5-year preview first before returning to the calendar grid.
- **Cleaner Compact calendar footer**: Removed the redundant bottom-right 5-year color legend to keep the Compact view simpler.
- **Refinements & documentation**: Improved inline image layout, fullscreen preview compatibility, indexing/rendering performance, and updated the multilingual READMEs and screenshots.

### [0.5.3] - 2026-12-24

#### Changed
- **Smoother cold-start & Vault-switch animations**: Optimized startup indexing, background refresh handling, and first-open animation timing so opening editors and Peek dialogs feels immediately responsive right after launching Obsidian or switching vaults.

### [0.5.2] - 2026-12-23

#### Changed
- **Removed calendar heatmap shading**: Replaced 4-level word-count heatmap cell backgrounds and the heatmap legend tooltip with clean neutral calendar cells and uniform glowing neon year dots.
- **Cleaner selected calendar cell**: Removed theme-color background tinting from selected date cells, keeping only the clean border indicator.
- **Streamlined settings**: Removed the word-count heatmap threshold setting.

### [0.5.1] - 2026-12-16

#### Added
- **Open today's Focus Mode on startup**: Added an **Open today's focus page** option under **On Obsidian startup**—launches directly into today's open-book spread on desktop wide screens and automatically falls back to the normal board on mobile.

### [0.5.0] - 2026-12-16

#### Added
- **Symmetric expand & minimize between Large Peek and Focus Mode (Desktop)**: Expand directly from desktop Large Peek into open-book Focus Mode and minimize back to the exact state you left off—including returning directly to the Right Page if expanded from it—replacing the toolbar Focus button (the command palette toggle remains available).
- **Mobile keyboard-aware editing alignment**: Tapping any year card in mobile Compact view or Large Peek automatically scrolls the editor cleanly above the soft keyboard and Obsidian's mobile toolbar.
- **Card word-count toggle**: Added a **Show card word count** setting (on by default) to show or hide character counts on year cards.

#### Changed
- **Open-book Focus Mode**: Redesigned Focus Mode into a Hobonichi-style open-book spread without the calendar—the left page evenly displays all 5 years in clean neutral cards (click to edit, click blank space including the toolbar area to collapse, long previews fade cleanly), while the right page unfolds in 3D as a title-free blank reflection sheet. Finished with stacked page edges, a year-colored hardcover rim, a flat sewn center spine, and consistent single/spread page width while keeping `1Y | 5Y` switching.
- **Unified layout & clearer headers across views**: Aligned card sizing, proportions, and equal-height 5-year preview layouts across desktop Compact view, Large Peek, and Focus Mode. Distinguished the standalone Right Page toggle in Compact and Large Peek with a directional open/close icon without extra box highlighting, kept the open-book highlight for Focus Mode's dual-page spread, removed redundant desktop close buttons and bottom hint bars, and refreshed the right-page placeholder quote.
- **Smoother animations & responsiveness**: Refined card expand/collapse, 3D page-turn, and Peek-to-Focus transitions along with underlying rendering optimizations for snappier, stutter-free interactions.

#### Fixed
- **Focus Mode right-edge animation artifact**: Fixed a cover-border trailing ghost effect when opening or closing the right page in Focus Mode.
- **Windows card border rendering**: Fixed the missing right highlight border after the active-card border animation on Windows.
- **Mobile "Today" button alignment**: Matched the **Today** button's height and corners with adjacent toolbar controls on mobile.

### [0.4.0] - 2026-12-13

#### Added
- **Hobonichi-style Right-Hand Free Page**: Flip from the Compact panel or Large Peek header into a distraction-free blank reflection page stored natively below a `---` divider in the same daily Markdown note. Includes 3D page-turn animations (smoothly collapsing active edits before flipping), dynamic height matching with the left page, no word-count/status clutter, and automatic return to the left page when switching dates.
- **Toolbar week indicator (`Week N`)**: Displays the ISO-8601 week number following the selected date beside the **Today** button.
- **Custom per-year Morandi palette**: Expanded the color pool from 5 to 15 curated Morandi tones tuned for both light and dark themes. Assign a unique color to each year (2–10 years) in settings via a single-row year bar and 5×3 swatch grid—colors used by other years are automatically locked to prevent duplicates, with a one-click **Reset defaults** button and live sync across heatmaps, LED dots, cards, Peek, Focus mode, and toolbar tabs.

#### Changed
- **Large Peek 5-year accordion layout**: Replaced the top 5-year tab bar with an all-in-one 5-year accordion—showing the active editor alongside collapsed rendered previews for the other 4 years—with `↑` / `↓` boundary switching, balanced height for default 16px typography, and click-outside collapse to full preview mode.
- **Card expand/collapse & border light-up**: Added smooth height expand/collapse and left-to-right accent border wrap animations when entering/exiting editing; empty year cards now stay neutral and light up with their year color on edit or once written.
- **Unified editor mode in settings**: Moved Live Preview / Source switching into plugin settings (defaulting to Live Preview) and removed the inline `</>` toggles from view headers.
- **Polished Arc-Peek animation & unified GPU toggle**: Restored background depth scaling alongside a snappier spring fly-out/return animation in Large view, and consolidated backdrop blur, background zoom, and spring effects under the existing **Peek visual effects** toggle.
- **Proportioned circular today badge**: Refined today's date highlight into a consistent, balanced circle across single- and double-digit dates in Compact and Large views (keeping a pill shape for first-of-month labels in Large view).
- **Exclude today from missing-day reminders**: Missing-day counts now track only past days before today, so an unwritten current day no longer triggers a reminder.
- **Unified plugin icon (`book-open-text`)**: Updated the ribbon, tab, and settings icons to match the Community Directory listing.
- **Internal refinements**: Extended the Markdown parser and index for lossless `---` right-page read/write, added ISO week utilities and 10-year adaptive theme color slots, synced four-locale copy and declarative settings definitions, and expanded unit tests.

### [0.3.1] - 2026-12-10

#### Changed
- **Obsidian 1.13.0+ declarative settings search (`getSettingDefinitions`)**: Plugin settings are now indexed and searchable directly in Obsidian's global settings search on 1.13.0+, while keeping full compatibility with Obsidian 1.7.2–1.12.x.
- **Scoped diary folder indexing**: Indexing and folder auto-completion now traverse only the configured diary folder tree instead of enumerating all files across the entire vault, improving startup performance on large vaults and clearing the Vault Enumeration notice.

### [0.3.0] - 2026-12-09

#### Added
- **Independent Focus Writing Mode (`Zen`)**: Added a standalone toolbar toggle (and `Toggle focus writing mode` command) independent of Large and Compact layouts, hiding the calendar and other years to present a centered distraction-free editor with Live Preview / Source switching and auto-save. Supports continuous day browsing with `←` / `→` without stealing focus, `T` to jump to today, `Enter` to start editing, and `Esc` to exit.
- **Japanese (`日本語`) support & `README.ja.md`**: Added full Japanese localization (auto-detected or selectable in settings) with Hobonichi-style parenthesized weekday headings (`## 2026 (水)`) in both the 366-day initializer and on-demand daily notes.

#### Changed
- **Unified `1Y | 5Y` filter across Compact and Large views**: Removed the `Filled` filter from Compact view and unified both views to `1Y | 5Y`; in Compact `1Y` mode, the single focus-year card expands automatically to fill the writing pane.
- **Year-colored active toolbar tabs**: Top-right active toggles now follow the current year's Morandi palette with balanced contrast in both light and dark themes.
- **Clearer open-note icon**: Replaced `external-link` with `file-symlink` across all views so opening the source Markdown note is no longer mistaken for a share action.

#### Fixed
- **Mobile read-mode task checkbox alignment**: Fixed checkboxes appearing shifted upward relative to card text after exiting edit mode.
- **Windows horizontal scrollbar & duplicate tooltips**: Removed an unnecessary bottom horizontal scrollbar on Windows in Compact view, and cleaned up overlapping system tooltips on the heatmap legend, dots, buttons, and modals.
- **Internal refinements**: Synced multilingual copy, README links, legacy settings compatibility, and unit tests.

### [0.2.2] - 2026-12-06

#### Changed
- **Obsidian Community Directory compliance & automated release pipeline**:
  - Raised `minAppVersion` to `1.7.2` (required by async `workspace.revealLeaf`) and awaited `this.app.workspace.revealLeaf(leaf)` in `activateView`;
  - Replaced all `!important` overrides in embedded editor styles (`styles.css`) with higher-specificity selectors (zero CSS lint warnings);
  - Declared `@codemirror/state` and `@codemirror/view` in `devDependencies` (still bundled externally by esbuild);
  - Added GitHub Actions release workflow (`.github/workflows/release.yml`) with build provenance artifact attestations (`actions/attest-build-provenance`) for `main.js`, `manifest.json`, and `styles.css`.

### [0.2.1] - 2026-12-06

#### Changed
- **Obsidian Community Plugin pre-review compliance**:
  - Audited with `eslint-plugin-obsidianmd` (`recommendedWithLocalesEn`) with zero errors;
  - Replaced manual `h2`/`h3` settings headings and modal headings with native `Setting.setHeading()` and `Modal.setTitle()`, removed deprecated `.setDynamicTooltip()`, and bumped `minAppVersion` to `1.5.1`;
  - Removed plugin-name duplication from command IDs (`open-board`, `open-sidebar`, `open-today-note`, `cycle-layout`) and English command names, and standardized English UI strings to sentence case;
  - Adopted `activeDocument`, `.instanceOf(...)`, and `setCssProps(...)` with `.is-positioned` CSS class toggling for Obsidian popout window and theme compatibility.
- **README screenshots**: Added desktop (`Large Month Grid`, `Arc-Peek Editor`, `Compact Split`) and iOS mobile showcase screenshots across `README.md`, `README.zh-CN.md`, and `README.zh-TW.md`.

### [0.2.0] - 2026-12-05

#### Added
- **Embedded native CodeMirror 6 Live Preview editor**: Both Compact 5-year cards and the Large Arc-Peek modal now edit directly in Obsidian's native Live Preview editor; Large Peek cards also include a Source mode toggle (`code-2`) in the header.
- **Full keyboard navigation**: When not actively typing or inside a modal/overlay, navigate seamlessly with `←` / `→` (previous/next day across month boundaries), `↑` / `↓` (previous/next week), `Enter` (edit the focus year card in Compact view or open Arc-Peek in Large view), and `T` (jump to today).
- **Zero-prerequisite 366-day initializer & onboarding**: Added an empty-vault onboarding banner and a safe **Generate 366 days** modal in settings that creates missing daily blank notes (including Feb 29) without ever overwriting existing entries.
- **Locale-aware year headings**: Newly created daily notes automatically use the localized weekday (`## 2026 Wed`, `## 2026 周三`, or `## 2026 週三`) while leaving existing headings untouched.
- **Standalone year dropdown, toolbar settings shortcut & native hotkey entry**:
  - Added a standalone year selector to the left of `< Month >` in the toolbar;
  - Added a settings gear button at the far right of the toolbar;
  - Added an **Open Five-Year Folio hotkey** row under Startup & sync in settings (following Obsidian Community Plugin Guidelines with no hardcoded default hotkey): displays current bindings, recommends `⌘ ⇧ Y` (`Ctrl + Shift + Y`), and jumps straight to Obsidian's native Hotkeys panel filtered to Five-Year Folio.
- **Double-click / double-tap to return to today**: Double-clicking or double-tapping the toolbar month label or the 5-year card header's month-day title jumps immediately back to today.

#### Changed
- **Unified open-note icon across views**: Replaced the text button in Compact 5-year cards' header with the same `external-link` icon-only button used in Large Month Grid and Arc-Peek modal.
- **Unified click/tap outside to auto-save & exit**: Clicking outside an active editor card on desktop—or tapping outside on mobile (with a `< 10px` / `< 450ms` tap gesture guard and passthrough for `.mobile-toolbar` and suggestion popups)—auto-saves and exits editing cleanly. Removed the redundant mobile "Done" button and updated editor hints accordingly.
- **Hover / tap heatmap legend tooltip**: Replaced the persistent `Less ■■■■ More` swatches in the Compact footer with a floating tooltip anchored above the bottom-right year indicator legend on hover, focus, or mobile tap.
- **Updated documentation & tests**: Updated trilingual READMEs (`README.md`, `README.zh-CN.md`, `README.zh-TW.md`) and expanded unit tests covering i18n strings, prompts, and parser utilities.

#### Removed
- **Removed Month / Week / Day granularity switching**: Streamlined desktop, iPad, and mobile to two pure month-calendar views (Large Month Grid and Compact Month Grid + 5-Year Cards), removing toolbar granularity toggles, the `compactGranularity` setting, and unused Week/Day components and styles.

#### Fixed
- **Restored Live Preview placeholders & fixed iOS overflow**: Fixed native embedded editor extensions being dropped during `updateOptions()`, rendered the Kierkegaard quote + editing hint via a dedicated DOM placeholder overlay, decoupled placeholder typography from mobile input zoom rules (`0.82rem`), and clipped the overlay cleanly (`bottom: 0; overflow: hidden`) so it never bleeds into neighboring cards on iOS.
- **Fixed Markdown & third-party plugin hotkeys inside embedded editors**: Fixed `activeEditor` focus sync and declared `"source"` mode so built-in Markdown hotkeys (`⌘B`, etc.) and third-party plugin commands (such as PanGu) work reliably inside both Live Preview and Source mode.
- **Fixed blank space above text when editing on mobile**: Raised CSS specificity over Obsidian mobile `.markdown-source-view.mod-cm6` document margins (`--file-margins: 0px`), hid page-level header placeholders, and prevented double nested scrolling inside inline cards.
- **Fixed mobile right-edge overflow & heatmap tooltip clipping**: Prevented horizontal overflow on narrow screens and dynamically clamped the Compact footer heatmap tooltip within container and viewport bounds.

### [0.1.0] - 2026-12-02

- Initial MVP release of **Five-Year Folio**: responsive 3-tier layout (`Large Month Grid`, `Compact Split`, `Compact Stacked`), Morandi 5-year palette with 4-tier heat shading and LED dots, missing-day tracking, buttonless IME-safe auto-save with lossless `vault.process` write-back, and trilingual UI (`zh-CN`, `zh-TW`, `en`).

---

## 简体中文

### [0.7.1] - 2027-01-01

#### 修复（Fixed）
- **设置页版本兼容**：优化设置刷新的版本守卫写法，确保兼容旧版 Obsidian 并通过官方审核检查。

### [0.7.0] - 2027-01-01

#### 优化（Changed）
- **按当年自动生成默认起始年与文件夹**：首次使用时自动以当年作为起始年份并匹配对应根目录（如 2027 年默认 `Journal 27-31`），同时保障既有日记库与跨年使用不受影响。
- **先确认起始年份、再一键生成**：设置页将「起始年份」与「记录跨度」调整至最前，未建目录前修改可自动联动文件夹名；「初始化 366 天」弹窗也支持直接微调起始年份并实时预览目录与年份跨度，避免文件内周几出错。

### [0.6.1] - 2026-12-30

#### 优化（Changed）
- **图片预览改为滑动切换**：移除窄屏下会遮挡图片的左右切换按钮，改为跟手滑动切换（桌面端支持拖拽、触控板轻扫、← → 键与底部缩略图），首尾不再循环并带有橡皮筋阻力。
- **打开、关闭与切换动效打磨**：图片从所点缩略图处放大展开、关闭时缩回原位，切换时平滑滑动；移动端支持下滑关闭。

#### 修复（Fixed）
- **图片预览的关闭按钮不再压住 iOS 状态栏**。
- **提升图片粘贴与拖拽的插件兼容性**：规范日记编辑器中粘贴与拖拽图片时的事件处理逻辑，满足 Obsidian 官方审核建议并避免与其他编辑器插件产生冲突。

### [0.6.0] - 2026-12-30

#### 新增（Added）
- **左页 5 年卡片支持原生图片记录**：可在紧凑视图、大格弹窗、专注模式及原日记文件的年份区域中，直接通过 Obsidian 原生方式（桌面端粘贴/拖拽、移动端工具栏附件与 iOS Markdown 矢量绘图）添加图片，界面不增设多余插图按钮。
- **底部 1:1 编辑托盘、拍立得预览与灯箱大图**：编辑态图片自动排布在文字下方的 1:1 缩略图托盘中（点击开启毛玻璃全屏预览，关闭后直接回到编辑态；已有图片时末尾保留 `+` 格子）；预览态以角标拍立得叠片或纯图扇形呈现；大格月历仅在「无文字且有图片」的年份行显示极简占位图标。
- **图片自动归档、重命名与安全清理**：新上传的图片及 iOS 矢量绘图自动归档至 `<日记根目录>/images/` 并按日期单调递增重命名为 `YYYY-MM-DD-N.<原扩展名>`；在编辑托盘移除图片时，仅在未被仓库内其他位置引用时才安全移入回收站。

#### 优化（Changed）
- **自由右页回归纯文字**：`---` 分割线以下的自由右页阻止新增图片并给出轻提示，专注于文字回溯与自我对话（历史已有图片保持原样无损保留）。
- **大格弹窗两段式收起动效**：在大格弹窗编辑态下点击空白或快捷键关闭时，会先平滑收起回 5 年预览态，再回到月历主视图。
- **精简紧凑视图页脚**：移除紧凑月历右下角的五年圆点图例，界面更清爽克制。
- **体验打磨、性能优化与文档更新**：优化图文混排、外部大图预览关闭时的编辑态衔接与整体索引渲染性能，并同步更新多语言 README 与最新界面截图。

### [0.5.3] - 2026-12-24

#### 优化（Changed）
- **冷启动与切换 Vault 动效更流畅**：优化了启动加载、后台刷新及首次弹出动画的衔接，刚打开 Obsidian 或切换仓库后首次展开编辑框与大格弹窗更顺滑跟手。

### [0.5.2] - 2026-12-23

#### 优化（Changed）
- **移除日历热力图设计**：取消紧凑月历日期格子的 4 档字数热力底色与热力色阶浮窗，保留清爽统一的中性格子与明亮发光的年份霓虹小灯作为记录指示。
- **选中日期方块不再叠加主题色背景**：选中状态仅保留清晰边框，方块内部维持干净底色。
- **精简设置项**：移除不再需要的「字数热力档位阈值」设置。

### [0.5.1] - 2026-12-16

#### 新增（Added）
- **启动时自动打开今日专注页**：在「启动时自动动作」中新增「自动打开今日专注页」选项，桌面宽屏启动 Obsidian 时自动摊开今日左右双页，移动端同步该配置时自动降级为打开正常五年日记板。

### [0.5.0] - 2026-12-16

#### 新增（Added）
- **大格弹窗与专注模式双向展开收起（桌面端）**：移除顶栏「专注」按钮，改为从桌面端大格弹窗右上角一键展开进入专注模式，并可通过专注页右上角的缩小按钮平滑返回原状态（从右页展开时也会直接回到右页）；命令面板中的专注模式切换命令继续保留。
- **移动端编辑框自动避让软键盘**：在手机端紧凑视图与大格弹窗中点击任意年份编辑时，自动将编辑框平滑滚动至软键盘与 Obsidian 工具栏上方，避免遮挡输入。
- **卡片字数显示开关**：设置中新增「显示卡片字数」开关（默认开启），可按需显示或隐藏年卡右上角的字数统计。

#### 优化（Changed）
- **专注模式焕新为对折手账**：隐藏日历，左页以简洁细框均分呈现 5 年记录（保留空年份占位提示，点击编辑、点击含顶栏在内的空白处一键收起、长文自动淡出），右页为无标题空白自由页并以 3D 翻页平滑展开，单双页切换时左页宽度保持一致；加入纸页厚度、年份色封面边与线装中缝等拟物细节，保留「今年 | 五年」切换。
- **统一各视图卡片比例与顶栏图标**：对齐桌面端紧凑视图、大格弹窗与专注模式左页的卡片尺寸及 5 年均分预览排版；紧凑视图与大格弹窗的单独右页入口改为带方向切换的展开/收起图标并去除多余高亮底框，专注模式保留书本图标与选中高亮；移除桌面端大格弹窗多余关闭按钮及底部提示栏，并更新自由右页占位语。
- **交互动效与流畅度优化**：整体打磨卡片展开收起、对折翻页与视图切换过渡动画，并同步优化底层渲染表现，操作更跟手流畅。

#### 修复（Fixed）
- **修复专注模式右页翻页拖影**：修复专注视图下展开或收起右页时，右侧封面边框出现拖影的问题。
- **修复 Windows 端卡片高亮边线缺失**：修复编辑态动画结束后卡片右侧主题色边线不显示的问题。
- **修复移动端「今天」按钮对齐**：统一手机端工具栏「今天」按钮与其他按钮的高度和圆角。

### [0.4.0] - 2026-12-13

#### 新增（Added）
- **Hobonichi 风格自由右页**：在紧凑视图与大格 Peek 弹窗右上角新增翻页入口，可翻至同一篇每日 Markdown 笔记 `---` 分割线下的空白自由页，随时记下回溯感想。配备 3D 翻页动效（编辑状态下自动先收起回预览态再翻页）、自动匹配左页高度、隐藏字数与保存状态以减少视觉干扰，切换日期时自动回到左页。
- **工具栏周数显示（`Week N`）**：在「今天」按钮右侧新增跟随当前选中日期的 ISO 周数标识。
- **自定义年份莫兰迪配色**：在原有 5 色基础上新增 10 款同色系莫兰迪色（共 15 色，兼顾亮/暗双模式对比度）。支持在设置中通过单排年份栏与 5×3 色板为每一年（2–10 年）单独配色，已被其他年份占用的颜色会自动锁定防止重复，支持一键恢复默认，并实时同步到日历热力色、霓虹圆点、卡片、弹窗、专注模式与工具栏选中态。

#### 优化（Changed）
- **大格 Peek 弹窗升级为五年手风琴视图**：移除顶部 5 年 Tab，改为同屏呈现全部 5 年卡片（当前年份展开编辑，其余 4 年折叠预览）；支持 `↑` / `↓` 跨年份快速切换、点击边缘或页眉页脚一键全收缩预览，并优化垂直间距以适配默认 16px 字号免滚动展示。
- **卡片展开收起动效与空卡片点亮**：为编辑态切换新增平滑高度展开/收起及自左向右的主题色细边框包裹动效；未写内容的空卡片保持中性默认边框，点击编辑或写入内容时才点亮年份主题色。
- **编辑模式收敛至插件设置**：将实时预览 / 源码模式切换统一移入设置项（默认实时预览），移除各视图右上角的 `</>` 按钮，界面更清爽。
- **大格视图 Arc-Peek 动效打磨与统一视效开关**：恢复并优化打开编辑卡片时的背景景深缩放，调优弹出与收起的弹簧曲线使其更灵动；背景毛玻璃虚化、景深缩放与弹簧动效统一归入「弹窗视效与背景缩放」开关，便于低算力或关闭硬件加速设备一键关闭。
- **「今天」日期底色固定正圆与比例微调**：统一紧凑视图与大格视图下今天数字的圆形底色并优化字号圆圈比例，避免个位数与两位数形状变化（大格视图每月 1 日长标签自动保留胶囊形）。
- **「待补天数」不再统计今天**：仅统计今天之前的未写日期，当天尚未记录时不显示待补提醒。
- **统一插件图标**：将侧边栏、视图标签页与设置页图标统一更新为 `book-open-text`，与社区插件市场图标保持一致。
- **其他细节**：扩展 Markdown 解析与索引层以无损读写 `---` 右页，补充 ISO 周数工具、10 年自适应主题色变量、四语言文案、声明式设置同步及单元测试。

### [0.3.1] - 2026-12-10

#### 优化（Changed）
- **适配 Obsidian 1.13.0+ 声明式设置与全局搜索（`getSettingDefinitions`）**：本插件的所有设置项现可在 Obsidian 1.13.0+ 设置弹窗顶部搜索框中直接搜索直达，同时兼容旧版本（1.7.2–1.12.x）平滑回退，并清零社区审核源码检查全部 Warning。
- **收窄仓库扫描范围，避免全库枚举**：索引构建与文件夹补全改为仅遍历配置的日记目录或从根目录按文件夹层级读取，不再调用全库文件枚举接口，提升大库启动效率并消除权限提示。

### [0.3.0] - 2026-12-09

#### 新增（Added）
- **独立「专注」写作模式**：右上角新增独立切换按钮（及「切换专注写作模式」命令），不受大格 / 紧凑布局影响，隐藏月历与其他年份，呈现居中纯净编辑卡片（支持实时预览 / 源码切换与自动保存）；支持用 `←` / `→` 连续浏览相邻日期而不误触输入，按 `T` 回到今天、`Enter` 进入编辑、`Esc` 退出。
- **完整日语（日本語）支持与 `README.ja.md`**：新增日语界面文案与自动语言识别，并在「一键生成 366 天」及按需新建笔记时自动映射为贴近 Hobonichi 实体 5 年手账的括号星期标题（如 `## 2026 (水)`）。

#### 优化（Changed）
- **双视图统一为 `今年 | 五年`（英文 `1Y | 5Y`）**：精简移除紧凑视图的「已写」过滤档位，大格与紧凑视图统一为两档切换；紧凑视图切至「今年」时，右侧单卡自动铺展以提供更充裕的写作空间。
- **右上角选中态联动当年主题色**：顶部切换栏与专注按钮的激活色同步跟随当前年份的莫兰迪色系，并兼顾亮/暗色主题下的清晰对比度。
- **更换「打开原笔记」图标**：全插件统一由 `external-link` 更换为 `file-symlink`，避免被误认为「分享」按钮。

#### 修复（Fixed）
- **修复移动端阅读态待办圆圈偏上**：退出编辑后卡片内的待办复选框现与正文垂直居中对齐。
- **修复 Windows 端多余底部滚动条与重复悬浮提示**：消除 Windows 紧凑月历底部的多余横向滚动条，并清理右下角图例及多处按钮/圆点上的双重系统提示浮窗。
- **其他细节**：同步更新多语言文案与文档、旧配置兼容及单元测试。

### [0.2.2] - 2026-12-06

#### 优化（Changed）
- **Obsidian 官方社区目录合规修复与自动化签名发布**：
  - 将 `minAppVersion` 提升至 `1.7.2`（适配异步 `workspace.revealLeaf` API），并在 `activateView` 中改为 `await this.app.workspace.revealLeaf(leaf)`；
  - 移除嵌入式编辑器样式（`styles.css`）中的全部 15 处 `!important`，改用更高权重选择器覆盖，CSS 检查 0 Warning；
  - 在 `package.json` 的 `devDependencies` 中显式声明 `@codemirror/state` 与 `@codemirror/view`（仍由 esbuild 保持 external，不增加产物体积）；
  - 新增 GitHub Actions 自动发布流水线（`.github/workflows/release.yml`），为 `main.js`、`manifest.json` 和 `styles.css` 生成构建溯源签名（`actions/attest-build-provenance`）。

### [0.2.1] - 2026-12-06

#### 优化（Changed）
- **Obsidian 官方插件市场上架预审合规整改**：
  - 接入 `eslint-plugin-obsidianmd`（`recommendedWithLocalesEn`）全量规则扫描实现 **0 Error**；
  - 将设置页手写 `h2`/`h3` 与弹窗标题统一替换为原生 `Setting.setHeading()` 与 `Modal.setTitle()`，移除已废弃的 `.setDynamicTooltip()`，并将 `minAppVersion` 提升至 `1.5.1`；
  - 精简命令 ID（`open-board` / `open-sidebar` / `open-today-note` / `cycle-layout`）与英文命令名中的插件名重复，并将英文界面文案统一规范为 Sentence case；
  - 全面采用 `activeDocument`、`.instanceOf(...)` 与 `setCssProps(...)` 配合样式类切换，完善多窗口弹出与主题兼容性。
- **完善三语 README 界面预览**：在 `README.md`、`README.zh-CN.md`、`README.zh-TW.md` 中新增桌面端（大格子月历、Arc-Peek 编辑弹窗、紧凑分栏）与 iOS 手机端实景截图。

### [0.2.0] - 2026-12-05

#### 新增（Added）
- **原生嵌入式 Markdown 实时预览编辑器**：紧凑视图 5 年卡片与大格视图 Arc-Peek 编辑弹窗全面接入 Obsidian 原生 CodeMirror 6 编辑器，默认启用**实时预览**；大格 Peek 弹窗右上角支持一键切换**源码模式**。
- **全键盘导航与快捷操作**：在非文本输入、无弹窗状态下，桌面端支持 `←` / `→` 跨日切换（自动跨月并联动右侧卡片）、`↑` / `↓` 跨周切换、`Enter` 直接进入焦点年份编辑（大格打开 Peek）、`T` 键一键回到今天。
- **零前置依赖上手与 366 天安全初始化**：新增空仓库首次引导横幅与设置页「一键生成全年 366 天空白日记」弹窗（含闰日），仅补建缺失日期，绝不覆盖已有内容。
- **新建日记星期标题跟随界面语言**：按当前界面语言自动生成 `## 2026 Wed` / `## 2026 周三` / `## 2026 週三` 标题，既有文件标题保持无损保留。
- **独立年份下拉、工具栏设置直达与原生快捷键入口**：
  - 工具栏月份切换器左侧新增独立年份下拉菜单；
  - 工具栏最右侧新增齿轮图标按钮直达插件设置页；
  - 设置页「启动与联动」中新增**打开五年日记板快捷键**入口（遵循 Obsidian 社区规范不硬编码默认热键）：展示当前绑定、提示推荐组合键 `⌘ ⇧ Y`（Windows/Linux 为 `Ctrl + Shift + Y`），并一键跳转原生快捷键面板自动过滤本插件命令。
- **双击快速回到今天**：双击（移动端双触）工具栏月份标题或 5 年卡片顶部「月日」标题，快速定位并聚焦回到今天。

#### 优化（Changed）
- **全视图统一「打开笔记」图标**：将紧凑视图右侧卡片头部的文字按钮统一为与大格视图、Peek 弹窗一致的 `external-link` 纯图标按钮。
- **全端统一「点击编辑区外自动保存并退出」**：桌面端点击卡片外、移动端轻点卡片外（通过 `< 10px` / `< 450ms` Tap 手势防滑屏误触，同时放行移动端键盘工具栏与补全浮层）即可无感保存并退出编辑；同步移除移动端卡片右上角冗余的「完成」按钮。
- **紧凑月历字数热力图例改为气泡提示**：隐藏页脚常驻色块条，改为鼠标悬停、键盘聚焦或移动端轻触右下角年份圆点图例时，在上方弹出对应年份的字数深浅说明与分档阈值卡片。
- **文档与测试同步**：更新简/繁/英三语 README 说明，补充多语言文案、编辑器提示语及核心工具函数单元测试。

#### 精简（Removed）
- **全局移除「月 / 周 / 天」粒度切换**：桌面端、iPad 与移动端统一保留「大格月历」与「紧凑看板」两套纯净月历视图，移除工具栏粒度切换按钮、设置项 `compactGranularity` 及对应冗余组件与样式。

#### 修复（Fixed）
- **修复实时预览占位提示丢失与 iOS 溢出边框问题**：修复原生嵌入编辑器在 `updateOptions()` 时扩展丢失的缺陷，改为轻量 DOM 占位层渲染克尔凯郭尔名言与操作提示；在样式上把占位层与移动端防放大规则解耦并增加边界裁剪，避免 iOS 端提示语溢出到下一张卡片。
- **修复编辑框内 Markdown 及第三方插件快捷键失效问题**：完善嵌入编辑器 `activeEditor` 焦点同步及 `"source"` 编辑模式声明，恢复 `⌘B` 等内置 Markdown 快捷键及 PanGu 等第三方编辑器插件热键。
- **修复移动端编辑态顶部大块留白问题**：提高嵌入式 `.markdown-source-view.mod-cm6` 样式优先级，清零移动端默认整页文档边距（`--file-margins`）、隐藏页级标题占位并取消内联编辑嵌套滚动。
- **修复移动端右边界溢出与热力气泡裁剪问题**：消除窄屏横向溢出，并为紧凑月历页脚热力提示气泡增加基于容器与视口左右边界的动态位置钳制。

### [0.1.0] - 2026-12-02

- **Five-Year Folio** 首个 MVP 版本发布：支持响应式三档看板（大格月历 / 紧凑分栏 / 紧凑堆叠）、莫兰迪五年专属配色与四级热力深浅点阵、待补写日期倒序追踪、`500ms` IME 安全防抖无损写回，以及简/繁/英三语界面。
