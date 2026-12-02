# 变更记录（CHANGELOG）

> 本文件记录本项目从初始单文件到当前状态的所有实质性变更。
> 格式参考 [Keep a Changelog](https://keepachangelog.com/)，按问题/功能归类，含**根因**与**修复方式**，
> 便于后续维护者（含接手的 TAB4）快速理解「为什么这么改」。

## [Unreleased] - 会话末态

---

## [1.0.0] - 模块化拆分

### Changed
- 将原始单文件应用拆分为标准模块化结构：
  - `index.html`（骨架 + 视图容器）
  - `css/`（11 个文件，01~11 编号即加载顺序）
  - `js/`（多个模块，按依赖顺序加载）
- 各模块以 IIFE 挂载到 `window.App`，`main.js` 负责将函数暴露给 `onclick=` 内联调用

### Rationale
- 原始文件已用 `/* ===== xxx.js ===== */` 标注模块边界，拆分即按既有注释精确切割，未改动逻辑
- 仅依赖 Font Awesome（CDN），QRCode 自研实现，gzip 用浏览器原生 `CompressionStream`，
  故无需 Webpack/Vite，`<script>` 按序引入即可，`file://` 双击可跑

### Verification
- App 定义数：原 vs 拆分 = 87 = 87
- CSS 选择器数：原 vs 拆分 = 85 = 85
- CSS 去空白后与原文逐字符一致
- 视图容器 id：16/16
- jsdom 真实运行 init/render/CRUD/markdown/groups：无异常

---

## [1.1.0] - 测试安全网 + 工程化

### Added
- `test.js`：145 条集成测试（模块挂载完整性、CRUD、Markdown XSS 防护、分组、分享编解码含 v1 兼容）
- `package.json`：`npm test` / `npm start` 脚本
- `.gitignore`：忽略 `node_modules/`
- `build.js`：11 个 CSS 合并压缩为 `styles.min.css`，含选择器一致性校验

### Fixed
- 分组面板容器缺失：`main.js` 引用 `#groupPanel` / `#groupPanelOverlay`，HTML 中不存在 → 点「分组管理」报错，已补
- `.cs-menu` 默认隐藏依赖脆弱（仅靠 `opacity:0`），已补 `display:none`
- 清理 `gt-more` hover 死代码、`panel-add` 未生效问题

---

## [1.2.0] - 单文件构建

### Added
- `pack.js`：将 11 个 CSS + 全部 JS 内联为单文件 `dist/zi-book.html`
- `smoke.js`：54 条产物冒烟测试

### Changed
- JS 压缩改为语法感知的 token 级压缩（先占位字符串/正则，再压缩后回填），
  避免破坏 `share.js` 的正则字面量（早期自研压缩器的真实 bug）

---

## [1.3.0] - 分组迁移/复制

### Added
- `js/movecopy.js`：阅读/编辑视图顶部「↗」箭头菜单
  - **移动到分组**：原地改 `group`
  - **复制到分组**：`JSON.parse(JSON.stringify())` 深拷贝，标题加 `(副本)`
- 菜单项对「当前所在分组」置灰禁用
- 复用既有 `.ai-menu` 样式，仅追加 `.mc-disabled`

### Verification
- 模块化 145/145、迁移专项 21/21、压缩器 25/25、产物冒烟 60/60

---

## [1.4.0] - Markdown 编辑器增强

### Added
- `js/markdown-live.js`：
  - 16 个工具栏按钮（行内/标题/块级/预览）
  - **成对插入**：选中文字则包裹，否则插入占位标签并将光标停在中间
  - **语法自动高亮**：textarea + 背后 div 叠放，滚动同步，亮/暗双主题
  - **实时预览**：Ctrl+P 分栏
  - 快捷键：Ctrl+B/I/K/P、Ctrl+1/2/3
- 代码块内 `*` 不高亮，与渲染器行为一致

---

## [2.0.0] - 缺陷修复（关键版本）

### Fixed
#### 1. 打开编辑页文字为空
- **根因**：`main.js` 的 `init()` 引用了不存在的 `btnNew`/`btnSettings`/`.top-bar`/`#groupList`/`#btnMoveCopyEdit`，
  并裸调用 `openSettings`（应为 `App.openSettings`）。`init` 抛错中断 → `currentId` 未设置、渲染未调用 → seed 不渲染、编辑器空白
- **修复**：`init` 改用真实存在的元素（`#groupBar`/`.new-btn`/`.topbar`），补 `ensureGroupField()`，首次访问自动选中第一篇

#### 2. 分组管理「只有几个字、用不了」
- **根因**：`ui.js` 与 `groups.js` **都定义了 `renderGroupManager`**（ui 里是旧版残缺实现），后加载的覆盖前者
- **修复**：删除 `ui.js` 中旧版分组函数，让 `groups.js` 新版（重命名/删除/默认标记/计数）成为唯一来源；
  面板补 `#newGroupName` 输入框

#### 3. 二维码换成真实 QRCode API
- **根因**：之前是自研伪二维码（hash 占位，扫不出来）
- **修复**：改用 qrcodejs（`new QRCode(el, {text, width, correctLevel})`），CDN 引入并在 share.js 之前加载；
  CDN 不可用时降级为「复制链接」提示

#### 4. 预览分栏文字竖排 / 「标题.」灰字溢出
- **根因**：布局依赖 CSS `:has()` 选择器，部分手机 WebView 不支持 → 规则不生效 → 宽度坍塌 → 文字竖排
- **修复**：改为 `editor-body.ed-split` / `ed-stack` 显式 class 驱动，`matchMedia` 判断宽窄屏；
  加 `.md-preview { white-space: normal; overflow-wrap: break-word }` 防竖排；
  `.md-toolbar button sub { pointer-events: none }` 防角标溢出

#### 5. 点 Markdown 链接整个应用被顶掉
- **根因**：渲染出的 `<a>` 无任何保护，单页应用内点击外链直接 `location` 跳转
- **修复**：
  - `markdown.js`：外链加 `target="_blank" rel="noopener noreferrer"`，`img` 加 `referrerpolicy`
  - `main.js` `init()`：挂**捕获阶段全局事件委托**，外链放行、站内/协议链接 `preventDefault` + `showNotice` 提示
  - 用事件委托而非逐元素绑定，重新渲染 `innerHTML` 后自动生效

#### 6. 其他
- `pack.js` 的 `jsOrder` 曾漏掉 `markdown-live.js` → 高亮/预览/快捷键未打入产物，已补
- 分享编码：`TextEncoder`/`CompressionStream` 从 `global` 安全读取，缺失环境降级明文
- FA 图标：早期打包脚本误删 CDN `<link>`，已改为仅内联本地 `css/`，CDN 原样保留
- 全局暴露：`main.js` 末尾显式 `window.xxx = App.xxx` 列表，避免 `for (key in App)` 循环漏挂

### Verification
- `test.js`：145/145
- `test-link-click.js`：11/11（外链放行、站内提示、协议拦截、seed 链接）
- `verify-prod.js`：21/21（init 不中断、分组可用、QRCode 为真实 canvas）
- `pack.js` 契约断言：15/15
- 产物：`dist/zi-book.html`（93.4 KB 单文件）

---

## 已知遗留

- **外部 CDN 依赖**：Font Awesome（图标）+ QRCode（二维码）目前为 CDN 引入，非完全离线。
  若需离线，下载到本地 `js/` 即可由 `pack.js` 自动内联
- **seed 示例链接**：默认文本含 `example.com`，可考虑换为 `#` 占位避免误导

---

## 交付状态

- 会话末态：`dist/zi-book.html`（93.4 KB）为最终交付物
- 测试全部通过，已交接至 TAB4 继续迭代

---

## [3.0.0] - TAB4：模块化还原 + Font Awesome 7 + Emoji 清理

### Context
- TAB3 交接物仅有打包产物 `dist/zi-book.html`（93.4 KB），模块化源码目录未随附。
- 本版本**依据 README 描述的结构 + 产物内 IIFE 边界**，从单文件精确还原出模块化工程，
  再在其上实施图标升级。

### Added
- 还原 `index.html` + `css/`（11 个，01~11 编号即加载顺序）+ `js/`（10 个模块）
- `smoke.js`：36 条 jsdom 集成测试（模块挂载 / 全局暴露 / Emoji 清零 / XSS 防护 / Markdown / CRUD / 分组）
- `pack.js`：内联 CSS+JS 生成单文件产物 `dist/梓-记事本TAB4！.html`（100.0 KB）
- `_split/rebuild.py`：还原脚本，TAB4 补丁以幂等方式固化在末尾（**补丁必须在还原之后执行**，否则被重新切分覆盖）

### Changed
- **Font Awesome 6.5.1 → 7.3.1**（cdnjs）
  - 已核对项目使用的 51 个图标类名，在 FA7 中**全部有效**（含 `fa-magic`，作为 `fa-wand-magic-sparkles` 别名保留）
  - `01-base.css` 追加 FA7 破坏性变更说明：图标默认固定宽度（等同旧版 `.fa-fw`），
    附 `width:auto` 回退开关（默认注释掉）
  - FA7 已移除 `.sr-only`，本项目未使用，无影响

### Fixed
- **Emoji 清理（3 处，已清零）**
  1. `ui.js` 阅读页 `readerMeta` 的 `📁`
     - **根因**：该节点原用 `textContent` 赋值，直接塞 `<i class="fa-...">` 不会被渲染
     - **修复**：改 `innerHTML`，并**对分组名套 `App.esc()` 转义**（分组名为用户输入，防 XSS）
  2. `core.js` seed 示例正文的 `👋`
  3. `core.js` seed 示例正文的 `✍️`（含 VS16 变体选择符）

### Verification
- CSS 去注释去空白：与原文**逐字符相同**（22,224 字符，零回归）
- CSS 规则 253/253 全部归位，级联顺序与原文一致
  （关键：`@media (max-width:600px)` 必须留在 `.main` 之后，否则被覆盖导致行为变化）
- JS 10 个模块 `node --check` 全通过
- 视图容器：53 个引用 id，仅 3 个"缺失"且均无害
  （`btnNew` 用 `?.` 可选链；`groupList` 有 `if(!list) return` 保护且为死代码；`groupMoreMenu` 为动态创建）
- jsdom 冒烟 36/0；单文件产物独立复验 7/7（含运行期零错误）

### Known Issues（TAB4-next 待办）
- **重复定义覆盖链**（本次未改，仅定位）：后加载模块覆盖先加载模块，造成功能退化
  | 函数 | groups/ai/share 版 | ui.js 版（生效） | 后果 |
  |---|---|---|---|
  | `renderGroupBar` | `.group-tab` 完整样式 | `.gb-item`（**CSS 中零样式**） | 分组栏退化为裸文字 |
  | `setCurrentGroup` | 含 `saveSettings` | 无持久化 | 选中分组刷新后丢失 |
  | `saveAiConfig` | 含空 Key 校验 | 简化版 | 空 Key 无提示 |
  | `aiMenuRun` | — | 后版覆盖前版 | 丢失按指令改写分支 |
  | `renameGroup` | `groups.js` 内两版 | `.then` 版 | 丢 `currentGroup` 处理 |
- 测试已将该项标记为 `[已知遗留]`，不计入失败

---

## [3.0.1] - 交付规则确立

### Added
- `verify-dist.js`：单文件产物验收脚本（26 条，jsdom 真实运行 + 运行期零错误断言）
- `package.json` 新增 `verify` / `release` 脚本

### Changed
- **确立交付规则**：源码用于开发，产物用于交付，**每次只交付单文件**
  `dist/梓-记事本TAB4！.html`，交付前必跑 `npm run release`
- 产物验收项：结构（无外链残留 / CSS+JS 已内联 / CDN 保留）、运行时（App 就绪 /
  全局暴露 / seed 渲染 / 编辑器 / CRUD / Markdown / 分享编解码）、
  安全（emoji 清零 / XSS 转义）、运行期零错误

### Verification
- `verify-dist.js`：26 通过 / 0 失败，运行期错误 0
- 产物：`dist/梓-记事本TAB4！.html`（102,442 B / 100.0 KB）

---

## [4.0.0] - 顶部 UI 现代化 + VS Code 风格分组文件树

### Fixed（重复定义覆盖链，本次彻底清理）
`ui.js` 后加载覆盖 `groups.js` / `ai.js` / `share.js` 的同名函数，造成功能退化。
按「保留功能完整版」原则清理 10 处：

| 函数 | 删除的版本 | 保留的版本 | 修复的问题 |
|---|---|---|---|
| `renderGroupBar` | ui.js 的 `.gb-item`（CSS 零样式） | groups.js `.group-tab` | **顶部退化成"全部默认"裸文字** |
| `setCurrentGroup` | ui.js（无持久化） | groups.js（带 `saveSettings`） | 切换分组刷新后丢失 |
| `saveAiConfig` | ui.js 简化版 | ai.js（空 Key 校验） | 空 Key 无提示 |
| `onAiProviderChange` | ui.js | ai.js | 配置不同步 |
| `openImportModal` / `closeImportModal` | ui.js | share.js | 导入弹窗行为不一致 |
| `openSettings` / `closeSettings` | ui.js 第 2 版 | ui.js 第 1 版 | 漏了 `settingsOverlay`，遮罩不消失 |
| `toggleSetting` | ui.js 第 1 版 | ui.js 第 2 版 | 缺 `renderMain` 刷新 |
| `aiMenuRun` | ui.js 第 2 版 | ui.js 第 1 版 | 丢失「按指令改写」分支 |
| `renameGroup` | groups.js `.then` 版 | groups.js `async` 版 | 丢失 `currentGroup` 处理 |

同步删除死代码 `renderGroupList` / `renderDiaryList`（无调用点，容器也不存在）。

### Changed（顶部 UI 现代化）
- **顶栏精简**：移除「分组管理」按钮（4 个控件 → 3 个），入口移入分组胶囊条末尾的图标按钮；
  「＋ 新建」的全角加号改为 `fa-plus` 图标
- **分组胶囊条**改为现代胶囊风格：
  - `border-radius: 999px` 真胶囊形（原 20px）
  - 去掉默认边框与卡片底色，改为透明底 + hover 柔和灰底，视觉噪音更低
  - 选中态为实心强调色 + 轻微投影
  - 计数徽章改为胶囊形，未选中时弱化、选中时半透明白底
  - 「⋯ 更多」按钮默认收起（`width:0`），hover / 选中时才展开

### Added（VS Code 风格文件树）
分组管理面板由「扁平列表」改为「可折叠树」，层级：全部 → 分组 → 日记
- 缩进引导线（indent guide）、chevron 旋转动画、26px 行高
- 操作按钮（重命名 / 设为默认 / 删除）hover 才显形，默认分组的删除按钮禁用
- 树内可直接新建分组（根节点 hover 出现 `fa-folder-plus`）
- 展开状态持久化到 `settings.treeExpanded`；首次打开自动展开根节点与当前分组
- 点日记叶子直接打开并关闭面板

### Security
- **加固 `App.escAttr`**：原实现只转义引号与反斜杠，不转义 `<` `>`，
  分组名可突破属性定界。改为先转义 `&` `<` `>`（HTML 实体）再转义引号（属性定界）
  与反斜杠（JS 字符串）。已验证：`a" onmouseover="alert(1)` 无法注入属性。

### Verification
- `smoke.js`：58 通过 / 0 失败（新增 22 条：胶囊渲染 / 无 `.gb-item` 残留 /
  顶栏精简 / 文件树结构与折叠 / 树内新建 / DOM 级 XSS 断言）
- `verify-dist.js`：35 通过 / 0 失败，运行期零错误
- 新增图标 `fa-folder-plus` / `fa-file-lines` / `fa-chevron-right` 等已核对在 FA7 有效
- 产物：`dist/梓-记事本TAB4！.html`（105.1 KB）

### Note
测试中发现 jsdom 的 `innerHTML` getter 会**重新序列化** DOM，
属性中的 HTML 实体会被还原（如 `&lt;` → `<`）。
因此 XSS 断言必须查 DOM（`querySelectorAll('img').length` / `hasAttribute`），
只查 innerHTML 字符串会误报。

---

## [4.0.1] - 修复两个致命 bug（分组管理空白 / 重开分组消失）

### Fixed 1：分组管理面板只有「新建」，文件树不显示

**症状**：点开分组管理，只剩一个静态新建输入框，树区域空白。

**根因**：HTML 中存在**两个 `id="groupManagerList"`** ——
- 设置面板内（TAB3 遗留的「分组管理」区块）
- 分组管理面板内

`document.getElementById()` 只返回文档中第一个，
文件树一直被渲染进**设置面板里那个隐藏容器**，分组管理面板里的容器永远是空的。

**修复**：
- 删除设置面板内重复的区块（分组管理已有独立面板，该入口冗余）
- `renderGroupManager` 改用具名作用域查找 `#groupPanel #groupManagerList`，防复发
- 面板内新建输入框改用 `.tree-new` 样式，与文件树统一

**⚠️ 教训**：当时的测试也用 `getElementById('groupManagerList')`，
命中了同一个错误容器，所以显示"通过"——**测试被骗了**。
现已全部改为 `#groupPanel #groupManagerList`，并新增「无重复 id」断言。
（全量扫描确认：55 个 id 现全部唯一）

### Fixed 2：重开网页后自建分组消失，但日记分组标签还在

**症状**：新建的分组，刷新页面后没了；日记卡片上的分组标签却仍然显示。

**根因**：`App.init()` **从未调用 `App.loadSettings()`**。
settings 全程只活在内存里，`saveSettings()` 写进 localStorage 却没人读回来，
每次打开都回到默认值 `groups:['默认']`。
而日记的 `group` 字段存在**另一个 key**（`notepad_diary_v2`）里，正常持久化——
所以出现"分组没了、标签还在"的矛盾现象。

**修复**：`init()` 开头补 `App.loadSettings()`。
**顺序必须是 `loadSettings → loadData → ensureGroupField`**，
因为 `ensureGroupField` 依赖 settings 里的 `groups` / `defaultGroup`。

### Added（测试补强）
- `smoke.js` 69 条（+11）：容器唯一性、树容器归属、settings 持久化、
  **模拟重开**（新建独立 JSDOM 实例读同一份 localStorage）
- `verify-dist.js` 46 条（+11）：新增第二阶段「真实重开」验证，
  用 `beforeParse` 在脚本执行前注入 localStorage（等价于真实刷新）

**⚠️ 测试陷阱**：验证重开时不能用 `runScripts:'dangerously'` 创建后再
`setItem`——脚本已同步执行完毕，注入太晚，会假失败。
必须用 `beforeParse` 注入，或先建 `outside-only` 实例再手动 eval。

### Verification
- `smoke.js`：69 通过 / 0 失败
- `verify-dist.js`：46 通过 / 0 失败，运行期零错误
- 端到端复现：建 2 个分组 → 重开 → 分组 / 标签 / 树结构全部保持
- 产物：`dist/梓-记事本TAB4！.html`（105.0 KB）

---

## [4.0.2] - 修复设置面板两个 bug（下拉框失效 / API Key 保存后被清空）

### Fixed 1：美化下拉框消失，原生选项也出不来

**症状**：服务商下拉只剩一个空壳，点开没有任何选项；原生 select 也点不出来。

**根因**：`App.buildCustomSelect()` **定义了但从未被调用**。
- `#csMenu` 永远是空的 → 美化菜单无选项
- 原生 select 被 `opacity:0; pointer-events:none` 隐藏（设计如此，只作真实值载体）
- 两边都没有 → 下拉彻底死掉

**修复**：
- `init()` 开头调用 `App.buildCustomSelect()`（**必须在 `loadSettings()` 之前**，
  因为 `syncSettingsUI → syncCustomSelectUI` 依赖菜单已存在）
- `syncCustomSelectUI` 加兜底：菜单为空时自动构建，防复发

### Fixed 2：API Key 保存后再打开设置就被清空

**症状**：填完 Key 点保存，再打开设置界面框是空的，AI 用不了。
模型地址那栏也表现异常（显示成 OpenAI 的占位地址）。

**根因**：`syncSettingsUI` 用字符串替换推导 state 字段名：
```js
st.ai[id.replace('ai', '').toLowerCase()]
// aiApiKey  -> 'apikey'  ❌（正确是 apiKey）
// aiBaseUrl -> 'baseurl' ❌（正确是 baseUrl）
```
取到 `undefined` → `|| ''` → **每次同步都把输入框清空**。
而 `saveSettings()` 末尾会调 `syncSettingsUI()`，所以"保存即清空"。
（`provider` / `model` 恰好大小写无差异，所以只有 Key 和地址中招）

**修复**：改为显式映射表 `{ aiProvider:'provider', aiApiKey:'apiKey', aiModel:'model', aiBaseUrl:'baseUrl' }`

### Fixed 3：`onAiProviderChange` 未加入全局暴露名单

`onchange="onAiProviderChange()"` 是裸调用，但该函数**不在 `main.js` 的暴露名单里** →
切换服务商时静默失败，API 地址与模型提示都不跟随（显示成 OpenAI 地址就是这个原因）。
已补入名单，并额外暴露 `buildCustomSelect`。

**防复发**：新增断言——扫描全部 `onclick`/`onchange`/… 内联处理器，
提取其中**非 `App.` 前缀**的裸函数名，逐个比对暴露名单。当前 31 个裸调用全部已暴露。
（`App.xxx` 形式经对象访问，不依赖全局，无需在名单内）

### ⚠️ 测试盲区（重要）
`smoke.js` 用 `runScripts:'outside-only'` + 手动 `eval`，
**内联 `onclick` 事件处理器在 jsdom 里根本不会被编译**，
所以这类"函数没暴露导致按钮失灵"的 bug，源码级测试**永远测不出来**。
- 涉及真实点击 / 内联 handler 的验证必须放 `verify-dist.js`（`dangerously` 真实运行）
- 本次已将下拉展开、服务商切换、Key 保存往返全部迁到产物验收

### Verification
- `smoke.js`：77 通过 / 0 失败（+8：下拉构建 / Key 往返 / 暴露完整性扫描）
- `verify-dist.js`：56 通过 / 0 失败（+10：真实点击展开 / 服务商切换 / Key 往返 / resolveAi）
- 端到端：填 Key → 保存 → 重开 → 设置面板 Key 仍在、下拉 4 项、`resolveAi` 正确
- 产物：`dist/梓-记事本TAB4！.html`（105.2 KB）

---

## [4.0.3] - 分组管理入口移回顶栏

### Changed
- 顶栏恢复「分组管理」按钮（`fa-folder-tree`），位置同 TAB3：设置 ⚙ 与「新建」之间
- 胶囊条末尾的同功能按钮**移除**（是"移回"而非新增，避免两处重复入口）
- 删除已失效的 `.group-manage-btn` 样式
- 测试断言同步翻转：`顶栏已精简` → `顶栏有分组管理按钮` + `入口唯一（胶囊条无重复）`

### Note
- `openGroupManager` 本就在全局暴露名单内，无需改动
- 顶栏现为 4 个控件：菜单 / 设置 / 分组管理 / 新建
- 胶囊条仍保留自身能力：「新建」胶囊 + 每个分组的「⋯」菜单（重命名/设为默认/删除）

### Verification
- `smoke.js`：78 通过 / 0 失败
- `verify-dist.js`：57 通过 / 0 失败，运行期零错误
- 真实点击顶栏按钮 → 面板打开、文件树正常渲染
- 产物：`dist/梓-记事本TAB4！.html`（104.7 KB）

---

## [4.0.4] - 顶栏窄屏撑爆：字号收缩 + 响应式降级

### Context
顶栏从 3 个控件变回 4 个（加回「分组管理」）后，窄屏被撑爆。
原尺寸下顶栏最小需要约 **410px**，而常见机型宽度只有 360 / 375 / 390。

### Changed
1. **基础尺寸收缩**（不改结构，纯缩小）
   - `h1` 字号 `1.25rem → 1.05rem`（约 20px → 17px）
   - 图标按钮 `40×40 → 36×36`，字号 `1.1rem → 1rem`
   - `.new-btn` 字号 `.9rem → .85rem`，padding `9px 18px → 8px 14px`
   - 顶栏 padding `14px 24px → 12px 18px`，间距 `10 → 8 / 6`
   - 加 `gap:8px` + `.topbar-left{min-width:0}`，
     标题过长时 `ellipsis` 省略而不是挤走右侧按钮

2. **响应式三级降级**（断点是新加的，只作用于 `.topbar` 系选择器，
   与 `09-custom-select.css` 里已有的 `@media(max-width:600px)` 无冲突）
   | 断点 | 处理 |
   |---|---|
   | ≤600px | 再缩一档：padding 12px、按钮 34px、h1 .95rem |
   | ≤430px | **标题只留书本图标**（隐藏 `.tb-title`） |
   | ≤360px | **「新建」退化为纯图标圆钮**（隐藏 `.nb-label`） |

3. HTML 改动：把标题文字与「新建」文字包进
   `.tb-title` / `.nb-label` 两个 span —— 原来是裸文本节点，CSS 无法单独隐藏。

### Verification（按宽度估算最小所需宽度）
| 场景 | 需要 | 可用 | 结果 |
|---|---|---|---|
| 宽屏 | 354px | >600px | ✅ |
| ≤600px | 306px | 600px | ✅ |
| ≤430px | 223px | 430px / 375px | ✅ |
| ≤360px | 191px | 360px | ✅ |

- `smoke.js`：80 通过 / 0 失败
- `verify-dist.js`：59 通过 / 0 失败，运行期零错误
- 产物内确认存在 3 个断点；真实点击顶栏按钮功能正常
- 产物：`dist/梓-记事本TAB4！.html`（105.9 KB）

---

## [4.0.5] - 修复分组「⋯」菜单关不掉 + 顶栏标题被藏

### Fixed 1：分组「⋯」菜单打开后关不掉

**症状**：点「⋯」弹出菜单后，点菜单项（重命名/设为默认/删除）菜单不消失；
点旁边空白有时也关不掉。

**根因（三个叠加）**：
1. **菜单项的 `onclick` 里没有关闭逻辑** —— 点了重命名/设为默认/删除后菜单原样挂着
2. **`{ once: true }` 被误消耗** —— 原实现 `document.addEventListener('click', fn, {once:true})`，
   点在菜单**内部非按钮区域**（分隔线、内边距）时，`m.contains(e.target)` 为真 → 不关菜单，
   但 `once` 已经把监听器摘掉了 → **之后点哪都关不掉**
3. **没有 toggle** —— 再点同一个「⋯」是先 `remove()` 再重建，看起来毫无反应

**修复**：重写 `groupMore` / 新增 `closeGroupMore`
- 菜单项 `onclick` 前置 `App.closeGroupMore()`
- 监听改**捕获阶段**且**不用 `once`**，关闭时统一 `removeEventListener`
- 点击菜单内部 → 直接 `return`，**不关也不消耗监听**
- 点击 `.gt-more` 触发器 → 交给 `groupMore` 判断开关，避免"捕获关掉、冒泡又打开"
- 再点同组 → 关闭；点别的组 → 关闭后重开（真 toggle）
- 补充关闭途径：`Esc` / 窗口 `resize` / 滚动 / `renderGroupBar` 重建时
- `main.js` 的 Esc 分支加入 `App.closeGroupMore()`

### Fixed 2：顶栏只剩书本图标，标题文字不见了

**症状**：打开应用标题只剩一个图标。

**是我上轮（4.0.4）的设计失误**：为防窄屏撑爆，在 `@media(max-width:430px)`
里写了 `.tb-title{display:none}`，把标题**整个藏掉了**。
用户明确不接受——宁可挤一点也要看到字。

**修复**：删除两处 `display:none`（`.tb-title` 与 `.nb-label`），改为纯字号收缩：
| 断点 | 处理 |
|---|---|
| ≤430px | h1 `.9rem`、新建 `.8rem` |
| ≤360px | padding 9px、按钮 32px、h1 `.85rem`、新建 `.78rem` |

实测最小所需宽度（文字全部保留）：
| 屏宽 | 需要 |
|---|---|
| 600 / 430 / 390 / 375px | 298px ✅ |
| 360 / 320px | 267px ✅ |

### ⚠️ 测试盲区再次确认
「点菜单项关闭」依赖**内联 `onclick`**，而 `smoke.js` 的 `outside-only` 模式
不编译内联 handler → 源码级测不出来。已在 `smoke.js` 里跳过该项，
改由 `verify-dist.js`（`dangerously` 真实运行）覆盖。
另：`smoke.js` 补了 `requestAnimationFrame` 垫片（jsdom 该模式下没有）。

**⚠️ 事件派发陷阱**：Esc 用例最初 `window.dispatchEvent`，但监听挂在 `document` 上，
派发到 `window` 的事件**不经过 document**（window 是 document 的上级），故不触发。
已改为 `document.dispatchEvent`。

### Verification
- `smoke.js`：91 通过 / 0 失败（+11：菜单 toggle / 点外部 / 点内部不消耗 / Esc / 重渲染 / 顶栏文案可见性）
- `verify-dist.js`：68 通过 / 0 失败（+9：真实点击菜单项关闭 / toggle / Esc / 点空白 / 重渲染不残留）
- 产物：`dist/梓-记事本TAB4！.html`（107.1 KB）

---

## [4.0.6] - 分组「⋯」菜单加入场 / 退场动画

### Added
- **退场动画**：关闭时不再瞬间消失。
  `closeGroupMore()` 先移除 `.open` 触发过渡，加 `.leaving`（`pointer-events:none`），
  **180ms 后**才真正 `remove()`
- **入场动画增强**：缩放起点 `scale(.98) → scale(.96)`，
  加 `transform-origin: top left`（贴合「⋯」按钮位置，从按钮方向展开），
  缓动换 `cubic-bezier(.2,.9,.3,1.2)` 带轻微回弹
- **无障碍**：`@media (prefers-reduced-motion:reduce)` 下关闭过渡

### Fixed（实现过程中发现）
1. **入场用 `requestAnimationFrame` 加 `.open` 会慢一帧** ——
   若在 rAF 回调执行前关闭菜单，`!classList.contains('open')` 为真 → 走"立即移除"分支，
   **动画被跳过**。改为 append 后 `void menu.offsetWidth` 强制 reflow，再同步加 `.open`。
2. **淡出中的元素会挡住新菜单** —— 关闭时把 id 改成 `groupMoreMenuLeaving`
   （CSS 用类选择器，改 id 安全），新菜单不再与它撞 id。
3. **`groupMore()` 开新菜单前先清理 `.leaving` 元素**，避免连点时堆积残影。
4. resize / scroll 走 `immediate=true` 立即移除（这类场景不适合等动画）。
5. resize / scroll 监听改用 `App._closeGroupMoreNow`（同一引用才能正确 `removeEventListener`）。

### Verification
- `smoke.js`：98 通过 / 0 失败（+6：`.leaving` 中间态 / 让出 id / 淡出途中可重开 / immediate / 淡出后彻底移除）
- `verify-dist.js`：73 通过 / 0 失败（+5：真实点击的淡出中间态 / `pointer-events:none` / reduced-motion / 淡出后清空）
- 连跑两轮端到端：打开 → 淡出 → 180ms 后清空，稳定一致
- 产物：`dist/梓-记事本TAB4！.html`（108.1 KB）

---

## [4.0.7] - 修复小笔图标变方框（class 与 FA 冲突）+ AI 菜单改半屏抽屉

### Fixed 1：阅读页「小笔」图标变成带叉方框（tofu）

**症状**：阅读界面右下角浮动编辑按钮里的笔图标，显示成"带叉方框"。

**根因（很隐蔽）**：我们的浮动按钮用了 `class="fab"`，
而 **`.fab` 正是 Font Awesome 的"品牌图标"类名**。
FA7 中：
```css
.fab { --fa-family: var(--fa-family-brands); --fa-style: 400 }
```
CSS 自定义属性**会继承**，于是按钮内的 `<i class="fa-solid fa-pen">`
继承了 `--fa-family: "Font Awesome 7 Brands"`。
Brands 字体里**没有** U+F304（pen）这个字形 → 浏览器渲染缺字符占位，即带叉方框。

**为什么只有这个按钮中招**：另一个浮动按钮是 `class="fab-ai"`，
与 FA 的 `.fab` 不是同一个类名，故不受影响。

**修复**：按钮类改名 `fab` → `fab-edit`（HTML + CSS 选择器同步）。
新增断言：扫描 HTML 里所有 class，比对 FA 保留类名单（`fab`/`fas`/`far`/`fa`/`fa-fw`/`fa-spin`…），
确保自定义 class 不再撞名。当前 112 个 class 无冲突。

**附加**：`fabAi` 的 `fa-magic` 改为 `fa-wand-magic-sparkles`
（FA7 中 `fa-magic` 仅为 `fa-wand-magic` 的旧别名），与 AI 菜单里的润色图标统一；
同步修正 `.fab-ai .fa-magic` 悬停选择器。

### Changed 2：AI 菜单改为半屏底部抽屉 + 遮罩

原 `240px` 宽小浮层在窄屏下内容溢出。改为：
- **高度 50vh 的底部抽屉**（≤600px 时 56vh），左右撑满，圆角只在顶部，带顶部小把手
- 新增 `#aiScrim` 遮罩（半透明 + 背景模糊），**点遮罩即关闭回到编辑页**
- 从底部滑入（原为从上缩放淡入）；打开后自动聚焦「按指令改写」输入框
- `Esc` 也可关闭
- **迁移/复制菜单（`#moveCopyMenu`）不受影响**，仍是小浮层 ——
  改造只作用于 `.ai-menu.ai-panel`

### Verification
- `smoke.js`：112 通过 / 0 失败（+14：class 冲突扫描 / fab 改名 / AI 抽屉 toggle / 遮罩联动 / 迁移菜单未受影响）
- `verify-dist.js`：82 通过 / 0 失败（+9：真实点击开合 / 点遮罩关闭 / Esc / 图标类名）
- 端到端：阅读页小笔显示 `fa-pen`；AI 抽屉开→点空白→回到编辑页，Esc 亦可
- 产物：`dist/梓-记事本TAB4！.html`（109.9 KB）

---

## [4.0.8] - 分享压缩模块专项核查（结论：正常）+ 修复 SEP 截断

### 核查结论：压缩模块工作正常 ✅

实测（与「同内容的明文码」对比，非与原文字符数比）：
| 内容 | 明文码 | 压缩码 | 结果 |
|---|---|---|---|
| 中文长文 | 1943 | 93 | 压缩到 **5%** |
| 真实日记 | 1503 | 117 | 压缩到 **8%** |
| 中等文本 | 613 | 265 | 43% |
| 短文本 | 48 | 48 | **自动降级为明文** ✅ |

`encodeShare` 的 `use = comp.length < r.length` 自动选择逻辑正常 ——
短内容不会"越压越大"，会自动退回 `P` 明文模式。
`P`（明文）/ `2`（gzip）前缀、base64url、v1 老码兼容、URL 安全性（无 `+ / =`）均正常。

### ⚠️ 发现并修复：正文含 SEP 会被截断（TAB3 遗留）

**症状**：日记正文若含 `\x01`（字段分隔符），分享出去再导入，**该字符之后的全部内容丢失**。

**根因**：`decodeShare` 用 `text.indexOf(SEP, j + 1)` 找正文结束位置，
命中了正文**内部**的 SEP，而不是正文后面那一个：
```
raw = title \x01 layout \x01 content \x01 group
                          ↑ j          ↑ 应取这里，却取到了 content 内部的
```

**修复**（双保险）：
1. `decodeShare`：`k` 改用 `text.lastIndexOf(SEP)` —— group 恒在最后一段，
   正文自然落在 `j+1 … k`。且 `k > j` 才认为有 group 字段，
   否则退回默认分组（兼容缺字段的老码，行为与原 `k === -1` 分支一致）。
2. `App.raw`：`encode` 时剥离各字段中的 SEP —— `\x01` 是不可见控制字符，
   剥离无可见损失，从源头杜绝歧义。

修复前后对比（content = `正常\x01被截断`）：
- 修复前 → `正常`（后半段丢失）
- 修复后 → `正常被截断`（仅去掉不可见控制字符）

### Added
- `test-compress.js`：26 条压缩专项测试
- `package.json`：`test:compress`；`test` 改为 `smoke + compress`；
  `release` 末尾追加压缩测试

### ⚠️ 重要测试盲区（已补）
**jsdom 没有 `CompressionStream`/`DecompressionStream`**，
所以之前所有测试**只跑过明文降级分支，gzip 分支从未被执行过** —— 显示"通过"是假象。
`test-compress.js` 通过注入 Node 原生 `CompressionStream`/`DecompressionStream`/`Blob`/`Response`
还原真实浏览器环境，才真正覆盖到 gzip 路径。
（注意：jsdom 自带 `Blob` 没有 `.stream()`，必须一并注入，否则报 `stream is not a function`）

**另一处口径陷阱**：判断压缩效果不能拿"分享码字符数 vs 原文字符数"比 ——
base64 是**字节**编码，中文 1 字符 = 3 字节，直接比字符数会得出"越压越大"的错误结论。
正确口径是与**同内容的明文码**比。

### Verification
- `smoke.js`：112 通过 / 0 失败
- `test-compress.js`：26 通过 / 0 失败
- `verify-dist.js`：82 通过 / 0 失败，运行期零错误
- 端到端：分享生成链接 → 解码还原 → 导入去重，正常
- 产物：`dist/梓-记事本TAB4！.html`（110.1 KB）

---

## [4.1.0] - 分享双模式：长链（本地）/ 短链（混淆上传）+「链接打不开」页

### Added：分享面板长链 / 短链切换
胶囊分段控件（与顶栏风格统一），两种链接任选：
- **长链**：沿用 TAB3 老方法（`#share=`），内容全塞链接里，**不经过任何服务器**
- **短链**：内容混淆为 base64 → 上传 jsonblob → 得到 `#s=<短码>`

### Added：混淆 / 加密
- **默认混淆**：XOR 密钥流（FNV-1a + xorshift 派生）+ base64url。
  可逆、不直观可读，**但不是加密**
- **可选口令加密**：勾选后走 WebCrypto AES-GCM，PBKDF2(150k, SHA-256) 派生密钥，
  salt/iv 随 payload 存储，**口令不上传**。无口令解出乱码
- 上传包格式：`{ v:3, k:'S'|'E', s, i, d }`

**⚠️ 隐私提醒（已写入面板）**：混淆 ≠ 加密，默认模式下拿到链接的人可还原全文。
面板明确标注"内容会上传到第三方公开服务器，请勿分享私密内容"。

### Added：「链接打不开」整页
- **检测时机**：`init()` 中**渲染之前**就接管（此前是渲染后才跳，会闪一下正常界面）
- **区分加载中 / 真失效**：先显示"正在打开分享…"，**2.5s 超时**后才判定失效
- **保留原始信息**：页面显示短码（小字 + `user-select:all`），方便截图发给分享者
- **分享者本人识别**：localStorage 记录 outbox（最近 50 条），
  若当前浏览器正是分享者，提示"检测到这是你分享过的内容，要重新生成链接吗？"一键重生成
- 加密分享会弹口令输入框；口令错误/取消均有对应提示
- 全部用 FA 图标（`fa-link-slash` / `fa-clock` / `fa-trash-can` / `fa-server` / `fa-lock` / `fa-key`）

### Fixed（实现过程中）
1. **失效后永远卡在"正在打开"** —— catch 分支里 `clearTimeout(timer)` 把唯一的
   失效触发器清掉了，而此时 `fired=false` 又不会主动 `dead()`。
   改为：**失败时保留 timer**，只有已超时才立即确认。
2. `main.js` 是单行压缩代码，插入 `//` 注释会吃掉后面全部内容 → `Unexpected end of input`。
   已移除行注释（**教训：改压缩代码时别用 `//`**）。
3. `fa-cloud-slash` 是 FA Pro 图标，free 版没有 → 改用 `fa-server`。

### ⚠️ 测试环境
- **未在真实网络验证**：沙盒对所有第三方短链服务返回 403，
  jsonblob / jsonstorage / is.gd / tinyurl 均无法实测。
  `test-shortlink.js` 用 **mock fetch** 覆盖上传/拉取/加密/失效全流程，
  **真实服务的可用性、CORS、限流需在浏览器里验证**
- jsdom 无 `crypto.subtle`，需用 `Object.defineProperty` 强制注入才能覆盖加密分支

### Verification
- `test-shortlink.js`：36 通过 / 0 失败（新增）
- `smoke.js` 112 / `test-compress.js` 26 / `verify-dist.js` 99，全通过
- 长链回归：仍是 `#share=` + `P`/`2` 前缀，解码正常，未触发失效页
- 产物：`dist/梓-记事本TAB4！.html`（128.4 KB）

---

## [4.1.1] - 短链服务换 jsonstorage + 分享面板 UI 重做

### Fixed：短链 403（根因：jsonblob 已停止维护）
调研确认（2026-09-12）：
- **`tburch/jsonblob` 仓库已于 2026-06-22 归档并设为只读**，官方声明
  "no longer reflects the source for jsonblob.com… not reviewing issues"
- 其 POST/OPTIONS 持续返回 **403**（Cloudflare 拦截），
  **加 User-Agent / 特定 header 都无效** —— 不是用法问题，是服务侧策略
- 官方 Postman 文档里的 `access-control-allow-origin: *` 属**过时资料**，不可再依赖

**改用 jsonstorage.net**：
| 项 | jsonblob（废弃） | jsonstorage（现用） |
|---|---|---|
| 端点 | `/api/jsonBlob` | `/v1/json` |
| 取 id | 读 `Location` **响应头** | 读响应体 `{"uri": ...}` |
| CORS | 文档承诺（已过时） | 官方明确声明 "All requests support CORS" |
| 免注册 | 是 | 是（25 项 / 每月 1000 请求 / 单条 64KB） |

**关键改进**：新方案从**响应体 JSON** 取 id，不再依赖 `Location` 响应头 ——
响应头需要服务端 `Access-Control-Expose-Headers` 才能被 JS 读到，比响应体脆弱得多。
新增 `App.parseShortId(uri)` 从 `.../v1/json/{userId}/{itemId}` 解析出短码。

> ⚠️ 仍未在真实网络验证（沙盒对第三方服务全部 403，属沙盒出口策略）。
> 换服务只需改 `SHORT_API` 常量 + `parseShortId`。

### Changed：分享面板提示条重做（此前排版混乱）
原设计是一整段长句堆在方框里，视觉噪音大。改为**两行层次结构**：
```
[图标] 内容会上传到第三方公开服务器      ← 标题 .76rem 加粗
       混淆 ≠ 加密，拿到链接的人可还原全文  ← 说明 .70rem 弱化
```
- 标题 / 说明分级，字号从 `.78rem` 收到 `.76 / .70rem`
- 图标上移对齐标题行，间距收紧，整块高度降低

### Changed：原生 checkbox → 自定义开关
原生勾选框样式无法跨浏览器统一，改为 pill 开关：
- 原生 input 用 `opacity:0; width:1px` **视觉隐藏但保留可访问性与键盘可达**
  （不用 `display:none`，否则 Tab 键聚焦不到）
- `.switch` 滑块 40×23px，选中态强调色 + 滑块 `translateX` 动画
- 补 `:focus-visible` 描边（原生框隐藏后需手动还原焦点提示）
- 开关文案同样两行：主标题 + 副说明

### Verification
- `test-shortlink.js`：39 通过 / 0 失败（+3：`parseShortId` 解析 / 斜杠短码）
- `smoke.js`：120 通过 / 0 失败（+8：提示条两行结构 / 开关自定义 / 字号收小）
- `verify-dist.js`：106 通过 / 0 失败（+7：提示条层次 / 开关点击联动口令行）
- 产物：`dist/梓-记事本TAB4！.html`（131.1 KB）

---

## [4.1.2] - 短链改用 zip1.io：从「内容托管」改为「缩短长链」

### Changed：架构变更（重要）
用户建议改用 zip1.io。核查确认它是**真正的免注册短链服务**
（DNS 正常、Cloudflare 前置于、官方文档完整、无需 API key、10 次/分钟/IP），
但它是 **URL 短链服务，不是 JSON 存储**——不能像 jsonstorage 那样存内容。

由此改用**更优架构**：让 zip1.io 去缩短**我们自己的长链**，而不是上传内容。

```
旧：内容 → 混淆/加密 → 上传第三方 → 得到内容 id   ❌ 内容离开本地
新：内容 → 长链      → zip1.io 缩短 → 302 跳转     ✅ 内容始终在链接里
```

**收益**：
- **内容不再上传到任何服务器**，隐私警示整块删除，改为"不上传，只缩短链接"
- 少一整条上传/下载/服务端过期链路，失效场景大幅减少
- zip1.io 自带 `password` / `max-clicks` / `expiration-time`，
  直接替代原本自己实现的 AES-GCM 口令加密（口令校验在服务端，更可靠）

### Fixed：URL 片段会被短链丢弃（关键）
`#` 后的片段**不会发送给服务器**，短链服务可能把它丢掉，导致跳转后内容没了。
**供缩短的长链改用 `?share=` 查询串形式**（query 一定会被完整保存并 302 跳转）。
新增 `App.readShareParam()` 同时兼容 `?share=` 与 `#share=`，老链接不受影响。

### Changed：错误处理
- 上传前检查长链长度（>8000 字符直接提示"请直接复制长链"）
- 失败时解析服务端返回的 `message`/`error` 并展示（此前只有一个干巴巴的 HTTP 码）
- `fetch` 直接抛错时明确提示"跨域或网络问题"

### ⚠️ 仍未真实联网验证
沙盒对所有第三方域名返回 `403 policy_default_denied`（沙盒出口策略，非服务问题），
zip1.io 的 API 行为来自官方文档，实机需在浏览器点一次「生成短链」确认。
限制提示：zip1.io 要求 url 为合法 http(s)；若应用以 `file://` 本地打开，
短链对外部接收者无意义（对方也需要这个文件），此时应直接用长链。

### Note
本次调试中 jsdom 被误删（`npm root` 指向全局 `/usr/local/lib/node_modules`，
本地 `npm i` 不会生成 `./node_modules`），已重装。

### Verification
- `test-shortlink.js`：36 通过 / 0 失败（改写：提交体仅含 url / 用 ?share= / 口令走 zip1 password / 参数兼容）
- `smoke.js` 120 / `test-compress.js` 26 / `verify-dist.js` 107，全通过
- 端到端：提交体只有 `url` 字段、正文已编码不含明文、短链形态 `https://zip1.io/AbC123`
- 产物：`dist/梓-记事本TAB4！.html`（131.8 KB）

---

## [4.1.3] - 短链回跳域名（shareBase）：确保跳回我们自己的站点

### Context
用户指出关键问题：短链跳转到 zip1.io 后，**zip1 会 302 到目标 URL，
但那个目标必须是公网可访问的地址**。若应用以 `file://` 本地打开，
或长链用的是 `localhost`，对方点开短链根本到不了我们的应用——
"APP 也不知道他到底有没有转到这个域名"。
解决：让长链始终指向**我们自己的域名**。

### Added：设置 → 分享短链 →「应用网址」
- 设置项 `settings.shareBase`，默认内置 **https://example.com**
- 设置面板实时显示："短链将跳转回：<域名>"，带状态图标
- `App.normBase` 规范化输入：去空格、**无协议时自动补 `https://`**、去结尾多余斜杠
- 未设置 / 本地文件地址时**拒绝生成短链**并明确提示原因

### Changed：长链生成改用 shareBase
```js
// 旧：用当前页面地址 -> file:// 或 localhost 时对方打不开
const base = location.href.split('#')[0].split('?')[0];
// 新：用设置里的应用网址
const base = App.shareBase();
```
生成结果：`https://example.com?share=<编码内容>`

### ⚠️ 协议补全的坑（实现中修正）
最初写成 `!/^https?:\/\//i.test(raw)` 才补 https，
导致 `file:///x/a.html` 被补成 `https://file:///x/a.html`，本地地址检测失效。
改为**仅在完全没有协议时**才补：
```js
if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
```
`file:` 保留原样，交给 `isLocalBase()` 拦截。

### Note
- 域名用的是 **https**（surge.sh 默认提供且强制跳转 https，比 http 稳）
- 若用户从输入框粘贴带空格的域名（如 `example.com`），
  规范化会自动去掉空格

### Verification
- `test-shortlink.js`：53 通过 / 0 失败（+13：默认域名 / 去空格 / 补协议 / 去尾斜杠 / file 拦截 / 长链指向 shareBase）
- `smoke.js` 120 / `test-compress.js` 26 / `verify-dist.js` 115，全通过
- 端到端：提交给 zip1 的 url 为 `https://example.com?share=...`，回跳正确
- 产物：`dist/梓-记事本TAB4！.html`（135.3 KB）

---

## [4.1.4] - 短链标记为 BETA

### Context
短链依赖第三方服务（zip1.io）+ 已部署的应用网址，
两者均未经真实联网验证，且域名目前仍是占位状态。
用户决定：**暂时把它标为 BETA，转向其他功能**，等域名就绪后再回来处理。

### Added：BETA 标记（三处）
- 分享面板「短链」分段按钮加 `BETA` 角标（长链无标记，暗示它是稳定路径）
- 短链面板顶部新增橙色提示条：
  「短链功能尚处测试阶段 — 依赖第三方服务与已部署的应用网址，可能随时失效。**重要分享请用长链**。」
- 设置面板「分享短链」标题加 `BETA` 角标

样式：`.beta` 为橙色胶囊小字（.58rem，上标），`.beta-hint` 为橙色底提示条。

### 待办（域名就绪后回来做）
1. 域名 `www.example.com` 正式部署应用后，
   在浏览器实测一次「生成短链」→ 点开 → 确认回跳与内容还原
2. 确认 zip1.io 的 CORS 与 10 次/分钟限流是否符合预期
3. 全部通过后，移除三处 BETA 标记（`index.html` 搜 `beta` 即可全部定位）

### Verification
- `smoke.js`：125 通过 / 0 失败（+5：BETA 角标 / BETA 提示条 / 长链无角标）
- `verify-dist.js` 115 / `test-shortlink.js` 53 / `test-compress.js` 26，全通过
- 产物：`dist/梓-记事本TAB4！.html`（136.3 KB）

---

## [4.2.0] - 日记卡片「⋯」快捷菜单（收藏 / 重命名 / 删除）

### Added
卡片右下角新增 `⋯` 按钮（hover 才显形，触屏常显），点开三项操作：
- **收藏**：`d.fav` 字段，收藏后卡片右上角显示金色星标
- **重命名**：弹输入框，Enter 确定 / Esc 取消，空标题拒绝
- **删除**：按 id 删除（不依赖"当前选中项"，避免误删别的日记）

复用了分组菜单的成熟实现：toggle 开关、点外部/Esc/滚动/缩放关闭、
退场 180ms 淡出（`.leaving` 让出 id）、`prefers-reduced-motion` 降级。

### Fixed：`promptDialog` 根本不存在（会让重命名直接崩）
`js/groups.js` 里原有的 `promptDialog` 是**动态创建 overlay** 的旧实现，
而 `js/core.js` 中我新写的版本用**静态 HTML 对话框**：
1. `groups.js` 在 `core.js` **之后加载** → 旧实现覆盖新实现
2. 旧实现动态插入带 `id="promptInput"` 的元素 → 与静态对话框**撞 id**
   （产物验收的"无重复 id"断言直接失败）
3. 且其在 `querySelector` 前依赖 rAF，jsdom/部分时序下 `input` 为 null →
   `Cannot read properties of null (reading 'focus')`

**已删除 groups.js 的旧实现**，统一用 core.js 的静态版本：
支持 Enter/Esc/点遮罩、自动聚焦并全选、支持 `type='password'`
（分享口令输入也走它）。

### ⚠️ 测试注意
`renameDiary` 是 async（内部 await promptDialog），
断言标题需在点击确定后**等一个 microtask/短延时**再读，否则读到旧值。

### Verification
- `test-cardmenu.js`：26 通过 / 0 失败（新增）
- `smoke.js` 125 / `test-shortlink.js` 53 / `test-compress.js` 26 /
  `verify-dist.js` 125，全通过
- 端到端：点 ⋯ → 收藏出现星标 → 重命名落盘 → 卡片标题同步更新
- 产物：`dist/梓-记事本TAB4！.html`（143.4 KB）

---

## [4.2.1] - 去掉移动端点击时的蓝色高亮

### Changed
在 `css/01-base.css` 全局关闭 WebKit 的点击高亮：
```css
* { -webkit-tap-highlight-color: transparent }
```
手机上点任何可点元素（卡片、按钮、菜单项）时，浏览器默认会罩一层
**蓝色半透明遮罩**——与应用的绿色主题冲突，且应用本身已有
hover / active / 选中态反馈，这层蓝色属于多余。

**同时保留键盘可访问性**（不能为了好看把焦点提示一起干掉）：
```css
:focus:not(:focus-visible) { outline: none }   /* 鼠标/触摸点击：不显示 */
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
```
即：**触摸点击无高亮，键盘 Tab 仍有主题色描边**。

### Verification
- `smoke.js`：129 通过 / 0 失败（+4：tap-highlight 关闭 / focus-visible 保留 / 点击不显焦点框）
- `verify-dist.js`：125 通过 / 0 失败
- 产物内确认存在 `-webkit-tap-highlight-color:transparent` 与 `:focus-visible` 规则
- 产物：`dist/梓-记事本TAB4！.html`（144.1 KB）

---

## [4.2.2] - 修复分享完全失效（部署到 surge.sh 后暴露）

用户部署 https://example.com 后反馈两个问题：
1. 长链粘贴打开**没有任何导入提示**
2. 短链点到后**不跳转回我们的网址**

排查出 **3 个真 bug + 1 个域名配置错误**。

### Bug 1（致命）：`checkUrlShare` 只有定义，没有任何调用点
全工程 `grep checkUrlShare` 只有 `js/share.js` 的定义，**没有任何地方调用它**，
也不在 `main.js` 的全局暴露名单里。
即：**长链分享的导入逻辑从来没被执行过** —— TAB3 遗留，
模块化拆分时丢了 init 里的调用。

**修复**：`init()` 中补调用（短链优先，否则走长链）：
```js
if (/[#&]s=/.test(location.hash)) App.checkShortLink();
else App.checkUrlShare();
```

### Bug 2（致命）：`m[1]` 取到的是字符串的第二个字符
```js
App.readShareParam = function (){ ... return q[1]; }   // 返回字符串
App.checkUrlShare = async function (){
  const m = App.readShareParam();
  const data = JSON.parse(await App.decodeShare(m[1])); // ❌ m 是字符串，m[1] 是第 2 个字符
```
这是我加 `readShareParam()` 时留下的：原来直接用 `match()` 数组（需 `[1]`），
改成返回字符串的函数后**忘了把 `m[1]` 改成 `m`**，导致必然解码失败。

### Bug 3：catch 静默吞异常
解析失败时 `catch(e){}` 什么都不做 —— 用户完全无感知，表现为"点了没反应"。
已补 `showNotice` 错误提示 + `console.warn`。

### Bug 4：URL 清理不干净（两种形式各有各的错）
```js
// 原：query 形式下 location.search 本身就含 share=，原样拼回去 = 没清理
history.replaceState(null, title, location.pathname + location.search);
```
- `?share=xxx` → 清理后仍带 share，刷新会重复导入（提示"已存在"）
- 后来改加 `location.hash` 又导致 `#share=xxx` 同样没清理

**修复**：search 与 hash 都剥掉 `share=` 参数，且保留其他参数：
```js
const qs = location.search.replace(/[?&]share=[^&]*/g, '').replace(/^&/, '?');
const hs = location.hash.replace(/[#&]share=[^&]*/g, '').replace(/^#?&/, '#');
history.replaceState(null, title, pathname + (qs==='?'?'':qs) + (hs==='#'?'':hs));
```
验证：`?a=1&share=xxx` → 清理为 `/?a=1`（其他参数保留）。

### Fixed：默认域名多了 www（关键）
内置 `https://example.com`，但用户实际部署/访问的是
**`https://example.com`（不带 www）**。
surge.sh 不会自动为 `www.` 子域做解析 → 长链和短链的目标域名**根本打不开**，
这正是"短链不回调"的直接原因。
- 默认值去掉 www
- 新增迁移：已存的 www 域名自动纠正（老用户 localStorage 里的值会通过
  `Object.assign` 覆盖默认值，必须迁移，否则改代码无效）
- `shareBase` 未手填时**优先用当前页面地址**，部署到任何域名都自动正确

### Verification
- `smoke.js` 129 / `test-cardmenu.js` 26 / `test-compress.js` 26 /
  `test-shortlink.js` 53 / `verify-dist.js` 125，全通过
- 真实链路验证（产物 + 部署域名）：
  | 场景 | 导入 | URL 清理 |
  |---|---|---|
  | `#share=xxx` | ✅ 提示"已导入分享日记！" | ✅ → `/` |
  | `?share=xxx`（短链跳转回） | ✅ | ✅ → `/` |
  | `?a=1&share=xxx` | ✅ | ✅ → `/?a=1` |
- 短链提交给 zip1 的目标：`https://example.com?share=...`（无 www）
- 产物：`dist/梓-记事本TAB4！.html`（144.9 KB）

---

## [4.2.3] - 首次真实部署验证通过（长链 / 短链回调均正常）

### 验证结果 ✅
用户将应用部署到 **https://example.com** 后实测：
- **长链**：分享 → 打开 → 回调至应用 ✔
- **短链**（zip1.io）→ 302 跳转回 `https://example.com?share=...` ✔
- 4.2.2 的四个修复（init 缺调用 / `m[1]` / 域名 www / URL 清理）全部生效

至此，zip1.io 的 CORS 与跳转行为得到**真实网络确认**，
不再是"仅依据官方文档推断"。

### 关于「该日记已存在，跳过」
用户用 **seed 示例日记**在同一浏览器测试，本地已存在该内容，
去重逻辑生效 → 提示"已跳过"。这**属于正确行为**，且证明了回调已成功。

若想再验证一次"真正新增导入"的路径，用**无痕窗口**打开同一条链接即可
（无痕窗口 localStorage 是干净的，会走 unshift 新增分支并提示"已导入分享日记！"）。

### BETA 标记：暂时保留
虽然功能已验证可用，但用户决定 BETA 标记先留着，待观察一段时间再摘。
（`index.html` 搜 `beta` 可定位三处标记）

### 状态
TAB4 第一个可用版本达成。后续转向人性化体验打磨。

---

## [4.3.0] - 标签系统（tags）+ 收藏入口补齐

### Added：标签
- 数据结构 `d.tags`（字符串数组），旧日记无该字段时 `getTags()` 兜底为 `[]`，
  `ensureTagField()` 在 init 做迁移
- 卡片正文下方显示标签胶囊（金色系），**点标签即筛选**
- 卡片 ⋯ 菜单新增「标签」项（现为 4 项：收藏 / 标签 / 重命名 / 删除）
- 标签编辑器弹窗：
  - 已有标签显示为 chip，点 × 移除
  - 输入后回车 / 点「添加」；输入框为胶囊造型
  - **常用标签建议**：汇总全部日记用过的标签按频次排序，点一下即添加
  - 限制最多 8 个、单个 ≤12 字，忽略大小写去重
- 筛选态：列表顶部显示「只看「xxx」」胶囊条，再点一次取消

### Fixed：分组视图下的卡片缺三大件（TAB3 遗留）
`renderMain` 有两条分支：`cur === '全部'`（按日期分组）与特定分组。
**特定分组分支的卡片模板是旧版**，没有 `.card-tags`、`.card-fav`、`.card-more`——
即：**在分组视图下看不到标签、收藏星标，连 ⋯ 按钮都没有。**

修复：抽出统一的 `App.cardHTML(d)`，两条分支共用。

### ⚠️ 三个连续踩坑（都值得记）
1. **`//` 注释吃掉单行压缩代码** —— 在 `renderMain`（单行）里用 `//` 写注释，
   把后面的筛选条插入语句整段注释掉了。**与之前 main.js 同一个坑，第二次犯。**
   教训：`js/*.js` 中压缩过的函数体**禁用 `//`**，必须注释就用 `/* */`。
2. **`const tf` 的 TDZ** —— 筛选条代码最初插到 `const tf = ...` 之前，
   运行时报 `Cannot access 'tf' before initialization`。
3. **「全部」分支末尾有 `return`** —— 只把插入写在函数末尾，
   「全部」视图（默认视图！）根本走不到。抽成 `paintFilterBar()`，
   在分支 `return` 前与函数末尾各调一次。

### Verification
- `test-tags.js`：31 通过 / 0 失败（新增）
- `test-cardmenu.js` 26（菜单项 3→4）/ `smoke.js` 129 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `verify-dist.js` 125，全通过
- 端到端：菜单 4 项 → 加 2 个标签 → 卡片显示 → 点标签筛选（剩 1 张）
- 产物：`dist/梓-记事本TAB4！.html`（153.5 KB）

---

## [4.3.1] - 收藏升级为「虚拟分组」（可从侧边栏进入）

### Context
用户澄清：收藏入口应在**侧边栏（三条横杠）**，而非卡片 ⋯ 菜单；
且收藏应是一个**真实可进入的页面 / 分组**，名叫「收藏」，
但**不属于普通分组**（不在顶栏分组管理里、不可重命名删除）。

### Added
- **常量 `App.FAV_GROUP = '__fav__'`**：虚拟分组标识。
  刻意**不放入 `settings.groups`**，因此：
  - 分组管理面板里不会出现（不能被重命名/删除）
  - 顶栏胶囊默认也不会出现
- **侧边栏快捷入口**：三条横杠 → 顶部新增「收藏」项，带金色星图标与计数，
  当前在收藏视图时高亮
- **`App.openFavGroup()`**：切到收藏视图并关闭侧边栏
- **顶栏收藏胶囊**：有收藏时才出现（金色系，区别于普通分组的绿色），
  方便一键直达；无收藏时自动隐藏
- **卡片左上角黄色星标**：从右上角移到左上角，加 drop-shadow 更醒目；
  有星标时标题右移让位（`:has()` + 退路）
- **空态专属文案**：「还没有收藏 / 在日记卡片上点『收藏』，就会出现在这里」

### Fixed
1. **收藏视图下新建日记会产生脏数据** —— `createNewDiary` 原样把
   `currentGroup`（此时是 `__fav__`）当作新日记的 `group`，
   会造出"分组为 __fav__ 却 fav=false"的孤儿日记，两边都看不到。
   已改为：虚拟分组不作为 group，回落到默认分组。
2. **收藏视图会被分组折叠误判** —— `isGroupFolded('__fav__')` 逻辑不适用，
   加 `!isFav` 短路跳过。
3. **侧边栏入口高亮/计数不同步** —— `toggleFav` / `openFavGroup` 后
   补 `renderSideQuick()` + `renderGroupBar()`。

### Verification
- `test-fav.js`：25 通过 / 0 失败（新增）
- `smoke.js` 129 / `test-tags.js` 31 / `test-cardmenu.js` 26 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `verify-dist.js` 139，全通过
- 端到端：侧边栏收藏 0 → 收藏 2 篇 → 计数 2、卡片 2 个星标 →
  进入后标题「收藏 2」、卡片 2 张、顶栏胶囊「收藏 2」
- 产物：`dist/梓-记事本TAB4！.html`（157.0 KB）

---

## [4.4.0] - 私密容器（AES-GCM 真加密）

### 三个设计问题（用户跳过选择，按推荐默认实现）
1. **二级密码 = 备用密码**：主密码 + 备用密码，任一正确即可进入。
   目的不是"更安全"，而是**防止忘记主密码被永久锁死**
2. **内容 AES-GCM 真加密**：复用 WebCrypto，加密后才写 localStorage。
   不隐藏了事 —— 没有密码，打开 DevTools 看到的也是密文
3. **忘记密码 = 不可恢复**：密码不上传、不保存、无后门。
   唯一出口是「忘记密码」→ 清空容器重设，**内容永久丢失**（界面已明确警告）

### 架构
```
口令 --PBKDF2(150k,SHA-256)--> 主密钥 --解密--> 数据密钥 --AES-GCM--> 日记内容
                                  ↑
                          验证块（加密固定串 MAGIC）
```
- **口令永不存储**：只存「验证块」（用该口令加密的固定明文）。
  能解开 = 口令正确。不存在"存了密码再比对"的泄露可能
- **数据密钥间接层**：内容用随机数据密钥加密，数据密钥再由口令加密。
  → **改密码时只需重加密数据密钥，不必重加密全部内容**（`vaultChangePwd`）
- **双份验证块/密钥**：主、备各一份，任一可解开同一数据密钥
- **会话态只存内存**：`App.vault.dk` 刷新即失效，下次要重新输密码

存储结构（`localStorage['notepad_diary_v2_vault']`）：
`{ v, salt, salt2, hasBackup, verify, verify2, dk, dk2, items[] }`

### Added
- 新增 `js/vault.js`（加密核心）+ `js/vault-ui.js`（界面）
- 侧边栏（三条横杠）→ 「私密容器」入口，锁图标 + 状态（未设置/锁定/已解锁）
- **首次设置**：主密码输入两次 + 可选备用密码（不足 4 位拒绝、两次不一致拒绝、
  备用与主密码相同拒绝）
- 解锁页：输入密码（回车提交），带「忘记密码」入口
- 已解锁：日记列表（复用卡片样式）、新建 / 编辑 / 删除 / 收藏
- `vaultChangePwd`：验证旧密码后换新，**内容不丢**
- 私密容器是虚拟分组 `__vault__`，不进 `settings.groups`（分组管理里不可见）

### Fixed（实现中）
**`id` 只存在于加密内容里** → `vaultList()` 解出的对象丢 `id`，
导致「更新变新增、删除找不到目标」。已把 `id` 写在密文包外层（`pack.id`）。

### ⚠️ 测试环境
- 所有测试文件的 `ORDER` 需加入 `vault.js` / `vault-ui.js`，
  遗漏会导致 `App.vaultExists is not a function`（已统一更新 6 处）
- `verify-dist.js` 主体非 async，**不能在其中 await 异步加密**；
  改为同步断言 + 由 `test-vault.js` 覆盖真实加解密往返
- `smoke.js` 中「JS 外链 10 个」断言需改为 12

### Verification
- `test-vault.js`：35 通过 / 0 失败（新增，覆盖：两次输入/主备双通道/
  落盘无明文无密码/未解锁拒绝读取/改密码内容不丢/清空重设）
- `smoke.js` 129 / `test-fav.js` 25 / `test-tags.js` 31 / `test-cardmenu.js` 26 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `verify-dist.js` 153，全通过
- 端到端：侧边栏「私密容器 未设置」→ 设密码 → 写入 → 落盘无明文、无密码
- 产物：`dist/梓-记事本TAB4！.html`（179.8 KB）

---

## [4.4.1] - 修私密容器布局溢出

### Fixed：三个溢出源
用户实测反馈「太大了，都溢出屏幕了」。定位到三处：

1. **工具条横向溢出**（主因）
   `.vb-title` 没有 `min-width:0`，长标题不收缩，把右侧「新建 / 锁定」
   两个按钮挤出屏幕。
   - `.vault-bar` / `.vb-title` 加 `min-width:0`
   - 标题加 `overflow:hidden` + `text-overflow:ellipsis`（再长也只显示省略号）
   - `.vb-actions` 加 `flex:0 0 auto`（按钮不参与挤压）

2. **编辑器高度撑出屏幕**
   原 `min-height:52vh` 是"增量"叠加：顶栏 + 分组栏已占去约 140px，
   再叠 52vh 必然超出一屏。
   - 改为 `height:calc(100vh - 260px)` + `max-height:60vh` + `min-height:180px`
   - 窄屏进一步调整：`≤430px` 用 `calc(100vh - 230px)`，`≤360px` 用 `215px`

3. **空态内边距过大**
   `.vault-empty` padding 由 `60px 20px` 收至 `36px 16px`，图标 2.4rem → 2rem

### Changed：窄屏按钮降级
`≤430px` 时「新建 / 锁定 / 保存」按钮文字隐藏（包进 `.nb-hide`），
只留图标 —— 实测工具条总宽从约 260px 降至约 194px，
360px 屏（可用 336px）与 375px 屏（可用 351px）均放得下。

弹窗也加了 `width:calc(100vw - 32px)`，窄屏不留白边溢出。

### Verification
- `smoke.js`：137 通过 / 0 失败（+8 条布局回归断言：
  min-width:0 / 省略号 / 按钮不收缩 / 不用固定 vh / max-height / 空态收小 / 窄屏隐藏文字 / 弹窗 calc）
- `test-fav.js` 25 / `test-tags.js` 31 / `test-cardmenu.js` 26 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `test-vault.js` 35 /
  `verify-dist.js` 153，全通过
- 产物：`dist/梓-记事本TAB4！.html`（181.2 KB）

---

## [4.4.2] - 锁定改小圆点 + 修孤儿分组（跨版本导入）

### Changed：私密容器「锁定」改小圆点
上轮把按钮文字藏了，但带边框的胶囊仍占约 60px，窄屏横向依旧紧。
改为 `icon-btn vb-lock`（32×32 圆形图标按钮，无文字），横向再省一半。

### Fixed：孤儿分组（用户实测反馈的核心 bug）
**现象**：从旧版本 / 分享链接导入日记后，卡片显示一个分组名，
但分组管理里**根本没有这个分组**，顶栏也没有 —— 想切回去都没入口。

**根因**：`ensureGroupField` 只处理「group 为空」的情况：
```js
App.state.diaries.forEach(d =>{ if (!d.group) d.group = def; });  // 只补空值
```
日记的 `group` 指向一个 **settings.groups 里不存在的分组**时（跨版本、
跨设备分享、旧数据迁移都会产生），原逻辑**完全不管**，
于是卡片照常渲染那个"幽灵分组"。

**修复**：孤儿分组并入 `settings.groups` —— 保留原分组名（不粗暴改成默认），
这样它在顶栏、分组管理里都真实存在，用户可见、可切、可管理：
```js
if (!d.group) d.group = def;
else if (d.group !== App.VAULT_GROUP && d.group !== App.FAV_GROUP
         && !groups.includes(d.group)) groups.push(d.group);
```
（两个虚拟分组 `__vault__` / `__fav__` 排除在外，它们不是真实分组）

**同时**：分享导入后补 `ensureGroupField() + saveSettings() + renderGroupBar()`，
新分组立刻出现在顶栏与分组管理，不用刷新。

### Verification
- `smoke.js`：146 通过 / 0 失败（+9：孤儿分组 5 条、圆点按钮 4 条）
- `test-fav.js` 25 / `test-tags.js` 31 / `test-cardmenu.js` 26 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `test-vault.js` 35 /
  `verify-dist.js` 153，全通过
- 端到端：导入 `group:'旧版分组A'` → 分组列表变为 `["默认","旧版分组A"]`、
  日记保留原分组、顶栏出现「旧版分组A 1」胶囊
- 产物：`dist/梓-记事本TAB4！.html`（182.2 KB）

---

## [4.4.3] - 孤儿分组：改为归入默认（简化 4.4.2 方案）

### Changed：回退 4.4.2 的「并入 groups」做法
4.4.2 把孤儿分组 push 进 `settings.groups`，用户指出**过于复杂**：
「直接不分组足不就得了吗？」

确实如此 —— 为一个不存在的分组**新建一个真分组**是多余的动作，
既污染分组列表，也违背「每篇只能属于一个分组」的简洁预期。

**改为**：
```js
if (!g || g === VAULT_GROUP || g === FAV_GROUP || !groups.includes(g)) d.group = def;
```
孤儿分组**直接归入默认分组**，不新建任何分组。

由于卡片渲染逻辑是「`group !== 默认` 才显示标签」，归入默认后
**卡片不显示任何分组标签** —— 视觉上就是"不分组"，正是预期效果。

### 对比
| 方案 | 分组列表 | 卡片标签 | 评价 |
|---|---|---|---|
| 4.4.2 并入 groups | 多出「旧版分组X」 | 显示该分组 | ❌ 污染列表 |
| **4.4.3 归入默认** | 不变 | 不显示 | ✅ 简洁 |

### Verification
- `smoke.js`：148 通过 / 0 失败（断言改为：归默认 / 不新建 / 数量不变 /
  已存在分组保留 / 虚拟分组归默认且不进列表）
- `test-fav.js` 25 / `test-tags.js` 31 / `test-cardmenu.js` 26 /
  `test-compress.js` 26 / `test-shortlink.js` 53 / `test-vault.js` 35 /
  `verify-dist.js` 153，全通过
- 端到端：导入 `group:'旧版分组X'` → 分组列表仍为 `["默认"]`、
  日记归默认、卡片无分组标签
- 产物：`dist/梓-记事本TAB4！.html`（182.2 KB）
