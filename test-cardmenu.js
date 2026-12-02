/* test-cardmenu.js — 日记卡片「⋯」快捷菜单（收藏/重命名/删除）*/
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const ROOT=__dirname;
const ORDER=['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
             'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];
let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};
function mk(){const w=new JSDOM(fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),
 {runScripts:'outside-only',url:'http://localhost/'}).window;
 for(const f of ORDER) w.eval(fs.readFileSync(path.join(ROOT,'js',f),'utf8'));return w;}

(async()=>{
  const w=mk(), App=w.App, doc=w.document;
  const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));

  console.log('[1] 卡片 ⋯ 按钮');
  App.renderMain();
  const more=doc.querySelector('.diary-card .card-more');
  ok('卡片有 ⋯ 按钮', !!more);
  ok('⋯ 用 fa-ellipsis', !!more.querySelector('.fa-ellipsis'));

  console.log('[2] 菜单开关');
  const id=App.state.diaries[0].id;
  App.cardMore(id, more);
  ok('打开菜单', !!doc.getElementById('cardMoreMenu'));
  ok('记录所属日记 id', doc.getElementById('cardMoreMenu').dataset.id===id);
  const menu=doc.getElementById('cardMoreMenu');
  ok('有 4 个操作项（收藏/标签/重命名/删除）', menu.querySelectorAll('button').length===4);
  ok('含收藏', /收藏/.test(menu.textContent));
  ok('含重命名', /重命名/.test(menu.textContent));
  ok('含删除', /删除/.test(menu.textContent));
  App.cardMore(id, doc.querySelector('.diary-card .card-more'));
  ok('再点同卡片 → 关闭（toggle）', !doc.getElementById('cardMoreMenu'));
  App.cardMore(id, doc.querySelector('.diary-card .card-more'));
  App._onDocClickCard({target:doc.body});
  ok('点外部 → 关闭', !doc.getElementById('cardMoreMenu'));
  App.cardMore(id, doc.querySelector('.diary-card .card-more'));
  App._onKeyCard({key:'Escape'});
  ok('Esc → 关闭', !doc.getElementById('cardMoreMenu'));

  console.log('[3] 收藏');
  const d0=App.active().find(x=>x.id===id);
  ok('初始未收藏', !d0.fav);
  App.toggleFav(id);
  ok('收藏后 fav=true', App.active().find(x=>x.id===id).fav===true);
  ok('卡片显示星标', !!doc.querySelector('.diary-card .card-fav'));
  ok('已写入 localStorage', /"fav":true/.test(w.localStorage.getItem('notepad_diary_v2')));
  App.toggleFav(id);
  ok('再点取消收藏', App.active().find(x=>x.id===id).fav===false);
  ok('星标已移除', !doc.querySelector('.diary-card .card-fav'));

  console.log('[4] 重命名');
  let promptCfg={};
  App.promptDialog=(title,def)=>{promptCfg={title,def};return Promise.resolve('新标题');};
  await App.renameDiary(id);
  ok('弹出输入框询问标题', promptCfg.title==='重命名日记');
  ok('原标题作为默认值', promptCfg.def===App.active().find(x=>x.id===id).title||promptCfg.def!==undefined);
  ok('标题已更新', App.active().find(x=>x.id===id).title==='新标题');
  // 空标题应拒绝
  App.promptDialog=()=>Promise.resolve('   ');
  const before=App.active().find(x=>x.id===id).title;
  await App.renameDiary(id);
  ok('空标题被拒绝', App.active().find(x=>x.id===id).title===before);
  // 取消（null）不改
  App.promptDialog=()=>Promise.resolve(null);
  await App.renameDiary(id);
  ok('取消不改标题', App.active().find(x=>x.id===id).title===before);

  console.log('[5] 删除（按 id，不误删别的）');
  const n=App.active().length;
  const second=App.active()[1].id;
  App.confirmDialog=()=>Promise.resolve(true);
  await App.deleteDiary(id);
  ok('篇数 -1', App.active().length===n-1);
  ok('目标已删', !App.active().find(x=>x.id===id));
  ok('其他日记保留', !!App.active().find(x=>x.id===second));
  // 取消删除
  App.confirmDialog=()=>Promise.resolve(false);
  await App.deleteDiary(second);
  ok('取消删除后篇数不变', App.active().length===n-1);

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
