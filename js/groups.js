/* groups.js — 分组：折叠 / 胶囊条 / 操作菜单 / 管理面板 */
(function (global){ 'use strict'; const App = global.App; App.isTreeExpanded = function (g){ const e = App.state.settings.treeExpanded; if (!e || typeof e !== 'object') return false; return !!e[g]; }; App.setTreeExpanded = function (g, v){ const s = App.state.settings; if (!s.treeExpanded || typeof s.treeExpanded !== 'object') s.treeExpanded ={}; s.treeExpanded[g]= v; App.saveSettings(); }; App.toggleTreeNode = function (g){ App.setTreeExpanded(g,!App.isTreeExpanded(g)); App.renderGroupBar(); App.renderGroupManager(); }; App.isGroupFolded = function (g){ const f = App.state.settings.foldGroups; return f && Array.isArray(f.includes)? f.includes.includes(g):!!(f && f[g]); }; App.setGroupFolded = function (g, folded){ const s = App.state.settings; if (!s.foldGroups || Array.isArray(s.foldGroups.includes)) s.foldGroups ={}; if (folded) s.foldGroups[g]= 1; else delete s.foldGroups[g]; App.saveSettings(); }; App.renderGroupBar = function (){ App.closeGroupMore(); App.ensureGroupField(); const bar = document.getElementById('groupBar'); if (!bar) return; const groups = App.state.settings.groups; const cur = App.state.settings.currentGroup; const counts ={}; groups.forEach(g =>{ counts[g]= App.active().filter(d => d.group === g).length;}); const allTab = `<span class="group-tab ${cur === '全部' ? 'active' : ''}" onclick="App.setCurrentGroup('全部')">
        <i class="fa-solid fa-layer-group"></i><span>全部</span>
        <span class="gt-count">${App.active().length}</span>
      </span>`; const tabs = groups.map(g =>{ const folded = App.isGroupFolded(g); return `<span class="group-tab ${cur === g ? 'active' : ''} ${folded ? 'folded' : ''}" onclick="App.toggleGroup('${App.escAttr(g)}')" title="${folded ? '已折叠（点击展开）' : g}">
          <i class="fa-solid ${folded ? 'fa-folder-closed' : 'fa-folder-open'}"></i>
          <span>${App.esc(g)}</span>
          <span class="gt-count">${counts[g] || 0}</span>
          ${g === App.DEFAULT_GROUP ? '' : `<i class="fa-solid fa-ellipsis-vertical gt-more" onclick="event.stopPropagation();App.groupMore('${App.escAttr(g)}', this)"></i>`}
        </span>`; }).join(''); const addTab = `<span class="group-add" id="groupAddBtn" onclick="App.addGroupInline(this)" title="新建分组">
        <i class="fa-solid fa-plus"></i><span>新建</span>
      </span>`; 
  // 收藏是虚拟分组，不进 settings.groups，顶栏胶囊因此不会自动出现；
  // 但有收藏时给一个直达入口（否则用户只能从侧边栏进）
  const favCount = App.active().filter(d => d.fav).length;
  const favTab = favCount ? `<span class="group-tab fav-tab ${cur === App.FAV_GROUP ? 'active' : ''}" onclick="App.openFavGroup()" title="收藏">
        <i class="fa-solid fa-star"></i><span>收藏</span>
        <span class="gt-count">${favCount}</span>
      </span>` : '';
  bar.innerHTML = `<div class="group-tabs">${allTab}${favTab}${tabs}${addTab}</div>`; }
/* 进入收藏视图 */
App.openFavGroup = function (){
  App.state.settings.currentGroup = App.FAV_GROUP;
  App.saveSettings();
  App.renderGroupBar(); App.renderMain(); App.renderSideQuick && App.renderSideQuick(); App.closeSidebar();
};; App.toggleGroup = function (g){ const folded = App.isGroupFolded(g); if (App.state.settings.currentGroup !== g){ App.setCurrentGroup(g); if (folded) App.setGroupFolded(g, false); } else { App.setGroupFolded(g,!folded); } App.renderGroupBar(); App.renderMain(); }; App.setCurrentGroup = function (g){ App.state.settings.currentGroup = g; App.saveSettings(); App.renderGroupBar(); App.renderMain(); }; App.addGroupInline = function (row){ if (row.querySelector('.group-add-input')) return; const wrap = document.createElement('span'); wrap.className = 'group-add editing'; wrap.innerHTML = `<i class="fa-solid fa-folder"></i>
        <input class="group-add-input" placeholder="分组名称" maxlength="20">
        <i class="fa-solid fa-check gt-ok" title="确定"></i>
        <i class="fa-solid fa-xmark gt-cancel" title="取消"></i>`; row.replaceWith(wrap); const input = wrap.querySelector('.group-add-input'); input.focus(); const commit =()=>{ const v = input.value.trim(); const groups = App.state.settings.groups; if (v &&!groups.includes(v)){ groups.push(v); App.saveSettings(); App.renderGroupBar(); App.renderMain(); } else { App.renderGroupBar(); } }; const cancel =()=> App.renderGroupBar(); input.onblur =()=> setTimeout(commit, 120); input.onkeydown =(e)=>{ if (e.key === 'Enter') commit(); if (e.key === 'Escape') cancel();}; wrap.querySelector('.gt-ok').onclick = commit; wrap.querySelector('.gt-cancel').onclick = cancel; }; App.closeGroupMore = function (immediate){ document.removeEventListener('click', App._onDocClickMore, true); document.removeEventListener('keydown', App._onKeyMore, true); window.removeEventListener('resize', App._closeGroupMoreNow); window.removeEventListener('scroll', App._closeGroupMoreNow, true); document.querySelectorAll('.gf-more-menu.leaving').forEach(el => el.remove()); const m = document.getElementById('groupMoreMenu'); if (!m) return; if (immediate ||!m.classList.contains('open')){ m.remove(); return;} // 让位：改 id 后，新建菜单不会再撞上正在淡出的这个
  m.id = 'groupMoreMenuLeaving'; m.classList.add('leaving'); m.classList.remove('open'); setTimeout(()=> m.remove(), 180); }; App._closeGroupMoreNow = function (){ App.closeGroupMore(true); }; App._onDocClickMore = function (e){ const m = document.getElementById('groupMoreMenu'); if (!m) return; // 点触发器交给 groupMore 做开关，避免"关了又开"
  if (e.target && e.target.closest && e.target.closest('.gt-more')) return; // 点菜单内部（非按钮区域）不关，也不消耗监听
  if (e.target && m.contains(e.target)) return; App.closeGroupMore(); }; App._onKeyMore = function (e){ if (e.key === 'Escape') App.closeGroupMore(); }; App.groupMore = function (g, btn){ document.querySelectorAll('.gf-more-menu.leaving').forEach(el => el.remove()); const existing = document.getElementById('groupMoreMenu'); if (existing){ const same = existing.dataset.group === g; App.closeGroupMore(); if (same) return; } const menu = document.createElement('div'); menu.id = 'groupMoreMenu'; menu.className = 'gf-more-menu'; menu.dataset.group = g; menu.innerHTML = `
      <button onclick="App.closeGroupMore();App.renameGroup('${App.escAttr(g)}')"><i class="fa-solid fa-pen-to-square"></i> 重命名</button>
      <button onclick="App.closeGroupMore();App.setDefaultGroup('${App.escAttr(g)}')"><i class="fa-solid fa-star"></i> 设为默认</button>
      <div class="gm-sep"></div>
      <button class="danger" onclick="App.closeGroupMore();App.deleteGroup('${App.escAttr(g)}')"><i class="fa-solid fa-trash-can"></i> 删除分组</button>`; document.body.appendChild(menu); const r = btn.getBoundingClientRect(); const MARGIN = 8; const mh = menu.offsetHeight || 160; const wantBelow = r.bottom + MARGIN + mh <= window.innerHeight; const top = wantBelow ? r.bottom + MARGIN : r.top - MARGIN - mh; menu.style.top = top + 'px'; menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)+ 'px'; void menu.offsetWidth; menu.classList.add('open'); document.addEventListener('click', App._onDocClickMore, true); document.addEventListener('keydown', App._onKeyMore, true); window.addEventListener('resize', App._closeGroupMoreNow); window.addEventListener('scroll', App._closeGroupMoreNow, true); }; App.setDefaultGroup = function (g){ App.DEFAULT_GROUP = g; App.state.settings.defaultGroup = g; App.saveSettings(); App.renderGroupBar(); App.showNotice('默认分组已更新'); App.renderGroupManager(); }; App.renameGroup = async function (oldG){ const name = await App.promptDialog('重命名分组', oldG); if (!name || name === oldG) return; const groups = App.state.settings.groups; if (groups.includes(name)){ App.showNotice('已存在同名分组'); return;} const i = groups.indexOf(oldG); if (i < 0) return; groups[i]= name; App.state.diaries.forEach(d =>{ if (d.group === oldG) d.group = name;}); if (App.state.settings.currentGroup === oldG) App.state.settings.currentGroup = name; if (App.state.settings.defaultGroup === oldG) App.state.settings.defaultGroup = name; App.saveData(); App.saveSettings(); App.renderGroupBar(); App.renderMain(); App.renderGroupManager(); }; App.deleteGroup = async function (g){ const def = App.state.settings.defaultGroup || App.DEFAULT_GROUP; if (g === def){ App.showNotice('默认分组不可删除'); return;} if (!await App.confirmDialog(`删除分组「${g}」？组内 ${App.active().filter(d => d.group === g).length} 篇日记会移到「${def}」`, '删除', true)) return; const i = App.state.settings.groups.indexOf(g); if (i < 0) return; App.state.settings.groups.splice(i, 1); App.state.diaries.forEach(d =>{ if (d.group === g) d.group = def;}); if (App.state.settings.currentGroup === g) App.state.settings.currentGroup = '全部'; App.setGroupFolded(g, false); App.saveData(); App.saveSettings(); App.renderGroupBar(); App.renderMain(); App.renderGroupManager(); }; App.renderGroupManager = function (){
  // 限定在分组管理面板内查找（历史上有过同 id 落在设置面板的坑，别退回全局 getElementById）
  const box = document.querySelector('#groupPanel #groupManagerList');
  if (!box) return;
  const def = App.state.settings.defaultGroup || App.DEFAULT_GROUP;
  const cur = App.state.settings.currentGroup;
  const all = App.active();
  const ROOT = '__root__';
  const rootOpen = App.isTreeExpanded(ROOT);

  // ---- 分组节点（二级）：展开后列出该组日记 ----
  const groupNodes = App.state.settings.groups.map(g =>{
    const list = all.filter(d => d.group === g);
    const open = App.isTreeExpanded(g);
    const isDef = (g === def);
    const isCur = (cur === g);
    const kids = list.length
      ? list.map(d => `<div class="tree-row leaf${d.id === App.state.currentId ? ' selected' : ''}" onclick="App.treeOpenDiary('${d.id}')" title="${App.escAttr(d.title || '未命名日记')}">
          <i class="fa-solid fa-chevron-right tree-chevron leaf"></i>
          <i class="fa-solid fa-file-lines tree-icon"></i>
          <span class="tree-label">${App.esc(d.title) || '<span style="opacity:.55">未命名日记</span>'}</span>
        </div>`).join('')
      : '<div class="tree-empty">暂无日记</div>';
    return `<div class="tree-row${isCur ? ' selected' : ''}" onclick="App.setCurrentGroup('${App.escAttr(g)}')" title="${App.escAttr(g)}">
        <i class="fa-solid fa-chevron-right tree-chevron${open ? ' open' : ''}" onclick="event.stopPropagation();App.toggleTreeNode('${App.escAttr(g)}')"></i>
        <i class="fa-solid ${open ? 'fa-folder-open' : 'fa-folder'} tree-icon"></i>
        <span class="tree-label">${App.esc(g)}</span>
        ${isDef ? '<span class="tree-badge">默认</span>' : ''}
        <span class="tree-count">${list.length}</span>
        <span class="tree-actions">
          <button class="tree-act" onclick="event.stopPropagation();App.renameGroup('${App.escAttr(g)}')" title="重命名"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="tree-act" onclick="event.stopPropagation();App.setDefaultGroup('${App.escAttr(g)}')" title="设为默认分组"><i class="fa-solid fa-star"></i></button>
          <button class="tree-act danger" onclick="event.stopPropagation();App.deleteGroup('${App.escAttr(g)}')" title="删除分组" ${isDef ? 'disabled' : ''}><i class="fa-solid fa-trash-can"></i></button>
        </span>
      </div>
      <div class="tree-children${open ? ' open' : ''}">${open ? kids : ''}</div>`;
  }).join('');

  // ---- 根节点「全部」：展开后是各分组 ----
  box.innerHTML = `<div class="tree">
      <div class="tree-row${cur === '全部' ? ' selected' : ''}" onclick="App.setCurrentGroup('全部')" title="全部日记">
        <i class="fa-solid fa-chevron-right tree-chevron${rootOpen ? ' open' : ''}" onclick="event.stopPropagation();App.toggleTreeNode('${ROOT}')"></i>
        <i class="fa-solid fa-layer-group tree-icon"></i>
        <span class="tree-label">全部</span>
        <span class="tree-count">${all.length}</span>
        <span class="tree-actions">
          <button class="tree-act" onclick="event.stopPropagation();App.newGroupFromTree()" title="新建分组"><i class="fa-solid fa-folder-plus"></i></button>
        </span>
      </div>
      <div class="tree-children${rootOpen ? ' open' : ''}">
        ${rootOpen ? (groupNodes || '<div class="tree-empty">还没有分组</div>') : ''}
      </div>
    </div>`;
}; App.treeOpenDiary = function (id){ App.selectDiary(id); App.closeGroupPanel(); }; App.newGroupFromTree = function (){
  const box = document.getElementById('groupManagerList');
  if (!box || box.querySelector('.tree-new')) return;
  const row = document.createElement('div');
  row.className = 'tree-new';
  row.innerHTML = `<i class="fa-solid fa-folder-plus"></i>
      <input placeholder="新分组名称" maxlength="20">
      <button class="tree-act" title="确定"><i class="fa-solid fa-check"></i></button>
      <button class="tree-act danger" title="取消"><i class="fa-solid fa-xmark"></i></button>`;
  box.insertBefore(row, box.firstChild);
  const input = row.querySelector('input');
  input.focus();
  const done =(val)=>{
    const v =(val || '').trim();
    if (v &&!App.state.settings.groups.includes(v)){
      App.state.settings.groups.push(v);
      App.setTreeExpanded(v, true);
      App.saveSettings();
      App.renderGroupBar();
      App.renderMain();
    }
    App.renderGroupManager();
  };
  input.onkeydown =(e)=>{ if (e.key === 'Enter') done(input.value); if (e.key === 'Escape') App.renderGroupManager(); };
  row.querySelector('.tree-act').onclick =()=> done(input.value);
  row.querySelectorAll('.tree-act')[1].onclick =()=> App.renderGroupManager();
};; App.openGroupManager = function (){ const ROOT = '__root__'; const s = App.state.settings; if (!s.treeExpanded || typeof s.treeExpanded !== 'object'){ s.treeExpanded ={}; s.treeExpanded[ROOT]= true; const cg = s.currentGroup; if (cg && cg !== '全部') s.treeExpanded[cg]= true; App.saveSettings(); } App.renderGroupManager(); App.toggleGroupPanel(); }; })(window);
