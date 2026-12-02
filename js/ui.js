/* ui.js — 渲染 / 阅读 / 编辑 / CRUD / 设置 */
(function (global){ 'use strict'; const App = global.App; App.toggleSidebar = function (){ document.getElementById('sidebar').classList.toggle('open'); document.getElementById('sidebarOverlay').classList.toggle('open'); }; App.closeSidebar = function (){ document.getElementById('sidebar').classList.remove('open'); document.getElementById('sidebarOverlay').classList.remove('open'); }; App.renderSideQuick = function (){
  const box = document.getElementById('sideQuick'); if (!box) return;
  const cur = App.state.settings.currentGroup;
  const n = App.active().filter(d => d.fav).length;
  box.innerHTML = `
    <button class="sq-item ${cur === App.FAV_GROUP ? 'active' : ''}" onclick="App.openFavGroup()">
      <i class="fa-solid fa-star sq-star"></i>
      <span>收藏</span>
      <span class="sq-count">${n}</span>
    </button>
    <button class="sq-item ${cur === App.VAULT_GROUP ? 'active' : ''}" onclick="App.openVaultGroup()">
      <i class="fa-solid ${App.vaultExists() ? (App.vaultIsOpen() ? 'fa-lock-open' : 'fa-lock') : 'fa-lock'} sq-lock"></i>
      <span>私密容器</span>
      <span class="sq-count">${App.vaultExists() ? (App.vaultIsOpen() ? '已解锁' : '锁定') : '未设置'}</span>
    </button>`;
}; App.renderSidebar = function (){ const list = document.getElementById('diaryList'); if (!App.active().length){ list.innerHTML = `<div class="empty-list"><i class="fa-solid fa-book-open" style="font-size:2.4rem;color:var(--muted);"></i><p>还没有日记</p></div>`; return; } list.innerHTML = App.active().map(d =>{ const dt = new Date(d.updatedAt); return `<div class="diary-item ${d.id === App.state.currentId ? 'active' : ''}" onclick="App.selectDiary('${d.id}')">
        <div class="diary-item-title">${App.esc(d.title) || '未命名日记'}</div>
        <div class="diary-item-preview">${App.esc(App.truncate(d.content, 30)) || '（无内容）'}</div>
        <div class="diary-item-date">${dt.getFullYear()}/${App.pad(dt.getMonth() + 1)}/${App.pad(dt.getDate())}</div>
      </div>`; }).join('');  App.renderSideQuick(); }; App.cardHTML = function (d){
  const def = App.state.settings.defaultGroup || App.DEFAULT_GROUP;
  return `<div class="diary-card" onclick="App.selectDiary('${d.id}')">
            ${d.fav ? '<i class="fa-solid fa-star card-fav" title="已收藏"></i>' : ''}
            <button class="card-more" onclick="event.stopPropagation();App.cardMore('${d.id}', this)" title="更多"><i class="fa-solid fa-ellipsis"></i></button>
            ${d.title ? `<div class="diary-card-title">${App.esc(App.truncate(d.title, 15))}${[...d.title].length > 15 ? '<span class="elip">…</span>' : ''}</div>` : ''}
            <div class="diary-card-content">${App.esc(App.truncate(d.content, 30))}${[...(d.content || '')].length > 30 ? '<span class="elip">…</span>' : ''}</div>
            ${App.getTags(d).length ? `<div class="card-tags">${App.getTags(d).map(g => `<span class="tag" onclick="event.stopPropagation();App.filterByTag('${App.escAttr(g)}')"><i class="fa-solid fa-tag"></i> ${App.esc(g)}</span>`).join('')}</div>` : ''}
            <div class="diary-card-meta">
              <span>${new Date(d.updatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
              ${d.group && d.group !== def ? `<span class="card-group"><i class="fa-solid fa-folder"></i> ${App.esc(d.group)}</span>` : ''}
            </div>
          </div>`;
};
App.renderMain = function (){ const main = document.getElementById('mainView'); /* 私密容器是独立视图：内容加密存储，与普通日记完全隔离 */ if (App.state.settings.currentGroup === App.VAULT_GROUP){ if (App.vaultViewState && App.vaultViewState() === 'open' && App.renderVaultList) return App.renderVaultList(); main.innerHTML = `<div class="vault-empty"><i class="fa-solid fa-lock"></i><p>私密容器已锁定</p><p class="ve-sub">在左侧点「私密容器」输入密码进入</p></div>`; return; } const all = App.active(); const cur = App.state.settings.currentGroup; const def = App.state.settings.defaultGroup || App.DEFAULT_GROUP; if (!all.length){ main.innerHTML = `<div class="welcome"><i class="fa-solid fa-feather-pointed" style="font-size:2.6rem;color:var(--accent);"></i><h2>开始你的第一篇日记</h2><p>点击右上角「新建」开始记录</p></div>`; return; } const tf = App.state.tagFilter; /* 「全部」分支末尾有 return，会把只写在函数末尾的插入跳过，故抽成函数两处都调 */ const paintFilterBar =()=>{ if (!tf) return; main.insertAdjacentHTML('afterbegin', `<div class="tag-filter-bar"><i class="fa-solid fa-tag"></i> 只看「${App.esc(tf)}」<button onclick="App.filterByTag('${App.escAttr(tf)}')">取消筛选</button></div>`); }; const isFav = cur === App.FAV_GROUP; const list =((isFav)? all.filter(d => d.fav) :(cur === '全部')? all : all.filter(d => d.group === cur)).filter(d => !tf || App.getTags(d).includes(tf)); if (cur === '全部'){ const groups ={}; list.forEach(d =>{ const day = d.updatedAt.split('T')[0];(groups[day]= groups[day]||[]).push(d);}); const today = new Date().toISOString().split('T')[0]; const yst = new Date(Date.now()- 864e5).toISOString().split('T')[0]; const label =(day)=>{ if (day === today) return '今天'; if (day === yst) return '昨天'; const [y, m, dd]= day.split('-'); return `${y}年${+m}月${+dd}日`; }; const card =(d)=> App.cardHTML(d); main.innerHTML = Object.keys(groups).sort((a, b)=> b.localeCompare(a)).map(day => `<div class="date-group">
          <div class="date-label">${label(day)} <span class="date-count">${groups[day].length}</span></div>
          ${groups[day].map(card).join('')}
        </div>`).join(''); paintFilterBar(); return; } if (!isFav && App.isGroupFolded(cur)){ main.innerHTML = `<div class="welcome"><i class="fa-solid fa-folder-closed" style="font-size:2.6rem;color:var(--accent);"></i><h2>分组「${App.esc(cur)}」已折叠</h2><p>点击顶部分组可展开</p></div>`; return; } if (!list.length){ if (isFav){ main.innerHTML = `<div class="welcome"><i class="fa-solid fa-star" style="font-size:2.6rem;color:#e8a33d;"></i><h2>还没有收藏</h2><p>在日记卡片上点「收藏」，就会出现在这里</p></div>`; return; } main.innerHTML = `<div class="welcome"><i class="fa-solid fa-folder-open" style="font-size:2.6rem;color:var(--accent);"></i><h2>这个分组还没有日记</h2><p>点「新建」开始记录</p></div>`; return; } main.innerHTML = `<div class="date-group">
        <div class="date-label"><i class="fa-solid ${isFav ? 'fa-star' : 'fa-folder-open'}"></i> ${isFav ? '收藏' : App.esc(cur)} <span class="date-count">${list.length}</span></div>
        ${list.map(d => App.cardHTML(d)).join('')}
      </div>`;   paintFilterBar();
}; /* ============ 日记卡片「⋯」快捷菜单 ============ */
App.closeCardMore = function (){ document.removeEventListener('click', App._onDocClickCard, true); document.removeEventListener('keydown', App._onKeyCard, true); window.removeEventListener('resize', App._closeCardNow); window.removeEventListener('scroll', App._closeCardNow, true); document.querySelectorAll('.card-menu.leaving').forEach(el => el.remove()); const m = document.getElementById('cardMoreMenu'); if (!m) return; if (!m.classList.contains('open')){ m.remove(); return;} m.id = 'cardMoreMenuLeaving'; m.classList.add('leaving'); m.classList.remove('open'); setTimeout(()=> m.remove(), 180); };
App._closeCardNow = function (){ App.closeCardMore(); };
App._onDocClickCard = function (e){ const m = document.getElementById('cardMoreMenu'); if (!m) return; if (e.target && e.target.closest && e.target.closest('.card-more')) return; if (e.target && m.contains(e.target)) return; App.closeCardMore(); };
App._onKeyCard = function (e){ if (e.key === 'Escape') App.closeCardMore(); };
App.cardMore = function (id, btn){
  const existing = document.getElementById('cardMoreMenu');
  if (existing){ const same = existing.dataset.id === id; App.closeCardMore(); if (same) return; }
  const d = App.active().find(x => x.id === id); if (!d) return;
  const menu = document.createElement('div');
  menu.id = 'cardMoreMenu';
  menu.className = 'card-menu';
  menu.dataset.id = id;
  menu.innerHTML = `
      <button onclick="App.closeCardMore();App.toggleFav('${App.escAttr(id)}')"><i class="fa-solid fa-star"></i> ${d.fav ? '取消收藏' : '收藏'}</button>
      <button onclick="App.closeCardMore();App.openTagEditor('${App.escAttr(id)}')"><i class="fa-solid fa-tag"></i> 标签${App.getTags(d).length ? '（' + App.getTags(d).length + '）' : ''}</button>
      <button onclick="App.closeCardMore();App.renameDiary('${App.escAttr(id)}')"><i class="fa-solid fa-pen-to-square"></i> 重命名</button>
      <div class="cm-sep"></div>
      <button class="danger" onclick="App.closeCardMore();App.deleteDiary('${App.escAttr(id)}')"><i class="fa-solid fa-trash-can"></i> 删除</button>`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  const MARGIN = 8;
  const mh = menu.offsetHeight || 150;
  const wantBelow = r.bottom + MARGIN + mh <= window.innerHeight;
  menu.style.top = (wantBelow ? r.bottom + MARGIN : r.top - MARGIN - mh) + 'px';
  menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8) + 'px';
  void menu.offsetWidth; menu.classList.add('open');
  document.addEventListener('click', App._onDocClickCard, true);
  document.addEventListener('keydown', App._onKeyCard, true);
  window.addEventListener('resize', App._closeCardNow);
  window.addEventListener('scroll', App._closeCardNow, true);
};
/* ============ 标签编辑器 ============ */
App.openTagEditor = function (id){
  const d = App.active().find(x => x.id === id); if (!d) return;
  App._tagEditId = id;
  const ov = document.getElementById('tagOverlay');
  document.getElementById('tagEditorTitle').textContent = '标签 · ' + App.truncate(d.title || '未命名日记', 12);
  App.renderTagEditor();
  ov.classList.add('open');
  setTimeout(()=>{ const i = document.getElementById('tagInput'); if (i) i.focus(); }, 40);
};
App.closeTagEditor = function (){ const ov = document.getElementById('tagOverlay'); if (ov) ov.classList.remove('open'); App._tagEditId = null; };
App.renderTagEditor = function (){
  const id = App._tagEditId; const d = App.active().find(x => x.id === id); if (!d) return;
  const mine = App.getTags(d);
  const box = document.getElementById('tagChips');
  box.innerHTML = mine.length
    ? mine.map(g => `<span class="chip">${App.esc(g)}<button onclick="App.removeTagAndRender('${App.escAttr(g)}')" title="移除"><i class="fa-solid fa-xmark"></i></button></span>`).join('')
    : '<span class="tag-empty">还没有标签，在下方输入后回车添加</span>';
  // 常用标签建议（排除已添加的）
  const sug = App.allTags().filter(g => !mine.includes(g)).slice(0, 12);
  const sb = document.getElementById('tagSuggest');
  sb.innerHTML = sug.length
    ? '<span class="sug-label">常用：</span>' + sug.map(g => `<button class="sug" onclick="App.addTagAndRender('${App.escAttr(g)}')">+ ${App.esc(g)}</button>`).join('')
    : '';
};
App.addTagAndRender = function (tag){
  const okd = App.addTag(App._tagEditId, tag);
  const inp = document.getElementById('tagInput'); if (inp) inp.value = '';
  if (!okd){
    const list = App.getTags(App.active().find(x => x.id === App._tagEditId));
    App.showNotice(list.length >= 8 ? '最多 8 个标签' : (/^\s*$/.test(tag) ? '请输入标签' : '标签已存在或过长（≤12字）'));
  }
  App.renderTagEditor(); App.renderMain(); App.renderSidebar();
};
App.removeTagAndRender = function (tag){
  App.removeTag(App._tagEditId, tag);
  App.renderTagEditor(); App.renderMain(); App.renderSidebar();
};
App.onTagInputKey = function (e){
  if (e.key === 'Enter'){ e.preventDefault(); App.addTagAndRender(e.target.value); }
};
/* 点卡片上的标签 -> 筛选 */
App.filterByTag = function (tag){
  App.state.tagFilter = (App.state.tagFilter === tag) ? null : tag;   // 再点一次取消
  App.renderMain(); App.renderGroupBar();
  App.showNotice(App.state.tagFilter ? '只看「' + tag + '」' : '已取消标签筛选');
};
App.toggleFav = function (id){ const d = App.active().find(x => x.id === id); if (!d) return; d.fav =!d.fav; App.saveData(); App.renderMain(); App.renderSidebar(); App.renderSideQuick(); App.renderGroupBar(); App.showNotice(d.fav ? '已收藏' : '已取消收藏'); };
App.renameDiary = async function (id){
  const d = App.active().find(x => x.id === id); if (!d) return;
  const v = await App.promptDialog('重命名日记', d.title || '');
  if (v === null || v === undefined) return;
  const t2 = String(v).trim();
  if (!t2){ App.showNotice('标题不能为空'); return; }
  d.title = t2; d.updatedAt = new Date().toISOString();
  App.saveData(); App.renderMain(); App.renderSidebar();
  App.showNotice('已重命名');
};
/* 按 id 删除（不依赖当前选中项，避免误删） */
App.deleteDiary = async function (id){
  const d = App.active().find(x => x.id === id); if (!d) return;
  if (!await App.confirmDialog('确定删除「' + App.truncate(d.title || '未命名日记', 15) + '」？删除后不可恢复！', '删除', true)) return;
  App.state.diaries = App.active().filter(x => x.id !== id);
  if (App.state.currentId === id) App.state.currentId = null;
  App.saveData(); App.renderMain(); App.renderSidebar();
  if (App.state.currentId === null){ App.closeReader(); App.closeEditor && App.closeEditor(); }
  App.showNotice('已删除');
};
App.selectDiary = function (id){ App.state.currentId = id; App.renderSidebar(); App.closeSidebar(); if (App.state.settings.readMode) App.openReader(); else App.openEditor(); }; App.openReader = function (){ const d = App.active().find(x => x.id === App.state.currentId); if (!d) return; document.getElementById('readerTitle').textContent = d.title || '未命名日记'; document.getElementById('readerMeta').innerHTML = App.esc(new Date(d.updatedAt).toLocaleString('zh-CN'))+(d.group && d.group !== App.DEFAULT_GROUP ? '  ·  <i class="fa-solid fa-folder"></i> ' + App.esc(d.group) : ''); const rc = document.getElementById('readerContent'); rc.classList.add('md'); rc.innerHTML = App.markdownToHtml(d.content); document.getElementById('readerView').classList.add('open'); document.getElementById('fabEdit').classList.add('show'); }; App.closeReader = function (){ document.getElementById('readerView').classList.remove('open'); document.getElementById('fabEdit').classList.remove('show'); }; App.openEditor = function (){ const d = App.active().find(x => x.id === App.state.currentId); if (!d) return; document.getElementById('editorTitle').value = d.title; document.getElementById('editorContent').value = d.content; document.getElementById('editorView').classList.add('open'); App.closeReader(); if (App.state.settings.ai.apiKey) document.getElementById('fabAi').classList.add('show'); }; App.closeEditor = function (){ App.saveFromEditor(); document.getElementById('editorView').classList.remove('open'); App.renderMain(); App.closeAiMenu(); document.getElementById('fabAi').classList.remove('show'); }; App.saveFromEditor = function (){ const d = App.active().find(x => x.id === App.state.currentId); if (!d) return; d.title = document.getElementById('editorTitle').value.trim(); d.content = document.getElementById('editorContent').value; d.updatedAt = new Date().toISOString(); App.saveData(); }; App.saveAndExit = function (){ App.saveFromEditor(); App.closeEditor(); App.showNotice('<i class="fa-solid fa-floppy-disk"></i> 已保存', true);}; App.createNewDiary = function (){ /* 收藏是虚拟分组，不能作为新日记的 group，否则会造出孤儿数据 */ const raw = App.state.settings.currentGroup; const cur =(raw && raw !== '全部' && raw !== App.FAV_GROUP && raw !== App.VAULT_GROUP)? raw :(App.state.settings.defaultGroup || App.DEFAULT_GROUP); const d ={ id: Date.now().toString(36)+ Math.random().toString(36).slice(2, 7), title: '', content: '', group: cur, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), }; App.state.diaries.unshift(d); App.state.currentId = d.id; App.saveData(); App.renderSidebar(); App.renderMain(); App.openEditor(); }; App.deleteCurrentDiary = async function (){ const d = App.state.diaries.find(x => x.id === App.state.currentId); if (!d) return; if (!await App.confirmDialog('确定删除这篇日记？删除后不可恢复！', '删除', true)) return; App.state.diaries = App.state.diaries.filter(x => x.id !== App.state.currentId); App.state.currentId = null; App.saveData(); App.renderSidebar(); App.renderMain(); App.closeReader(); App.showNotice('已删除'); }; App.openSettings = function (){ App.syncSettingsUI(); document.getElementById('settingsOverlay').classList.add('open'); document.getElementById('settingsPanel').classList.add('open'); }; App.closeSettings = function (){ document.getElementById('settingsOverlay').classList.remove('open'); document.getElementById('settingsPanel').classList.remove('open'); }; ; App.toggleAiMenu = function (){ const m = document.getElementById('aiMenu'); const s = document.getElementById('aiScrim'); const open =!m.classList.contains('show'); m.classList.toggle('show', open); if (s) s.classList.toggle('show', open); if (open){ const inp = document.getElementById('aiInstInput'); if (inp) setTimeout(()=> inp.focus(), 220); } };; App.closeAiMenu = function (){ const m = document.getElementById('aiMenu'); const s = document.getElementById('aiScrim'); if (m) m.classList.remove('show'); if (s) s.classList.remove('show'); };; App.aiMenuRun = function (action){ App.closeAiMenu(); if (action === 'modify'){ const inst = document.getElementById('aiInstInput').value.trim(); if (!inst){ App.showNotice('请先输入改写指令'); document.getElementById('aiInstInput').focus(); return;} App.aiRun('modify', inst); document.getElementById('aiInstInput').value = ''; } else { App.aiRun(action); } }; App.mdInsert = function (before, after){ const el = document.getElementById('editorContent'); if (!el) return; const start = el.selectionStart, end = el.selectionEnd, val = el.value; let sel = val.slice(start, end); if (!sel){ if (after.indexOf('url')>= 0 || before.indexOf('url')>= 0) sel = ''; else if (/^[ \n]/.test(before)|| /^[#>]/.test(before)) sel = ''; else sel = '文本'; } el.value = val.slice(0, start)+ before + sel + after + val.slice(end); el.focus(); if (after) el.setSelectionRange(start + before.length, start + before.length + sel.length); else el.setSelectionRange(start + before.length + sel.length, start + before.length + sel.length); }; App.applyTheme = function (){ const theme = App.state.settings.theme || 'auto'; let dark = theme === 'dark'; if (theme === 'auto' && typeof window.matchMedia === 'function'){ try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches;} catch (e){ dark = false;} } document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light'); }; App.autoExportBackup = function (){ if (!App.state.settings.autoBackup) return; const blob = new Blob([JSON.stringify({ diaries: App.state.diaries, settings: App.state.settings }, null, 2)],{ type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); const d = new Date(); a.href = url; a.download = `backup-${d.getFullYear()}${App.pad(d.getMonth() + 1)}${App.pad(d.getDate())}.json`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }; ; ; ; App.toggleSetting = function (key){ App.state.settings[key]=!App.state.settings[key]; App.saveSettings(); if (key === 'readMode') App.renderMain(); }; ; ; ; ; ; App.toggleGroupPanel = function (){ document.getElementById('groupPanel').classList.toggle('open'); document.getElementById('groupPanelOverlay').classList.toggle('open');}; App.closeGroupPanel = function (){ document.getElementById('groupPanel').classList.remove('open'); document.getElementById('groupPanelOverlay').classList.remove('open');}; App.addGroupFromPanel = function (){ const input = document.getElementById('newGroupName'); if (!input) return; const v = input.value.trim(); if (!v){ App.showNotice('请输入分组名称'); return;} if (App.state.settings.groups.includes(v)){ App.showNotice('分组已存在'); input.value = ''; return;} App.state.settings.groups.push(v); App.saveSettings(); App.renderGroupBar(); App.renderGroupManager(); input.value = ''; input.focus(); App.showNotice('已新建分组「' + v + '」'); }; ;})(window);
