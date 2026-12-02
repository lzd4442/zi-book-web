/* pack.js — 将 css/ + js/ 内联回单文件产物（CDN 外链保留） */
const fs = require('fs'), path = require('path');
const R = __dirname;
let html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');

html = html.replace(/[ \t]*<link rel="stylesheet" href="css\/([^"]+)">\n?/g,
  (m, f) => '<style>\n' + fs.readFileSync(path.join(R, 'css', f), 'utf8').trim() + '\n</style>\n');
html = html.replace(/[ \t]*<script src="js\/([^"]+)"><\/script>\n?/g,
  (m, f) => '<script>\n' + fs.readFileSync(path.join(R, 'js', f), 'utf8').trim() + '\n</script>\n');

if (/href="css\//.test(html) || /src="js\//.test(html)) { console.error('❌ 仍有未内联资源'); process.exit(1); }
const out = path.join(R, 'dist', 'zi-book.html');
fs.mkdirSync(path.join(R, 'dist'), { recursive: true });
fs.writeFileSync(out, html);
console.log('✅ 产物:', out, (fs.statSync(out).size / 1024).toFixed(1) + ' KB');
