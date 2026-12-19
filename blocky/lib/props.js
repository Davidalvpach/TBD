// Small story props: star cookie, hot chocolate mug, cake slice, milkshake with umbrella.
import * as THREE from 'three';
import { mat, rbox, cyl } from './common.js';

export function starCookie(size = 0.16) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size, a = Math.PI / 2 + i * Math.PI / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: size * 0.25, bevelEnabled: true, bevelThickness: size * 0.08, bevelSize: size * 0.08, bevelSegments: 3 });
  geo.center();
  const m = new THREE.Mesh(geo, mat(0xf2b452, 0.7)); m.castShadow = true;
  // little sugar dots
  const g = new THREE.Group(); g.add(m);
  for (const [x, y] of [[0, 0.02], [-0.04, -0.03], [0.04, -0.03]]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(size * 0.06, 8, 6), mat(0xfff4dc, 0.4));
    d.position.set(x * size / 0.16, y * size / 0.16, size * 0.2); g.add(d);
  }
  return g;
}

export function cocoaMug() {
  const g = new THREE.Group(); const m = mat(0xfff4dc, 0.35);
  const body = cyl(0.13, 0.115, 0.22, m, 28); body.position.y = 0.11; g.add(body);
  const choc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 28), mat(0x7a4126, 0.25)); choc.rotation.x = -Math.PI / 2; choc.position.y = 0.205; g.add(choc);
  const foam = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), mat(0xfff0dc, 0.6)); foam.rotation.x = -Math.PI / 2; foam.position.set(0.03, 0.207, 0.02); g.add(foam);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 10, 24), m); handle.position.set(0.14, 0.11, 0); handle.castShadow = true; g.add(handle);
  const heart = rbox(0.06, 0.06, 0.01, 0.02, mat(0xff7a1a, 0.5)); heart.position.set(0, 0.12, 0.125); heart.rotation.z = Math.PI / 4; g.add(heart);
  const star = starCookie(0.085); star.position.set(-0.02, 0.27, 0.0); star.rotation.set(-0.35, 0, 0.15); g.add(star);
  g.userData.star = star;
  return g;
}

export function cakeSlice() {
  const g = new THREE.Group();
  const plate = cyl(0.17, 0.17, 0.02, mat(0xffffff, 0.3)); plate.position.y = 0.01; g.add(plate);
  const cake = rbox(0.2, 0.13, 0.16, 0.03, mat(0xff9fb8, 0.6)); cake.position.y = 0.085; g.add(cake);
  const icing = rbox(0.21, 0.035, 0.17, 0.015, mat(0xfff4fa, 0.5)); icing.position.y = 0.16; g.add(icing);
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), mat(0xe02040, 0.3)); cherry.position.y = 0.2; g.add(cherry);
  return g;
}

export function milkshake() {
  const g = new THREE.Group();
  const glass = cyl(0.08, 0.06, 0.26, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }), 24); glass.position.y = 0.13; g.add(glass);
  const drink = cyl(0.072, 0.055, 0.22, mat(0xffa6c9, 0.5), 24); drink.position.y = 0.12; g.add(drink);
  const cream = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xfffaf2, 0.6)); cream.position.y = 0.25; g.add(cream);
  const straw = cyl(0.01, 0.01, 0.2, mat(0x7ab8ff, 0.4), 8); straw.position.set(0.03, 0.33, 0); straw.rotation.z = -0.25; g.add(straw);
  const stick = cyl(0.005, 0.005, 0.2, mat(0x8a5634), 6); stick.position.set(-0.035, 0.34, 0); stick.rotation.z = 0.3; g.add(stick);
  const umb = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.05, 12), mat(0xffd23f, 0.5)); umb.position.set(-0.065, 0.44, 0); umb.rotation.z = 0.3; g.add(umb);
  return g;
}
