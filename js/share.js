/* share.js — 分享编解码 / 导入导出 / 二维码 */
(function (global){ 'use strict'; const App = global.App; const TOKENS ={ '<p>': '\uE000', '</p>': '\uE001', '<strong>': '\uE002', '</strong>': '\uE003', '<em>': '\uE004', '</em>': '\uE005', '<h2>': '\uE006', '</h2>': '\uE007', '<h1>': '\uE008', '</h1>': '\uE009', '<li>': '\uE00A', '</li>': '\uE00B', }; const REV = Object.fromEntries(Object.entries(TOKENS).map(([k, v])=>[v, k])); const SEP = '\x01'; const G = global; const HasTE = typeof G.TextEncoder === 'function'; const HasTD = typeof G.TextDecoder === 'function'; const CAN = HasTE && HasTD && typeof G.CompressionStream === 'function' && typeof G.DecompressionStream === 'function'; App.gzip = async function (bytes){ if (!G.CompressionStream) return bytes; const s = new Blob([bytes]).stream().pipeThrough(new G.CompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }; function strToBytes(str){ if (HasTE) return new G.TextEncoder().encode(str); const bin = unescape(encodeURIComponent(str)); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i]= bin.charCodeAt(i); return out; } function bytesToStr(bytes){ if (HasTD) return new G.TextDecoder().decode(bytes); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return decodeURIComponent(escape(bin)); } App.b64u = function (bytes){ let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }; App.unb64u = function (str){ str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const bin = atob(str), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i]= bin.charCodeAt(i); return b; }; App.tokenize = function (s){ for (const [k, v] of Object.entries(TOKENS)) s = s.split(k).join(v); return s;}; App.detokenize = function (s){ for (const [k, v] of Object.entries(REV)) s = s.split(k).join(v); return s;}; App.raw = function ({ title, content, layout, group }){ const clean =(v)=> String(v == null ? '' : v).split(SEP).join(''); return clean(title)+ SEP + clean(layout || 'normal')+ SEP + clean(App.tokenize(content || ''))+ SEP + clean(group || App.DEFAULT_GROUP); }; App.encodeShare = async function (obj){ const r = strToBytes(App.raw(obj)); const comp = CAN ? await App.gzip(r): r; const use = comp.length < r.length; return (use ? '2' : 'P')+ App.b64u(use ? comp : r); }; App.decodeShare = async function (b64){ const flag = b64.charAt(0); const isV2 = flag === '2' || flag === 'P'; const payload = isV2 ? b64.slice(1): b64; const comp = flag !== 'P'; let bytes = App.unb64u(payload); let text; if (!CAN ||!comp) text = bytesToStr(bytes); else { try { if (!G.DecompressionStream) text = bytesToStr(bytes); else { const s = new Blob([bytes.buffer]).stream().pipeThrough(new G.DecompressionStream('gzip')); text = bytesToStr(await new Response(s).arrayBuffer()); } } catch (e){ text = bytesToStr(bytes);} } if (!isV2){ try { return decodeURIComponent(text);} catch (e){ return text;}} const i = text.indexOf(SEP), j = text.indexOf(SEP, i + 1); if (i ===-1 || j ===-1) return text; // group 一定在最后一个 SEP 之后：用 lastIndexOf，否则正文里的 SEP 会把内容截断
  const k = text.lastIndexOf(SEP); const hasGroup = k > j; return JSON.stringify({ t: text.slice(0, i), l: text.slice(i + 1, j), c: App.detokenize(text.slice(j + 1, hasGroup ? k : undefined)), g: hasGroup ? text.slice(k + 1): App.DEFAULT_GROUP, }); }; App.buildShareUrl = async function (d){ return location.href.split('#')[0]+ '#share=' +(await App.encodeShare(d));}; App.shareCurrent = async function (){ const d = App.active().find(x => x.id === App.state.currentId); if (!d) return; let url; try { url = await App.buildShareUrl(d);} catch (e){ return App.showNotice('生成分享链接失败');} document.getElementById('shareUrlInput').value = url; const qr = document.getElementById('qrcode'); try { App.drawQRCode(qr, url);} catch (e){ qr.innerHTML = '<span class="desc">二维码暂不可用，可复制链接</span>';} document.getElementById('shareModal').classList.add('open'); }; App.closeShareModal = function (e){ if (e && e.target !== e.currentTarget) return; document.getElementById('shareModal').classList.remove('open');}; App.copyShareUrl = function (){ const input = document.getElementById('shareUrlInput'); navigator.clipboard.writeText(input.value).catch(()=>{ input.select(); document.execCommand('copy');}); App.showNotice('<i class="fa-solid fa-clipboard-check"></i> 已复制', true); }; App.drawQRCode = function (el, text){ el.innerHTML = ''; if (typeof global.QRCode !== 'function'){ el.innerHTML = '<span class="desc">二维码库未就绪，可直接复制链接</span>'; return; } try { new global.QRCode(el,{ text: text, width: 176, height: 176, colorDark: '#1a1a1a', colorLight: '#ffffff', correctLevel: global.QRCode.CorrectLevel ? global.QRCode.CorrectLevel.M : 1, }); } catch (e){ el.innerHTML = '<span class="desc">二维码生成失败，可复制链接</span>'; } }; App.readShareParam = function (){ const q = location.search.match(/share=([A-Za-z0-9\-_]+)/); if (q) return q[1]; const h = location.hash.match(/share=([A-Za-z0-9\-_]+)/); if (h) return h[1]; return null; }; App.checkUrlShare = async function (){ const m = App.readShareParam(); if (!m) return; try { const data = JSON.parse(await App.decodeShare(m)); const dup = App.active().some(d => d.title ===(data.t || '')&& d.content ===(data.c || '')); if (!dup){ const now = new Date().toISOString(); App.state.diaries.unshift({ id: Date.now().toString(36)+ Math.random().toString(36).slice(2, 7), title: data.t || '来自分享的日记', content: data.c || '', group: data.g || App.DEFAULT_GROUP, createdAt: now, updatedAt: now, }); App.saveData(); } App.ensureGroupField(); App.saveSettings(); App.renderGroupBar(); App.renderSidebar(); App.renderMain(); App.showNotice(dup ? '该日记已存在，跳过' : '已导入分享日记！'); // 清理 URL：注意 query 形式下 location.search 本身就含 share=，
    // 原写法 pathname + search 会把参数原样带回来，导致刷新重复导入。
    if (history.replaceState){ const qs = location.search.replace(/[?&]share=[^&]*/g, '').replace(/^&/, '?'); const hs = location.hash.replace(/[#&]share=[^&]*/g, '').replace(/^#?&/, '#'); history.replaceState(null, document.title, location.pathname + (qs === '?' ? '' : qs) + (hs === '#' ? '' : hs)); } } catch (e){ console.warn('分享导入失败', e); App.showNotice('分享链接解析失败：' +(e && e.message ? e.message : '内容已损坏')); } }; App.exportData = function (){ const blob = new Blob([JSON.stringify({ version: 2, diaries: App.active()}, null, 2)],{ type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'diary-backup-' + new Date().toISOString().split('T')[0]+ '.json'; a.click(); URL.revokeObjectURL(a.href); App.showNotice('已导出'); }; App.openImportModal = function (){ App.closeSettings(); document.getElementById('importInput').value = ''; document.getElementById('importModal').classList.add('open');}; App.closeImportModal = function (e){ if (e && e.target !== e.currentTarget) return; document.getElementById('importModal').classList.remove('open');}; App.doImport = async function (){ const lines = document.getElementById('importInput').value.split(/[\n\r]+/).map(s => s.trim()).filter(Boolean); if (!lines.length) return App.showNotice('请先粘贴内容'); let added = 0, skip = 0; for (const line of lines){ try { let data; const frag = line.includes('#share=')? line.slice(line.indexOf('#share=')+ 7): line; try { data = JSON.parse(await App.decodeShare(frag));} catch (e){ data = JSON.parse(line);} data = Array.isArray(data)? data[0]: data; if (!data || typeof data !== 'object') continue; const obj ={ title: data.t || data.title || '', content: data.c || data.content || '', group:(data.g != null && data.g !== 'undefined')? data.g :(data.group || App.DEFAULT_GROUP), layout: data.l || data.layout || 'normal', }; if (!obj.title &&!obj.content) continue; if (App.active().some(d => d.title === obj.title && d.content === obj.content)){ skip++; continue;} const now = new Date().toISOString(); App.state.diaries.unshift({ id: Date.now().toString(36)+ Math.random().toString(36).slice(2, 7), ...obj, createdAt: now, updatedAt: now }); added++; } catch (e){ console.warn('导入失败:', e);} } App.saveData(); App.renderSidebar(); App.renderMain(); App.closeImportModal(); App.showNotice(`导入完成：新增 ${added} 篇${skip ? `，跳过 ${skip}` : ''}`); }; /* ============ 短链：混淆 Base64 上传第三方 ============
 * 流程：raw 文本 -> (可选 AES-GCM 加密 / 默认 XOR 混淆) -> base64url -> 上传 jsonblob -> 得到短码
 * 打开时：#s=<短码> -> GET 拉取 -> 逆向还原
 */
/* ============ 短链：zip1.io 缩短「我们自己的长链」 ============
 * 与「内容托管」方案的本质区别：
 *   内容托管（jsonstorage / jsonblob）→ 内容上传到第三方，有泄露与过期风险
 *   本方案（zip1.io）              → 内容仍留在长链里，zip1 只做 302 跳转
 * 因此：内容不上传任何服务器，隐私更好，且 zip1 自带口令/有效期/点击上限。
 *
 * 注意：URL 的 # 片段默认不会发给服务器，短链服务可能丢弃它，
 * 所以供缩短的长链统一用「?share=」查询串形式（query 一定会被完整保存并跳转）。
 * 应用侧同时兼容 #share= 与 ?share=。
 */
const SHORT_API = 'https://zip1.io/api/create';
const OUTBOX_KEY = 'zi_share_outbox';
const DEAD_TIMEOUT = 2500;   // 超时才判失效，避免网络慢时误报
const MAX_URL = 8000;        // 供缩短的 URL 长度上限，超出多数短链服务会拒收

// 基于 salt 生成确定性密钥流（XOR 混淆，非加密）
function keystream(salt, len){ let seed = 2166136261; for (let i = 0; i < salt.length; i++){ seed ^= salt.charCodeAt(i); seed = Math.imul(seed, 16777619)>>> 0; } const out = new Uint8Array(len); for (let i = 0; i < len; i++){ seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; out[i]= seed & 0xff; } return out; }
App.scramble = function (b64u, salt){ const bin = atob(b64u.replace(/-/g, '+').replace(/_/g, '/')); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i]= bin.charCodeAt(i); const ks = keystream(salt, bytes.length); const out = new Uint8Array(bytes.length); for (let i = 0; i < bytes.length; i++) out[i]= bytes[i]^ ks[i]; return App.b64u(out); };
App.unscramble = function (b64u, salt){ return App.scramble(b64u, salt); };  // XOR 自反

// AES-GCM：PBKDF2 派生密钥，salt/iv 随 payload 一起存（口令不上传）
App.deriveKey = async function (pwd, saltBytes){ const km = await crypto.subtle.importKey('raw', strToBytes(pwd), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: saltBytes, iterations: 150000, hash: 'SHA-256' }, km,{ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); };
App.encryptText = async function (text, pwd){ const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12)); const key = await App.deriveKey(pwd, salt); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, strToBytes(text)); return { s: App.b64u(salt), i: App.b64u(iv), d: App.b64u(new Uint8Array(ct)) }; };
App.decryptText = async function (pack, pwd){ const key = await App.deriveKey(pwd, App.unb64u(pack.s)); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: App.unb64u(pack.i) }, key, App.unb64u(pack.d)); return bytesToStr(new Uint8Array(pt)); };

