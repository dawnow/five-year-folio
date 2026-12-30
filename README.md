**English** · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md)

# Five-Year Folio

> *"netop ender med, at Livet i Timeligheden aldrig ret bliver forstaaeligt, netop fordi jeg intet Øieblik kan faae fuldelig Ro til at indtage Stillingen: baglænds."* — Søren Kierkegaard

**Five-Year Folio** is an Obsidian plugin designed for **Hobonichi-style 5-year diaries** — where each calendar date (`MM-DD`) lives in a single Markdown file containing sections for five consecutive years, plus an optional free reflection page below a `---` divider.

Compare the same day across five years at a glance, unfold into a calm open-book Focus spread, spot missing days in your current year, and write effortlessly on desktop, iPad, and mobile.

---

## Screenshots

### Large Month Grid (Desktop)
Monthly overview with inline previews across years, glowing neon year dots, `Week N` indicator, `1Y | 5Y` toggle, and yearly/monthly progress stats.

![Large Month Grid](./assets/desktop-large.png)

### Open-Book Focus Mode (Desktop)
Hobonichi-style dual-page spread without the calendar — five clean neutral cards on the left page and a blank free reflection page on the right, finished with stacked page edges, a year-colored hardcover rim, and a flat sewn center spine.

![Open-Book Focus Mode](./assets/desktop-focus.png)

### Arc-Peek Modal & Free Right Page (Desktop)
Click any cell in the Large Month Grid to open a spring-animated Arc-Peek modal over a frosted backdrop, flip smoothly to the distraction-free right page, or expand straight into Focus Mode.

![Arc-Peek Modal and Free Right Page](./assets/desktop-peek-right-page.jpg)

### Compact Split Board (Desktop)
Clean neutral month calendar with glowing neon year dots paired side-by-side with equal-height 5-year cards and a directional right-page toggle.

![Compact Split Board](./assets/desktop-compact.png)

### Mobile View (iOS — Cards Stacked Above Calendar)
On phones, the 5-year cards sit above the toolbar and compact month grid, with automatic scrolling that keeps the active editor cleanly above the soft keyboard and Obsidian's mobile toolbar.

<p align="center">
  <img src="./assets/mobile-ios.jpg" alt="Mobile Stacked View on iOS" width="320" />
</p>

---

## Features

- **3-Tier Responsive Board**
  - **Large Month Grid** *(Desktop & iPad)*: Each cell displays inline previews across years with `1Y | 5Y` filtering. Click any date to open a spring-animated **Arc-Peek** 5-year accordion modal — editing the selected year alongside collapsed rendered previews of the other four.
  - **Compact Split** *(Medium panes & sidebars)*: Clean neutral month calendar paired side-by-side with equal-height 5-year cards that expand smoothly on click.
  - **Compact Stacked** *(Mobile & narrow panes)*: On phones, **5-year cards sit on top**, followed by the toolbar and compact calendar below, automatically scrolling the active editor above the soft keyboard and Obsidian's mobile toolbar.
- **Open-Book Focus Mode**
  - Expand directly from desktop Large Peek into a calendar-free Hobonichi-style spread and minimize back to the exact state you left off (including returning to the Right Page if expanded from it).
  - Left page displays all 5 years in clean neutral cards (click to edit, click blank space including the toolbar area to collapse, long previews fade smoothly). Right page unfolds in 3D as a title-free blank reflection sheet while keeping single- and dual-page left widths identical.
  - Crafted with stacked page edges, a year-colored hardcover rim, and a flat sewn center spine, plus `1Y | 5Y` switching and an optional **Open today's focus page** startup mode (automatically falling back to the normal board on mobile).
- **Hobonichi-Style Free Right Page**
  - Flip from Compact view or Large Peek into a distraction-free, **text-only** blank reflection page stored natively below a `---` divider in the same daily Markdown note.
  - Directional open/close toggle icon (`panel-right-open` / `panel-right-close`) without extra box highlighting, smooth 3D page-turn animations (collapsing active edits first), zero word-count or status clutter, and automatic return to the left page when switching dates.
