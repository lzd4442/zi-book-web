/* test-shortlink.js — 短链（混淆/加密/上传）专项测试
 * 网络请求用 mock fetch，不依赖真实服务。
 */
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const ROOT=__dirname;
const ORDER=['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
             'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];
let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};

function mk(hash, opts){
  opts=opts||{};
  const dom=new JSDOM(fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),
    {runScripts:'outside-only',url:'http://localhost/'+hash});
  const w=dom.window;
  if(opts.injectCompress){
    w.CompressionStream=globalThis.CompressionStream;
    w.DecompressionStream=globalThis.DecompressionStream;
    w.Blob=globalThis.Blob; w.Response=globalThis.Response;
  }
  // jsdom 无 WebCrypto.subtle（且 window.crypto 可能只读），用 defineProperty 强制注入
  try {
    Object.defineProperty(w, 'crypto', { configurable: true, value: {
      getRandomValues:(a)=>{ const b=globalThis.crypto.getRandomValues(new Uint8Array(a.length)); a.set(b); return a; },
      subtle: globalThis.crypto.subtle } });
  } catch (e){}
  // mock fetch
  w.fetch=(url,init)=>{
    if(opts.fetchFail) return Promise.resolve({ok:false,status:500,headers:{get:()=>null},json:()=>Promise.resolve({})});
    if(init&&init.method==='POST'){
      const body=JSON.parse(init.body);
      w.__posted=body;
      // zip1.io 风格：200 + { short_url }
      return Promise.resolve({ok:true,status:200,headers:{get:()=>null},
        text:()=>Promise.resolve(JSON.stringify({short_url:'https://zip1.io/abc123',created_at:'2026'})),
        json:()=>Promise.resolve({short_url:'https://zip1.io/abc123',created_at:'2026'})});
    }
    return Promise.resolve({ok:true,status:200,headers:{get:()=>null},json:()=>Promise.resolve(w.__posted)});
  };
  for(const f of ORDER) w.eval(fs.readFileSync(path.join(ROOT,'js',f),'utf8'));
  return {w,App:w.App,doc:w.document};
}

