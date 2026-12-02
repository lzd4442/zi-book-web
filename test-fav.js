/* test-fav.js — 收藏虚拟分组 */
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
  console.log('[1] 虚拟分组常量');
  ok('FAV_GROUP 已定义', typeof App.FAV_GROUP==='string');
  ok('不在 settings.groups 里（顶栏不会出现）', !App.state.settings.groups.includes(App.FAV_GROUP));

  console.log('[2] 侧边栏入口');
  App.renderSidebar();
  ok('有收藏入口', !!doc.querySelector('.sq-item'));
  ok('入口文字为「收藏」', /收藏/.test(doc.querySelector('.sq-item').textContent));
  ok('有星图标', !!doc.querySelector('.sq-item .fa-star'));
  ok('计数为 0', doc.querySelector('.sq-count').textContent.trim()==='0');

  console.log('[3] 收藏后');
  const id=App.state.diaries[0].id;
  App.toggleFav(id);
  ok('fav=true', App.active().find(x=>x.id===id).fav===true);
  ok('侧边栏计数变 1', doc.querySelector('.sq-count').textContent.trim()==='1');
  ok('卡片显示星标', !!doc.querySelector('.diary-card .card-fav'));
  ok('星标在左上角（CSS left）', fs.readFileSync(path.join(ROOT,'css','04-main.css'),'utf8').match(/\.card-fav\s*\{[^}]*left:/)!==null);

  console.log('[4] 进入收藏视图');
  App.openFavGroup();
  ok('currentGroup 已切换', App.state.settings.currentGroup===App.FAV_GROUP);
  ok('只显示收藏的', doc.querySelectorAll('.diary-card').length===1);
  ok('标题显示「收藏」', /收藏/.test(doc.querySelector('.date-label').textContent));
  ok('入口高亮', doc.querySelector('.sq-item').classList.contains('active'));
  ok('已持久化到 localStorage', /"currentGroup":"__fav__"/.test(w.localStorage.getItem('notepad_diary_v2_settings')));

  console.log('[5] 顶栏收藏胶囊');
  App.renderGroupBar();
  ok('有收藏胶囊', !!doc.querySelector('.fav-tab'));
  ok('胶囊计数为 1', /1/.test(doc.querySelector('.fav-tab .gt-count').textContent));
  ok('全部胶囊仍在', /全部/.test(doc.getElementById('groupBar').textContent));
  ok('收藏胶囊是独立的（非普通分组）', doc.querySelectorAll('.fav-tab').length===1);

  console.log('[6] 取消收藏');
  App.toggleFav(id);
  App.renderMain();
  ok('空态提示', /还没有收藏/.test(doc.getElementById('mainView').textContent));
  ok('空态用星图标', !!doc.querySelector('#mainView .fa-star'));
  App.renderGroupBar();
  ok('无收藏时顶栏不显示胶囊', !doc.querySelector('.fav-tab'));

  console.log('[7] 收藏视图下新建不产生脏数据');
  App.state.settings.currentGroup=App.FAV_GROUP;
  App.createNewDiary();
  const nd=App.active()[0];
  ok('新日记 group 不是 __fav__', nd.group!==App.FAV_GROUP);
  ok('新日记归入默认分组', nd.group==='默认');

  console.log('[8] 收藏视图不受分组折叠影响');
  const gid=App.state.diaries[1].id;
  App.toggleFav(gid);
  App.state.settings.currentGroup=App.FAV_GROUP;
  App.renderMain();
  ok('仍能显示收藏内容', doc.querySelectorAll('.diary-card').length>=1);

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