/* ============ 分享基准地址（决定短链跳回哪里） ============
 * 优先级：设置里填的 shareBase > 当前页面地址
 * file:// 打开的链接对方访问不到，会在设置面板与生成时给出提示。
 */
// 未内置任何默认域名：分享地址一律以「用户配置的网址」或「当前部署地址」为准。
// 用 file:// 本地打开时没有可用地址，必须先在设置里填。
App.DEFAULT_SHARE_BASE = '';
App.shareBase = function (){
  let raw = (App.state.settings && App.state.settings.shareBase || '').trim().replace(/\s+/g, '');
  if (!raw){
    // 未手动指定时优先用「当前页面地址」：部署到任何域名都自动正确
    const cur = location.href.split('#')[0].split('?')[0];
    raw = /^file:/i.test(cur) ? '' : cur;
    if (!raw) raw = App.DEFAULT_SHARE_BASE || '';
  } else if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw.replace(/^\/+/, '');
  return raw.replace(/\/+$/, '');
};
// 空地址同样视为「不可分享」，否则会生成打不开的短链
App.isLocalBase = function (b){ const v = (b === undefined ? App.shareBase() : b) || ''; return !v || /^file:/i.test(v); };
App.saveShareBase = function (v){
  App.state.settings.shareBase =(v || '').trim();
  App.saveSettings();
  App.renderShareBaseHint();
};
App.renderShareBaseHint = function (){
  const box = document.getElementById('shareBaseHint');
  if (!box) return;
  const base = App.shareBase();
  const local = App.isLocalBase(base);
  box.className = 'share-hint' + (local ? ' warn' : '');
  box.innerHTML = local
    ? '<i class="fa-solid fa-triangle-exclamation"></i><div>当前没有可用的应用网址，别人点开短链会打不开。请在上方填你的应用网址。</div>'
    : '<i class="fa-solid fa-circle-check"></i><div>短链将跳转回：<b>' + App.esc(base) + '</b></div>';
};
/* 生成供缩短的长链：用 ?share= 保证短链跳转时不被丢弃 */
App.longUrlForShort = async function (obj){
  const base = App.shareBase();
  return base + '?share=' + (await App.encodeShare(obj));
};
/* 调 zip1.io 缩短，返回短链完整 URL */
App.publishShort = async function (obj, pwd){
  if (App.isLocalBase()) throw new Error('请先在「设置 → 分享短链」填写应用网址，否则短链对方打不开');
  const longUrl = await App.longUrlForShort(obj);
  if (longUrl.length > MAX_URL){
    throw new Error('内容过长（链接 ' + Math.round(longUrl.length / 1024) + 'KB），超出短链服务上限，请直接复制长链');
  }
  const body = { url: longUrl };
  if (pwd) body.password = pwd;                 // zip1 自带口令保护
  let res;
  try {
    res = await fetch(SHORT_API,{ method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body) });
  } catch (e){
    throw new Error('无法连接短链服务（跨域或网络问题）：' + (e.message || e));
  }
  let data = null, raw = '';
  try { raw = await res.text(); data = JSON.parse(raw); } catch (e){}
  if (!res.ok){
    const detail =(data && (data.message || data.error))|| raw.slice(0, 160);
    throw new Error('短链服务返回 HTTP ' + res.status + (detail ? '：' + detail : ''));
  }
  const shortUrl =(data && (data.short_url || data.shortUrl));
  if (!shortUrl) throw new Error('服务未返回短链（响应：' + raw.slice(0, 120) + '）');
  return shortUrl;
};
App.shortUrl = function (code){ return code; };  // zip1 直接给完整短链 URL
/* 短码 -> 日记 JSON 字符串（与 decodeShare 返回格式一致） */
App.resolveShort = async function (code, pwd){
  const pack = await App.fetchShort(code);
  if (!pack || pack.v !== 3) throw new Error('数据格式不符');
  let text;
  if (pack.k === 'E'){
    if (!pwd) throw new Error('NEED_PWD');
    text = await App.decryptText(pack, pwd);
  } else text = bytesToStr(App.unb64u(App.unscramble(pack.d, pack.s)));
  const SEPL = '\x01';
  const i = text.indexOf(SEPL), j = text.indexOf(SEPL, i + 1);
  if (i ===-1 || j ===-1) throw new Error('内容损坏');
  const k = text.lastIndexOf(SEPL), hasGroup = k > j;
  return JSON.stringify({ t: text.slice(0, i), l: text.slice(i + 1, j), c: App.detokenize(text.slice(j + 1, hasGroup ? k : undefined)), g: hasGroup ? text.slice(k + 1): App.DEFAULT_GROUP, });
};

