**English** · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md)

# Five-Year Folio

> *"…for life in time never becomes properly understandable, precisely because I can never at any instant find complete repose to adopt the posture: backwards."* — Søren Kierkegaard

**Five-Year Folio** is an Obsidian plugin designed for **Hobonichi-style 5-year diaries** — where each calendar date (`MM-DD`) lives in a single Markdown file containing sections for five consecutive years.

Compare the same day across five years at a glance, spot missing days in your current year, and jot down memories directly from a responsive board on desktop, iPad, and mobile.

---

## Features

- **3-Tier Responsive Board**
  - **Large Month Grid** *(Desktop & iPad)*: Every calendar cell shows inline previews across years, with a **Focus** toggle (filled years + current focus year) and **All 5Y** toggle. Click any cell to open a physics-sampled **Arc-Peek** modal editor.
  - **Compact Split** *(Medium panes & sidebars)*: Month/Week/Day views paired side-by-side with a scrollable 5-year card editor.
  - **Compact Stacked** *(Mobile & narrow panes)*: On phones, **5-year cards sit on top**, followed by an inline toolbar and the compact calendar below for effortless thumb editing and date browsing.
- **Muted Morandi 5-Year Palette & Neon LED Dots**
  - Distinct Morandi hue per year (`2026`–`2030` by default), paired with 4-tier word-count heatmap shading and glowing LED dots indicating entry depth for each year.
- **Missing-Day Tracking**
  - Past & today empty dates in the current focus year are marked with subtle terracotta cues, plus a clickable **`N missing`** pill that cycles through unwritten days newest-first.
- **Lossless Markdown Editing**
  - Buttonless, IME-safe auto-save (`500ms` debounce, `⌘↵` / `Esc` to finish).
  - Atomic `vault.process` updates preserve existing headings (e.g. `## 2026 Wed` or `## 2026 周三`), CRLF/LF line endings, and clean single-blank-line spacing.
- **Trilingual UI**
  - Supports **English**, **简体中文**, and **繁體中文** — automatically following Obsidian's language setting, or manually selectable in plugin settings.
- **Optional Backdrop Blur Toggle**
  - Toggle **Peek backdrop blur** in settings to switch between glassmorphism blur and a lightweight zero-blur dark scrim on older hardware or when hardware acceleration is disabled.

---

## Recommended Diary Structure

Default settings match folders and files organized by month and day:

```text
Journal 26-30/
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

Each daily Markdown file stores one section per year:

```markdown
## 2026 Wed

Quiet rain in the afternoon; finished two chapters of a book.

## 2027 Thu

## 2028 Sat
```

> Any custom `folderPath`, `filePattern` (using `MM`, `M`, `DD`, `D`, such as `MM-DD` or `YYYY`-independent `MM/DD`), `startYear`, `yearSpan` (`2`–`10`), and `headingLevel` (`H1`–`H3`) can be configured in settings.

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
| Start year & span | Starting year and consecutive years per file | `2026`, `5` years |
| Year heading level | Markdown heading level for each year section | `H2 (##)` |
| Interface language | Auto-follow Obsidian, `简体中文`, `繁體中文`, or `English` | `auto` |
| Default layout / granularity | Auto / Compact / Large; Month / Week / Day | `auto`, `month` |
| Word-count heatmap thresholds | Three ascending cutoffs for L1–L4 shading intensity | `40, 120, 260` |
| Peek backdrop blur | Toggle glassmorphism blur behind the Large-grid Peek card | `true` |
| Follow active diary note | Jump the board to the currently open daily note | `true` |

---

## License

[MIT](./LICENSE) © 2026 Dawn
