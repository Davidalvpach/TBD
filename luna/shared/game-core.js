// Lógica del juego, sin red. El servidor Node la usa con WebSocket y el navegador
// la usa en "modo sin conexión". El servidor manda: él decide qué está limpio,
// cuántos créditos tiene cada uno y qué herramientas posee.
import {
  R, TOTAL_CELLS, cleanDisc, setCell, normalize, chordDist, offsetDir,
  latLonToDir, dirToLatLon, bytesToB64, b64ToBytes, PLACES,
} from './moon.js';

export const TOOLS = {
  escoba: { name: 'Escoba lunar', radius: 1.2, speed: 4, price: 0, desc: 'Lo básico. Paciencia de astronauta.' },
  aspiradora: { name: 'Aspiradora de regolito', radius: 3, speed: 5, price: 3000, desc: 'Radio de 3 m.' },
  barredora: { name: 'Barredora lunar', radius: 8, speed: 12, price: 40000, desc: 'Un vehículo: radio de 8 m y 12 m/s.' },
  dron: { name: 'Dron limpiador', radius: 20, speed: 25, price: 400000, desc: 'Vuela bajo y limpia 20 m a la redonda.' },
  laser: { name: 'Láser orbital', radius: 60, speed: 40, usd: 4.99, desc: 'Un rayo desde órbita. Solo de pago.' },
};
export const PACKS = {
  bolsa: { name: 'Bolsa de 500.000 créditos', usd: 1.99, credits: 500000 },
};
export const TOOL_ORDER = ['escoba', 'aspiradora', 'barredora', 'dron', 'laser'];

const SPAWN = latLonToDir(PLACES[0].lat, PLACES[0].lon);
const NEAR_PLAYERS_M = 5000;
const NEAR_EVENTS_M = 3000;

