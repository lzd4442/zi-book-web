/* test-tags.js — 标签功能 */
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const ROOT=__dirname;
const ORDER=['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
             'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];
let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};
const w=new JSDOM(fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),
  {runScripts:'outside-only',url:'http://localhost/'}).window;
for(const f of ORDER) w.eval(fs.readFileSync(path.join(ROOT,'js',f),'utf8'));
const App=w.App, doc=w.document;

(async()=>{
  console.log('[1] 数据层');
  const id=App.state.diaries[0].id;
  ok('旧日记无 tags 时返回 []', Array.isArray(App.getTags(App.state.diaries[0])));
  ok('初始为空', App.getTags(App.state.diaries[0]).length===0);
  ok('添加成功', App.addTag(id,'关于食物')===true);
  ok('已存上', App.getTags(App.state.diaries[0]).includes('关于食物'));
  ok('重复添加被拒', App.addTag(id,'关于食物')===false);
  ok('忽略大小写去重', App.addTag(id,'关于食物 ')===false);
  ok('空标签被拒', App.addTag(id,'   ')===false);
  ok('超长被拒(>12)', App.addTag(id,'a'.repeat(13))===false);
  App.addTag(id,'昨天的事'); App.addTag(id,'今天的事');
  ok('可加多个', App.getTags(App.state.diaries[0]).length===3);

  console.log('[2] 上限 8 个');
  for(let i=0;i<10;i++) App.addTag(id,'t'+i);
  ok('不超过 8 个', App.getTags(App.state.diaries[0]).length===8);

  console.log('[3] 删除');
  const before=App.getTags(App.state.diaries[0]).length;
  App.removeTag(id,'关于食物');
  ok('删除生效', App.getTags(App.state.diaries[0]).length===before-1);
  ok('目标已移除', !App.getTags(App.state.diaries[0]).includes('关于食物'));

  console.log('[4] allTags 建议');
  App.addTag(App.state.diaries[1].id,'关于食物');
  const all=App.allTags();
  ok('汇总全部标签', all.includes('关于食物'));
  ok('返回字符串数组', all.every(x=>typeof x==='string'));

  console.log('[5] 卡片渲染');
  App.renderMain();
  ok('卡片显示标签', doc.querySelectorAll('.diary-card .tag').length>0);
  ok('标签有 fa-tag 图标', !!doc.querySelector('.diary-card .tag .fa-tag'));
  ok('标签文字正确', /关于食物|昨天的事|今天的事/.test(doc.querySelector('.card-tags').textContent));

  console.log('[6] 标签编辑器');
  App.openTagEditor(id);
  ok('弹窗打开', doc.getElementById('tagOverlay').classList.contains('open'));
  ok('标题含日记名', doc.getElementById('tagEditorTitle').textContent.includes('标签'));
  ok('渲染已有 chip', doc.querySelectorAll('#tagChips .chip').length>0);
  ok('显示建议', doc.getElementById('tagSuggest').innerHTML.length>0);
  // 添加
  const inp=doc.getElementById('tagInput');
  inp.value='测试标签'; 
  App.onTagInputKey({key:'Enter',preventDefault(){},target:inp});
  ok('回车添加成功', App.getTags(App.active().find(x=>x.id===id)).includes('测试标签'));
  ok('输入框已清空', inp.value==='');
  App.closeTagEditor();
  ok('可关闭', !doc.getElementById('tagOverlay').classList.contains('open'));

  console.log('[7] 标签筛选');
  App.filterByTag('昨天的事');
  ok('筛选状态已设', App.state.tagFilter==='昨天的事');
  App.renderMain();
  ok('显示筛选条', !!doc.querySelector('.tag-filter-bar'));
  const shown=[...doc.querySelectorAll('.diary-card')].length;
  const expect=App.active().filter(d=>App.getTags(d).includes('昨天的事')).length;
  ok('只显示含该标签的', shown===expect);
  App.filterByTag('昨天的事');
  ok('再点取消筛选', App.state.tagFilter===null);

  console.log('[8] XSS');
  // 注意：① addTag 限制 ≤12 字；② 上限 8 个 —— 前序用例已把 id 加满，
  // 故这里换一篇干净的日记，否则会因「已满」而非「被拒」导致误判
  const clean=App.state.diaries[2].id;
  const payload='<b>x</b>';
  ok('短 XSS payload 可加入', App.addTag(clean,payload)===true);
  App.state.tagFilter=null;          // 清掉上一步的筛选，否则只渲染被筛中的那张卡片
  App.renderMain();
  ok('标签已转义（无真实 b 元素）', doc.querySelectorAll('.card-tags b').length===0);
  ok('作为纯文本显示', [...doc.querySelectorAll('.card-tags')].some(e => e.textContent.includes(payload)));

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
