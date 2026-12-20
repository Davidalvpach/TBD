// Shared helpers for the vertical 3D shorts: renderer, materials, captions, overlays.
import * as THREE from './three.module.js';
export { THREE };
export const W = 720, H = 1280;
export const out = document.getElementById('out');
export const ctx = out.getContext('2d');
export const renderer = new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.setSize(W, H, false); renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping;

let seed = 7;
export const setSeed = s => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const R = (a,b) => a + (b-a)*rnd();
export const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a, x));
export const lerp = (a,b,t) => a + (b-a)*t;
export const ease = t => { t = clamp(t); return t<.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2; };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const prog = (t,a,b) => clamp((t-a)/(b-a));
export const pulse = (t, c, w) => Math.max(0, 1 - Math.abs(t - c)/w);
export const V = (x,y,z) => new THREE.Vector3(x,y,z);
export const std = (c, o={}) => new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:.8, metalness:0}, o));
export const basic = (c, o={}) => new THREE.MeshBasicMaterial(Object.assign({color:c}, o));
export function mesh(geo, mat, x=0,y=0,z=0, parent){ const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); if(parent) parent.add(m); return m; }
export function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glowW = canvasTex(128,128,(g)=>{ const gr = g.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); });
export function glowSprite(color, size, op=1){ const s = new THREE.Sprite(new THREE.SpriteMaterial({map:glowW, color, transparent:true, opacity:op, blending:THREE.AdditiveBlending, depthWrite:false})); s.scale.set(size,size,1); return s; }
export function bg(stops){ return canvasTex(4,256,(g,w,h)=>{ const gr = g.createLinearGradient(0,0,0,h); stops.forEach(([p,c])=>gr.addColorStop(p,c)); g.fillStyle=gr; g.fillRect(0,0,w,h); }); }

const skin = std('#e0a57a'), eyeM = basic('#111');
export function makePerson(shirtC, hairC='#2a1a10'){ const g = new THREE.Group(); const shirt = std(shirtC), pants = std('#2c2f3a'), hair = std(hairC);
  mesh(new THREE.CapsuleGeometry(.11,.55,4,8), pants, -.13,.42,0, g); mesh(new THREE.CapsuleGeometry(.11,.55,4,8), pants, .13,.42,0, g);
  mesh(new THREE.CapsuleGeometry(.27,.45,6,14), shirt, 0,1.08,0, g);
  const hd = new THREE.Group(); hd.position.set(0,1.62,0); g.add(hd); g.head = hd;
  mesh(new THREE.SphereGeometry(.24,20,16), skin, 0,0,0, hd); mesh(new THREE.SphereGeometry(.25,20,16,0,Math.PI*2,0,Math.PI*.5), hair, 0,.04,-.02, hd);
  g.eyes = [mesh(new THREE.SphereGeometry(.03,8,6), eyeM, -.085,.02,.21, hd), mesh(new THREE.SphereGeometry(.03,8,6), eyeM, .085,.02,.21, hd)];
  [-1,1].forEach(s=>mesh(new THREE.CapsuleGeometry(.08,.45,4,8), shirt, s*.33,1.08,0, g)); return g; }