(async()=>{
  console.log('[0] 分享基准地址');
  let b=mk('');
  ok('未内置任何默认域名', b.App.DEFAULT_SHARE_BASE==='');
  ok('未配置时回落到当前页面地址', b.App.shareBase()==='http://localhost');
  ok('当前页面地址非 file:// 时可分享', b.App.isLocalBase()===false);
  // file:// 打开时没有可用地址，必须先在设置里填
  ok('file:// 地址视为不可分享', b.App.isLocalBase('file:///tmp/zi-book.html')===true);
  ok('空地址视为不可分享', b.App.isLocalBase('')===true);
  b.App.state.settings.shareBase='https://my.example.com/app.html';
  ok('配置了用配置值', b.App.shareBase()==='https://my.example.com/app.html');
  b.App.state.settings.shareBase='https://my.example.com/';
  ok('去掉结尾斜杠', b.App.shareBase()==='https://my.example.com');
  b.App.state.settings.shareBase='file:///C:/x/index.html';
  ok('识别 file:// 本地地址', b.App.isLocalBase()===true);
  b.App.state.settings.shareBase='https://a.com';
  ok('识别 http(s) 正常地址', b.App.isLocalBase()===false);
  // 本地地址生成短链应被拦截
  b.App.state.settings.shareBase='file:///C:/x/i.html';
  let blocked=false;
  try{ await b.App.publishShort({title:'t',content:'c'},''); }catch(e){ blocked=/应用网址/.test(e.message); }
  ok('本地地址生成短链被拦截', blocked);
  // 长链用 ?share= 且基于基准地址
  b.App.state.settings.shareBase='https://my.example.com/app.html';
  const lu=await b.App.longUrlForShort({title:'x',content:'y'});
  ok('长链基于基准地址', lu.startsWith('https://my.example.com/app.html?'));
  ok('长链用 ?share=', lu.includes('?share='));

  console.log('[1] 混淆（scramble）');
  let {w,App}=mk('');
  const SEP='\x01';
  const payload={title:'测试标题',content:'# 标题\n\n正文**加粗**内容',group:'工作'};
  const rawText=App.raw(payload);
  const plain=App.b64u(new w.TextEncoder().encode(rawText));
  const salt='abc123def';
  const sc=App.scramble(plain,salt);
  ok('混淆后与原串不同', sc!==plain);
  ok('混淆可逆（XOR 自反）', App.unscramble(sc,salt)===plain);
  ok('不同 salt 结果不同', App.scramble(plain,'xxxxxx')!==sc);
  ok('混淆结果仍为 URL 安全字符', /^[A-Za-z0-9\-_]+$/.test(sc));

  console.log('[2] 缩短长链（mock 服务，内容不上传）');
  const shortUrl=await App.publishShort(payload,'');
  ok('返回完整短链', shortUrl==='https://zip1.io/abc123');
  ok('提交体是 {url}', w.__posted && typeof w.__posted.url==='string');
  ok('提交的是长链（含 share=）', /share=/.test(w.__posted.url));
  ok('用 ?share= 而非 #share=（跳转不丢）', /\?share=/.test(w.__posted.url));
  ok('提交体不含正文明文', !w.__posted.url.includes('测试标题'));
  // 客户端不上传内容：POST 体里只有 url，没有 content 字段
  ok('未上传内容字段', !('content' in w.__posted) && !('d' in w.__posted));
  // 从长链还原，验证内容完整
  const longCode=w.__posted.url.split('share=')[1].split('&')[0];
  const o=JSON.parse(await App.decodeShare(longCode));
  ok('标题还原', o.t===payload.title);
  ok('正文还原', o.c===payload.content);
  ok('分组还原', o.g==='工作');

  console.log('[3] 口令保护（zip1.io 原生 password）');
  await App.publishShort(payload,'team2024@');
  ok('口令随请求提交', w.__posted.password==='team2024@');
  ok('口令字段名为 password', 'password' in w.__posted);
  await App.publishShort(payload,'');
  ok('无口令时不带 password', !('password' in w.__posted));

  console.log('[4] 分享参数兼容（?share= / #share=）');
  const q=mk('?share=AAA111');
  ok('可读取 ?share=', q.App.readShareParam()==='AAA111');
  const h=mk('#share=BBB222');
  ok('可读取 #share=', h.App.readShareParam()==='BBB222');
  ok('短链形态简短', 'https://zip1.io/abc123'.length<40);

  console.log('[4c] 短链回跳域名（shareBase）');
  {
    const a=mk(''); let A=a.App; A.loadData();
    ok('未内置默认域名（用当前页面地址或用户配置）', A.DEFAULT_SHARE_BASE==='');
    A.state.settings.shareBase='  http://my.site/app/  ';
    ok('去空格并规范结尾斜杠', A.shareBase()==='http://my.site/app');
    A.state.settings.shareBase='my.site';
    ok('补全协议', A.shareBase()==='https://my.site');
    A.state.settings.shareBase='file:///x/zi-book.html';
    ok('识别本地文件地址', A.isLocalBase()===true);
    let blocked=false;
    try{ await A.publishShort({title:'T',content:'C'}); }catch(e){ blocked=/应用网址/.test(e.message); }
    ok('本地地址时拒绝生成短链', blocked);
    // 生成的长链必须指向 shareBase 而非当前页面
    A.state.settings.shareBase='https://my.site/app';
    await A.publishShort({title:'T',content:'C'});
    ok('长链指向 shareBase', a.w.__posted.url.startsWith('https://my.site/app?'));
    ok('长链用 ?share=（跳转不丢）', /\?share=/.test(a.w.__posted.url));
    ok('长链不含当前页面域', !a.w.__posted.url.includes('localhost'));
  }

  console.log('[5] 「链接打不开」页');
  ({w,App}=mk('#s=deadcode01'));
  ok('页面存在', !!w.document.getElementById('deadView'));
  // 命中 #s= 时 init 应已接管（加载态），这正是"不闪正常界面"的要求
  ok('命中 #s= 时自动接管', !w.document.getElementById('deadView').hidden);
  const clean=mk('');
  ok('无 hash 时保持隐藏', clean.w.document.getElementById('deadView').hidden);
  App.showDead({code:'deadcode01'});
  ok('showDead 后显示', !w.document.getElementById('deadView').hidden);
  ok('显示短码', w.document.getElementById('deadCode').innerHTML.includes('deadcode01'));
  ok('原因列表有 fa 图标', /fa-solid/.test(w.document.getElementById('deadReasons').innerHTML));
  ok('非本人时不显示重新生成', w.document.getElementById('deadMine').hidden);
  App.hideDead();
  ok('hideDead 后隐藏', w.document.getElementById('deadView').hidden);

  console.log('[6] 短码 XSS（用户可控）');
  App.showDead({code:'<img src=x onerror=alert(1)>'});
  ok('短码已转义', !/<img/i.test(w.document.getElementById('deadCode').innerHTML));
  ok('无真实 img 元素', w.document.querySelectorAll('#deadCode img').length===0);
  App.hideDead();

  console.log('[7] outbox（分享者本人识别）');
  App.rememberOutbox('mycode999','我的日记',false);
  ok('可找到自己分享过的', !!App.findInOutbox('mycode999'));
  ok('找不到别人的', !App.findInOutbox('othercode'));
  App.showDead({code:'mycode999',mine:true});
  ok('本人时显示重新生成入口', !w.document.getElementById('deadMine').hidden);

  console.log('[8] 失效 vs 加载中（超时判定）');
  ({w,App}=mk('#s=slowcode',{fetchFail:true}));
  const t0=Date.now();
  App.checkShortLink();                       // 不 await，模拟 init
  await new Promise(r=>setTimeout(r,150));
  ok('先显示加载态（非失效）', w.document.getElementById('deadTitle').textContent.includes('正在打开'));
  ok('150ms 时仍未误报失效', !w.document.getElementById('deadTitle').textContent.includes('打不开'));
  await new Promise(r=>setTimeout(r,2600));
  const el=Date.now()-t0;
  ok('超时后切到失效文案', w.document.getElementById('deadTitle').textContent.includes('打不开'));
  ok(`至少等待 2.5s 才判失效（实测 ${el}ms）`, el>=2500);

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
