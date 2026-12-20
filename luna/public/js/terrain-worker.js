import { buildTerrain, buildMap } from './terrain-build.js';

onmessage = (e) => {
  const d = e.data;
  if (d.type === 'terrain') {
    const r = buildTerrain(d.origin);
    postMessage({ type: 'terrain', id: d.id, origin: d.origin, ...r }, [r.pos.buffer, r.nrm.buffer, r.alb.buffer]);
  } else if (d.type === 'map') {
    const m = buildMap(d.W, d.H, d.minScale);
    postMessage({ type: 'map', big: !!d.big, ...m }, [m.px.buffer]);
  }
};
