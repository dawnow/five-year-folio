[English](./README.md) · [简体中文](./README.zh-CN.md) · **繁體中文** · [日本語](./README.ja.md)

# 五年日記板 (Five-Year Folio)

> *"netop ender med, at Livet i Timeligheden aldrig ret bliver forstaaeligt, netop fordi jeg intet Øieblik kan faae fuldelig Ro til at indtage Stillingen: baglænds."* —— 齊克果（Søren Kierkegaard）

**五年日記板（Five-Year Folio）** 是一款專為 **Hobonichi 風格五年日記** 打造的 Obsidian 外掛：同一日期（`MM-DD`）的五年記錄儲存在同一個 Markdown 檔案中，讓你在日曆看板上直覺對照五年同日、追蹤待補寫日期，並在桌面端、iPad 與手機端隨時書寫回顧。

---

## 介面預覽

### 桌面端：大格子月曆（行內摘要對照）
![大格子月曆](./assets/desktop-large.png)

### 桌面端：Arc-Peek 浮層編輯（即時預覽 / 原始碼切換）
![Arc-Peek 編輯浮層](./assets/desktop-peek.png)

### 桌面端：緊湊分欄（左側月曆 + 右側 5 年卡片即時預覽）
![緊湊分欄看板](./assets/desktop-compact.png)

### 手機端（iOS）：卡片置頂 + 單手月曆
<p align="center">
  <img src="./assets/mobile-ios.jpg" alt="iOS 手機端緊湊堆疊檢視" width="320" />
</p>

---

## 核心特色

- **三檔自適應響應式版面**
  - **大格子月曆** *(桌面端 & iPad)*：每個日期格直接預覽各年摘要，支援 **聚焦**（已寫年份 + 當年）與 **全 5 年** 切換；點擊格子觸發物理彈簧曲線的 **Arc-Peek** 置中編輯卡片。
  - **緊湊分欄** *(中等寬度視窗 / 側邊欄)*：左側為緊湊月曆，右側並行展示 5 年卡片即時編輯區；懸停或輕觸右下角年份圖例可彈出當年的字數熱力分檔提示。
  - **緊湊堆疊** *(手機端 & 窄螢幕)*：手機端固定採用「5 年編輯卡片置頂 → 可跟隨捲動工具列 → 緊湊月曆在下」，單手切換日期與補寫更順手。
- **低飽和莫蘭迪 5 年配色與霓虹指示燈**
  - 五個連續年份各配專屬莫蘭迪色系（預設 `2026`–`2030`），依字數分檔呈現 4 級熱力深淺與右上角發光狀態圓點。
- **待補寫日期追蹤**
  - 當年今日及之前尚未書寫的日期以溫和赤陶色標註，頁尾提供可點擊的 **`待補 N 天`** 膠囊按鈕，依時間倒序一鍵定位補寫。
- **原生即時預覽編輯與無損寫回**
  - 緊湊檢視 5 年卡片與大格檢視 Arc-Peek 彈窗全面接入 Obsidian 原生 CodeMirror 6 **即時預覽**，Peek 彈窗右上角支援切換 **原始碼模式**。
  - 原生支援 `⌘B` 等內建 Markdown 快速鍵及 PanGu 等第三方編輯器外掛熱鍵。
  - 桌面端與行動端統一支援 **點擊/輕觸編輯區外自動儲存並退出**（`500ms` 輸入法安全防抖，行動端透過輕觸手勢防滑動誤觸並放行鍵盤工具列），亦可按 `⌘↵` 或 `Esc` 結束。
  - 透過 `vault.process` 原子寫回，完整保留原有標題文字（如 `## 2026 週三`）、CRLF/LF 換行符與「標題及內文前後各一空行」的整潔排版。
- **全鍵盤流與快捷直達**
  - 非輸入態支援 `←` / `→` 跨日、`↑` / `↓` 跨週、`Enter` 進入焦點年份編輯（或大格開啟 Peek）、`T` 鍵一鍵回今天。
  - 提供工具列獨立年份下拉選單、齒輪設定按鈕、雙擊「月日」或月份標題回今天、全檢視統一的「開啟筆記」圖示，並在設定頁提供直達 Obsidian 原生快速鍵面板的綁定入口（推薦 `⌘ ⇧ Y` / `Ctrl + Shift + Y`）。
