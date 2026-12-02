/* vault.js — 私密容器（AES-GCM 真加密）
 * 设计要点：
 * 1. 口令永不保存、永不上传，只存「验证块」（用同一口令加密的固定明文）
 *    —— 进不去就没法验证口令，也就不存在后门
 * 2. 主口令 / 备用口令各存一份验证块，任一正确即可进入（备用口令用于防忘）
 * 3. 内容用「数据密钥」加密：数据密钥再由主口令派生，
 *    这样改口令时不必重新加密全部内容（只重加密数据密钥）
 * 4. 忘记口令 → 只能清空容器重设（内容不可恢复，界面已明确提示）
 */
(function (global){
  'use strict';
  const App = global.App;
  const VKEY = 'notepad_diary_v2_vault';
  const VAULT_GROUP = '__vault__';
  App.VAULT_GROUP = VAULT_GROUP;

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

  /* PBKDF2 派生 */
  async function derive(pwd, salt, iters){
    const km = await crypto.subtle.importKey('raw', enc.encode(pwd), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iters || 150000, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encWith(key, text){
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(text));
    return { i: b64u(iv), d: b64u(new Uint8Array(ct)) };
  }
  async function decWith(key, pack){
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(pack.i) }, key, unb64u(pack.d));
    return dec.decode(pt);
  }
  const rand = n => crypto.getRandomValues(new Uint8Array(n));

  /* ---------- 存储结构 ----------
   * {
   *   v: 1,
   *   salt: <b64u>,            // 主口令派生盐
   *   salt2: <b64u>,           // 备用口令派生盐
   *   hasBackup: bool,
   *   verify:  {i,d},          // 主口令验证块
   *   verify2: {i,d},          // 备用口令验证块
   *   dk:      {i,d},          // 被主口令加密的数据密钥
   *   dk2:     {i,d},          // 被备用口令加密的同一数据密钥
   *   items:   [ {id, iv, d, updatedAt} ]   // 用数据密钥加密的日记
   * }
   */
  const MAGIC = 'zi-vault-ok';

  function loadRaw(){ try { return JSON.parse(localStorage.getItem(VKEY) || 'null'); } catch (e){ return null; } }
  function saveRaw(o){ localStorage.setItem(VKEY, JSON.stringify(o)); }
  App.vaultExists = function (){ return !!loadRaw(); };
  App.vaultHasBackup = function (){ const v = loadRaw(); return !!(v && v.hasBackup); };

  /* 首次设置：主口令必填，备用口令可选 */
  App.vaultSetup = async function (pwd, pwd2){
    if (!pwd) throw new Error('请输入主密码');
    const salt = rand(16), salt2 = rand(16);
    const kMain = await derive(pwd, salt);
    const verify = await encWith(kMain, MAGIC);
    // 数据密钥：随机 32 字节，用 base64 表示
    const dkRaw = btoa(String.fromCharCode(...rand(32))).replace(/=+$/, '');
    const dk = await encWith(kMain, dkRaw);
    let verify2 = null, dk2 = null, hasBackup = false;
    if (pwd2){
      if (pwd2 === pwd) throw new Error('备用密码不能与主密码相同');
      const k2 = await derive(pwd2, salt2);
      verify2 = await encWith(k2, MAGIC);
      dk2 = await encWith(k2, dkRaw);
      hasBackup = true;
    }
    saveRaw({ v: 1, salt: b64u(salt), salt2: b64u(salt2), hasBackup: hasBackup, verify: verify, verify2: verify2, dk: dk, dk2: dk2, items: [] });
    return dkRaw;
  };

  /* 校验口令，返回数据密钥（错误返回 null） */
  App.vaultUnlock = async function (pwd){
    const v = loadRaw(); if (!v || !pwd) return null;
    // 先试主口令
    try {
      const k = await derive(pwd, unb64u(v.salt));
      if (await decWith(k, v.verify) === MAGIC) return await decWith(k, v.dk);
    } catch (e){}
    // 再试备用口令
    if (v.hasBackup && v.verify2){
      try {
        const k = await derive(pwd, unb64u(v.salt2));
        if (await decWith(k, v.verify2) === MAGIC) return await decWith(k, v.dk2);
      } catch (e){}
    }
    return null;
  };

  /* 会话态：解锁后数据密钥只存内存，刷新即失效 */
  App.vault = { open: false, dk: null };
  App.vaultIsOpen = function (){ return !!(App.vault && App.vault.open && App.vault.dk); };
  App.vaultLock = function (){ App.vault = { open: false, dk: null }; };

  async function dkKey(){
    if (!App.vaultIsOpen()) throw new Error('私密容器未解锁');
    const km = await crypto.subtle.importKey('raw', enc.encode(App.vault.dk), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('zi-vault-item'), iterations: 1000, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  /* 读写条目 */
  App.vaultList = async function (){
    const v = loadRaw(); if (!v) return [];
    const k = await dkKey();
    const out = [];
    for (const it of (v.items || [])){
      try { out.push({ id: it.id, updatedAt: it.updatedAt, ...JSON.parse(await decWith(k, it)) }); }
      catch (e){ out.push({ id: it.id, updatedAt: it.updatedAt, _broken: true, title: '（无法解密）', content: '' }); }
    }
    return out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  };
  App.vaultSave = async function (item){
    const v = loadRaw(); if (!v) throw new Error('容器不存在');
    const k = await dkKey();
    item.updatedAt = new Date().toISOString();
    const pack = await encWith(k, JSON.stringify({ title: item.title || '', content: item.content || '', tags: item.tags || [], fav: !!item.fav }));
    // id 必须落在 pack 上：vaultList 是从 pack 解出来的，
    // 若只写在加密内容里，解析出的对象会丢 id，导致更新/删除找不到目标
    const id = item.id || ('v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    pack.id = id;
    v.items = v.items || [];
    const idx = v.items.findIndex(x => x.id === id);
    if (idx >= 0) v.items[idx] = pack; else v.items.unshift(pack);
    saveRaw(v);
    return id;
  };
  App.vaultDelete = function (id){
    const v = loadRaw(); if (!v) return;
    v.items = (v.items || []).filter(x => x.id !== id);
    saveRaw(v);
  };
  /* 忘记密码：清空重设（内容不可恢复） */
  App.vaultReset = function (){
    localStorage.removeItem(VKEY);
    App.vaultLock();
  };
  /* 修改主密码：需先验证旧密码，用新密码重新加密数据密钥（内容无需重加密） */
  App.vaultChangePwd = async function (oldPwd, newPwd){
    const v = loadRaw(); if (!v) throw new Error('容器不存在');
    let dkRaw = null, isMain = false;
    try { const k = await derive(oldPwd, unb64u(v.salt)); if (await decWith(k, v.verify) === MAGIC){ dkRaw = await decWith(k, v.dk); isMain = true; } } catch (e){}
    if (!isMain && v.hasBackup){
      try { const k = await derive(oldPwd, unb64u(v.salt2)); if (await decWith(k, v.verify2) === MAGIC) dkRaw = await decWith(k, v.dk2); } catch (e){}
    }
    if (!dkRaw) throw new Error('原密码不正确');
    const salt = rand(16);
    const k = await derive(newPwd, salt);
    v.salt = b64u(salt);
    v.verify = await encWith(k, MAGIC);
    v.dk = await encWith(k, dkRaw);
    saveRaw(v);
    App.vault.dk = dkRaw;
  };
})(window);
