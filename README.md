# 字·日记 (zi-book)

纯前端的本地日记本。零构建、零后端、数据只存在你自己的浏览器里。

支持 Markdown 写作、分组与标签、AI 润色续写、加密保险箱、以及带口令保护的分享链接。

## 快速开始

### 直接用

下载 `dist/zi-book.html`，双击用浏览器打开即可 —— 单文件版包含全部代码和样式，不需要任何服务器。

### 本地开发

```bash
npm install          # 只有测试需要依赖（jsdom）
python3 -m http.server 8080
# 访问 http://localhost:8080
```

建议用本地服务器而不是 `file://`，因为部分浏览器在 `file://` 下对 `localStorage` 的行为有差异。

## 功能

| 模块 | 说明 |
|---|---|
| Markdown 编辑 | 零依赖 Markdown 渲染器，标题/粗体/斜体/删除线/代码块/引用/列表/链接图片 |
| 分组 | 多分组胶囊条，支持折叠、拖拽排序（`js/groups.js`） |
| 标签 | 标签编辑器 + 按标签筛选（`js/groups.js`） |
| 收藏 | 虚拟分组，单独入口，不混入分组列表 |
| AI 辅助 | 润色 / 续写，支持 OpenAI、DeepSeek、智谱 GLM 与自定义 OpenAI 兼容端点（`js/ai.js`） |
| 加密保险箱 | 口令派生密钥（AES-GCM + PBKDF2），内容加密后存本地（`js/vault.js`） |
| 分享 | 长链 / 短链，可选口令保护；短链走 zip1.io（`js/share.js`） |
| 导入导出 | JSON 全量导入导出，便于备份迁移 |
| 深浅主题 | 跟随系统，可手动切换 |

## 分享链接怎么用

分享链接需要知道「别人点开后跳回哪里」，所以必须先确定一个公开可访问的应用地址：

1. 把 `dist/zi-book.html` 部署到任意静态托管（Surge / Netlify / GitHub Pages / Vercel 都行）
2. 打开「设置 → 分享短链」，把应用网址填进去（例如 `https://your-app.example.com`）
3. 之后生成长链 / 短链都会带上这个地址

> 本地 `file://` 打开时没有可用的回跳地址，程序会明确提示你在设置里填写，不会生成打不开的链接。

## 目录结构

```
zi-book/
├── index.html          # 页面骨架 + 视图容器
├── css/                # 按功能区块拆分，01~11 编号即加载顺序
│   ├── 01-base.css         # :root 主题变量 + 重置
│   ├── 02-topbar.css       # 顶栏
│   ├── 03-sidebar.css      # 侧边栏日记列表
│   ├── 04-main.css         # 主页（欢迎/卡片/日期分组）
│   ├── 05-reader.css       # 阅读模式
│   ├── 06-editor.css       # 编辑器
│   ├── 07-settings.css     # 设置面板 + AI 配置
│   ├── 08-modals.css       # 分享/导入/确认弹窗
│   ├── 09-custom-select.css# 美化圆角下拉框
│   ├── 10-groups.css       # 分组胶囊条
│   └── 11-markdown.css     # Markdown 渲染 + 工具栏
├── js/                 # 依赖顺序严格，IIFE 挂载到 window.App
│   ├── core.js          # 全局状态、持久化、工具函数
│   ├── markdown.js      # 零依赖 Markdown → HTML
│   ├── groups.js        # 分组与标签管理
│   ├── ai.js            # AI 服务商配置与调用
│   ├── share.js         # 压缩/加密/分享/短链
│   ├── customSelect.js  # 美化圆角下拉框
│   ├── ui.js            # 渲染 / CRUD / 设置
│   ├── vault.js         # 保险箱加密逻辑
│   ├── vault-ui.js      # 保险箱界面
│   ├── movecopy.js      # 移动/复制
│   ├── markdown-live.js # 编辑器实时预览
│   └── main.js          # 初始化 + 全局事件
├── dist/zi-book.html    # 打包产物（单文件，双击即用）
├── pack.js              # 打包脚本
├── smoke.js             # 源码模式集成测试
├── verify-dist.js       # 产物验收
└── test-*.js            # 专项测试
```

## 脚本

| 命令 | 作用 |
|---|---|
| `npm test` | 跑全部测试（源码模式 + 压缩 + 短链 + 卡片菜单 + 标签 + 收藏 + 保险箱） |
| `npm run build` | `pack.js`，把 CSS/JS 内联成单文件产物 |
| `npm run verify` | `verify-dist.js`，用 jsdom 真实运行产物做验收 |
| `npm run release` | 打包 + 全套验收，一条龙 |

## 开发约束

1. **CSS 加载顺序不可调整** —— 11 个文件按编号加载，级联顺序与原始单文件逐字符一致。
2. **JS 依赖顺序不可打乱** —— `core → markdown → groups → ai → share → vault → customSelect → ui → movecopy → markdown-live → vault-ui → main`。
3. **改完源码必须重新打包** —— `node pack.js`，不要直接改 `dist/` 里的文件，会被下次打包覆盖。
4. CDN 外链（Font Awesome 7.3.1、qrcodejs）**保留不内联**，否则离线打不开且体积暴涨。

## 数据与隐私

- 所有日记存在浏览器 `localStorage`，键名 `notepad_diary_v2`，**不会上传到任何服务器**。
- 只有你主动点「生成短链」时，内容才会被提交给短链服务（zip1.io）—— 想完全离线就用长链。
- AI 功能需要你自己在设置里填 API Key，Key 只存在本地。
- 保险箱内容用 PBKDF2(150k, SHA-256) 派生密钥 + AES-GCM 加密。

## License

MIT
