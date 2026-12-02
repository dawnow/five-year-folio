[English](./README.md) · **简体中文** · [繁體中文](./README.zh-TW.md)

# 五年日记板 (Five-Year Folio)

> *"netop ender med, at Livet i Timeligheden aldrig ret bliver forstaaeligt, netop fordi jeg intet Øieblik kan faae fuldelig Ro til at indtage Stillingen: baglænds."* —— 索伦·克尔凯郭尔

**五年日记板（Five-Year Folio）** 是一款专为 **Hobonichi 风格五年日记** 打造的 Obsidian 插件：同一日期（`MM-DD`）的五年记录保存在同一个 Markdown 文件中，让你在日历看板上直观对照五年同日、追踪待补写日期，并在桌面端、iPad 与手机端随时沉浸写作。

---

## 核心特性

- **三档自适应响应式布局**
  - **大格子月历** *(桌面端 & iPad)*：每个日期格直接预览各年摘要，支持 **聚焦**（已写年份 + 当年）与 **全 5 年** 切换；点击格子触发物理弹簧曲线的 **Arc-Peek** 居中编辑卡片。
  - **紧凑分栏** *(中等宽度窗口 / 侧边栏)*：左侧月 / 周 / 天视图，右侧并行展示 5 年卡片实时编辑区。
  - **紧凑堆叠** *(手机端 & 窄屏)*：手机端固定采用「5 年编辑卡片置顶 → 可跟随滚动工具栏 → 紧凑月历在下」，单手拇指切换日期与补写更顺手。
- **低饱和莫兰迪 5 年配色与霓虹指示灯**
  - 五个连续年份各配专属莫兰迪色系（如 `2026`–`2030`），按字数分档渲染 4 级热力深浅与右上角发光状态圆点。
- **待补写日期追踪**
  - 当年今日及之前尚未书写的日期以温和赤陶色标注，页脚提供可点击的 **`待补 N 天`** 胶囊按钮，按时间倒序一键定位补写。
- **无损级 Markdown 写回**
  - 无多余按钮、输入法（IME）安全防抖自动保存（`500ms`，`⌘↵` 或 `Esc` 结束编辑）。
  - 通过 `vault.process` 原子写回，完整保留原有标题文字（如 `## 2026 周三`）、CRLF/LF 换行符及「标题与正文前后各一空行」整洁排版。
- **简 / 繁 / 英三语界面**
  - 默认自动跟随 Obsidian 界面语言，也支持在设置中手动切换 **简体中文**、**繁體中文** 或 **English**。
- **可选弹窗背景虚化开关**
  - 设置中提供 **「弹窗背景虚化」** 开关，在开启硬件加速时呈现轻度毛玻璃景深，老旧设备或关闭硬件加速时可一键关闭以换取极致丝滑动效。

---

## 推荐目录与文件结构

默认配置对应按月分目录、按月日命名的五年日记结构：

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

单个日期文件内按年份标题分段：

```markdown
## 2026 周三

午后下了小雨，整理了桌面并读完两章书。

## 2027 周四

## 2028 周六
```

> 可在设置中自定义根目录（`folderPath`）、路径格式（`filePattern`，支持 `MM`/`M`/`DD`/`D`，如 `MM-DD`）、起始年份（`startYear`）、年份跨度（`2`–`10` 年）和标题级别（`H1`–`H3`）。

---

## 安装方式

### 方式一：GitHub Release 手动安装

1. 前往 [Releases 页面](https://github.com/dawnow/five-year-folio/releases) 下载最新版本的 `main.js`、`manifest.json`、`styles.css`。
2. 在你的仓库中新建目录 `<你的Vault>/.obsidian/plugins/five-year-folio/`，放入上述三个文件。
3. 打开 Obsidian **设置 → 第三方插件**，刷新列表并启用 **Five-Year Folio**。

### 方式二：通过 BRAT 安装

1. 安装 [BRAT](https://github.com/TfTHacker/obsidian42-brat) 插件。
2. 添加测试插件仓库：`https://github.com/dawnow/five-year-folio`。

### 方式三：本地源码构建

```bash
git clone https://github.com/dawnow/five-year-folio.git
cd five-year-folio
npm install
npm test
npm run build
```

如需一键同步构建产物到本地 Obsidian 仓库调试，可在项目根目录新建 `.env.local`（已被 `.gitignore` 忽略）：

```bash
OBSIDIAN_VAULT_PLUGINS_DIR=/你的仓库路径/.obsidian/plugins
npm run deploy
```

---

## 主要设置项说明

| 设置项 | 说明 | 默认值 |
| --- | --- | --- |
| 五年日记文件夹 | 存放五年日记 Markdown 的根目录 | `Journal 26-30` |
| 文件路径命名格式 | 相对根目录的路径模板（不含 `.md`，支持 `MM`/`M`/`DD`/`D`） | `MM/MM月DD日` |
| 起始年份与跨度 | 五年日记的起始年与每个文件包含的连续年数 | `2026`，`5` 年 |
| 年份标题级别 | 文件中年份分段使用的 Markdown 标题级别 | `H2 (##)` |
| 界面语言 | 自动跟随 Obsidian，或手动指定简中 / 繁中 / English | `跟随 Obsidian` |
| 默认布局与粒度 | 自动 / 紧凑 / 大格；月历 / 周视图 / 单日视图 | `自动`，`月历` |
| 字数热力分档阈值 | 3 个递增数字划分 L1–L4 颜色深浅 | `40, 120, 260` |
| 弹窗背景虚化 | 控制大格 Peek 编辑弹窗是否启用背景毛玻璃模糊 | `开启` |
| 跟随当前打开的日记 | 在编辑器打开某天日记时，看板自动定位到该日期 | `开启` |

---

## 开源协议

[MIT](./LICENSE) © 2026 Dawn
