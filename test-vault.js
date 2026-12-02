/* test-vault.js — 私密容器（AES-GCM）*/
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const ROOT=__dirname;
const ORDER=['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
             'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];
let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
function mk(){const w=new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/'}).window;
 try{Object.defineProperty(w,'crypto',{configurable:true,value:{
   getRandomValues:a=>{const b=globalThis.crypto.getRandomValues(new Uint8Array(a.length));a.set(b);return a;},
   subtle:globalThis.crypto.subtle}});}catch(e){}
 for(const f of ORDER) w.eval(fs.readFileSync(path.join(ROOT,'js',f),'utf8'));return w;}

(async()=>{
  const w=mk(), App=w.App, doc=w.document;

  console.log('[1] 初始状态');
  ok('容器不存在', App.vaultExists()===false);
  ok('视图态为 setup', App.vaultViewState()==='setup');
  ok('未解锁', App.vaultIsOpen()===false);

  console.log('[2] 首次设置（两次输入）');
  await App.vaultSetup('main1234','');
  ok('容器已创建', App.vaultExists()===true);
  ok('未设备用', App.vaultHasBackup()===false);
  const raw=JSON.parse(w.localStorage.getItem('notepad_diary_v2_vault'));
  ok('有验证块', !!raw.verify && !!raw.dk);
  ok('口令未明文存储', !JSON.stringify(raw).includes('main1234'));
  ok('有盐值', !!raw.salt);

  console.log('[3] 解锁：正确 / 错误');
  ok('正确口令返回密钥', (await App.vaultUnlock('main1234'))!==null);
  ok('错误口令返回 null', (await App.vaultUnlock('wrong'))===null);
  ok('空口令返回 null', (await App.vaultUnlock(''))===null);

  console.log('[4] 备用密码');
  const w2=mk(); const A2=w2.App;
  await A2.vaultSetup('main1','back2');
  ok('已设备用', A2.vaultHasBackup()===true);
  ok('主密码可进', (await A2.vaultUnlock('main1'))!==null);
  const dkMain=await A2.vaultUnlock('main1');
  const dkBak=await A2.vaultUnlock('back2');
  ok('备用密码可进', dkBak!==null);
  ok('两者解出同一数据密钥', dkMain===dkBak);
  ok('其他密码不可进', (await A2.vaultUnlock('other'))===null);

  console.log('[5] 内容加密读写');
  const w3=mk(); const A3=w3.App;
  await A3.vaultSetup('pw1234','');
  A3.vault={open:true,dk:await A3.vaultUnlock('pw1234')};
  await A3.vaultSave({id:'v1',title:'秘密标题',content:'绝密内容ABC'});
  const items=await A3.vaultList();
  ok('写入 1 条', items.length===1);
  ok('标题正确', items[0].title==='秘密标题');
  ok('正文正确', items[0].content==='绝密内容ABC');
  const raw3=w3.localStorage.getItem('notepad_diary_v2_vault');
  ok('落盘内容已加密（无明文标题）', !raw3.includes('秘密标题'));
  ok('落盘内容已加密（无明文正文）', !raw3.includes('绝密内容ABC'));
  // 改内容
  await A3.vaultSave({id:'v1',title:'改后标题',content:'改后内容'});
  const it2=await A3.vaultList();
  ok('更新生效', it2[0].title==='改后标题');
  ok('仍是 1 条', it2.length===1);

  console.log('[6] 未解锁不可读');
  A3.vaultLock();
  let threw=false;
  try{ await A3.vaultList(); }catch(e){ threw=true; }
  ok('未解锁时读取抛错', threw);

  console.log('[7] 收藏 / 删除');
  A3.vault={open:true,dk:await A3.vaultUnlock('pw1234')};
  await A3.vaultSave({id:'v1',title:'T',content:'C',fav:true});
  ok('可存 fav', (await A3.vaultList())[0].fav===true);
  A3.vaultDelete('v1');
  ok('删除后为空', (await A3.vaultList()).length===0);

  console.log('[8] 忘记密码：清空重设');
  const w4=mk(); const A4=w4.App;
  await A4.vaultSetup('old','');
  A4.vault={open:true,dk:await A4.vaultUnlock('old')};
  await A4.vaultSave({id:'x',title:'会丢失',content:'内容'});
  A4.vaultReset();
  ok('容器已清空', A4.vaultExists()===false);
  ok('回到 setup 态', A4.vaultViewState()==='setup');
  ok('状态已锁', A4.vaultIsOpen()===false);

  console.log('[9] 改密码（内容不丢）');
  const w5=mk(); const A5=w5.App;
  await A5.vaultSetup('pw1','');
  A5.vault={open:true,dk:await A5.vaultUnlock('pw1')};
  await A5.vaultSave({id:'k1',title:'重要',content:'不能丢'});
  await A5.vaultChangePwd('pw1','pw2');
  ok('旧密码失效', (await A5.vaultUnlock('pw1'))===null);
  ok('新密码可用', (await A5.vaultUnlock('pw2'))!==null);
  A5.vault={open:true,dk:await A5.vaultUnlock('pw2')};
  const after=await A5.vaultList();
  ok('内容仍在', after.length===1 && after[0].title==='重要');

  console.log('[10] 侧边栏入口');
  App.renderSideQuick();
  ok('有私密容器入口', /私密容器/.test(doc.getElementById('sideQuick').textContent));
  ok('有锁图标', !!doc.querySelector('.sq-lock'));
  // 用全新实例验证「未设置」态（当前实例前面已建过容器）
  const fresh=mk(); fresh.App.renderSideQuick();
  ok('全新实例显示「未设置」', /未设置/.test(fresh.window.document.getElementById('sideQuick').textContent));

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