- **Native Image Support & Auto-Archival**
  - Attach images natively on left-page 5-year cards (Compact, Large Peek, and Focus Mode) with a bottom 1:1 edit tray, Polaroid preview stacks, and frosted-glass Lightbox.
  - Images are automatically archived and renamed under `<Diary Folder>/images/YYYY-MM-DD-N.<ext>`, while keeping headers button-free and the Free Right Page strictly text-only. See [Image Support & Boundaries](#image-support--boundaries).
- **Custom 15-Color Morandi Palette & Glowing Neon LED Dots**
  - Calendar cells stay clean and neutral with uniform glowing neon year dots (no distracting heatmap cell shading).
  - Expanded 15-tone Morandi palette tuned for both light and dark themes: assign a unique color per year (`2`–`10` years) via a single-row year bar and 5×3 swatch grid in settings — colors in use are locked to prevent duplicates, with one-click **Reset defaults**.
- **Missing-Day Tracking & Week Indicator**
  - Unwritten past days before today in the focus year are subtly marked (today itself is excluded), with a clickable **`N missing`** pill cycling newest-first.
  - Displays the ISO-8601 **`Week N`** indicator beside **Today**, following the currently selected date.
- **Embedded Native Live Preview & Lossless Editing**
  - Native Obsidian CodeMirror 6 editing across Compact cards, Large Peek, Focus Mode, and the Free Right Page — **Live Preview / Source** mode is unified in plugin settings (defaulting to Live Preview).
  - Supports native Markdown hotkeys (`⌘B`, etc.) and third-party editor shortcuts (such as PanGu).
  - Click/tap outside to auto-save (`500ms` IME-safe debounce) and exit editing, use `↑` / `↓` to move across years at boundaries, or press `⌘↵` / `Esc`.
  - Atomic `vault.process` updates preserve existing headings, CRLF/LF line endings, clean blank-line spacing, and the `---` right-page divider.
- **Keyboard Navigation & Quick Actions**
  - Use `←` / `→` to step across days, `↑` / `↓` to jump across weeks (or switch years inside Peek/Focus), `Enter` to edit/open Peek, `T` to jump to today, and `Esc` to collapse/exit.
  - Includes a standalone year dropdown, double-click/tap month or date heading to return to today, unified `file-symlink` open-note icon, optional status bar shortcut, settings gear, and an Obsidian-native **Hotkey** entry in settings (recommended: `⌘ ⇧ Y` / `Ctrl + Shift + Y`).
- **Zero Prerequisites & 4-Language UI**
  - **Create on Demand** or run the safe **Generate 366 days** initializer (never overwrites existing notes).
  - Locale-aware year headings for new files (`## 2026 Wed`, `## 2026 周三`, `## 2026 週三`, or `## 2026 (水)`).
  - Supports **English**, **简体中文**, **繁體中文**, and **日本語**, plus full Obsidian 1.13.0+ global settings search.

---

## Image Support & Boundaries

Five-Year Folio stays **writing-first**: image attachments are supported quietly on daily year records without cluttering the interface.

- **Supported Scope & Presentation**
  - Supported on **left-page 5-year cards** across Compact view, Large Peek, and Focus Mode, as well as year sections in raw Markdown diary notes.
  - **Edit mode**: Images appear in a 1:1 thumbnail tray beneath the text. Click any thumbnail to open the frosted-glass Lightbox without leaving edit mode; a dashed `+` tile appears at the end of the tray only when the card already contains at least one image.
  - **Preview mode**: Text-and-image entries display a corner Polaroid stack; image-only entries display a centered fan strip. In the **Large Month Grid**, a minimalist image icon appears solely as a placeholder when a year has images and zero text characters.
- **Functional Boundaries**
  - **No dedicated upload buttons**: Header toolbars omit explicit "Add image" buttons to keep the writing canvas distraction-free.
  - **Text-only Free Right Page**: The Free Right Page (below the `---` divider) is reserved for reflection in words. Pasting, dragging, or inserting new images there is blocked with a subtle notice (including newly added mobile toolbar images/drawings). Pre-existing historical images already present in raw Markdown are never modified or deleted.
- **Upload Methods (Native to Obsidian)**
  - **Desktop**: Paste directly from the clipboard (`⌘V` / `Ctrl+V`) or drag and drop image files into any year card or raw `.md` year section.
  - **Mobile (iOS / Android)**: Use Obsidian's built-in mobile toolbar attachment button to insert photos or native iOS Markdown vector drawings (`.svg`).
- **Archival, Naming & Safe Cleanup**
  - **Unified storage**: Newly attached images (including `.svg` drawings) are automatically archived into `<Diary Folder>/images/` (default: `Journal 26-30/images/`).
  - **Automatic renaming**: Files are renamed to `YYYY-MM-DD-N.<ext>` using the entry's date while preserving the original file extension. Sequence numbers increment monotonically (`max + 1`) per date so deleting earlier images never causes filename collisions or chronological disorder.
  - **Safe deletion**: Removing an image from the edit tray moves the file to Obsidian's trash **only** if it resides inside `<Diary Folder>/images/` and is not referenced by any other year section, right page, or note in the vault.

---

## Recommended Diary Structure

Default settings match folders and files organized by month and day:

```text
Journal 26-30/
├── images/
│   └── 2026-01-01-1.jpg
├── 01/
│   ├── 01月01日.md
│   └── ...
├── 02/
│   ├── ...
│   └── 02月29日.md
...
└── 12/
    └── 12月31日.md
```

Each daily Markdown file stores one section per year, with an optional free right page separated by `---`:

```markdown
## 2026 Wed

Quiet rain in the afternoon; finished two chapters of a book.

## 2027 Thu

## 2028 Sat

---

Reflections looking back on this day across the years…
```

> Any custom `folderPath`, `filePattern` (using `MM`, `M`, `DD`, `D`, such as `MM-DD` or `MM/DD`), `startYear`, `yearSpan` (`2`–`10`), and `headingLevel` (`H1`–`H3`) can be configured in settings.

---

## Installation

### From GitHub Releases (Manual)

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/dawnow/five-year-folio/releases).
2. Create `<YourVault>/.obsidian/plugins/five-year-folio/` and copy the three files into it.
3. Open **Settings → Community plugins** in Obsidian, reload plugins, and enable **Five-Year Folio**.