/* ============ 分享面板：长链 / 短链 ============ */
App.state.shareMode = 'long';
App.switchShareMode = function (mode){
  App.state.shareMode = mode;
  document.querySelectorAll('#shareModeSeg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('paneLong').hidden = mode !== 'long';
  document.getElementById('paneShort').hidden = mode !== 'short';
  if (mode === 'long') App.refreshLongLink();
  else { const inp = document.getElementById('shareUrlInput'); inp.value = ''; const qr = document.getElementById('qrcode'); qr.innerHTML = '<span class="desc">点上方「生成短链」后显示</span>'; }
};
App.toggleSharePwd = function (){ document.getElementById('sharePwdRow').hidden =!document.getElementById('shareUsePwd').checked; };
App.refreshLongLink = async function (){
  const d = App.active().find(x => x.id === App.state.currentId); if (!d) return;
  const url = await App.buildShareUrl(d);
  document.getElementById('shareUrlInput').value = url;
  try { App.drawQRCode(document.getElementById('qrcode'), url); } catch (e){}
};
App.generateShortLink = async function (){
  const d = App.active().find(x => x.id === App.state.currentId); if (!d) return;
  const pwd = document.getElementById('shareUsePwd').checked ? document.getElementById('sharePwd').value : '';
  if (document.getElementById('shareUsePwd').checked &&!pwd) return App.showNotice('请先设置口令');
  const btn = document.getElementById('btnGenShort');
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 上传中…';
  try {
    const url = await App.publishShort({ title: d.title, content: d.content, layout: d.layout, group: d.group }, pwd);
    document.getElementById('shareUrlInput').value = url + (pwd ? '  （口令：' + pwd + '）' : '');
    document.getElementById('shareUrlInput').dataset.pure = url;
    const code = url.split('/').filter(Boolean).pop();
    try { App.drawQRCode(document.getElementById('qrcode'), url); } catch (e){}
    App.rememberOutbox(code, d.title, !!pwd);
    App.showNotice('短链已生成');
  } catch (e){ App.showNotice('短链生成失败：' + (e.message || e)); }
  finally { btn.disabled = false; btn.innerHTML = old; }
};
App.rememberOutbox = function (code, title, encrypted){
  try { const list = JSON.parse(localStorage.getItem(OUTBOX_KEY)|| '[]'); list.unshift({ code: code, title: title, enc: encrypted, at: Date.now() }); localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(0, 50))); } catch (e){}
};
App.findInOutbox = function (code){ try { return (JSON.parse(localStorage.getItem(OUTBOX_KEY)|| '[]')).find(x => x.code === code); } catch (e){ return null; } };

