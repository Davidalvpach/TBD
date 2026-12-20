// subtitles_es.srt from words.js, grouped exactly as the burned-in captions (main.js)
import { WORDS } from './words.js';
import fs from 'fs';
const TOK = [];
for (let i = 0; i < WORDS.length; i++) {
  const [w, a, b] = WORDS[i];
  if (w === 'mil' && WORDS[i + 1] && WORDS[i + 1][0] === 'novecientos') { TOK.push(['1980,', a, WORDS[i + 2][2]]); i += 2; continue; }
  if (w === 'trescientos') { TOK.push(['300', a, b]); continue; }
  TOK.push([w, a, b]);
}
const G = []; { let g = [];
  for (let i = 0; i < TOK.length; i++) { g.push(TOK[i]); const nx = TOK[i + 1], punct = /[,.…]$/.test(TOK[i][0]), gap = nx ? nx[1] - TOK[i][2] : 9;
    if (g.length >= 3 || punct || gap > .3 || !nx) { G.push(g); g = []; } } }
// one SRT cue per sentence-ish line: merge groups until a sentence end, max ~42 chars
const lines = []; let cur = null;
for (const g of G) {
  const text = g.map(w => w[0]).join(' ');
  if (!cur) cur = { t0: g[0][1], t1: g[g.length - 1][2], text };
  else if ((cur.text + ' ' + text).length <= 42) { cur.text += ' ' + text; cur.t1 = g[g.length - 1][2]; }
  else { lines.push(cur); cur = { t0: g[0][1], t1: g[g.length - 1][2], text }; }
  if (/[.…]$/.test(text)) { lines.push(cur); cur = null; }
}
if (cur) lines.push(cur);
const ts = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync('subtitles_es.srt', lines.map((l, i) => `${i + 1}\n${ts(l.t0)} --> ${ts(Math.min(l.t1 + .25, lines[i + 1] ? lines[i + 1].t0 - .02 : 1e9))}\n${l.text}\n`).join('\n'));
console.log(lines.length, 'cues');
