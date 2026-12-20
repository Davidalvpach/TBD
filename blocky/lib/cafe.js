// The Café Blocky set. All furniture is made from rounded blocks to match the characters.
import * as THREE from 'three';
import { mat, rbox, cyl, rng, textTexture } from './common.js';

export function buildCafe(scene, { ambient = 1, sunScale = 1 } = {}) {
  const rand = rng(11);
  const set = new THREE.Group(); scene.add(set);
  const W = 6.4, X0 = -3.2, X1 = 3.2, ZB = -2.4, ZF = 6.5, H = 4.4;

  // ---------- room ----------
  const tileA = mat(0xf6e3c6, 0.6), tileB = mat(0xdba56c, 0.6);
  const T = 0.8;
  for (let ix = 0; ix < W / T; ix++) for (let iz = 0; iz < (ZF - ZB) / T; iz++) {
    const t = rbox(T * 0.97, 0.1, T * 0.97, 0.03, (ix + iz) % 2 ? tileA : tileB, { cast: false });
    t.position.set(X0 + T / 2 + ix * T, -0.05, ZB + T / 2 + iz * T); set.add(t);
  }
  const wallM = mat(0xf7d9b8, 0.9), woodM = mat(0xb7794e, 0.7), woodDark = mat(0x8a5634, 0.7);
  const wall = (w, h, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM);
    m.position.copy(pos); m.rotation.y = rotY; m.receiveShadow = true; set.add(m); return m;
  };
  wall(W, H, new THREE.Vector3(0, H / 2, ZB), 0);
  wall(ZF - ZB, H, new THREE.Vector3(X0, H / 2, (ZB + ZF) / 2), Math.PI / 2);
  wall(ZF - ZB, H, new THREE.Vector3(X1, H / 2, (ZB + ZF) / 2), -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, ZF - ZB), mat(0xfff3e4, 0.95));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, (ZB + ZF) / 2); set.add(ceil);
  // wainscot (wood panelling) along the walls
  for (let x = X0 + 0.4; x < X1; x += 0.8) { const p = rbox(0.76, 1.0, 0.08, 0.03, woodM); p.position.set(x, 0.5, ZB + 0.04); set.add(p); }
  for (const [xw, dir] of [[X0, 1], [X1, -1]]) for (let z = ZB + 0.4; z < ZF; z += 0.8) {
    if (xw === X0 && z > 0.5 && z < 1.9) continue; // door gap
    const p = rbox(0.08, 1.0, 0.76, 0.03, woodM); p.position.set(xw + dir * 0.04, 0.5, z); set.add(p);
  }
  // trim rail
  { const r = rbox(W, 0.08, 0.12, 0.03, woodDark); r.position.set(0, 1.04, ZB + 0.06); set.add(r); }

  // ---------- big sign ----------
  {
    const board = rbox(3.3, 0.85, 0.12, 0.2, mat(0xfff4dc, 0.6)); board.position.set(0, 3.65, ZB + 0.08); set.add(board);
    const txt = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78), new THREE.MeshBasicMaterial({
      map: textTexture('Café Blocky', { w: 1024, h: 256, color: '#ff7a1a', stroke: '#7a3a10', font: 'bold 150px "DejaVu Sans", Arial, sans-serif', padding: 30 }), transparent: true }));
    txt.position.set(0, 3.65, ZB + 0.15); set.add(txt);
  }
  // ---------- menu chalkboard ----------
  {
    const frame = rbox(1.5, 1.2, 0.08, 0.05, woodDark); frame.position.set(-1.85, 2.45, ZB + 0.05); set.add(frame);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.06), new THREE.MeshStandardMaterial({
      map: textTexture(['MENÚ', 'Café', 'Pastel', 'Batido'], { w: 512, h: 400, bg: '#2f4a3a', radius: 10, color: '#fdf6e3', font: 'bold 70px "DejaVu Sans", Arial, sans-serif', padding: 30 }), roughness: 0.9 }));
    board.position.set(-1.85, 2.45, ZB + 0.1); set.add(board);
  }
  // ---------- shelves with cups ----------
  const cupColors = [0xff6b8a, 0x7ab8ff, 0xffd23f, 0x8fdc6a, 0xc792ff, 0xffffff];
  const makeCup = (r, h, color) => {
    const g = new THREE.Group(); const m = mat(color, 0.35);
    const body = cyl(r, r * 0.85, h, m, 28); body.position.y = h / 2; g.add(body);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(r * 0.88, 28), mat(0x5a3220, 0.3)); coffee.rotation.x = -Math.PI / 2; coffee.position.y = h * 0.92; g.add(coffee);
    coffee.visible = false; g.userData.coffee = coffee;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(h * 0.25, r * 0.16, 10, 24), m); handle.position.set(r * 1.02, h * 0.5, 0); g.add(handle);
    handle.castShadow = true;
    return g;
  };
  for (const y of [2.15, 2.85]) {
    const s = rbox(2.5, 0.08, 0.4, 0.03, woodM); s.position.set(1.25, y, ZB + 0.2); set.add(s);
    for (let i = 0; i < 6; i++) {
      const c = makeCup(0.11, 0.2, cupColors[Math.floor(rand() * cupColors.length)]);
      c.position.set(0.2 + i * 0.4, y + 0.04, ZB + 0.2); c.rotation.y = -0.6 + rand() * 0.4; set.add(c);
    }
  }

  // ---------- back counter, stove, cake dome ----------
  {
    const bc = rbox(5.8, 0.95, 0.6, 0.06, woodM); bc.position.set(0, 0.475, ZB + 0.35); set.add(bc);
    const top = rbox(5.9, 0.08, 0.66, 0.03, mat(0xf7efe4, 0.4)); top.position.set(0, 0.99, ZB + 0.35); set.add(top);
  }
  const stove = new THREE.Group(); stove.position.set(-1.55, 1.03, ZB + 0.38); set.add(stove);
  { const plate = rbox(0.55, 0.12, 0.42, 0.04, mat(0x5c6470, 0.4)); plate.position.y = 0.06; stove.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xff5a1a, emissiveIntensity: 0 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.13; stove.add(ring); stove.userData.ring = ring;
    const pot = cyl(0.14, 0.12, 0.18, mat(0xc0c6cf, 0.3, { metalness: 0.5 })); pot.position.y = 0.23; stove.add(pot); }
  {
    const plate = cyl(0.3, 0.3, 0.03, mat(0xffffff, 0.3)); plate.position.set(0.55, 1.05, ZB + 0.38); set.add(plate);
    const cake = cyl(0.2, 0.2, 0.2, mat(0xff9fb8, 0.6)); cake.position.set(0.55, 1.17, ZB + 0.38); set.add(cake);
    const icing = cyl(0.21, 0.21, 0.05, mat(0xfff4fa, 0.5)); icing.position.set(0.55, 1.28, ZB + 0.38); set.add(icing);
    const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), mat(0xe02040, 0.3)); cherry.position.set(0.55, 1.33, ZB + 0.38); set.add(cherry);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 }));
    dome.position.set(0.55, 1.06, ZB + 0.38); set.add(dome);
  }
  for (let i = 0; i < 3; i++) { // jars
    const j = cyl(0.1, 0.1, 0.26, new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.5, roughness: 0.1 })); j.position.set(1.6 + i * 0.3, 1.16, ZB + 0.4); set.add(j);
    const beans = cyl(0.085, 0.085, 0.14, mat([0x6b3d22, 0xf2c48d, 0x9c5a2e][i], 0.8)); beans.position.set(1.6 + i * 0.3, 1.1, ZB + 0.4); set.add(beans);
  }

  // ---------- main counter ----------
  const counterTopY = 1.1;
  {
    const base = rbox(4.6, 1.0, 0.85, 0.08, woodM); base.position.set(0, 0.5, -0.2); set.add(base);
    for (let i = 0; i < 5; i++) { const p = rbox(0.75, 0.6, 0.04, 0.05, woodDark); p.position.set(-1.8 + i * 0.9, 0.52, 0.24); set.add(p); }
    const top = rbox(4.8, 0.1, 1.05, 0.04, mat(0xfff8ee, 0.35)); top.position.set(0, counterTopY - 0.05, -0.2); set.add(top);
  }
  // register
  { const reg = rbox(0.55, 0.35, 0.45, 0.06, mat(0x7ab8ff, 0.5)); reg.position.set(-1.9, counterTopY + 0.18, -0.35); set.add(reg);
    const scr = rbox(0.35, 0.2, 0.05, 0.03, mat(0x2b2b33, 0.3)); scr.position.set(-1.9, counterTopY + 0.45, -0.45); scr.rotation.x = -0.3; set.add(scr); }
  // tip jar
  { const j = cyl(0.12, 0.12, 0.25, new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.45, roughness: 0.05 })); j.position.set(-1.35, counterTopY + 0.13, -0.05); set.add(j); }

  // ---------- coffee machine (shakes, steams, explodes) ----------
  const machine = new THREE.Group(); machine.position.set(1.35, counterTopY, -0.4); set.add(machine);
  const RED = mat(0xe8484e, 0.35), CHROME = mat(0xd9dde3, 0.2, { metalness: 0.7 });
  { const b = rbox(1.0, 0.8, 0.62, 0.1, RED); b.position.y = 0.42; machine.add(b);
    const t = rbox(1.04, 0.1, 0.66, 0.04, CHROME); t.position.y = 0.86; machine.add(t);
    const tray = rbox(0.8, 0.06, 0.3, 0.02, CHROME); tray.position.set(0, 0.04, 0.38); machine.add(tray);
    for (const s of [-1, 1]) {
      const head = cyl(0.08, 0.06, 0.12, CHROME); head.position.set(s * 0.22, 0.32, 0.36); machine.add(head);
      const handle = rbox(0.06, 0.05, 0.26, 0.02, mat(0x2b2b33)); handle.position.set(s * 0.22, 0.27, 0.52); machine.add(handle);
    }
    const wand = cyl(0.02, 0.02, 0.35, CHROME, 10); wand.position.set(0.56, 0.45, 0.2); wand.rotation.z = 0.25; machine.add(wand);
    const cupTop = makeCup(0.07, 0.12, 0xffffff); cupTop.position.set(-0.3, 0.9, 0); machine.add(cupTop);
  }
  const gauge = new THREE.Group(); gauge.position.set(0, 0.62, 0.315); machine.add(gauge);
  { gauge.add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 32), CHROME); gauge.add(ring);
    const red = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 24, 1, -0.2, 0.9), new THREE.MeshBasicMaterial({ color: 0xff3b3b })); red.position.z = 0.002; gauge.add(red);
    const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.09), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    needle.geometry.translate(0, 0.045, 0); needle.position.z = 0.004; gauge.add(needle); gauge.userData.needle = needle; }
  // red warning light (for the cliffhanger)
  const warn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xff2020, emissiveIntensity: 0 }));
  warn.position.set(0.38, 0.72, 0.31); machine.add(warn);
  const warnLight = new THREE.PointLight(0xff3030, 0, 2.5, 1.5); warnLight.position.set(0.38, 0.72, 0.5); machine.add(warnLight);

  // steam puffs (driven by the episode)
  const steamM = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, roughness: 1, depthWrite: false });
  const steam = [];
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), steamM.clone());
    p.visible = false; p.userData.seed = rand(); set.add(p); steam.push(p);
  }

  // ---------- pendant lamps ----------
  const lamps = [];
  for (const x of [-1.6, 0, 1.6]) {
    const g = new THREE.Group(); g.position.set(x, H, -0.2); set.add(g);
    const cord = cyl(0.012, 0.012, 1.0, mat(0x333333), 8); cord.position.y = -0.5; g.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.36, 0.32, 32, 1, true), mat(0x2f8f7a, 0.5, { side: THREE.DoubleSide }));
    shade.position.y = -1.16; shade.castShadow = true; g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd98a, emissiveIntensity: 2 }));
    bulb.position.y = -1.27; g.add(bulb);
    const light = new THREE.PointLight(0xffd59a, 6, 7, 1.3); light.position.y = -1.4; g.add(light);
    lamps.push({ bulb, light });
  }

  let outside, sky; // door / window backdrops (episodes recolor them for night, rain…)
  // ---------- door with bell (left wall) ----------
  const doorHinge = new THREE.Group(); doorHinge.position.set(X0 + 0.06, 0, 0.65); set.add(doorHinge);
  {
    const frameM = woodDark;
    const fTop = rbox(0.14, 0.16, 1.4, 0.04, frameM); fTop.position.set(X0 + 0.07, 2.5, 1.3); set.add(fTop);
    for (const z of [0.6, 2.0]) { const f = rbox(0.14, 2.5, 0.12, 0.04, frameM); f.position.set(X0 + 0.07, 1.25, z); set.add(f); }
    outside = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.5), new THREE.MeshBasicMaterial({ color: 0xbfe8ff }));
    outside.position.set(X0 - 0.01, 1.25, 1.3); outside.rotation.y = Math.PI / 2; set.add(outside);
    const door = rbox(0.1, 2.4, 1.3, 0.05, mat(0x3fa38c, 0.5)); door.position.set(0, 1.2, 0.65); doorHinge.add(door);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshStandardMaterial({ color: 0xcdefff, emissive: 0x9fdcff, emissiveIntensity: 0.6, roughness: 0.1 }));
    win.position.set(0.06, 1.7, 0.65); win.rotation.y = Math.PI / 2; doorHinge.add(win);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mat(0xffc84a, 0.25, { metalness: 0.6 })); knob.position.set(0.1, 1.1, 1.15); doorHinge.add(knob);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshStandardMaterial({
      map: textTexture('ABIERTO', { w: 512, h: 200, bg: '#fff4dc', radius: 40, color: '#2f8f4a', font: 'bold 110px "DejaVu Sans", Arial, sans-serif', padding: 30 }), roughness: 0.7 }));
    sign.position.set(0.07, 1.2, 0.65); sign.rotation.y = Math.PI / 2; doorHinge.add(sign);
  }
  const bell = new THREE.Group(); bell.position.set(X0 + 0.25, 2.62, 1.05); set.add(bell);
  { const b = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 20, 1, true), mat(0xffc84a, 0.25, { metalness: 0.7, side: THREE.DoubleSide }));
    b.position.y = -0.1; bell.add(b);
    const arm = rbox(0.24, 0.03, 0.03, 0.01, woodDark); arm.position.set(-0.12, 0, 0); bell.add(arm); }

  // ---------- window with blinds (right wall) ----------
  const blinds = [];
  {
    const wz = 1.6, wy = 2.1, ww = 1.8, wh = 1.5;
    sky = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ color: 0xbfe8ff }));
    sky.position.set(X1 - 0.01, wy, wz); sky.rotation.y = -Math.PI / 2; set.add(sky);
    for (const [dy, dz, w, h] of [[wh / 2, 0, 0.12, ww + 0.2], [-wh / 2, 0, 0.12, ww + 0.2]]) { const f = rbox(0.14, w, h, 0.04, woodDark); f.position.set(X1 - 0.07, wy + dy, wz + dz); set.add(f); }
    for (const dz of [-ww / 2, ww / 2]) { const f = rbox(0.14, wh, 0.12, 0.04, woodDark); f.position.set(X1 - 0.07, wy, wz + dz); set.add(f); }
    const sill = rbox(0.3, 0.06, ww + 0.3, 0.02, woodM); sill.position.set(X1 - 0.15, wy - wh / 2 - 0.06, wz); set.add(sill);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const s = rbox(0.02, wh / n * 1.05, ww - 0.05, 0.005, mat(0xfff8ee, 0.6));
      s.position.set(X1 - 0.18, wy + wh / 2 - (i + 0.5) * wh / n, wz); set.add(s); blinds.push(s);
    }
    const pot = cyl(0.14, 0.11, 0.22, mat(0xe8784e, 0.6)); pot.position.set(X1 - 0.18, wy - wh / 2 + 0.08, wz - 0.55); set.add(pot);
    for (let i = 0; i < 5; i++) { const l = rbox(0.06, 0.28, 0.12, 0.03, mat(0x4fc48a, 0.6)); l.position.set(X1 - 0.18 + (rand() - 0.5) * 0.08, wy - wh / 2 + 0.33, wz - 0.55 + (rand() - 0.5) * 0.12); l.rotation.set((rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.8); set.add(l); }
  }

  // ---------- customer tables & a big plant ----------
  const table = (x, z) => {
    const top = cyl(0.55, 0.55, 0.08, mat(0xfff8ee, 0.4), 40); top.position.set(x, 0.95, z); set.add(top);
    const leg = cyl(0.06, 0.06, 0.9, woodDark, 12); leg.position.set(x, 0.47, z); set.add(leg);
    const foot = cyl(0.3, 0.3, 0.05, woodDark, 24); foot.position.set(x, 0.03, z); set.add(foot);
    for (const a of [0.6, 2.6]) {
      const sx = x + Math.cos(a) * 0.85, sz = z + Math.sin(a) * 0.85;
      const seat = cyl(0.26, 0.26, 0.1, mat(0xff9f43, 0.5), 28); seat.position.set(sx, 0.62, sz); set.add(seat);
      const sl = cyl(0.04, 0.04, 0.6, woodDark, 10); sl.position.set(sx, 0.3, sz); set.add(sl);
    }
  };
  table(1.9, 2.6); table(-1.7, 3.6);
  {
    const pot = rbox(0.6, 0.6, 0.6, 0.12, mat(0xff9f43, 0.6)); pot.position.set(2.75, 0.3, 4.4); set.add(pot);
    for (const [y, s] of [[0.95, 0.9], [1.45, 0.65], [1.85, 0.4]]) { const c = rbox(s, 0.5, s, 0.2, mat(0x4fc48a, 0.6)); c.position.set(2.75, y, 4.4); set.add(c); }
  }

  // ---------- lighting ----------
  const hemi = new THREE.HemisphereLight(0xfff2e0, 0xd9a066, 1.1); scene.add(hemi);
  const fill = new THREE.DirectionalLight(0xfff0dc, 0.8); fill.position.set(-2, 6, 8); scene.add(fill);
  // daylight from the window (casts blind-slat shadows)
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(9, 5.5, 2.4); sun.target.position.set(-1, 0.5, 0.4); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; scene.add(sun);

  const api = {
    set, machine, gauge, doorSky: outside, windowSky: sky, warn, warnLight, steam, stove, lamps, doorHinge, bell, blinds, makeCup, counterTopY,
    // power: 1 = lights on, 0 = blackout
    setPower(v) {
      lamps.forEach(l => { l.light.intensity = 6 * v; l.bulb.material.emissiveIntensity = 2 * v; });
      hemi.intensity = (0.04 + 1.06 * v) * ambient; fill.intensity = 0.8 * v * ambient;
    },
    // blinds: 0 = closed, 1 = open
    setBlinds(open) {
      blinds.forEach(s => { s.rotation.z = open * 1.3; });
      sun.intensity = (0.25 + 2.0 * open) * sunScale;
    },
  };
  api.setPower(1); api.setBlinds(0.55);
  return api;
}
