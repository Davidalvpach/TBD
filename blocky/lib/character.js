// Reusable blocky character rig. Blocky, customers and Señor Gris are all built from this.
import * as THREE from 'three';
import { mat, rbox, cyl } from './common.js';

export function createCharacter({
  color = 0xff7a1a, accent = 0xfff4dc, scale = 1,
  legLen = 0.62, torsoH = 0.7, torsoW = 0.78, headW = 1.0, headH = 0.78,
  antenna = false, antennaColor = 0x4a9eea,
  hat = null,            // { color, band }
  apron = null,          // color
  chestPanel = true,
  browStyle = 'happy',   // 'happy' | 'stern'
  cheeks = true,
} = {}) {
  const BODY = mat(color, 0.45), ACC = mat(accent, 0.5);
  const root = new THREE.Group();          // world placement (position / facing)
  const body = new THREE.Group();          // bob / squash
  root.add(body);
  root.scale.setScalar(scale);

  const hip = legLen, torsoBottom = legLen + 0.01, torsoTop = torsoBottom + torsoH;

  const leg = x => {
    const p = new THREE.Group(); p.position.set(x, hip, 0);
    const l = rbox(0.3, legLen, 0.34, 0.07, BODY); l.position.y = -legLen / 2; p.add(l);
    body.add(p); return p;
  };
  const legL = leg(-0.18 * torsoW / 0.78), legR = leg(0.18 * torsoW / 0.78);

  const torso = rbox(torsoW, torsoH, 0.5, 0.09, BODY); torso.position.y = torsoBottom + torsoH / 2; body.add(torso);
  if (chestPanel) {
    const chest = rbox(0.42, 0.36 * torsoH / 0.7, 0.06, 0.04, ACC);
    chest.position.set(0, torsoBottom + torsoH * 0.55, 0.25); body.add(chest);
  }
  if (apron != null) {
    const AP = mat(apron, 0.7);
    const a = rbox(torsoW * 0.86, torsoH * 0.62, 0.05, 0.03, AP);
    a.position.set(0, torsoBottom + torsoH * 0.27, 0.27); body.add(a);
    const pocket = rbox(0.3, 0.14, 0.03, 0.02, mat(0x5b3a26, 0.7)); pocket.position.set(0, torsoBottom + torsoH * 0.2, 0.3); body.add(pocket);
    for (const s of [-1, 1]) {
      const strap = rbox(0.06, torsoH * 0.45, 0.04, 0.015, AP);
      strap.position.set(s * torsoW * 0.32, torsoBottom + torsoH * 0.72, 0.27); body.add(strap);
    }
  }

  const arm = side => {
    const p = new THREE.Group(); p.position.set(side * (torsoW / 2 + 0.11), torsoTop - 0.07, 0);
    const a = rbox(0.22, 0.55, 0.28, 0.06, BODY); a.position.y = -0.24; p.add(a);
    const hand = rbox(0.26, 0.17, 0.3, 0.06, ACC); hand.position.y = -0.56; p.add(hand);
    p.userData.hand = hand;
    body.add(p); return p;
  };
  const armL = arm(-1), armR = arm(1);

  // head
  const head = new THREE.Group(); head.position.y = torsoTop + 0.03; body.add(head);
  const skull = rbox(headW, headH, 0.78, 0.12, BODY); skull.position.y = headH / 2 + 0.03; head.add(skull);
  const neckTop = rbox(0.34, 0.12, 0.3, 0.04, BODY); neckTop.position.y = headH + 0.08; head.add(neckTop);
  for (const s of [-1, 1]) {
    const ear = cyl(0.15, 0.15, 0.14, BODY, 24);
    ear.rotation.z = Math.PI / 2; ear.position.set(s * (headW / 2 + 0.05), headH / 2 + 0.06, 0); head.add(ear);
  }

  let antennaGroup = null, antennaKnob = null, antennaLight = null;
  if (antenna) {
    antennaGroup = new THREE.Group(); antennaGroup.position.y = headH + 0.12; head.add(antennaGroup);
    const AM = mat(antennaColor, 0.4);
    const stick = cyl(0.035, 0.035, 0.26, AM, 12); stick.position.y = 0.13; antennaGroup.add(stick);
    antennaKnob = rbox(0.2, 0.2, 0.2, 0.05, mat(antennaColor, 0.35, { emissive: 0x6fc8ff, emissiveIntensity: 0 }));
    antennaKnob.position.y = 0.32; antennaGroup.add(antennaKnob);
    antennaLight = new THREE.PointLight(0xcfe9ff, 0, 7, 1.6);
    antennaLight.position.y = 0.34; antennaGroup.add(antennaLight);
  }

  let hatGroup = null;
  if (hat) {
    hatGroup = new THREE.Group(); hatGroup.position.y = headH + 0.03; head.add(hatGroup);
    const HM = mat(hat.color ?? 0x3d3f46, 0.6);
    const brim = cyl(headW * 0.72, headW * 0.72, 0.05, HM, 40); brim.position.y = 0.03; hatGroup.add(brim);
    const crown = rbox(headW * 0.78, 0.42, 0.62, 0.12, HM); crown.position.y = 0.26; hatGroup.add(crown);
    const band = rbox(headW * 0.8, 0.08, 0.64, 0.03, mat(hat.band ?? 0x22232a, 0.5)); band.position.y = 0.1; hatGroup.add(band);
  }

  // face (front plane)
  const face = new THREE.Group(); face.position.set(0, headH / 2 + 0.06, 0.392); head.add(face);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.15 });
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.22, 0.04, 0);
    e.add(new THREE.Mesh(new THREE.CircleGeometry(0.135, 40), white));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.105, 32, 16), black); pupil.scale.z = 0.35; pupil.position.z = 0.01; e.add(pupil);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), white); hl.position.set(0.035, 0.04, 0.05); e.add(hl);
    const hl2 = new THREE.Mesh(new THREE.CircleGeometry(0.015, 16), white); hl2.position.set(-0.03, -0.03, 0.05); e.add(hl2);
    e.userData.pupil = pupil;
    face.add(e); eyes.push(e);
    const bw = new THREE.Group(); bw.position.set(s * 0.22, 0.22, 0.005);
    const brow = rbox(0.17, 0.035, 0.02, 0.012, mat(0x6b3a1e)); bw.add(brow);
    bw.userData.side = s; face.add(bw); brows.push(bw);
    if (cheeks) {
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color: 0xff8f8f, transparent: true, opacity: 0.5 }));
      cheek.position.set(s * 0.36, -0.12, 0.002); face.add(cheek);
    }
  }
  // mouths
  const mouth = new THREE.Group(); mouth.position.set(0, -0.15, 0.003); face.add(mouth);
  const smile = new THREE.Group(); mouth.add(smile);
  smile.add(new THREE.Mesh(new THREE.CircleGeometry(0.11, 32, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7a1f1f })));
  const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff7d8a }));
  tongue.position.set(0, -0.05, 0.002); tongue.scale.y = 0.8; smile.add(tongue);
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.035), new THREE.MeshBasicMaterial({ color: 0x4a1a1a })); flat.position.y = -0.03; mouth.add(flat);
  const oh = new THREE.Mesh(new THREE.CircleGeometry(0.065, 28), new THREE.MeshBasicMaterial({ color: 0x7a1f1f })); oh.position.y = -0.04; mouth.add(oh);
  const wavy = new THREE.Group(); mouth.add(wavy); // nervous zig-zag mouth
  for (let i = 0; i < 4; i++) {
    const z = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.03), new THREE.MeshBasicMaterial({ color: 0x4a1a1a }));
    z.position.set(-0.09 + i * 0.06, -0.03, 0); z.rotation.z = i % 2 ? -0.6 : 0.6; wavy.add(z);
  }

  // sweat drop (for nervous moments)
  const sweat = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, transparent: true, opacity: 0.9 }));
  sweat.scale.y = 1.4; sweat.position.set(headW / 2 - 0.05, headH * 0.85, 0.36); head.add(sweat);

  root.traverse(o => { if (o.isMesh && o.geometry.type !== 'CircleGeometry' && o.geometry.type !== 'PlaneGeometry') o.castShadow = true; });

  const browRest = browStyle === 'stern' ? -0.3 : -0.12;
  const browY = browStyle === 'stern' ? 0.18 : 0.22;
  const defaultMouth = browStyle === 'stern' ? 'flat' : 'smile';

  const api = {
    root, body, legL, legR, armL, armR, head, face, eyes, brows, mouth, antenna: antennaGroup, antennaKnob, antennaLight, hat: hatGroup, sweat,
    height: (torsoTop + 0.03 + headH + 0.1) * scale,
    reset() {
      body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1);
      for (const p of [legL, legR, armL, armR, head]) p.rotation.set(0, 0, 0);
      if (antennaGroup) antennaGroup.rotation.set(0, 0, 0);
      eyes.forEach(e => { e.scale.set(1, 1, 1); e.userData.pupil.position.set(0, 0, 0.01); });
      brows.forEach(b => { b.position.y = browY; b.rotation.z = -b.userData.side * browRest; });
      api.setMouth(defaultMouth, 0);
      sweat.visible = false;
    },
    setMouth(type, open = 0) {
      smile.visible = type === 'smile'; flat.visible = type === 'flat'; oh.visible = type === 'o'; wavy.visible = type === 'wavy';
      smile.scale.set(1 + open * 0.35, 1 + open * 0.7, 1);
      oh.scale.setScalar(1 + open * 0.6);
    },
    // amount 0..1 : raise eyebrows (surprise)
    surprise(a) { brows.forEach(b => { b.position.y = browY + a * 0.07; b.rotation.z = -b.userData.side * (browRest * (1 - a) + 0.05 * a); }); },
    blink(v) { eyes.forEach(e => e.scale.y = Math.max(0.08, 1 - v)); },
    look(x, y) { eyes.forEach(e => e.userData.pupil.position.set(x * 0.03, y * 0.03, 0.01)); },
    walk(ph, amp = 0.55) {
      legL.rotation.x = Math.sin(ph) * amp; legR.rotation.x = -Math.sin(ph) * amp;
      armL.rotation.x = -Math.sin(ph) * amp * 0.9; armR.rotation.x = Math.sin(ph) * amp * 0.9;
      body.position.y = Math.abs(Math.sin(ph)) * 0.07 * (amp / 0.55);
      body.rotation.z = Math.sin(ph) * 0.04;
      if (antennaGroup) antennaGroup.rotation.z = -Math.sin(ph) * 0.15;
    },
    setGlow(v) {
      if (!antennaKnob) return;
      antennaKnob.material.emissiveIntensity = v * 3;
      antennaLight.intensity = v * 9;
    },
  };
  api.reset();
  return api;
}