function randomToken() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16));
}
const cleanName = (s) => String(s || '').replace(/[<>&"'\n\r\t]/g, '').trim().slice(0, 20) || 'Astronauta';
const isDir = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && Math.hypot(...p) > 0.5;

export class GameCore {
  // send(clientId, mensaje). payments.checkout(record, itemId) -> Promise<{mode, url?}>
  constructor({ send, payments = null, demoPayments = true }) {
    this.send = send;
    this.payments = payments;
    this.demoPayments = demoPayments;
    this.sectors = new Map();
    this.players = new Map(); // token -> registro guardado
    this.clients = new Map(); // clientId -> sesión conectada
    this.cleaned = 0;
    this.lastStats = 0;
    this.lastPlayers = 0;
  }

  // ---------- Persistencia ----------
  serialize() {
    const sectors = [];
    for (const [k, v] of this.sectors) sectors.push([k, bytesToB64(v)]);
    for (const c of this.clients.values()) if (c.rec) c.rec.pos = c.pos;
    return { v: 1, cleaned: this.cleaned, players: [...this.players.values()], sectors };
  }
  load(data) {
    if (!data || data.v !== 1) return;
    this.cleaned = data.cleaned || 0;
    for (const p of data.players || []) this.players.set(p.token, p);
    for (const [k, b] of data.sectors || []) this.sectors.set(Number(k), b64ToBytes(b));
  }

  // ---------- Conexiones ----------
  connect(id) {
    this.clients.set(id, { id, rec: null, pos: null, heading: 0, alt: 0, lastMove: 0, lastClean: 0 });
  }
  disconnect(id) {
    const c = this.clients.get(id);
    if (c?.rec && c.pos) c.rec.pos = c.pos;
    this.clients.delete(id);
  }

  pub(rec) {
    return { name: rec.name, credits: rec.credits, tools: rec.tools, tool: rec.tool, cleaned: rec.cleaned };
  }
  you(c) {
    this.send(c.id, { t: 'you', ...this.pub(c.rec) });
  }

  stats() {
    const all = [];
    for (const c of this.clients.values()) if (c.pos) all.push([c.id, ...dirToLatLon(c.pos).map((v) => +v.toFixed(3)), c.rec.name]);
    return { t: 'stats', cleaned: this.cleaned, total: TOTAL_CELLS, online: all.length, all };
  }

  message(id, msg) {
    const c = this.clients.get(id);
    if (!c || !msg || typeof msg.t !== 'string') return;
    if (!c.rec && msg.t !== 'hello') return;
    const fn = this['on_' + msg.t];
    if (fn) fn.call(this, c, msg, Date.now());
  }

  on_hello(c, m) {
    let rec = typeof m.token === 'string' && this.players.get(m.token);
    if (!rec) {
      rec = { token: randomToken(), name: cleanName(m.name), credits: 0, tools: ['escoba'], tool: 'escoba', cleaned: 0, pos: null };
      this.players.set(rec.token, rec);
    }
    if (m.name) rec.name = cleanName(m.name);
    c.rec = rec;
    c.pos = isDir(rec.pos) ? normalize(rec.pos) : offsetDir(SPAWN, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 80);
    c.lastMove = Date.now();
    this.send(c.id, {
      ...this.stats(), t: 'welcome', id: c.id, token: rec.token, pos: c.pos, player: this.pub(rec),
      tools: TOOLS, packs: PACKS, demoPayments: this.demoPayments,
    });
  }

  on_name(c, m) {
    c.rec.name = cleanName(m.name);
    this.you(c);
  }

  // Movimiento: el servidor comprueba que nadie vaya más rápido que su herramienta
  on_move(c, m, now) {
    if (!isDir(m.p)) return;
    const p = normalize(m.p);
    const dt = Math.min(5, (now - c.lastMove) / 1000);
    const tool = TOOLS[c.rec.tool];
    const allowed = (tool.speed * 2.2 + 6) * dt + 3;
    if (chordDist(p, c.pos) > allowed) {
      this.send(c.id, { t: 'correct', p: c.pos });
      c.lastMove = now;
      return;
    }
    c.pos = p;
    c.heading = Number.isFinite(m.h) ? m.h : 0;
    c.alt = Number.isFinite(m.a) ? Math.max(0, Math.min(40, m.a)) : 0;
    c.lastMove = now;
  }

  on_clean(c, m, now) {
    if (!isDir(m.p) || now - c.lastClean < 50) return;
    const p = normalize(m.p);
    const r = TOOLS[c.rec.tool].radius;
    if (chordDist(p, c.pos) > 25 + r) return;
    c.lastClean = now;
    let n = 0;
    cleanDisc(p, r, (f, i, j) => { if (setCell(this.sectors, f, i, j)) n++; });
    if (n) {
      c.rec.credits += n;
      c.rec.cleaned += n;
      this.cleaned += n;
      this.you(c);
    }
    const ev = { t: 'clean', p, r, by: c.id };
    for (const o of this.clients.values())
      if (o !== c && o.pos && chordDist(o.pos, p) < NEAR_EVENTS_M) this.send(o.id, ev);
  }

  on_sectors(c, m) {
    if (!Array.isArray(m.k)) return;
    const list = m.k.slice(0, 200).filter(Number.isInteger).map((k) => {
      const s = this.sectors.get(k);
      return [k, s ? bytesToB64(s) : null];
    });
    this.send(c.id, { t: 'sectors', list });
  }

  on_equip(c, m) {
    if (c.rec.tools.includes(m.tool)) c.rec.tool = m.tool;
    this.you(c);
  }

  on_buy(c, m) {
    const tool = TOOLS[m.item];
    if (!tool || tool.usd || c.rec.tools.includes(m.item)) return;
    if (c.rec.credits < tool.price) return this.send(c.id, { t: 'notice', text: 'No tienes créditos suficientes.' });
    c.rec.credits -= tool.price;
    c.rec.tools.push(m.item);
    c.rec.tool = m.item;
    this.you(c);
    this.send(c.id, { t: 'notice', text: `Compraste: ${tool.name}` });
  }

  // Compras con dinero real: el servidor crea el pago; la herramienta solo se
  // entrega cuando el proveedor confirma (grant).
  async on_checkout(c, m) {
    const item = TOOLS[m.item]?.usd ? TOOLS[m.item] : PACKS[m.item];
    if (!item) return;
    if (TOOLS[m.item] && c.rec.tools.includes(m.item)) return;
    if (this.payments) {
      try {
        const r = await this.payments.checkout(c.rec, m.item, item);
        this.send(c.id, { t: 'checkout', item: m.item, ...r });
      } catch (e) {
        this.send(c.id, { t: 'notice', text: 'No se pudo iniciar el pago. Inténtalo más tarde.' });
      }
    } else if (this.demoPayments) {
      this.send(c.id, { t: 'checkout', item: m.item, mode: 'demo', usd: item.usd, name: item.name });
    }
  }

  // Solo en modo demostración: simula que el pago se completó
  on_demoPay(c, m) {
    if (this.demoPayments) this.grant(c.rec.token, m.item);
  }

  grant(token, itemId) {
    const rec = this.players.get(token);
    if (!rec) return false;
    if (TOOLS[itemId]) {
      if (!rec.tools.includes(itemId)) rec.tools.push(itemId);
      rec.tool = itemId;
    } else if (PACKS[itemId]) {
      rec.credits += PACKS[itemId].credits;
    } else return false;
    const name = (TOOLS[itemId] || PACKS[itemId]).name;
    for (const c of this.clients.values())
      if (c.rec === rec) {
        this.you(c);
        this.send(c.id, { t: 'notice', text: `¡Pago recibido! Ya tienes: ${name}` });
      }
    return true;
  }

  on_warp(c, m) {
    let p;
    if (m.place === 'random') p = normalize([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]);
    else {
      const pl = PLACES.find((x) => x.id === m.place);
      if (!pl) return;
      p = offsetDir(latLonToDir(pl.lat, pl.lon), (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60);
    }
    c.pos = p;
    c.lastMove = Date.now();
    this.send(c.id, { t: 'warp', p });
  }

  // Llamar unas 10 veces por segundo
  tick(now = Date.now()) {
    if (now - this.lastPlayers >= 100) {
      this.lastPlayers = now;
      const list = [...this.clients.values()].filter((c) => c.pos);
      for (const c of list) {
        const near = [];
        for (const o of list)
          if (o !== c && chordDist(o.pos, c.pos) < NEAR_PLAYERS_M)
            near.push([o.id, o.pos[0], o.pos[1], o.pos[2], +o.heading.toFixed(2), +o.alt.toFixed(2), o.rec.tool, o.rec.name]);
        this.send(c.id, { t: 'players', list: near });
      }
    }
    if (now - this.lastStats >= 2000) {
      this.lastStats = now;
      const s = this.stats();
      for (const c of this.clients.values()) if (c.rec) this.send(c.id, s);
    }
  }
}

export { R };
