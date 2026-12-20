// Conexión: intenta el servidor multijugador (WebSocket en /ws). Si no hay
// servidor (por ejemplo, al abrir la página como archivo estático), juega en
// "modo sin conexión" con la misma lógica del servidor corriendo en el navegador.
import { GameCore } from '../shared/game-core.js';

const SAVE_KEY = 'luna-mundo-v1';

function tryWebSocket(onMsg, timeoutMs = 2500) {
  return new Promise((resolve) => {
    if (!/^https?:$/.test(location.protocol)) return resolve(null);
    let ws;
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    } catch {
      return resolve(null);
    }
    const timer = setTimeout(() => { try { ws.close(); } catch {} resolve(null); }, timeoutMs);
    ws.onopen = () => {
      clearTimeout(timer);
      ws.onmessage = (e) => onMsg(JSON.parse(e.data));
      resolve({
        mode: 'online',
        send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)),
        onClose: (fn) => (ws.onclose = fn),
      });
    };
    ws.onerror = () => { clearTimeout(timer); resolve(null); };
  });
}

function local(onMsg) {
  const core = new GameCore({ send: (_id, m) => setTimeout(() => onMsg(JSON.parse(JSON.stringify(m))), 0), demoPayments: true });
  let saved = window.claude?.hot?.data?.world;
  try { saved ||= JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch {}
  core.load(saved);
  core.connect(1);
  setInterval(() => core.tick(), 100);
  const save = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(core.serialize())); } catch {}
  };
  setInterval(save, 15000);
  addEventListener('pagehide', save);
  window.claude?.hot?.snapshot?.(() => ({ world: core.serialize() }));
  return { mode: 'offline', send: (m) => core.message(1, JSON.parse(JSON.stringify(m))), onClose: () => {} };
}

export async function connect(onMsg) {
  return (await tryWebSocket(onMsg)) || local(onMsg);
}
