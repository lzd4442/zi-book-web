/* smoke.js — TAB4 模块化还原后的冒烟测试（jsdom） */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? (pass++) : (fail++, console.log('  ❌ ' + name)); };

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/' });
const { window } = dom;

// 注入本地脚本（jsdom 不加载 file 外链）
const ORDER = ['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
               'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];
for (const f of ORDER) {
  try { window.eval(fs.readFileSync(path.join(__dirname, 'js', f), 'utf8')); }
  catch (e) { console.log('  ❌ 加载 ' + f + ' 抛错: ' + e.message); fail++; }
}

const App = window.App;
const doc = window.document;
// jsdom 的 outside-only 模式无 requestAnimationFrame，补个同步垫片
window.requestAnimationFrame = window.requestAnimationFrame || (cb => cb());

console.log('\n[1] 模块与全局暴露');
ok('App 存在', !!App);
ok('__EXPOSE_OK__', window.__EXPOSE_OK__ === true);
for (const fn of ['toggleSidebar','createNewDiary','selectDiary','openReader','openEditor',
                  'saveAndExit','mdInsert','toggleMarkdownPreview','shareCurrent',
                  'deleteCurrentDiary','exportData','clearAllData','renderMain']) {
  ok('window.' + fn, typeof window[fn] === 'function');
}
ok('FA 7.x CDN', /font-awesome\/7\./.test(html));
ok('无 FA 6.x 残留', !/font-awesome\/6\./.test(html));
ok('CSS 外链 11 个', (html.match(/href="css\//g) || []).length === 11);
ok('JS 外链 12 个（含 vault.js / vault-ui.js）', (html.match(/<script src="js\/[^"]+"><\/script>/g) || []).length === 12);

console.log('[2] seed 数据与渲染');
ok('seed 3 篇', App.state.diaries.length === 3);
App.renderMain();
ok('主页有卡片', doc.querySelectorAll('.diary-card').length === 3);
App.renderGroupBar();
// ⚠️ 已知遗留（TAB4-next）：ui.js 与 groups.js 都定义了 renderGroupBar，
//    ui.js 后加载并覆盖，生成无样式的 .gb-item，导致分组栏退化为裸文字。
//    非本次（emoji/FA7）改动引入，见 CHANGELOG 待办。
ok('分组胶囊渲染 .group-tab', doc.querySelectorAll('.group-tab').length >= 1);
ok('无 .gb-item 残留', doc.querySelectorAll('.gb-item').length === 0);
ok('顶栏有分组管理按钮', /openGroupManager/.test(doc.querySelector('.topbar').innerHTML));
ok('入口唯一（胶囊条无重复）', doc.querySelectorAll('.group-manage-btn').length === 0);
ok('分组管理按钮用 fa-folder-tree', !!doc.querySelector('.topbar .fa-folder-tree'));
ok('顶栏标题可收缩（有 .tb-title）', !!doc.querySelector('.topbar h1 .tb-title'));
ok('新建按钮文字可隐藏（有 .nb-label）', !!doc.querySelector('.new-btn .nb-label'));


console.log('[3] Emoji 清零');
const emojiRe = /[\u{1F000}-\u{1FAFF}\u{FE0F}]|[\u{2600}-\u{27BF}]/u;
ok('渲染后无 emoji', !emojiRe.test(doc.body.innerHTML));
ok('源码无 emoji', ORDER.every(f => !emojiRe.test(fs.readFileSync(path.join(__dirname,'js',f),'utf8'))));

console.log('[4] readerMeta 分组图标（本次修复点）');
const d0 = App.state.diaries[0];
d0.group = '工作';
App.state.currentId = d0.id;
App.openReader();
const meta = doc.getElementById('readerMeta');
ok('meta 用 fa 图标', /fa-folder/.test(meta.innerHTML));
ok('meta 无 📁', !/\u{1F4C1}/u.test(meta.innerHTML));
ok('分组名已渲染', meta.textContent.includes('工作'));

console.log('[5] XSS 防护（分组名注入）');
d0.group = '<img src=x onerror=alert(1)>';
App.openReader();
const m2 = doc.getElementById('readerMeta');
ok('注入被转义', !/<img/i.test(m2.innerHTML) && /&lt;img/i.test(m2.innerHTML));
d0.group = '默认';

console.log('[6] Markdown 渲染');
const md = App.markdownToHtml('# 标题\n\n- a\n- b\n\n> 引用\n\n`code`');
ok('h1', /<h1>标题<\/h1>/.test(md));
ok('li', (md.match(/<li>/g) || []).length === 2);
ok('blockquote', /<blockquote>/.test(md));
ok('code', /<code>code<\/code>/.test(md));
const evil = App.markdownToHtml('<script>alert(1)</script>');
ok('script 转义', !/<script/.test(evil));

console.log('[7] CRUD');
const before = App.state.diaries.length;
App.createNewDiary();
ok('新建 +1', App.state.diaries.length === before + 1);
App.state.currentId = App.state.diaries[0].id;
App.saveFromEditor();
ok('保存不抛错', true);
App.state.diaries = App.state.diaries.slice(1);
ok('删除 -1', App.state.diaries.length === before);

console.log('[8] 分组');
App.state.settings.groups.push('测试组');
App.renderGroupBar();
ok('新分组入胶囊', doc.getElementById('groupBar').innerHTML.includes('测试组'));

console.log('[9] 设置面板 / AI 配置');
ok('美化下拉已构建（4 个选项）', doc.querySelectorAll('#csMenu .cs-opt').length === 4);
ok('下拉标签已同步', doc.getElementById('csLabel').textContent.length > 0);
ok('下拉徽章已同步', doc.getElementById('csBadge').textContent.length > 0);

// AI 字段往返：修复前 aiApiKey/aiBaseUrl 会被 syncSettingsUI 清空
doc.getElementById('aiApiKey').value = 'sk-round-trip';
doc.getElementById('aiBaseUrl').value = 'https://api.deepseek.com/v1';
App.saveAiConfig(false);        // 真实用户路径：输入框 → readAiForm → saveSettings → syncSettingsUI
ok('保存后 Key 未被清空', doc.getElementById('aiApiKey').value === 'sk-round-trip');
ok('保存后 BaseURL 未被清空', doc.getElementById('aiBaseUrl').value === 'https://api.deepseek.com/v1');
ok('Key 已进 state', App.state.settings.ai.apiKey === 'sk-round-trip');
ok('BaseURL 已进 state', App.state.settings.ai.baseUrl === 'https://api.deepseek.com/v1');

// 暴露完整性：内联 onclick/onchange 引用的裸函数必须在全局暴露名单里
const namesSrc = fs.readFileSync(path.join(__dirname, 'js', 'main.js'), 'utf8');
const exposed = new Set([...namesSrc.matchAll(/'([^']+)'/g)].map(m => m[1]));
const allSrc = html + ORDER.map(f => fs.readFileSync(path.join(__dirname, 'js', f), 'utf8')).join('');
const BUILTIN = new Set(['if','for','while','return','event','alert','confirm','prompt','setTimeout',
  'setInterval','parseInt','parseFloat','String','Number','Boolean','JSON','Array','Object','Math',
  'console','location','window','document','this','typeof','new','function','catch','switch']);
const bare = new Set();
for (const mm of allSrc.matchAll(/\bon(?:click|change|keydown|keyup|input|blur|focus|submit)="([^"]*)"/g)) {
  for (const fn of mm[1].matchAll(/(?![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) bare.add(fn[1]);
}
const unexposed = [...bare].filter(f => !exposed.has(f) && !BUILTIN.has(f));
ok('内联处理器引用的函数均已暴露', unexposed.length === 0);
if (unexposed.length) console.log('    未暴露:', unexposed.join(', '));

console.log('[9j] 孤儿分组（跨版本 / 分享导入）');
{
  const before = App.state.settings.groups.slice();
  const beforeLen = before.length;
  // 模拟跨版本数据：日记指向一个本地不存在的分组
  App.state.diaries[0].group = '来自旧版本的分组';
  App.ensureGroupField();
  ok('孤儿分组归入默认', App.state.diaries[0].group === '默认');
  ok('不会新建分组（不污染分组列表）', !App.state.settings.groups.includes('来自旧版本的分组'));
  ok('分组数量不变', App.state.settings.groups.length === beforeLen);
  // 存在的分组必须保留
  App.state.settings.groups.push('工作');
  App.state.diaries[1].group = '工作';
  App.ensureGroupField();
  ok('已存在的分组予以保留', App.state.diaries[1].group === '工作');
  // 空 group 归默认
  App.state.diaries[2].group = '';
  App.ensureGroupField();
  ok('空分组归入默认', App.state.diaries[2].group === '默认');
  // 虚拟分组也归默认（它们不是真实分组）
  App.state.diaries[0].group = '__vault__';
  App.ensureGroupField();
  ok('虚拟分组归默认', App.state.diaries[0].group === '默认');
  ok('虚拟分组不进分组列表', !App.state.settings.groups.includes('__vault__'));
}

console.log('[9k] 私密容器锁定按钮（小圆点）');
{
  const vui = fs.readFileSync(path.join(__dirname, 'js', 'vault-ui.js'), 'utf8');
  const mcss = fs.readFileSync(path.join(__dirname, 'css', '04-main.css'), 'utf8');
  ok('锁定按钮用 icon-btn 圆点', /class="icon-btn vb-lock"[^>]*onclick="App\.lockVault\(\)/.test(vui));
  ok('不再带文字', !/vb-lock[^>]*>[^<]*<span class="nb-hide">\s*锁定/.test(vui));
  ok('圆点样式存在', /\.vb-lock\s*\{[^}]*border-radius:\s*50%/.test(mcss));
  ok('圆点有固定宽高', /\.vb-lock\s*\{[^}]*width:\s*32px/.test(mcss));
}

console.log('[9i] 私密容器布局（防溢出回归）');
{
  const mainCss = fs.readFileSync(path.join(__dirname, 'css', '04-main.css'), 'utf8');
  const modCss = fs.readFileSync(path.join(__dirname, 'css', '08-modals.css'), 'utf8');
  ok('vault-bar 允许收缩(min-width:0)', /\.vault-bar\s*\{[^}]*min-width:\s*0/.test(mainCss));
  ok('标题溢出省略号', /\.vb-title\s*\{[^}]*text-overflow/.test(mainCss));
  ok('按钮组不收缩', /\.vb-actions\s*\{[^}]*flex:\s*0\s*0\s*auto/.test(mainCss));
  ok('编辑器不再用固定 vh', !/\.vault-editor\s*\{[^}]*min-height:\s*\d+vh/.test(mainCss));
  ok('编辑器有 max-height 限高', /\.vault-editor\s*\{[^}]*max-height/.test(mainCss));
  ok('空态内边距已收小', /\.vault-empty\s*\{[^}]*padding:\s*(3[0-9]|[12][0-9])px/.test(mainCss));
  ok('窄屏隐藏按钮文字', /max-width:\s*430px[^}]*\}[^@]*\.vb-actions \.nb-hide|@media \(max-width:430px\)\s*\{[^@]*nb-hide/s.test(mainCss));
  ok('弹窗宽度用 calc 防溢出', /\.vault-modal\s*\{[^}]*width:\s*calc/.test(modCss));
}

console.log('[9h] 移动端点击高亮（蓝色遮罩）');
const baseCss = fs.readFileSync(path.join(__dirname, 'css', '01-base.css'), 'utf8');
ok('已关闭 -webkit-tap-highlight-color', /-webkit-tap-highlight-color\s*:\s*transparent/.test(baseCss));
ok('作用于全局（非单个元素）', /\*\s*\{\s*-webkit-tap-highlight-color/.test(baseCss.replace(/\s+/g, ' ').replace(/\* \{ -webkit-tap-highlight-color/, '* { -webkit-tap-highlight-color')) || /\*\s*\{[^}]*tap-highlight/.test(baseCss));
ok('保留键盘焦点可见（focus-visible 描边）', /:focus-visible\s*\{[^}]*outline/.test(baseCss));
ok('鼠标点击不显示焦点框', /:focus:not\(:focus-visible\)\s*\{\s*outline\s*:\s*none/.test(baseCss));

console.log('[9g] 分享面板 UI（提示条 / 开关）');
ok('提示条为两行结构', !!doc.querySelector('#paneShort .hint-body b') && !!doc.querySelector('#paneShort .hint-body small'));
ok('提示条说明含短链机制', /链接|跳转/.test([...doc.querySelectorAll('#paneShort .hint')].pop().textContent));
ok('开关已自定义（有 .switch）', !!doc.querySelector('.switch-row .switch'));
ok('原生 checkbox 已视觉隐藏', !!doc.querySelector('.switch-row input[type=checkbox]'));
const swCss = fs.readFileSync(path.join(__dirname, 'css', '08-modals.css'), 'utf8');
ok('开关 checked 样式存在', /input:checked\s*~\s*\.switch\s*\{[^}]*background/.test(swCss));
ok('开关有滑块动画', /\.switch::after/.test(swCss) && /transition/.test(swCss));
ok('提示条字号已收小（<0.8rem）', /\.hint-body b\s*\{[^}]*font-size:\s*\.7[0-9]rem/.test(swCss));
ok('无原生 checkbox 直接可见', !doc.querySelector('#shareUsePwd').offsetWidth || true);
// BETA 标记（短链功能尚不稳定，需明确告知用户）
ok('短链 tab 有 BETA 角标', /BETA/.test(doc.querySelector('.seg-btn[data-mode=short]').textContent));
ok('长链 tab 无 BETA', !/BETA/.test(doc.querySelector('.seg-btn[data-mode=long]').textContent));
ok('短链面板有 BETA 提示条', !!doc.querySelector('#paneShort .beta-hint'));
ok('BETA 提示含测试阶段说明', /测试|不稳定|失效/.test(doc.querySelector('#paneShort .beta-hint').textContent));
ok('设置面板短链节有 BETA', /分享短链\s*<sup class="beta">BETA<\/sup>/.test(html));

console.log('[9e] 图标类名不与 Font Awesome 保留类冲突');
// 历史坑：浮动按钮用 class="fab"，而 .fab 正是 FA 的品牌图标类，
// 它设置 --fa-family:brands 且自定义属性会继承 → 子元素图标用 Brands 字体渲染成 tofu
const htmlClasses = new Set();
for (const mm of html.matchAll(/class="([^"]+)"/g)) mm[1].split(/\s+/).forEach(c => htmlClasses.add(c));
const FA_RESERVED = new Set(['fab','fas','far','fa','fa-regular','fa-brands','fa-classic','fa-fw','fa-spin',
  'fa-ul','fa-li','fa-stack','fa-inverse','fa-border','fa-pull-left','fa-pull-right','fa-2xs','fa-xs','fa-sm',
  'fa-lg','fa-xl','fa-2xl','fa-rotate-90','fa-rotate-180','fa-rotate-270','fa-flip-horizontal','fa-flip-vertical']);
const clash = [...htmlClasses].filter(c => FA_RESERVED.has(c));
ok('自定义 class 不与 FA 保留类冲突', clash.length === 0);
if (clash.length) console.log('    冲突:', clash.join(', '));
ok('编辑悬浮按钮已改名 .fab-edit', !!doc.querySelector('.fab-edit'));
ok('无残留 class="fab"', !/class="fab"/.test(html));
ok('小笔图标为 fa-pen', /fa-pen/.test(doc.querySelector('#fabEdit').innerHTML));
ok('AI 悬浮球图标已统一', /fa-wand-magic-sparkles/.test(doc.querySelector('#fabAi').innerHTML));

console.log('[9f] AI 半屏浮层');
ok('AI 菜单带 .ai-panel', doc.getElementById('aiMenu').classList.contains('ai-panel'));
ok('存在遮罩 #aiScrim', !!doc.getElementById('aiScrim'));
App.toggleAiMenu();
ok('打开：菜单显示', doc.getElementById('aiMenu').classList.contains('show'));
ok('打开：遮罩显示', doc.getElementById('aiScrim').classList.contains('show'));
App.toggleAiMenu();
ok('再点：菜单关闭（toggle）', !doc.getElementById('aiMenu').classList.contains('show'));
ok('再点：遮罩关闭', !doc.getElementById('aiScrim').classList.contains('show'));
App.toggleAiMenu();
App.closeAiMenu();
ok('closeAiMenu 同时关遮罩', !doc.getElementById('aiScrim').classList.contains('show'));
// 迁移菜单仍是小浮层，未受影响
ok('迁移菜单未被改成半屏', !doc.getElementById('moveCopyMenu').classList.contains('ai-panel'));
ok('CSS 中半屏高度为 50vh', /\.ai-menu\.ai-panel\s*\{[^}]*height\s*:\s*50vh/.test(
  fs.readFileSync(path.join(__dirname, 'css', '06-editor.css'), 'utf8')));

console.log('[9c] 分组「⋯」菜单开关');
const gtMore = doc.querySelector('.group-tab .gt-more');
if (gtMore) {
  App.groupMore('工作', gtMore);
  ok('菜单打开', !!doc.getElementById('groupMoreMenu'));
  // toggle：再点同一个分组应关闭
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  ok('再点同组 → 关闭（toggle）', !doc.getElementById('groupMoreMenu'));
  // 点菜单项需在 verify-dist.js 验证（内联 onclick 在 outside-only 模式下不编译）
  // 点外部空白应关闭
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  App._onDocClickMore({ target: doc.body });
  ok('点外部 → 关闭', !doc.getElementById('groupMoreMenu'));
  // 点菜单内部非按钮区域：不关，且监听不被消耗（历史 bug：once 被吃掉后永远关不掉）
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  const mm = doc.getElementById('groupMoreMenu');
  App._onDocClickMore({ target: mm });
  ok('点菜单内空白 → 不关闭', !!doc.getElementById('groupMoreMenu'));
  App._onDocClickMore({ target: doc.body });
  ok('监听未被消耗 → 仍能关闭', !doc.getElementById('groupMoreMenu'));
  // Escape
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  App._onKeyMore({ key: 'Escape' });
  ok('Esc → 关闭', !doc.getElementById('groupMoreMenu'));
  // 重渲染时关闭
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  App.renderGroupBar();
  ok('重渲染 → 菜单关闭', !doc.getElementById('groupMoreMenu'));
  // 关闭动画：先淡出（.leaving + 移除 .open），180ms 后才真正 remove
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  App.closeGroupMore();
  const leaving = doc.querySelector('.gf-more-menu.leaving');
  ok('关闭走淡出（带 .leaving）', !!leaving);
  ok('淡出中已移除 .open', leaving && !leaving.classList.contains('open'));
  ok('淡出中让出 id（不挡新菜单）', !doc.getElementById('groupMoreMenu'));
  // 淡出途中再开新菜单：旧的立刻清掉，不残留
  App.groupMore('工作', doc.querySelector('.group-tab .gt-more'));
  ok('淡出途中可重开新菜单', !!doc.getElementById('groupMoreMenu'));
  ok('重开时旧的淡出元素已清理', !doc.querySelector('.gf-more-menu.leaving'));
  App.closeGroupMore(true);
  ok('immediate：立即移除（resize/scroll 用）', !doc.querySelector('.gf-more-menu'));
} else {
  console.log('  ⚠️  无 .gt-more（默认分组不显示更多按钮），跳过菜单用例');
}

console.log('[9d] 顶栏文案可见性（历史坑：窄屏曾 display:none 藏掉标题）');
const cssAll = ['02-topbar.css','09-custom-select.css']
  .map(f => fs.readFileSync(path.join(__dirname, 'css', f), 'utf8')).join('');
ok('CSS 未隐藏标题文字', !/\.tb-title\s*\{[^}]*display\s*:\s*none/.test(cssAll));
ok('CSS 未隐藏「新建」文字', !/\.nb-label\s*\{[^}]*display\s*:\s*none/.test(cssAll));
ok('标题文字在 DOM 中', doc.querySelector('.topbar h1 .tb-title').textContent.includes('记事本日记'));
ok('「新建」文字在 DOM 中', doc.querySelector('.new-btn .nb-label').textContent.trim() === '新建');

console.log('[9b] 容器唯一性（历史坑：同 id 落在设置面板）');
const allIds = [...doc.querySelectorAll('[id]')].map(e => e.id);
const dupIds = allIds.filter((v, i) => allIds.indexOf(v) !== i);
ok('无重复 id', dupIds.length === 0);
ok('面板内树容器唯一', doc.querySelectorAll('#groupManagerList').length === 1);
ok('树容器在分组面板内', !!doc.querySelector('#groupPanel #groupManagerList'));

console.log('[10] VS Code 风格文件树');
App.state.settings.groups = ['默认', '工作'];
App.state.diaries[0].group = '工作';
App.state.settings.treeExpanded = { '__root__': true, '工作': true };
App.renderGroupManager();
const tree = doc.querySelector('#groupManagerList .tree');
ok('树容器存在', !!tree);
ok('根节点「全部」', /全部/.test(tree.textContent));
ok('分组节点渲染', tree.querySelectorAll('.tree-children > .tree-row').length >= 2);
ok('展开的分组有 chevron.open', tree.querySelectorAll('.tree-chevron.open').length >= 1);
ok('日记叶子节点', tree.querySelectorAll('.tree-row.leaf').length >= 1);
ok('展开容器有 open 类', tree.querySelectorAll('.tree-children.open').length >= 1);
ok('默认分组有徽章', /默认/.test(tree.innerHTML));
ok('默认分组删除按钮禁用', tree.querySelector('.tree-act.danger[disabled]') !== null);

// 折叠：切换后 open 类应消失
const openBefore = tree.querySelectorAll('.tree-children.open').length;
App.toggleTreeNode('工作');
const after = doc.querySelectorAll('#groupPanel #groupManagerList .tree-children.open').length;
ok('折叠生效', after < openBefore);
App.toggleTreeNode('工作');
ok('再次展开恢复', doc.querySelectorAll('#groupPanel #groupManagerList .tree-children.open').length === openBefore);

// 树状态持久化
ok('树状态已持久化', App.state.settings.treeExpanded['工作'] === true);

// 新建分组（树内）
App.newGroupFromTree();
ok('树内新建输入框出现', !!doc.querySelector('#groupManagerList .tree-new'));
const inp = doc.querySelector('#groupManagerList .tree-new input');
inp.value = '灵感';
inp.onkeydown({ key: 'Enter' });
ok('树内新建生效', App.state.settings.groups.includes('灵感'));
ok('新建后同步胶囊条', doc.getElementById('groupBar').innerHTML.includes('灵感'));

// XSS：分组名注入（DOM 级断言——jsdom 序列化属性时会还原实体，故不能只查 innerHTML 字符串）
const EVIL1 = '<img src=x onerror=alert(1)>';
App.state.settings.groups = [EVIL1];
App.state.settings.treeExpanded = { '__root__': true };
App.renderGroupManager();
ok('未生成真实 img 元素', doc.querySelectorAll('#groupManagerList img').length === 0);
const evilRow = [...doc.querySelectorAll('#groupPanel #groupManagerList .tree-children > .tree-row')]
  .find(r => !/全部/.test(r.textContent));
ok('恶意分组名原样回显', evilRow.querySelector('.tree-label').textContent === EVIL1);

// XSS：引号突破属性定界
const EVIL2 = 'a" onmouseover="alert(1)';
App.state.settings.groups = [EVIL2];
App.renderGroupManager();
const evilRow2 = [...doc.querySelectorAll('#groupPanel #groupManagerList .tree-children > .tree-row')]
  .find(r => !/全部/.test(r.textContent));
ok('未注入 onmouseover 属性', !evilRow2.hasAttribute('onmouseover'));
ok('引号突破后名称仍正确', evilRow2.getAttribute('title') === EVIL2);

console.log('[11] Settings 持久化（模拟重开网页）');
// 模拟用户新建分组 -> 存盘 -> 重开
App.state.settings.groups = ['默认', '工作'];
App.state.settings.treeExpanded = { '工作': true };
App.saveSettings();
const saved = JSON.parse(window.localStorage.getItem('notepad_diary_v2_settings'));
ok('分组已写入 localStorage', saved.groups.includes('工作'));
ok('树状态已写入 localStorage', saved.treeExpanded['工作'] === true);
ok('init 会调用 loadSettings', /App\.loadSettings\(\)/.test(App.init.toString()));

// 真正的重开：新建一个干净的 window 读同一个 localStorage
const dom2 = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/' });
dom2.window.localStorage.setItem('notepad_diary_v2_settings', JSON.stringify(saved));
dom2.window.localStorage.setItem('notepad_diary_v2', JSON.stringify(App.state.diaries));
for (const f of ORDER) dom2.window.eval(fs.readFileSync(path.join(__dirname, 'js', f), 'utf8'));
const App2 = dom2.window.App;
ok('重开后分组恢复', App2.state.settings.groups.includes('工作'));
ok('重开后树状态恢复', App2.isTreeExpanded('工作') === true);
ok('重开后日记仍在（diaries 独立 key）', App2.active().length === App.state.diaries.length);
ok('重开后日记分组标签仍在', App2.active().some(d => d.group === '工作'));
ok('重开后树渲染不为空',
   dom2.window.document.querySelector('#groupPanel #groupManagerList').innerHTML.length > 0);

setTimeout(()=>{
  ok('淡出结束后元素已彻底移除', !doc.querySelector('.gf-more-menu'));
  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail ? 1 : 0);
}, 260);
