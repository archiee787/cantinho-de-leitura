// Gera as pinturas de www/img e os ícones. Uso (só se quiser repintar):
//   npm i playwright && node tools/arte/pintar.mjs [nome ...]
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
const aqui = path.dirname(fileURLToPath(import.meta.url)), www = path.join(aqui, '../../www');
const srv = http.createServer((q, r) => { const f = path.join(aqui, path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise((ok) => srv.listen(0, ok));
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.error(e));
await p.goto(`http://localhost:${srv.address().port}/pintar.html`); await p.waitForFunction(() => document.title === 'ok');
const quais = process.argv.length > 2 ? process.argv.slice(2) : await p.evaluate(() => nomes);
fs.mkdirSync(path.join(www, 'img'), { recursive: true });
const grava = (f, d) => { fs.writeFileSync(path.join(www, f), Buffer.from(d.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(path.join(www, f)).size / 1024) + ' KB'); };
for (const n of quais) { const d = await p.evaluate((x) => pintar(x), n); n === 'icone' ? (grava('icons/icon-512.png', d[0]), grava('icons/icon-192.png', d[1])) : grava(`img/${n}.webp`, d); }
await b.close(); srv.close();
