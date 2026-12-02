/* vault-ui.js — 私密容器界面（设置密码 / 解锁 / 列表 / 编辑器） */
(function (global){
  'use strict';
  const App = global.App;
  const V = () => App.VAULT_GROUP;

  /* 三种界面态：setup（首次设置）/ locked（解锁）/ open（已解锁） */
  App.vaultViewState = function (){
    if (!App.vaultExists()) return 'setup';
    if (App.vaultIsOpen()) return 'open';
    return 'locked';
  };

  App.openVaultGroup = function (){
    App.state.settings.currentGroup = V();
    App.saveSettings();
    App.renderSideQuick(); App.renderSidebar(); App.renderMain(); App.renderGroupBar();
    App.closeSidebar();
    const st = App.vaultViewState();
    if (st === 'setup') App.renderVaultSetup();
    else if (st === 'locked') App.renderVaultLock();
  };

  /* ---------- 首次设置 ---------- */
  App.renderVaultSetup = function (){
    App.showVaultModal(`
      <h2><i class="fa-solid fa-lock"></i> 设置私密容器</h2>
      <p class="vault-tip">首次使用需要设置密码。密码<strong>不会上传也不会保存</strong>，忘记后<strong>无法找回</strong>，只能清空容器重设。</p>
      <label class="vault-field"><span>主密码</span><input type="password" id="vPwd1" autocomplete="new-password" placeholder="至少 4 位"></label>
      <label class="vault-field"><span>确认主密码</span><input type="password" id="vPwd2" autocomplete="new-password" placeholder="再输入一次"></label>
      <label class="vault-field"><span>备用密码（可选）</span><input type="password" id="vPwdB" autocomplete="new-password" placeholder="忘记主密码时也能进"></label>
      <p class="vault-warn"><i class="fa-solid fa-triangle-exclamation"></i> 建议设一个备用密码，否则忘记主密码就完全打不开了。</p>
      <div class="vault-actions"><button class="new-btn" onclick="App.doVaultSetup()"><i class="fa-solid fa-check"></i> 创建</button></div>
    `);
  };
  App.doVaultSetup = async function (){
    const p1 = (document.getElementById('vPwd1') || {}).value || '';
    const p2 = (document.getElementById('vPwd2') || {}).value || '';
    const pb = (document.getElementById('vPwdB') || {}).value || '';
    if (!p1) return App.showNotice('请输入主密码');
    if (p1.length < 4) return App.showNotice('主密码至少 4 位');
    if (p1 !== p2) return App.showNotice('两次输入的主密码不一致');
    const btn = document.querySelector('#vaultModal .new-btn');
    if (btn){ btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 创建中…'; }
    try {
      const dk = await App.vaultSetup(p1, pb);
      App.vault = { open: true, dk: dk };
      App.closeVaultModal();
      App.renderMain();
      App.showNotice('私密容器已创建');
    } catch (e){
      App.showNotice('创建失败：' + (e.message || e));
      if (btn){ btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> 创建'; }
    }
  };

  /* ---------- 解锁 ---------- */
  App.renderVaultLock = function (){
    App.showVaultModal(`
      <h2><i class="fa-solid fa-lock"></i> 私密容器已锁定</h2>
      <p class="vault-tip">输入${App.vaultHasBackup() ? '主密码或备用' : ''}密码进入。</p>
      <label class="vault-field"><span>密码</span><input type="password" id="vUnlock" autocomplete="current-password" placeholder="输入密码" onkeydown="if(event.key==='Enter')App.doVaultUnlock()"></label>
      <div class="vault-actions">
        <button class="new-btn" onclick="App.doVaultUnlock()"><i class="fa-solid fa-unlock"></i> 进入</button>
        <button class="new-btn ghost" onclick="App.confirmVaultReset()"><i class="fa-solid fa-triangle-exclamation"></i> 忘记密码</button>
      </div>
    `);
    setTimeout(()=>{ const i = document.getElementById('vUnlock'); if (i) i.focus(); }, 40);
  };
  App.doVaultUnlock = async function (){
    const p = (document.getElementById('vUnlock') || {}).value || '';
    if (!p) return App.showNotice('请输入密码');
    const btn = document.querySelector('#vaultModal .new-btn');
    if (btn){ btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 验证中…'; }
    try {
      const dk = await App.vaultUnlock(p);
      if (!dk){
        App.showNotice('密码不正确');
        if (btn){ btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-unlock"></i> 进入'; }
        return;
      }
      App.vault = { open: true, dk: dk };
      App.closeVaultModal();
      App.renderMain();
      App.showNotice('已解锁');
    } catch (e){
      App.showNotice('解锁失败：' + (e.message || e));
      if (btn){ btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-unlock"></i> 进入'; }
    }
  };

  /* ---------- 忘记密码：清空重设 ---------- */
  App.confirmVaultReset = async function (){
    if (!await App.confirmDialog('清空私密容器？\n\n密码无法找回，清空后里面的内容将永久丢失，只能重新设置密码。', '确认清空', true)) return;
    App.vaultReset();
    App.closeVaultModal();
    App.renderMain();
    App.showNotice('已清空，请重新设置密码');
    setTimeout(()=> App.renderVaultSetup(), 200);
  };

  /* ---------- 弹窗容器 ---------- */
  App.showVaultModal = function (html){
    const ov = document.getElementById('vaultOverlay');
    const body = document.getElementById('vaultBody');
    if (!ov || !body){
      // 兜底：直接在主区域渲染
      const main = document.getElementById('mainView');
      if (main) main.innerHTML = `<div class="vault-inline">${html}</div>`;
      return;
    }
    body.innerHTML = html;
    ov.classList.add('open');
  };
  App.closeVaultModal = function (){
    const ov = document.getElementById('vaultOverlay'); if (ov) ov.classList.remove('open');
  };

  /* ---------- 已解锁：列表 ---------- */
  App.renderVaultList = function (){
    const main = document.getElementById('mainView'); if (!main) return;
    main.innerHTML = `<div class="vault-bar">
        <span class="vb-title"><i class="fa-solid fa-lock-open"></i> 私密容器</span>
        <span class="vb-actions">
          <button class="new-btn" onclick="App.vaultNew()"><i class="fa-solid fa-plus"></i><span class="nb-hide"> 新建</span></button>
          <button class="icon-btn vb-lock" onclick="App.lockVault()" title="锁定"><i class="fa-solid fa-lock"></i></button>
        </span>
      </div>
      <div class="vault-list" id="vaultList"><div class="vault-empty"><i class="fa-solid fa-spinner fa-spin"></i> 读取中…</div></div>`;
    App.vaultList().then(items =>{
      const box = document.getElementById('vaultList'); if (!box) return;
      if (!items.length){
        box.innerHTML = `<div class="vault-empty"><i class="fa-solid fa-box-open"></i><p>还没有私密日记</p><p class="ve-sub">点「新建」添加，内容会加密后保存</p></div>`;
        return;
      }
      box.innerHTML = items.map(d => `<div class="vault-card" onclick="App.vaultEdit('${App.escAttr(d.id)}')">
          ${d.fav ? '<i class="fa-solid fa-star card-fav"></i>' : ''}
          <button class="card-more" onclick="event.stopPropagation();App.vaultItemMore('${App.escAttr(d.id)}', this)"><i class="fa-solid fa-ellipsis"></i></button>
          <div class="diary-card-title">${App.esc(App.truncate(d.title || '未命名', 15))}</div>
          <div class="diary-card-content">${App.esc(App.truncate(d.content || '', 30))}</div>
        </div>`).join('');
    }).catch(e =>{
      const box = document.getElementById('vaultList');
      if (box) box.innerHTML = `<div class="vault-empty"><i class="fa-solid fa-triangle-exclamation"></i><p>读取失败：${App.esc(e.message || e)}</p></div>`;
    });
  };

  /* ---------- 新建 / 编辑 ---------- */
  App.vaultNew = async function (){
    const id = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await App.vaultSave({ id: id, title: '', content: '' });
    App.vaultEdit(id);
  };
  App.vaultEdit = async function (id){
    const items = await App.vaultList();
    const d = items.find(x => x.id === id) || { id: id, title: '', content: '' };
    const main = document.getElementById('mainView'); if (!main) return;
    main.innerHTML = `<div class="vault-bar">
        <button class="icon-btn" onclick="App.renderVaultList()"><i class="fa-solid fa-arrow-left"></i></button>
        <input type="text" class="vault-title-input" id="vTitle" value="${App.escAttr(d.title || '')}" placeholder="标题">
        <button class="new-btn" onclick="App.vaultSaveCurrent('${App.escAttr(id)}')"><i class="fa-solid fa-check"></i><span class="nb-hide"> 保存</span></button>
      </div>
      <textarea class="vault-editor" id="vContent" placeholder="写点什么…">${App.esc(d.content || '')}</textarea>`;
  };
  App.vaultSaveCurrent = async function (id){
    const title = (document.getElementById('vTitle') || {}).value || '';
    const content = (document.getElementById('vContent') || {}).value || '';
    await App.vaultSave({ id: id, title: title, content: content });
    App.showNotice('已保存到私密容器');
    App.renderVaultList();
  };
  App.vaultItemMore = async function (id, btn){
    App.closeCardMore();
    const items = await App.vaultList();
    const d = items.find(x => x.id === id) || {};
    const menu = document.createElement('div');
    menu.id = 'cardMoreMenu';
    menu.className = 'card-menu';
    menu.dataset.id = id;
    menu.innerHTML = `
      <button onclick="App.closeCardMore();App.vaultToggleFav('${App.escAttr(id)}')"><i class="fa-solid fa-star"></i> ${d.fav ? '取消收藏' : '收藏'}</button>
      <div class="cm-sep"></div>
      <button class="danger" onclick="App.closeCardMore();App.vaultDel('${App.escAttr(id)}')"><i class="fa-solid fa-trash-can"></i> 删除</button>`;
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 8) + 'px';
    menu.style.left = Math.min(r.left, window.innerWidth - 160) + 'px';
    void menu.offsetWidth; menu.classList.add('open');
    document.addEventListener('click', App._onDocClickCard, true);
    document.addEventListener('keydown', App._onKeyCard, true);
  };
  App.vaultToggleFav = async function (id){
    const items = await App.vaultList();
    const d = items.find(x => x.id === id); if (!d) return;
    d.fav = !d.fav;
    await App.vaultSave(d);
    App.renderVaultList();
    App.showNotice(d.fav ? '已收藏' : '已取消收藏');
  };
  App.vaultDel = async function (id){
    if (!await App.confirmDialog('删除这篇私密日记？删除后无法恢复。', '删除', true)) return;
    App.vaultDelete(id);
    App.renderVaultList();
    App.showNotice('已删除');
  };

  /* ---------- 锁定 ---------- */
  App.lockVault = function (){
    App.vaultLock();
    App.renderMain();
    App.showNotice('已锁定');
  };
})(window);
