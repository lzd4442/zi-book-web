# 记事本日记（模块化版）

将原单文件 `zi-book-TAB2！.html`（1554 行）按既有注释边界拆分而成的标准前端项目。
拆分**未改动任何逻辑**，仅做物理分离，功能与原文件完全一致。

## 目录结构

```
zi-book/
├── index.html          # 页面骨架 + 视图容器（顶栏/侧栏/阅读/编辑/设置/弹窗）
├── css/                # 按功能区块拆分，01~11 编号即加载顺序
│   ├── 01-base.css         # :root 主题变量 + 重置 + body
│   ├── 02-topbar.css       # 顶栏
│   ├── 03-sidebar.css      # 侧边栏（日记列表）
│   ├── 04-main.css         # 主页（欢迎/卡片/日期分组）
│   ├── 05-reader.css       # 阅读模式 + 编辑 FAB
│   ├── 06-editor.css       # 编辑器
│   ├── 07-settings.css     # 设置面板 + 开关 + AI 配置
│   ├── 08-modals.css       # 分享/导入/确认弹窗 + 提示条
│   ├── 09-custom-select.css# 美化圆角下拉框
│   ├── 10-groups.css       # 分组胶囊条 + 操作菜单
│   └── 11-markdown.css     # Markdown 渲染 + 编辑工具栏
└── js/                 # 依赖顺序严格（见下方），IIFE 挂载到 window.App
    ├── core.js          # 全局状态、持久化（localStorage）、工具函数
    ├── markdown.js      # 零依赖 Markdown → HTML 渲染器
    ├── groups.js        # 分组管理（折叠/胶囊/操作菜单）
    ├── ai.js            # AI 服务商配置 + 调用（OpenAI/DeepSeek/智谱/自定义）
    ├── share.js         # gzip+Base64URL 压缩 / 分享 / 导入导出 / 二维码
    ├── customSelect.js  # 美化圆角下拉框（原生 select 藏起来 + 套壳）
    ├── ui.js            # 渲染 / 阅读 / 编辑 / CRUD / 设置 / AI 悬浮菜单
    └── main.js          # 初始化 + 全局事件（键盘、右键、点击外部关闭等）
```

## 依赖顺序（重要）

`core → markdown → groups → ai → share → customSelect → ui → main`

- 每个模块是 `(function(global){...})(window)` 的 IIFE，向 `window.App` 挂载函数。
- `main.js` 末尾把 `App` 上的函数批量挂到 `window`，供 HTML 内联 `onclick="xxx()"` 调用。
- **顺序不可打乱**：`ui.js` 依赖 `core` 的状态与工具，`main.js` 依赖所有模块就绪后才 `App.init()`。

## 运行方式

零构建、零依赖（唯一外部依赖是 Font Awesome CDN）：

```bash
# 方式一：直接双击 index.html
# 方式二：本地静态服务（推荐，避免 file:// 下 localStorage 行为差异）
python3 -m http.server 8080
# 访问 http://localhost:8080
```

## 拆分校验记录

| 项 | 结果 |
|---|---|
| App 定义数（原 vs 拆分） | 87 = 87 ✅ |
| CSS 选择器数（原 vs 拆分） | 85 = 85 ✅ |
| CSS 去空白后与原文 | 逐字符一致 ✅ |
| 视图容器 id 完整性 | 16/16 ✅ |
| jsdom 运行时（init/render/CRUD/markdown/groups） | 无异常 ✅ |
| 原单文件 vs 拆分产物（行为对比） | 零回归 ✅ |


---

# TAB4 变更（Emoji 清理 + Font Awesome 7）

## 本版做了什么

| 项 | 说明 |
|---|---|
| 模块化还原 | 依据 README 结构 + 产物 IIFE 边界，从单文件还原出 `css/`（11）+ `js/`（10） |
| FA 6.5.1 → 7.3.1 | 51 个图标类名已逐一核对，FA7 中全部有效 |
| Emoji 清零 | 3 处全部替换，阅读页 `📁` → `fa-solid fa-folder` |
| 单文件产物 | `dist/梓-记事本TAB4！.html`（100.0 KB），双击即用 |

## 运行

```bash
# 源码模式（推荐开发）
python3 -m http.server 8080     # 访问 http://localhost:8080

# 测试
npm test                        # 36 条 jsdom 冒烟

# 打包为单文件
node pack.js
```

## 关键约束（改动时务必遵守）

1. **CSS 加载顺序不可调整**：11 个文件按编号加载，级联顺序与原始单文件逐字符一致。
   尤其 `@media (max-width:600px)` 在 `09-custom-select.css` 末尾，
   必须在 `.main` 之后，否则会被 `.main{padding:24px}` 覆盖。
2. **JS 依赖顺序不可打乱**：
   `core → markdown → groups → ai → share → customSelect → ui → movecopy → markdown-live → main`
3. **改完源码必须重新打包**：`node pack.js`，产物在 `dist/`。
   不要直接改 `dist/` 里的文件，会被下次打包覆盖。
4. **FA7 图标默认固定宽度**（等同旧版 `.fa-fw`），若发现间距异常，
   取消 `css/01-base.css` 中 `width:auto` 一行的注释即可回退。

## 遗留待办（TAB4-next）

`ui.js` 与 `groups.js`/`ai.js`/`share.js` 存在重复定义，后加载者覆盖前者：
`renderGroupBar`（分组栏变裸文字）、`setCurrentGroup`（选中不持久化）、
`saveAiConfig`（丢空 Key 校验）、`aiMenuRun`（丢指令改写分支）、`renameGroup`（丢 currentGroup）。
详见 CHANGELOG `[3.0.0] Known Issues`。


---

# 交付规则（TAB4 起生效，后续版本一律遵守）

> **源码用于开发，产物用于交付。每次交付只给单文件 `dist/梓-记事本TAB4！.html`。**

## 标准流程

```bash
npm run release     # = node pack.js && node verify-dist.js
```

1. 所有改动写在 `css/` 与 `js/`（**禁止直接改 `dist/` 里的文件**，会被下次打包覆盖）
2. `node pack.js` 把 CSS/JS 内联进 `index.html`，产出单文件
3. `node verify-dist.js` 用 jsdom 真实运行产物做验收（26 条，含运行期零错误断言）
4. 交付 `dist/` 下的单文件，双击即用

## 脚本一览

| 命令 | 作用 |
|---|---|
| `npm test` | `smoke.js`，36 条源码模式集成测试 |
| `npm run build` | `pack.js`，内联生成单文件产物 |
| `npm run verify` | `verify-dist.js`，26 条产物验收 |
| `npm run release` | 打包 + 验收，一条龙 |

## 打包约定

- CDN 外链（Font Awesome 7.3.1、qrcodejs）**保留不内联**，否则离线打不开且体积暴涨
- 内联失败会直接 `exit 1`（防止产出半成品）
- 产物体积参考：**100.0 KB**
