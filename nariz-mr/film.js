// TEMPORARY: model sheet for approval (replaced by the film once the shot list is approved)
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { headSet } from './sets/head.js';
const { W, H, font } = M;
let S;
const P = [
  ['FRENTE', { yaw: 0 }, {}], ['3/4', { yaw: -0.6 }, {}], ['PERFIL', { yaw: -1.45 }, {}],
  ['SORPRESA', { yaw: -0.2 }, { brow: 1, mouth: 1 }], ['GUIÑO', { yaw: 0.25 }, { blinkR: 1, brow: 0.3 }], ['MIRA SU NARIZ', { yaw: 0, pitch: 0.1 }, { look: [0, -1], brow: 0.5 }],
];
M.film({
  fonts: [font(60, 800, 'Display')], samples: 1,
  async init() { await G.initGL({ exposure: 1.05 }); S = headSet(); },
  draw(ctx, u, t) {
    ctx.fillStyle = '#0c1030'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = font(70, 800, 'Display'); ctx.textAlign = 'center'; ctx.fillText('NICO · ficha', W / 2, 140);
    P.forEach(([name, pose, expr], i) => {
      const x = (i % 3) * W / 3, y = 220 + Math.floor(i / 3) * (H / 3 + 90);
      ctx.save(); ctx.translate(x, y); ctx.scale(1 / 3, 1 / 3); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      G.renderSet(ctx, S, 0, 0, { ...pose, expr, cam: [[0, 0.1, 6.2], [0, -0.3, 0]] }); ctx.restore();
      ctx.fillStyle = '#ffc53d'; ctx.font = font(34, 800, 'Display'); ctx.fillText(name, x + W / 6, y + H / 3 + 50);
    });
  },
});
