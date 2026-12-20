// Servidor de "Limpia la Luna": sirve la página, mantiene el mundo compartido por
// WebSocket, lo guarda en disco y cobra con Stripe (o simula pagos en modo demo).
//
// Variables de entorno:
//   PORT                   puerto (3000)
//   BASE_URL               URL pública, para volver de Stripe (http://localhost:PORT)
//   STRIPE_SECRET_KEY      clave secreta de Stripe (sk_test_... o sk_live_...)
//   STRIPE_WEBHOOK_SECRET  secreto del webhook de Stripe (whsec_...)
//   DEMO_PAYMENTS          "1" para permitir pagos simulados (por defecto, solo sin Stripe)
//   DATA_FILE              dónde guardar el mundo (data/world.json)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GameCore } from './shared/game-core.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WH = process.env.STRIPE_WEBHOOK_SECRET || '';
const DEMO = process.env.DEMO_PAYMENTS ? process.env.DEMO_PAYMENTS === '1' : !STRIPE_KEY;
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'data', 'world.json');

// ---------- Pagos con Stripe Checkout ----------
const stripe = STRIPE_KEY && {
  async checkout(rec, itemId, item) {
    const body = new URLSearchParams({
      mode: 'payment',
      success_url: `${BASE_URL}/?pago=ok`,
      cancel_url: `${BASE_URL}/?pago=cancelado`,
      client_reference_id: rec.token,
      'metadata[item]': itemId,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(Math.round(item.usd * 100)),
      'line_items[0][price_data][product_data][name]': item.name,
    });
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${STRIPE_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || 'stripe');
    return { mode: 'stripe', url: j.url };
  },
};

// Comprueba la firma "Stripe-Signature: t=...,v1=..." (HMAC-SHA256 de "t.cuerpo")
export function verifyStripe(raw, header, secret, nowSec = Date.now() / 1000) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')));
  const t = Number(parts.t);
  if (!t || Math.abs(nowSec - t) > 300) return false;
  const sigs = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

// ---------- Mundo ----------
const clientsWs = new Map();
const core = new GameCore({
  send: (id, msg) => {
    const ws = clientsWs.get(id);
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  },
  payments: stripe || null,
  demoPayments: DEMO,
});

const paid = new Set(); // sesiones de Stripe ya entregadas
try {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  core.load(data);
  for (const s of data.paid || []) paid.add(s);
  console.log(`Mundo cargado: ${core.sectors.size} sectores, ${core.players.size} jugadores`);
} catch {
  console.log('Mundo nuevo');
}

function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ ...core.serialize(), paid: [...paid] }));
  fs.renameSync(tmp, DATA_FILE);
}
setInterval(save, 30000);
for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => {
    save();
    process.exit(0);
  });
setInterval(() => core.tick(), 50);

// ---------- HTTP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const MOUNTS = [
  ['/shared/', path.join(ROOT, 'shared')],
  ['/vendor/three/', path.join(ROOT, 'node_modules', 'three', 'build')],
  ['/', path.join(ROOT, 'public')],
];

function serveStatic(req, res) {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  for (const [prefix, dir] of MOUNTS) {
    if (!url.startsWith(prefix)) continue;
    let file = path.normalize(path.join(dir, url.slice(prefix.length) || 'index.html'));
    if (!file.startsWith(dir)) break;
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) continue;
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
    return;
  }
  res.writeHead(404).end('No encontrado');
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/stripe/webhook') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!verifyStripe(raw, req.headers['stripe-signature'], STRIPE_WH)) return res.writeHead(400).end('firma inválida');
      const ev = JSON.parse(raw);
      const s = ev.data?.object;
      if (ev.type === 'checkout.session.completed' && s?.payment_status === 'paid' && !paid.has(s.id)) {
        if (core.grant(s.client_reference_id, s.metadata?.item)) {
          paid.add(s.id);
          save();
        }
      }
      res.writeHead(200).end('ok');
    });
    return;
  }
  if (req.method === 'GET') return serveStatic(req, res);
  res.writeHead(405).end();
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
let nextId = 1;
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    const id = nextId++;
    clientsWs.set(id, ws);
    core.connect(id);
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      core.message(id, msg);
    });
    ws.on('close', () => {
      core.disconnect(id);
      clientsWs.delete(id);
    });
  });
});

server.listen(PORT, () => {
  console.log(`Limpia la Luna en ${BASE_URL}`);
  console.log(STRIPE_KEY ? 'Pagos: Stripe' : 'Pagos: modo demostración (simulados)');
});