- **零前置依賴（無需 Templater）**
  - **按需自動建立**：新用戶無需提前準備 366 個檔案，點擊任意日期開始書寫即可自動建立資料夾、檔案與年份標題。
  - **一鍵生成全年 366 天**：設定中（以及空 Vault 首次上手引導條內）提供安全的「一鍵生成 366 天」按鈕，僅補建缺失日期，絕不覆蓋既有日記。
  - **新建標題星期跟隨語言**：新建日記的年份標題自動適配目前介面語言（簡中 `## 2026 周三` / 繁中 `## 2026 週三` / 英文 `## 2026 Wed` / 日語 `## 2026 (水)`），同時無損保留既有檔案標題。
- **簡 / 繁 / 英 / 日四語介面**
  - 預設自動跟隨 Obsidian 介面語言，亦可在設定中手動指定 **简体中文**、**繁體中文**、**English** 或 **日本語**。
- **可選彈窗背景模糊開關**
  - 設定中提供 **「彈窗背景模糊」** 開關，開啟硬體加速時呈現輕度毛玻璃景深，老舊裝置或關閉硬體加速時可一鍵關閉以換取更流暢的動效。

---

## 推薦目錄與檔案結構

預設設定對應按月分資料夾、按月日命名的五年日記結構：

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

單個日期檔案內依年份標題分段：

```markdown
## 2026 週三

午後下了小雨，整理了桌面並讀完兩章書。

## 2027 週四

## 2028 週六
```

> 可在設定中自訂根目錄（`folderPath`）、路徑格式（`filePattern`，支援 `MM`/`M`/`DD`/`D`，例如 `MM-DD`）、起始年份（`startYear`）、記錄跨度（`2`–`10` 年）與標題層級（`H1`–`H3`）。

---

## 安裝方式

### 方式一：GitHub Release 手動安裝

1. 前往 [Releases 頁面](https://github.com/dawnow/five-year-folio/releases) 下載最新版本的 `main.js`、`manifest.json`、`styles.css`。
2. 在你的 Vault 中建立目錄 `<你的Vault>/.obsidian/plugins/five-year-folio/`，放入上述三個檔案。
3. 開啟 Obsidian **設定 → 社群外掛**，重新整理並啟用 **Five-Year Folio**。

### 方式二：透過 BRAT 安裝

1. 安裝 [BRAT](https://github.com/TfTHacker/obsidian42-brat) 外掛。
2. 新增測試外掛倉庫：`https://github.com/dawnow/five-year-folio`。

### 方式三：本地原始碼建置

```bash
git clone https://github.com/dawnow/five-year-folio.git
cd five-year-folio
npm install
npm test
npm run build
```

若需一鍵將建置產物同步至本地 Obsidian Vault 除錯，可在專案根目錄建立 `.env.local`（已列入 `.gitignore`）：

```bash
OBSIDIAN_VAULT_PLUGINS_DIR=/你的Vault路徑/.obsidian/plugins
npm run deploy
```

---

## 主要設定項說明

| 設定項 | 說明 | 預設值 |
| --- | --- | --- |
| 五年日記資料夾 | 存放五年日記 Markdown 的根目錄 | `Journal 26-30` |
| 檔案路徑命名格式 | 相對根目錄的路徑範本（不含 `.md`，支援 `MM`/`M`/`DD`/`D`） | `MM/MM月DD日` |
| 起始年份與跨度 | 五年日記的起始年與每個檔案包含的連續年數 | `2026`，`5` 年 |
| 年份標題層級 | 檔案中年份分段使用的 Markdown 標題層級 | `H2 (##)` |
| 介面語言 | 自動跟隨 Obsidian，或手動指定簡中 / 繁中 / English / 日本語 | `跟隨 Obsidian` |
| 預設版面模式 | 自動 / 緊湊 / 大格 | `自動` |
| 字數熱力分檔閾值 | 3 個遞增數字劃分 L1–L4 顏色深淺 | `40, 120, 260` |
| 彈窗背景模糊 | 控制大格 Peek 編輯彈窗是否啟用背景毛玻璃模糊 | `開啟` |
| 跟隨目前開啟的日記 | 在編輯器開啟某天日記時，看板自動定位到該日期 | `開啟` |
| 開啟五年日記板快捷鍵 | 一鍵跳轉 Obsidian 原生快速鍵面板綁定（推薦 `⌘ ⇧ Y` / `Ctrl + Shift + Y`） | `未設定` |

---

## 更新日誌

完整版本更新記錄請參閱 [CHANGELOG.md](./CHANGELOG.md)。

---

## 授權條款

[MIT](./LICENSE) © 2026 Dawn