// ---------- 2D overlay helpers ----------
export function rr(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
export function label(txt, x, y, size, color='#fff', a=1, weight=800, align='center'){ if(a<=0) return; ctx.save(); ctx.globalAlpha=Math.min(1,a); ctx.font=`${weight} ${size}px M`; ctx.textAlign=align; ctx.textBaseline='middle'; ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=16; ctx.fillStyle=color; ctx.fillText(txt,x,y); ctx.restore(); }
export function popLabel(txt, x, y, size, color, T, t0, sub){ const a = easeOut(prog(T, t0, t0+.25)); if(a<=0) return; ctx.save(); ctx.translate(x,y); const s = 1 + .35*(1-a); ctx.scale(s,s); label(txt, 0, 0, size, color, a); if(sub) label(sub, 0, size*.75, size*.36, '#fff', a, 500); ctx.restore(); }
export function pill(txt, x, y, size, bgc, fg, a){ if(a<=0) return; ctx.save(); ctx.globalAlpha=a; ctx.font=`800 ${size}px M`; const w = ctx.measureText(txt).width + size*1.2, h = size*1.7; ctx.fillStyle=bgc; ctx.shadowColor='rgba(0,0,0,.4)'; ctx.shadowBlur=16; rr(x-w/2,y-h/2,w,h,h/2); ctx.fill(); ctx.shadowBlur=0; ctx.fillStyle=fg; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(txt,x,y+1); ctx.restore(); }
export function bar(x,y,w,h,f,col,a){ if(a<=0) return; ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='rgba(255,255,255,.15)'; rr(x,y,w,h,h/2); ctx.fill(); if(f>0){ ctx.fillStyle=col; rr(x,y,Math.max(h,w*f),h,h/2); ctx.fill(); } ctx.restore(); }
export function project(v, cam){ const p = v.clone().project(cam); return [(p.x+1)/2*W, (1-p.y)/2*H]; }

// ---------- words & captions ----------
export const norm = w => w.toLowerCase().replace(/[^a-z0-9áéíóúñü]/g,'');
export function timeline(WORDS){
  const Wd = WORDS.map(w=>[norm(w[0]), w[1], w[2]]);
  const at = seq => { for(let i=0;i<Wd.length;i++){ if(seq.every((x,j)=>Wd[i+j] && Wd[i+j][0]===x)) return Wd[i][1]; } throw new Error('notfound '+seq); };
  const aw = (w, after=0) => { const i = Wd.findIndex(x=>x[0]===w && x[1] >= after); if(i<0) throw new Error('notfound '+w); return Wd[i][1]; };
  return {at, aw, END: WORDS[WORDS.length-1][2] + 1.5};
}
export function makeCaptions(WORDS, KEY, display={}){
  const toks = WORDS.map(([w,s,e])=>({w:(display[w]||w).replace('...','…'), raw:w, s, e}));
  const groups = []; { let g = []; toks.forEach((t,i)=>{ g.push(t); const end = /[.,:…?"]$/.test(t.w) || g.length>=3 || (toks[i+1] && toks[i+1].s - t.e > .35); if(end){ groups.push(g); g=[]; } }); if(g.length) groups.push(g); }
  return function(t){
    let gi = -1; for(let i=0;i<groups.length;i++){ if(groups[i][0].s - .05 <= t) gi = i; } if(gi < 0) return;
    const g = groups[gi], last = g[g.length-1], next = groups[gi+1]; if(t > last.e + 1.0 && (!next || t < next[0].s - .05)) return;
    const shown = g.filter(w=>w.s - .05 <= t), cur = shown[shown.length-1];
    const items = shown.map(w=>{ const isCur = w===cur, k = KEY.has(norm(w.raw)), fs = isCur ? 66 : 56; ctx.font = `${isCur||k?800:500} ${fs}px M`; return {w,isCur,k,fs,width:ctx.measureText(w.w).width}; });
    const gap = 22, lines = [[]]; let lw = 0;
    items.forEach(it=>{ if(lw + it.width > W*.86 && lines[lines.length-1].length){ lines.push([]); lw = 0; } lines[lines.length-1].push(it); lw += it.width + gap; });
    let y = H*.155; ctx.textBaseline = 'middle';
    lines.forEach(line=>{ const tw = line.reduce((a,it)=>a+it.width,0) + gap*(line.length-1); let x = (W - tw)/2;
      line.forEach(it=>{ const pop = it.isCur ? 1 + .1*(1-easeOut((t - it.w.s)/.14)) : 1; ctx.save(); ctx.translate(x + it.width/2, y); ctx.scale(pop,pop);
        ctx.font = `${it.isCur||it.k?800:500} ${it.fs}px M`; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
        ctx.fillStyle = it.isCur ? '#fff' : (it.k ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.62)'); ctx.textAlign = 'center'; ctx.fillText(it.w.w, 0, 0); ctx.restore(); x += it.width + gap; });
      y += 78; });
  };
}

// ---------- frame driver ----------
export function install(SHOTS, END, captions){
  window.renderFrame = function(t){
    let sh = SHOTS[0]; for(const s of SHOTS) if(t >= s[0]) sh = s;
    const r = sh[1](t - sh[0], t);
    renderer.toneMappingExposure = r.exposure || 1.1; renderer.render(r.scene, r.cam);
    ctx.globalAlpha = 1; ctx.drawImage(renderer.domElement, 0, 0, W, H);
    if(r.tint){ ctx.fillStyle = r.tint; ctx.fillRect(0,0,W,H); }
    const vg = ctx.createRadialGradient(W/2,H*.5,H*.25,W/2,H*.5,H*.75); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.5)'); ctx.fillStyle = vg; ctx.fillRect(0,0,W,H);
    const tg = ctx.createLinearGradient(0,0,0,H*.32); tg.addColorStop(0,'rgba(0,0,0,.45)'); tg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0,0,W,H*.32);
    if(r.over) r.over(t);
    if(r.flash){ ctx.fillStyle = `rgba(255,255,255,${r.flash})`; ctx.fillRect(0,0,W,H); }
    captions(t);
    const fade = Math.max(prog(t, END-.4, END), 1 - prog(t, 0, .15)); if(fade > 0){ ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0,0,W,H); }
    return out.toDataURL('image/jpeg', .92);
  };
  Promise.all([document.fonts.load('800 40px M'), document.fonts.load('500 40px M')]).then(()=>{ window.ready = true; });
}
