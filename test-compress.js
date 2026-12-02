/* test-compress.js — 分享压缩模块专项测试
 * jsdom 无 CompressionStream，需注入 Node 原生实现才能覆盖 gzip 路径，
 * 否则测试只会命中「明文降级」分支（重要盲区）。 */
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const ROOT=__dirname;
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const ORDER=['core.js','markdown.js','groups.js','ai.js','share.js','vault.js','customSelect.js',
             'ui.js','movecopy.js','markdown-live.js','vault-ui.js','main.js'];

let pass=0,fail=0;
const ok=(n,c)=>{c?pass++:(fail++,console.log('  ❌ '+n));};

// inject=true 时用 Node 原生压缩流，模拟真实浏览器
function mk(inject){
  const dom=new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/'});
  const w=dom.window;
  if(inject){
    // jsdom 自带 Blob 没有 .stream()，注入 Node 原生实现以还原真实浏览器环境
    w.CompressionStream=globalThis.CompressionStream;
    w.DecompressionStream=globalThis.DecompressionStream;
    w.Blob=globalThis.Blob;
    w.Response=globalThis.Response;
  }
  for(const f of ORDER) w.eval(fs.readFileSync(path.join(ROOT,'js',f),'utf8'));
  return {w,App:w.App,doc:w.document};
}

(async()=>{
  // ---------- A. 压缩可用（真实浏览器路径，flag='2'）----------
  console.log('[A] gzip 模式（真实浏览器，CompressionStream 可用）');
  let {w,App}=mk(true);
  ok('CAN 判定为可用', typeof w.CompressionStream==='function');
  const payload={title:'压缩测试',content:'# 标题\n\n这是**加粗**与*斜体*，还有 `代码` 与 [链接](https://example.com)。\n\n- 项目一\n- 项目二\n\n> 引用块\n\n重复内容'.repeat(3),group:'工作'};
  let code=await App.encodeShare(payload);
  ok('编码返回字符串', typeof code==='string'&&code.length>0);
  ok('使用了压缩（前缀 2）', code.charAt(0)==='2');
  let json=await App.decodeShare(code);
  let o=JSON.parse(json);
  ok('标题还原', o.t===payload.title);
  ok('正文还原（含 Markdown）', o.c===payload.content);
  ok('分组还原', o.g==='工作');
  ok('布局还原', o.l==='normal');
  // 压缩确实变小
  // 正确口径：与「同内容的明文码」比，而非与原文字符数比
  // （base64 是字节编码，中文 1 字符 = 3 字节，直接比字符数是错的）
  const plain=await mk(false).App.encodeShare(payload);
  console.log(`     明文码 ${plain.length} 字符 -> 压缩码 ${code.length} 字符（${(code.length/plain.length*100).toFixed(0)}%）`);
  ok('压缩码比明文码更短', code.length<plain.length);

  // ---------- B. 无压缩环境降级（flag='P'）----------
  console.log('[B] 降级模式（无 CompressionStream，jsdom 默认）');
  ({w,App}=mk(false));
  ok('CAN 判定为不可用', typeof w.CompressionStream!=='function');
  let code2=await App.encodeShare(payload);
  ok('降级使用明文（前缀 P）', code2.charAt(0)==='P');
  let o2=JSON.parse(await App.decodeShare(code2));
  ok('明文模式标题还原', o2.t===payload.title);
  ok('明文模式正文还原', o2.c===payload.content);
  ok('明文模式分组还原', o2.g==='工作');

  // ---------- C. 交叉兼容 ----------
  console.log('[C] 交叉兼容');
  const gz=mk(true), pl=mk(false);
  const gzCode=await gz.App.encodeShare(payload);
  const plCode=await pl.App.encodeShare(payload);
  // 压缩环境应能解明文码
  let r1=JSON.parse(await gz.App.decodeShare(plCode));
  ok('压缩环境可读明文码', r1.c===payload.content);
  // 明文环境读到压缩码 -> 走 bytesToStr 兜底，不应抛错
  let threw=false;
  try{ await pl.App.decodeShare(gzCode); }catch(e){ threw=true; }
  ok('明文环境读压缩码不抛错', !threw);

  // ---------- D. v1 老链接兼容 ----------
  console.log('[D] v1 老分享码兼容');
  const v1=Buffer.from(JSON.stringify({t:'老日记',c:'老内容'})).toString('base64')
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  let dv1=await gz.App.decodeShare(v1);
  ok('v1 码可解析', typeof dv1==='string'&&dv1.includes('老日记'));

  // ---------- E. 特殊内容 ----------
  console.log('[E] 特殊内容往返');
  const cases=[
    ['空内容', {title:'空',content:'',group:'默认'}],
    ['中文长文', {title:'中文',content:'中文测试'.repeat(50),group:'默认'}],
    ['Emoji', {title:'表情',content:'🎉 测试 🚀 完成',group:'默认'}],
    // SEP(\x01) 为不可见控制字符，encode 时剥离（优于旧版截断后半段）
    ['Markdown 标签', {title:'T',content:'<h2>标题</h2><p>段落</p>',group:'默认'}],
    ['单引号', {title:"it's",content:"don't stop",group:'默认'}],
  ];
  for(const [name,p2] of cases){
    const c=await gz.App.encodeShare(p2);
    const back=JSON.parse(await gz.App.decodeShare(c));
    ok(name+' 往返一致', back.t===p2.title && back.c===p2.content);
  }
  // SEP 专项：应「剥离」而非「截断」（旧版 indexOf 会丢掉 SEP 之后的全部内容）
  const sepCase={title:'A',content:'正常\x01被截断',group:'分组X'};
  const sepBack=JSON.parse(await gz.App.decodeShare(await gz.App.encodeShare(sepCase)));
  ok('SEP：不再截断后半段', sepBack.c.includes('被截断'));
  ok('SEP：控制字符已剥离', !sepBack.c.includes('\x01'));
  ok('SEP：分组仍正确解析', sepBack.g==='分组X');

  // ---------- F. URL 安全 ----------
  console.log('[F] URL 安全性');
  const c3=await gz.App.encodeShare({title:'URL测试',content:'a+b/c=d?e&f',group:'默认'});
  ok('分享码不含 + / =（URL 安全）', !/[+/=]/.test(c3.slice(1)));
  ok('分享码匹配 URL hash 正则', /^[A-Za-z0-9\-_]+$/.test(c3));

  console.log(`\n结果：${pass} 通过 / ${fail} 失败\n`);
  process.exit(fail?1:0);
})();