### Via BRAT (Beta)

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Add beta plugin: `https://github.com/dawnow/five-year-folio`.

### Build from Source

```bash
git clone https://github.com/dawnow/five-year-folio.git
cd five-year-folio
npm install
npm test
npm run build
```

To deploy directly to your local vault during development, create a `.env.local` file (gitignored):

```bash
OBSIDIAN_VAULT_PLUGINS_DIR=/path/to/YourVault/.obsidian/plugins
npm run deploy
```

---

## Settings Overview

| Setting | Description | Default |
| --- | --- | --- |
| Five-year diary folder | Root folder containing daily Markdown files | `Journal 26-30` |
| File path pattern | Relative path template without `.md` (`MM`, `M`, `DD`, `D`) | `MM/MM月DD日` |
| Start year & span | Starting year and consecutive years per file (`2`–`10`) | `2026`, `5` years |
| Year heading level | Markdown heading level for each year section | `H2 (##)` |
| Interface language | Auto-follow Obsidian, `简体中文`, `繁體中文`, `English`, or `日本語` | `auto` |
| Default layout mode | Auto / Compact / Large | `auto` |
| Editor mode | Live Preview / Source mode across embedded editors | `Live Preview` |
| Year colors | Assign unique hues per year from a 15-color Morandi palette | Default 5 colors |
| Peek visual effects | Toggle backdrop blur, background zoom, and spring motion for Peek | `true` |
| Show card word count | Show or hide character counts on year card headers | `true` |
| Follow active diary note | Jump the board to the currently open daily note | `true` |
| On Obsidian startup | Do nothing / Open board / Open today's focus page (board on mobile) / Open today's note | Do nothing |
| Status bar shortcut | Show a board shortcut in the bottom-right status bar | `true` |
| Open board hotkey | Jump to Obsidian's native Hotkeys panel (recommended: `⌘ ⇧ Y` / `Ctrl + Shift + Y`) | Unset |

---

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for detailed release notes across versions.

---

## License

[MIT](./LICENSE) © 2026 Dawn
