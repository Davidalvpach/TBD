// Lógica del juego, sin red. El servidor Node la usa con WebSocket y el navegador
// la usa en "modo sin conexión". El servidor manda: él decide qué está limpio,
// cuántos créditos tiene cada uno y qué herramientas posee.
import {
  R, TOTAL_CELLS, normalize, chordDist, offsetDir, decodeKey, cellToDir, SECTOR,
  latLonToDir, dirToLatLon, bytesToB64, b64ToBytes,
} from './moon.js';
import {
  SITES, DESTINATIONS, VISIT_R, SITE_BONUS, DEBRIS_BY_ID, EMOTE_IDS,
  cleanArea, dirtyArea, isProtected, binOf,
} from './world.js';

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

const SPAWN = SITES[0].dir; // cerca del Apolo 11, fuera de su zona protegida

// Lluvias de meteoritos
const EVENT_EVERY_MS = [4 * 60000, 7 * 60000]; // pausa entre lluvias
const FIRST_EVENT_MS = 75000;
const EVENT_MS = 120000;
const EVENT_R = 120;
const IMPACT_R = 4;
const FALL_MS = 1200;

const rand = (a, b) => a + Math.random() * (b - a);
// Un punto a entre min y max metros de p, en una dirección al azar, fuera de zonas protegidas
function around(p, min, max) {
  for (let k = 0; k < 20; k++) {
    const a = Math.random() * Math.PI * 2, d = rand(min, max);
    const q = offsetDir(p, Math.cos(a) * d, Math.sin(a) * d);
    if (!isProtected(q)) return q;
  }
  return offsetDir(p, max, 0);
}
const popcount = (u8) => { let n = 0; for (let b of u8) while (b) { n += b & 1; b >>= 1; } return n; };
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
    this.bins = new Map(); // celdas limpias por cuadro de 1° x 1°
    this.event = null; // lluvia de meteoritos activa
    this.nextEvent = Date.now() + FIRST_EVENT_MS;
    this.falling = []; // meteoritos en el aire
    this.fragId = 1;
  }

  addBin(p, n) {
    if (!n) return;
    const b = binOf(...dirToLatLon(p));
    const v = (this.bins.get(b) || 0) + n;
    if (v > 0) this.bins.set(b, v); else this.bins.delete(b);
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
    for (const [k, s] of this.sectors) {
      const [f, si, sj] = decodeKey(k);
      this.addBin(cellToDir(f, si * SECTOR + 32, sj * SECTOR + 32), popcount(s));
    }
  }

  // ---------- Conexiones ----------
  connect(id) {
    this.clients.set(id, { id, rec: null, pos: null, heading: 0, alt: 0, emote: '', lastMove: 0, lastClean: 0 });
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
    const ev = this.event && { id: this.event.id, p: this.event.p, r: this.event.r, left: this.event.end - Date.now() };
    return { t: 'stats', cleaned: this.cleaned, total: TOTAL_CELLS, online: all.length, all, event: ev || null };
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
      rec = { token: randomToken(), name: cleanName(m.name), credits: 0, tools: ['escoba'], tool: 'escoba', cleaned: 0, pos: null, visited: [] };
      this.players.set(rec.token, rec);
    }
    if (m.name) rec.name = cleanName(m.name);
    rec.visited ||= [];
    c.rec = rec;
    c.pos = isDir(rec.pos) ? normalize(rec.pos) : around(SPAWN, 130, 200);
    c.lastMove = Date.now();
    this.send(c.id, {
      ...this.stats(), t: 'welcome', id: c.id, token: rec.token, pos: c.pos, player: this.pub(rec),
      tools: TOOLS, packs: PACKS, demoPayments: this.demoPayments, frags: this.event?.frags || [],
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
    c.emote = EMOTE_IDS.has(m.e) ? m.e : '';
    c.lastMove = now;
    // primera visita a un sitio histórico
    for (const s of SITES)
      if (!c.rec.visited.includes(s.id) && chordDist(p, s.dir) < VISIT_R) {
        c.rec.visited.push(s.id);
        c.rec.credits += SITE_BONUS;
        this.you(c);
        this.send(c.id, { t: 'notice', text: `Visitaste ${s.name}: +${SITE_BONUS} créditos` });
      }
  }

  on_clean(c, m, now) {
    if (!isDir(m.p) || now - c.lastClean < 50) return;
    const p = normalize(m.p);
    const r = TOOLS[c.rec.tool].radius;
    if (chordDist(p, c.pos) > 25 + r) return;
    c.lastClean = now;
    const { n, items } = cleanArea(this.sectors, p, r);
    let gain = n;
    for (const it of items) gain += DEBRIS_BY_ID[it.type].value;
    // dentro de una lluvia de meteoritos, la limpieza vale el doble
    if (this.event && chordDist(p, this.event.p) < this.event.r) gain += n;
    if (this.event) {
      const left = [];
      for (const fr of this.event.frags) {
        if (chordDist(fr.p, p) < r + 0.8) {
          gain += fr.v;
          this.broadcastNear(fr.p, { t: 'frag', id: fr.id, by: c.id, v: fr.v });
        } else left.push(fr);
      }
      this.event.frags = left;
    }
    if (n) {
      c.rec.cleaned += n;
      this.cleaned += n;
      this.addBin(p, n);
    }
    if (gain) {
      c.rec.credits += gain;
      this.you(c);
    }
    const ev = { t: 'clean', p, r, by: c.id };
    for (const o of this.clients.values())
      if (o !== c && o.pos && chordDist(o.pos, p) < NEAR_EVENTS_M) this.send(o.id, ev);
  }

  broadcastNear(p, msg, maxM = NEAR_EVENTS_M) {
    for (const o of this.clients.values()) if (o.pos && chordDist(o.pos, p) < maxM) this.send(o.id, msg);
  }

  // Datos para la vista orbital: celdas limpias por cuadro de 1°
  on_orbit(c) {
    this.send(c.id, { t: 'orbit', bins: [...this.bins] });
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
    else if (m.place === 'event' && this.event) p = around(this.event.p, 20, 60);
    else {
      const pl = DESTINATIONS.find((x) => x.id === m.place);
      if (!pl) return;
      p = pl.site ? around(latLonToDir(pl.lat, pl.lon), 115, 140) : around(latLonToDir(pl.lat, pl.lon), 0, 40);
    }
    c.pos = p;
    c.lastMove = Date.now();
    this.send(c.id, { t: 'warp', p });
  }

  // Llamar unas 10 veces por segundo
  // ---------- Lluvias de meteoritos ----------
  tickEvents(now) {
    const players = [...this.clients.values()].filter((c) => c.pos && c.rec);
    if (!this.event && now >= this.nextEvent && players.length) {
      const who = players[Math.floor(Math.random() * players.length)];
      const p = around(who.pos, 250, 550);
      this.event = { id: now, p, r: EVENT_R, end: now + EVENT_MS, nextImpact: now + 2500, frags: [] };
      const msg = { t: 'event', id: now, p, r: EVENT_R, left: EVENT_MS };
      for (const c of players) this.send(c.id, msg);
    }
    const ev = this.event;
    if (ev && now >= ev.nextImpact && now < ev.end - FALL_MS) {
      ev.nextImpact = now + rand(700, 1800);
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * ev.r;
      const p = offsetDir(ev.p, Math.cos(a) * d, Math.sin(a) * d);
      if (!isProtected(p)) {
        this.falling.push({ p, at: now + FALL_MS, ev: ev.id });
        this.broadcastNear(p, { t: 'meteor', p, ms: FALL_MS }, 6000);
      }
    }
    // impactos: ensucian el suelo y dejan fragmentos
    while (this.falling.length && this.falling[0].at <= now) {
      const f = this.falling.shift();
      if (!this.event || this.event.id !== f.ev) continue;
      const n = dirtyArea(this.sectors, f.p, IMPACT_R);
      this.cleaned -= n;
      this.addBin(f.p, -n);
      const frags = [];
      for (let k = 0, m = 1 + Math.floor(Math.random() * 2); k < m; k++)
        frags.push({ id: this.fragId++, p: offsetDir(f.p, rand(-3, 3), rand(-3, 3)), v: Math.round(rand(80, 200)) });
      this.event.frags.push(...frags);
      this.broadcastNear(f.p, { t: 'impact', p: f.p, r: IMPACT_R, frags }, 6000);
    }
    if (ev && now >= ev.end) {
      this.event = null;
      this.falling = [];
      this.nextEvent = now + rand(...EVENT_EVERY_MS);
      for (const c of players) this.send(c.id, { t: 'eventEnd', id: ev.id });
    }
  }

  tick(now = Date.now()) {
    this.tickEvents(now);
    if (now - this.lastPlayers >= 100) {
      this.lastPlayers = now;
      const list = [...this.clients.values()].filter((c) => c.pos);
      for (const c of list) {
        const near = [];
        for (const o of list)
          if (o !== c && chordDist(o.pos, c.pos) < NEAR_PLAYERS_M)
            near.push([o.id, o.pos[0], o.pos[1], o.pos[2], +o.heading.toFixed(2), +o.alt.toFixed(2), o.rec.tool, o.rec.name, o.emote]);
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
