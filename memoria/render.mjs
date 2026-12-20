import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const dir = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html':'text/html', '.js':'text/javascript', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(dir) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(8765, r));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
page.on('console', m => { if (m.type() === 'error') console.error('PAGE:', m.text()); });
page.on('pageerror', e => console.error('PAGEERR:', e.message));
await page.goto('http://localhost:8765/memoria.html');
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
const thud = process.env.THUD_T;
if (thud) await page.evaluate(v => { window.THUD_T = v; }, parseFloat(thud));

const mode = process.argv[2];
if (mode === 'stills') {
  const times = process.argv.slice(3).map(Number);
  for (const t of times) {
    const d = await page.evaluate(t => window.renderFrame(t), t);
    fs.writeFileSync(path.join(dir, 'stills', `s_${t.toFixed(2)}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  }
} else {
  const fps = 30, dur = parseFloat(process.argv[3] || '58'), start = parseFloat(process.argv[4] || '0');
  const outFile = process.argv[5] || 'video_noaudio.mp4';
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', path.join(dir, outFile)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(dur * fps); const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const t = start + i / fps;
    const d = await page.evaluate(t => window.renderFrame(t), t);
    const buf = Buffer.from(d.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await browser.close(); server.close();