/* ============ 「链接打不开」页 ============ */
App.showDead = function (opts){
  opts = opts ||{};
  const v = document.getElementById('deadView');
  if (!v) return;
  v.hidden = false;
  document.getElementById('deadTitle').textContent = opts.title || '这个链接打不开';
  document.getElementById('deadSub').textContent = opts.sub || '可能是下面这些原因：';
  const box = document.getElementById('deadReasons');
  box.innerHTML = (opts.reasons ||[['fa-clock', '分享已超过有效期'], ['fa-trash-can', '分享者删除了这条内容'], ['fa-server', '短链服务暂时不可用']]).map(r => `<li><i class="fa-solid ${r[0]}"></i> ${r[1]}</li>`).join('');
  const dc = document.getElementById('deadCode');
  if (opts.code){ dc.hidden = false; dc.innerHTML = `<span>短码</span><code>${App.esc(opts.code)}</code>`; } else dc.hidden = true;
  document.getElementById('deadMine').hidden =!opts.mine;
  App._deadCode = opts.code || '';
  // 别让正常界面在下面闪
  document.getElementById('appShell')?.setAttribute('aria-hidden', 'true');
};
App.hideDead = function (){ const v = document.getElementById('deadView'); if (v) v.hidden = true; };
App.backToApp = function (){
  App.hideDead();
  if (history.replaceState) history.replaceState(null, document.title, location.pathname + location.search);
};
App.regenerateFromDead = async function (){
  const rec = App.findInOutbox(App._deadCode);
  if (!rec) return App.showNotice('找不到原文，无法重新生成');
  const d = App.active().find(x => x.title === rec.title) || App.active()[0];
  if (!d) return App.showNotice('本地已无这篇日记');
  App.backToApp();
  App.state.currentId = d.id;
  await App.shareCurrent();
  App.switchShareMode('short');
};
/* 入口：#s=<短码>。先显示加载态，超时才判失效 */
App.checkShortLink = async function (){
  const m = location.hash.match(/[#&]s=([A-Za-z0-9\-_]+)/);
  if (!m) return false;
  const code = m[1];
  const mine = !!App.findInOutbox(code);
  App.showDead({ title: '正在打开分享…', sub: '正在从短链服务读取内容', reasons: [], code: code, mine: false });
  // 关键：失败时不要立刻切失效页，等 timer 到点（避免网络慢时误报"已失效"）
  let fired = false;
  const dead = (extra)=>{ App.showDead(Object.assign({ code: code, mine: mine,
    reasons: mine ?[['fa-clock', '这条短链可能已被服务清理'], ['fa-server', '短链服务暂时不可用'], ['fa-network-wired', '网络异常，可稍后重试']] : undefined }, extra || {})); };
  let timer = setTimeout(()=>{ fired = true; dead(); }, DEAD_TIMEOUT);
  try {
    let json;
    try { json = await App.resolveShort(code, ''); }
    catch (e){
      if (e.message === 'NEED_PWD'){
        clearTimeout(timer);
        const pwd = await App.promptDialog('这条分享已加密，请输入口令：', '', 'password');
        if (!pwd) return App.showDead({ title: '需要口令才能打开', sub: '你没有输入口令', reasons: [['fa-lock', '联系分享者获取口令']], code: code, mine: mine });
        App.showDead({ title: '正在解密…', sub: '', reasons: [], code: code, mine: false });
        timer = setTimeout(()=>{ fired = true; App.showDead({ title: '解密失败', sub: '口令可能不正确', reasons: [['fa-key', '口令错误，请向分享者确认']], code: code, mine: mine }); }, DEAD_TIMEOUT);
        json = await App.resolveShort(code, pwd);
      } else throw e;
    }
    clearTimeout(timer);
    await App.ingestShareJSON(json);
    App.hideDead();
    return true;
  } catch (e){
    // 注意：这里不能 clearTimeout —— 未超时时正是靠它来切失效页的。
    // 只有已超时（fired）才需要立刻确认；否则保留 timer 等它到点。
    if (fired) dead();
    return true;
  }
};
/* 导入解析出的分享内容（长链 / 短链共用） */
App.ingestShareJSON = async function (json){
  const data = JSON.parse(json);
  const dup = App.active().some(d => d.title === (data.t || '')&& d.content === (data.c || ''));
  if (!dup){
    const now = new Date().toISOString();
    App.state.diaries.unshift({ id: Date.now().toString(36)+ Math.random().toString(36).slice(2, 7), title: data.t || '来自分享的日记', content: data.c || '', group: data.g || App.DEFAULT_GROUP, createdAt: now, updatedAt: now });
    App.saveData();
  }
  App.renderSidebar(); App.renderMain();
  App.showNotice(dup ? '该日记已存在，跳过' : '已导入分享日记！');
  if (history.replaceState) history.replaceState(null, document.title, location.pathname + location.search);
};

App.clearAllData = async function (){ if (!App.state.diaries.length) return App.showNotice('本来就没有日记啦'); if (!await App.confirmDialog('确定清空所有日记？此操作不可恢复！', '全部清空', true)) return; App.state.diaries =[]; App.state.currentId = null; App.saveData(); App.renderSidebar(); App.renderMain(); App.showNotice('已全部清空'); };})(window);
