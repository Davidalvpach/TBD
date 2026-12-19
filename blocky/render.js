// Renders scene.html frame by frame in headless Chromium and encodes an MP4 with ffmpeg.
// Usage: node render.js [out.mp4] [--page scene.html] [--preview t1,t2,...]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const FPS = 30;
const args = process.argv.slice(2);
const previewIdx = args.indexOf('--preview');
const previewTimes = previewIdx >= 0 ? args[previewIdx + 1].split(',').map(Number) : null;
const out = args.find(a => a.endsWith('.mp4')) || path.join(ROOT, 'blocky-demo-silent.mp4');
const pageIdx = args.indexOf('--page');
const pageName = pageIdx >= 0 ? args[pageIdx + 1] : 'scene.html';

const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/${pageName}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 60000 });

  const grab = async t => {
    const dataUrl = await page.evaluate(tt => { window.renderAt(tt); return document.querySelector('canvas').toDataURL('image/png'); }, t);
    return Buffer.from(dataUrl.split(',')[1], 'base64');
  };

  if (previewTimes) {
    const dir = path.join(ROOT, 'preview'); fs.mkdirSync(dir, { recursive: true });
    for (const t of previewTimes) fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.png`), await grab(t));
    console.log('previews written to', dir);
  } else {
    const duration = await page.evaluate('window.DURATION');
    const total = Math.round(duration * FPS);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < total; i++) {
      const buf = await grab(i / FPS);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 30 === 0) console.log(`frame ${i}/${total} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg ' + c))));
    console.log('wrote', out);
  }
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
