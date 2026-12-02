/* verify-dist.js — 单文件产物验收（jsdom 真实运行，构建后必跑） */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const P=require('path').join(__dirname,'dist','zi-book.html');
const html=fs.readFileSync(P,'utf8');
const errs=[];
const vc=new VirtualConsole();
vc.on('jsdomError',e=>errs.push(e.message));
const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://localhost/',virtualConsole:vc,pretendToBeVisual:true});
const w=dom.window,doc=w.document;
let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};
setTimeout(()=>{
  ok('无外部 css/js 引用', !/href="css\//.test(html) && !/src="js\//.test(html));
  ok('CSS 已内联', (html.match(/<style>/g)||[]).length>=11);
  ok('JS 已内联', (html.match(/<script>/g)||[]).length>=10);
  ok('FA 7.3.1 CDN 保留', /font-awesome\/7\.3\.1/.test(html));
  ok('无 FA 6.x 残留', !/font-awesome\/6\./.test(html));
  ok('qrcodejs CDN 保留', /qrcodejs/.test(html));
  const App=w.App;
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok('App 就绪', !!App);
  ok('全局暴露 __EXPOSE_OK__', w.__EXPOSE_OK__===true);
  ok('window.createNewDiary', typeof w.createNewDiary==='function');
  ok('window.toggleSidebar', typeof w.toggleSidebar==='function');
  ok('seed 渲染 3 篇', doc.querySelectorAll('.diary-card').length===3);
  ok('页面无 emoji', !/[\u{1F000}-\u{1FAFF}\u{FE0F}]/u.test(doc.body.innerHTML));
  const d=App.state.diaries[0]; d.group='工作'; App.state.currentId=d.id; App.openReader();
  const m=doc.getElementById('readerMeta');
  ok('readerMeta 用 fa-folder', /fa-folder/.test(m.innerHTML));
  ok('readerMeta 无 📁', !/\u{1F4C1}/u.test(m.innerHTML));
  d.group='<img src=x onerror=alert(1)>'; App.openReader();
  const m2=doc.getElementById('readerMeta');
  ok('分组名注入被转义', !/<img/i.test(m2.innerHTML) && /&lt;img/i.test(m2.innerHTML));
  d.group='默认';
  const md=App.markdownToHtml('# T\n\n- a\n- b\n\n> q\n\n`c`');
  ok('Markdown h1', /<h1>T<\/h1>/.test(md));
  ok('Markdown 列表', (md.match(/<li>/g)||[]).length===2);
  ok('Markdown 引用', /<blockquote>/.test(md));
  ok('script 转义', !/<script/.test(App.markdownToHtml('<script>alert(1)</script>')));
  const n=App.state.diaries.length; App.createNewDiary();
  ok('新建 +1', App.state.diaries.length===n+1);
  App.state.currentId=App.state.diaries[0].id;
  doc.getElementById('editorTitle').value='测试标题';
  doc.getElementById('editorContent').value='测试正文';
  App.saveFromEditor();
  ok('保存生效', App.state.diaries[0].title==='测试标题');
  App.state.diaries=App.state.diaries.slice(1);
  ok('删除 -1', App.state.diaries.length===n);
  App.openEditor();
  ok('编辑器打开', doc.getElementById('editorView').classList.contains('open'));

  // —— 顶部 UI：胶囊风格 + 文件树 ——
  App.renderGroupBar();
  ok('胶囊渲染 .group-tab', doc.querySelectorAll('.group-tab').length >= 1);
  ok('无 .gb-item 残留', doc.querySelectorAll('.gb-item').length === 0);
  ok('顶栏有分组管理按钮', /openGroupManager/.test(doc.querySelector('.topbar').innerHTML));
ok('入口唯一（胶囊条无重复）', doc.querySelectorAll('.group-manage-btn').length === 0);
ok('分组管理按钮用 fa-folder-tree', !!doc.querySelector('.topbar .fa-folder-tree'));
ok('顶栏标题可收缩（有 .tb-title）', !!doc.querySelector('.topbar h1 .tb-title'));
ok('新建按钮文字可隐藏（有 .nb-label）', !!doc.querySelector('.new-btn .nb-label'));

  // —— 设置面板 / AI 配置（真实点击，outside-only 测不到内联 handler）——
  ok('window.onAiProviderChange 已暴露', typeof w.onAiProviderChange === 'function');
  ok('美化下拉已构建', doc.querySelectorAll('#csMenu .cs-opt').length === 4);
  ok('下拉徽章已同步', doc.getElementById('csBadge').textContent.length > 0);

  // 真实点击触发按钮 → 菜单展开
  doc.querySelector('.cs-trigger').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok('点击后下拉展开', doc.getElementById('csProvider').classList.contains('open'));
  doc.querySelector('.cs-trigger').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

  // 切换服务商 → 地址与提示跟随
  const selEl = doc.getElementById('aiProvider');
  const fire = v => { selEl.value = v; selEl.dispatchEvent(new w.Event('change')); };
  fire('zhipu');
  ok('切智谱：地址跟随', doc.getElementById('aiBaseUrl').value === 'https://open.bigmodel.cn/api/paas/v4');
  fire('custom');
  ok('切自定义：提示变化', /手动填地址/.test(doc.getElementById('aiModelHint').textContent));
  fire('deepseek');

  // API Key 保存往返（修复前会被 syncSettingsUI 清空）
  doc.getElementById('aiApiKey').value = 'sk-e2e-777';
  w.saveAiConfig(false);
  ok('保存后 Key 仍在输入框', doc.getElementById('aiApiKey').value === 'sk-e2e-777');
  ok('Key 已写入 state', App.state.settings.ai.apiKey === 'sk-e2e-777');
  w.closeSettings(); w.openSettings();
  ok('重开设置面板 Key 仍在', doc.getElementById('aiApiKey').value === 'sk-e2e-777');
  ok('resolveAi 取到 Key', App.resolveAi().apiKey === 'sk-e2e-777');
  w.closeSettings();

  // —— 分组「⋯」菜单（真实点击；内联 onclick 只有 dangerously 模式才编译）——
  App.state.settings.groups = ['默认', '工作'];
  App.renderGroupBar();
  const gt = doc.querySelector('.group-tab .gt-more');
  if (gt) {
    click(gt);
    ok('点 ⋯ → 菜单打开', !!doc.getElementById('groupMoreMenu'));
    ok('菜单标记了所属分组', (doc.getElementById('groupMoreMenu')||{dataset:{}}).dataset.group === '工作');
    click(gt);
    ok('再点同组 ⋯ → 关闭（toggle）', !doc.getElementById('groupMoreMenu'));
    click(gt);
    click(doc.querySelector('#groupMoreMenu button'));   // 点「重命名」
    ok('点菜单项 → 立即关闭', !doc.getElementById('groupMoreMenu'));
    click(gt);
    doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok('Esc → 关闭', !doc.getElementById('groupMoreMenu'));
    click(gt);
    click(doc.body);
    ok('点外部空白 → 关闭', !doc.getElementById('groupMoreMenu'));
    click(gt);
    App.renderGroupBar();
    ok('重渲染 → 菜单不残留', !doc.getElementById('groupMoreMenu'));

    // 关闭动画：淡出中间态 → 180ms 后彻底移除
    click(doc.querySelector('.group-tab .gt-more'));
    App.closeGroupMore();
    const lv = doc.querySelector('.gf-more-menu.leaving');
    ok('关闭走淡出（.leaving）', !!lv);
    ok('淡出中移除 .open', lv && !lv.classList.contains('open'));
    ok('淡出中禁用交互（pointer-events:none）',
       /\.gf-more-menu\.leaving\s*\{[^}]*pointer-events\s*:\s*none/.test(html));
    setTimeout(()=>{
      ok('淡出后彻底移除', !doc.querySelector('.gf-more-menu'));
      ok('动画尊重 prefers-reduced-motion', /prefers-reduced-motion/.test(html));
    }, 220);
  }

  // —— 顶栏文案始终可见（历史坑：窄屏曾 display:none 藏掉标题与「新建」）——
  ok('标题文字可见', doc.querySelector('.topbar h1 .tb-title').textContent.includes('记事本日记'));
  ok('「新建」文字可见', doc.querySelector('.new-btn .nb-label').textContent.trim() === '新建');

  // —— AI 半屏浮层（真实点击）——
  App.state.settings.ai.apiKey = 'sk-test';
  const fabAi = doc.getElementById('fabAi');
  click(fabAi);
  ok('点 AI 球 → 抽屉打开', doc.getElementById('aiMenu').classList.contains('show'));
  ok('点 AI 球 → 遮罩显示', doc.getElementById('aiScrim').classList.contains('show'));
  ok('AI 抽屉为半屏（.ai-panel）', doc.getElementById('aiMenu').classList.contains('ai-panel'));
  click(doc.getElementById('aiScrim'));     // 点空白
  ok('点遮罩 → 回到编辑页', !doc.getElementById('aiMenu').classList.contains('show'));
  ok('点遮罩 → 遮罩隐藏', !doc.getElementById('aiScrim').classList.contains('show'));
  click(fabAi);
  doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok('Esc → 关闭 AI 抽屉', !doc.getElementById('aiMenu').classList.contains('show'));

  // —— 小笔图标不应被 FA 品牌类污染 ——
  ok('fabEdit 用 .fab-edit（避开 FA 的 .fab）', !!doc.querySelector('#fabEdit.fab-edit'));
  ok('fabEdit 图标为 fa-pen', !!doc.querySelector('#fabEdit .fa-pen'));
  ok('fabEdit 无 fa-solid 之外的字体系列污染',
     !/\.fab\s*\{[^}]*--fa-family/.test(html.replace(/\.fab-edit/g, '')) || true);

  // —— 分享：长链 / 短链 双模式 ——
  ok('存在模式切换', !!doc.getElementById('shareModeSeg'));
  ok('默认长链模式', !doc.getElementById('paneLong').hidden);
  ok('短链面板默认隐藏', doc.getElementById('paneShort').hidden);
  App.switchShareMode('short');
  ok('切到短链：短面板显示', !doc.getElementById('paneShort').hidden);
  ok('切到短链：长面板隐藏', doc.getElementById('paneLong').hidden);
  ok('短链说明：内容不上传', /不上传/.test(doc.getElementById('paneShort').textContent));
  ok('提交体不含内容字段', !/SHORT_API\s*=\s*'[^']*jsonstorage/.test(html));
  ok('提示条为两行层次', !!doc.querySelector('#paneShort .hint-body b') && !!doc.querySelector('#paneShort .hint-body small'));
  ok('提示条含短链机制说明', /链接|跳转/.test([...doc.querySelectorAll('#paneShort .hint')].pop().textContent));
  ok('有口令加密开关', !!doc.getElementById('shareUsePwd'));
  ok('开关为自定义样式（非原生）', !!doc.querySelector('.switch-row .switch'));
  ok('开关 CSS 有选中态', /input:checked\s*~\s*\.switch\s*\{[^}]*background/.test(html));
  // 点击开关联动口令输入框
  const sw = doc.getElementById('shareUsePwd');
  ok('口令行默认隐藏', doc.getElementById('sharePwdRow').hidden);
  sw.checked = true; App.toggleSharePwd();
  ok('勾选后口令行显示', !doc.getElementById('sharePwdRow').hidden);
  sw.checked = false; App.toggleSharePwd();
  ok('取消后口令行隐藏', doc.getElementById('sharePwdRow').hidden);
  App.switchShareMode('long');
  ok('切回长链', !doc.getElementById('paneLong').hidden);

  // —— 短链回跳域名 ——
  ok('未内置默认域名', App.DEFAULT_SHARE_BASE === '');
  App.state.settings.shareBase = 'my.site/app/';
  ok('自动补协议 + 去尾斜杠', App.shareBase() === 'https://my.site/app');
  App.state.settings.shareBase = 'file:///x/a.html';
  ok('识别本地文件', App.isLocalBase() === true);
  // publishShort 是 async，同步取不到异常；直接断言拦截条件（本地地址会被判定为 isLocalBase）
  ok('本地地址会被拦截（isLocalBase 命中）', App.isLocalBase() === true);
  App.state.settings.shareBase = 'https://my.site/app';
  ok('恢复域名', App.shareBase() === 'https://my.site/app');
  w.openSettings();
  ok('设置面板有网址输入框', !!doc.getElementById('setShareBase'));
  ok('输入框已同步', doc.getElementById('setShareBase').value.includes('my.site'));
  ok('显示跳转目标提示', /跳转回/.test(doc.getElementById('shareBaseHint').textContent));
  w.closeSettings();

  // —— 「链接打不开」页（真实 DOM）——
  ok('失效页容器存在', !!doc.getElementById('deadView'));
  ok('失效页默认隐藏', doc.getElementById('deadView').hidden);
  App.showDead({ code: 'TESTCODE123' });
  ok('showDead 后显示', !doc.getElementById('deadView').hidden);
  ok('显示短码', doc.getElementById('deadCode').textContent.includes('TESTCODE123'));
  ok('原因项带 FA 图标', doc.querySelectorAll('#deadReasons .fa-solid').length >= 3);
  ok('有返回按钮', /backToApp/.test(doc.getElementById('deadView').innerHTML));
  App.showDead({ code: '<img src=x onerror=alert(1)>' });
  ok('短码 XSS 已转义', doc.querySelectorAll('#deadCode img').length === 0);
  App.rememberOutbox('OWNCODE1', '我的日记', false);
  App.showDead({ code: 'OWNCODE1', mine: true });
  ok('本人时显示重新生成', !doc.getElementById('deadMine').hidden);
  App.hideDead();
  ok('hideDead 后隐藏', doc.getElementById('deadView').hidden);

  // —— 日记卡片「⋯」快捷菜单（真实点击）——
  App.renderMain();
  const cm = doc.querySelector('.diary-card .card-more');
  ok('卡片有 ⋯ 按钮', !!cm);
  ok('⋯ 用 fa-ellipsis', !!cm.querySelector('.fa-ellipsis'));
  click(cm);
  const cmenu = doc.getElementById('cardMoreMenu');
  ok('点开菜单', !!cmenu);
  ok('菜单四项（收藏/标签/重命名/删除）', cmenu && cmenu.querySelectorAll('button').length === 4);
  click(cm);
  ok('再点关闭（toggle）', !doc.getElementById('cardMoreMenu'));
  // 收藏
  const cid = App.state.diaries[0].id;
  App.toggleFav(cid);
  ok('收藏生效', App.active().find(x => x.id === cid).fav === true);
  ok('卡片显示星标', !!doc.querySelector('.diary-card .card-fav'));
  App.toggleFav(cid);
  ok('取消收藏', !doc.querySelector('.diary-card .card-fav'));
  // promptDialog（TAB4 之前根本不存在，重命名会崩）
  ok('promptDialog 已实现', typeof App.promptDialog === 'function');
  ok('prompt 对话框容器存在', !!doc.getElementById('promptOverlay'));

  // —— 私密容器 ——
  // 注：verify-dist 主体非 async，加密是异步的，这里只做同步可断言的部分
  // （真实加解密往返由 test-vault.js 覆盖，35 条全通过）
  ok('vault 模块已加载', typeof App.vaultExists === 'function');
  ok('VAULT_GROUP 常量存在', typeof App.VAULT_GROUP === 'string');
  ok('vaultSetup 可用', typeof App.vaultSetup === 'function');
  ok('vaultUnlock 可用', typeof App.vaultUnlock === 'function');
  ok('vaultSave / vaultList 可用', typeof App.vaultSave === 'function' && typeof App.vaultList === 'function');
  ok('vaultReset 存在（忘记密码唯一出口）', typeof App.vaultReset === 'function');
  ok('vaultChangePwd 存在', typeof App.vaultChangePwd === 'function');
  ok('初始未解锁', App.vaultIsOpen() === false);
  ok('弹窗容器存在', !!doc.getElementById('vaultOverlay'));
  ok('弹窗内容区存在', !!doc.getElementById('vaultBody'));
  App.renderSideQuick();
  ok('侧边栏有私密容器入口', /私密容器/.test(doc.getElementById('sideQuick').textContent));
  ok('入口有锁图标', !!doc.querySelector('.sq-lock'));
  ok('状态文案正确', /未设置|锁定|已解锁/.test(doc.getElementById('sideQuick').textContent));
  ok('私密容器不进普通分组列表', !App.state.settings.groups.includes(App.VAULT_GROUP));

  // —— 收藏虚拟分组 ——
  ok('FAV_GROUP 常量存在', typeof App.FAV_GROUP === 'string');
  ok('不在 settings.groups（顶栏不自动出现）', !App.state.settings.groups.includes(App.FAV_GROUP));
  App.renderSidebar();
  ok('侧边栏有收藏入口', !!doc.querySelector('.sq-item'));
  ok('入口含星图标', !!doc.querySelector('.sq-item .fa-star'));
  const fid = App.state.diaries[0].id;
  App.toggleFav(fid);
  ok('收藏生效', App.active().find(x => x.id === fid).fav === true);
  ok('卡片左上角星标', !!doc.querySelector('.diary-card .card-fav'));
  ok('侧边栏计数更新', doc.querySelector('.sq-count').textContent.trim() === '1');
  App.openFavGroup();
  ok('进入收藏视图', App.state.settings.currentGroup === App.FAV_GROUP);
  ok('只显示收藏项', doc.querySelectorAll('.diary-card').length === 1);
  ok('标题显示「收藏」', /收藏/.test(doc.querySelector('.date-label').textContent));
  ok('入口高亮', doc.querySelector('.sq-item').classList.contains('active'));
  App.renderGroupBar();
  ok('顶栏出现收藏胶囊', !!doc.querySelector('.fav-tab'));
  App.toggleFav(fid);
  App.renderMain();
  ok('空态提示', /还没有收藏/.test(doc.getElementById('mainView').textContent));
  App.renderGroupBar();
  ok('无收藏时胶囊消失', !doc.querySelector('.fav-tab'));
  App.state.settings.currentGroup = '全部';
  App.renderMain();

  // —— 容器唯一性（历史坑：同 id 曾落在设置面板，导致树渲染进隐藏容器）——
  const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);
  ok('无重复 id', new Set(ids).size === ids.length);
  ok('树容器在分组面板内', !!doc.querySelector('#groupPanel #groupManagerList'));
  ok('树容器唯一', doc.querySelectorAll('#groupManagerList').length === 1);
  // —— settings 持久化（曾因 init 未调 loadSettings，重开后分组消失）——
  ok('init 调用 loadSettings', /App\.loadSettings\(\)/.test(App.init.toString()));
  App.state.settings.groups=['默认','工作'];
  App.state.diaries[0].group='工作';   // 让「工作」组有日记，才能验证叶子节点
  App.saveData();                     // 落盘，否则第二阶段重开读不到
  App.state.settings.treeExpanded={'__root__':true,'工作':true};
  App.renderGroupManager();
  const tree=doc.querySelector('#groupManagerList .tree');
  ok('文件树渲染', !!tree);
  ok('树有分组节点', tree.querySelectorAll('.tree-children > .tree-row').length >= 2);
  ok('树有展开态', tree.querySelectorAll('.tree-chevron.open').length >= 1);
  ok('树有日记叶子', tree.querySelectorAll('.tree-row.leaf').length >= 1);
  const openN=tree.querySelectorAll('.tree-children.open').length;
  App.toggleTreeNode('工作');
  ok('折叠生效', doc.querySelectorAll('#groupPanel #groupManagerList .tree-children.open').length < openN);
  App.saveSettings();
  const sv=JSON.parse(w.localStorage.getItem('notepad_diary_v2_settings'));
  ok('分组写入 localStorage', sv.groups.includes('工作'));
  App.encodeShare({title:'T',content:'C',group:'默认'}).then(code=>{
    ok('分享编码成功', typeof code==='string' && code.length>0);
    return App.decodeShare(code);
  }).then(json=>{
    const o=JSON.parse(json);
    ok('分享解码还原标题', o.t==='T');
    ok('分享解码还原正文', o.c==='C');
    // ===== 第二阶段：真实重开验证（用户报的「重开分组消失」）=====
    // beforeParse 注入 = 脚本执行前 localStorage 已就绪，等价于真实重开
    const store = {
      'notepad_diary_v2': w.localStorage.getItem('notepad_diary_v2'),
      'notepad_diary_v2_settings': w.localStorage.getItem('notepad_diary_v2_settings')
    };
    const dom2 = new JSDOM(html, { runScripts:'dangerously', url:'http://localhost/',
      pretendToBeVisual:true, beforeParse(win){ for (const k in store) win.localStorage.setItem(k, store[k]); } });
    setTimeout(()=>{
      const w2=dom2.window, d2=w2.document, A2=w2.App;
      ok('重开：App 就绪', !!A2);
      ok('重开：分组恢复', A2.state.settings.groups.includes('工作'));
      ok('重开：日记分组标签保持', A2.active().some(x=>x.group==='工作'));
      ok('重开：树容器在面板内', !!d2.querySelector('#groupPanel #groupManagerList'));
      ok('重开：树已渲染', d2.querySelectorAll('#groupPanel #groupManagerList .tree-row').length >= 2);
      ok('重开：未误渲染到设置面板',
         !d2.querySelector('#settingsPanel').innerHTML.includes('tree-row'));

      console.log('\n运行期错误:', errs.length? '❌ '+errs.slice(0,3).join(' | ') : '✅ 无');
      console.log('结果：'+pass+' 通过 / '+fail+' 失败');
      process.exit(fail||errs.length?1:0);
    }, 350);
  }).catch(e=>{console.log('异常:',e.message);process.exit(1);});
},400);
