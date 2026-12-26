#!/usr/bin/env node
// Bemor.Flow local bridge. Runs next to Chrome (a desktop or a Raspberry Pi) with no npm packages.
//
//   The extension connects out to   ws://127.0.0.1:8787/ext?token=...   (tick "Connect to the local bridge")
//   Agents call                     POST /v1/run, GET /v1/status   with   Authorization: Bearer <token>
//
// Usage: node bridge/bemorflow-bridge.mjs [--port 8787] [--host 127.0.0.1] [--out ./bemorflow-out] [--token T]
// The token comes from --token, BEMORFLOW_TOKEN, or ~/.bemorflow/token (made on first start). See docs/API.md.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BF = require('../extension/lib.js');
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_BODY = 32 * 1024 * 1024;

export function tokenFile() { return path.join(os.homedir(), '.bemorflow', 'token'); }
export function loadToken({ token, env = process.env, file = tokenFile(), create = true } = {}) {
  if (token) return token;
  if (env.BEMORFLOW_TOKEN) return env.BEMORFLOW_TOKEN;
  try { const t = fs.readFileSync(file, 'utf8').trim(); if (t) return t; } catch (e) { /* none yet */ }
  if (!create) return '';
  const t = crypto.randomBytes(24).toString('base64url');
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, t + '\n', { mode: 0o600 });
  return t;
}

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// ---------- minimal WebSocket (RFC 6455) for the one extension connection ----------
function wsFrame(text, opcode = 1) {
  const data = Buffer.from(text);
  const len = data.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | opcode; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, data]);
}
function wsReader(onText, onClose, onPing) {
  let buf = Buffer.alloc(0), parts = [];
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > MAX_BODY) { onClose(1009); return; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let payload = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) {
        const mask = buf.subarray(off, off + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      buf = buf.subarray(need);
      if (op === 8) { onClose(1000); return; }
      if (op === 9) { onPing(payload); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 2 || op === 0) {
        parts.push(payload);
        if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; onText(text); }
      }
    }
  };
}

// Paths under the output folder only. Returns the absolute path, or '' if it would leave the folder.
export function outPath(outDir, rel, type) {
  const clean = BF.safeRelPath(rel);
  if (!clean) return '';
  const abs = path.resolve(outDir, clean + BF.extFor(type || ''));
  return abs.startsWith(path.resolve(outDir) + path.sep) ? abs : '';
}

export function createBridge({ token, outDir = path.resolve('bemorflow-out'), allowOrigin, log = () => {} } = {}) {
  if (!token) throw new Error('a token is required');
  // Only the Chrome extension may take the /ext socket; a web page also sends an Origin, but never chrome-extension://.
  const originOk = allowOrigin || ((o) => typeof o === 'string' && /^chrome-extension:\/\/[a-p]{32}$/.test(o));
  let ext = null;          // { socket, version }
  let seq = 0;
  const pending = new Map();

  function sendToExt(method, params, timeoutMs) {
    if (!ext) return Promise.reject(Object.assign(new Error('The Bemor.Flow extension is not connected. Tick "Connect to the local bridge" in its panel and paste the token.'), { status: 503 }));
    const id = ++seq;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => { pending.delete(id); rej(Object.assign(new Error('The extension did not answer in time'), { status: 504 })); }, timeoutMs);
      pending.set(id, { res, rej, timer });
      ext.socket.write(wsFrame(JSON.stringify({ id, method, params })));
    });
  }

  function json(res, status, body) {
    const s = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(s);
  }
  function readBody(req) {
    return new Promise((res, rej) => {
      const chunks = []; let n = 0;
      req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { rej(Object.assign(new Error('body too big'), { status: 413 })); req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        try { res(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
        catch (e) { rej(Object.assign(new Error('body must be JSON'), { status: 400 })); }
      });
      req.on('error', rej);
    });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://bridge');
    // Browsers send an Origin on cross-site requests; agents (curl, MCP, scripts) don't. Refuse pages outright.
    if (req.headers.origin) return json(res, 403, { error: 'requests from web pages are not accepted' });
    const auth = String(req.headers.authorization || '');
    if (!same(auth, 'Bearer ' + token)) return json(res, 401, { error: 'missing or wrong token' });
    try {
      if (req.method === 'GET' && url.pathname === '/v1/status') {
        if (!ext) return json(res, 200, { extension: false });
        const st = await sendToExt('status', {}, 15000);
        return json(res, 200, Object.assign({ extension: true }, st));
      }
      if (req.method === 'POST' && url.pathname === '/v1/run') {
        const body = await readBody(req);
        const { out, ...job } = body || {};
        const checked = BF.validateAgentJob(job);                     // fail fast, before Flow is touched
        if (out != null && !BF.safeRelPath(out)) throw Object.assign(new Error('out must be a relative path like "folder/name"'), { status: 400 });
        const result = await sendToExt('run', job, (checked.timeoutSec + 120) * 1000);
        const files = [];
        if (out) {
          for (const [k, img] of (result.images || []).entries()) {
            const p = outPath(outDir, k ? out + '_' + (k + 1) : out, img.type);
            if (!p) continue;
            fs.mkdirSync(path.dirname(p), { recursive: true });
            fs.writeFileSync(p, Buffer.from(img.b64, 'base64'));
            files.push(p);
          }
        }
        log(`run ok: ${(result.images || []).length} image(s)${files.length ? ' -> ' + files.join(', ') : ''}`);
        return json(res, 200, Object.assign({}, result, { files }));
      }
      return json(res, 404, { error: 'not found' });
    } catch (e) {
      const status = e.status || (/^job\./.test(e.message) ? 400 : 502);
      log('error: ' + e.message);
      return json(res, status, { error: e.message });
    }
  });

  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://bridge');
    const refuse = (code, msg) => { socket.end(`HTTP/1.1 ${code} ${msg}\r\nConnection: close\r\n\r\n`); };
    if (url.pathname !== '/ext') return refuse(404, 'Not Found');
    if (!originOk(req.headers.origin)) return refuse(403, 'Forbidden');
    const key = req.headers['sec-websocket-key'];
    if (!key) return refuse(400, 'Bad Request');
    const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
    if (!same(url.searchParams.get('token') || '', token)) {
      // close with 4001 so the panel can say the token is wrong
      const reason = Buffer.from('bad token'); const p = Buffer.alloc(2 + reason.length); p.writeUInt16BE(4001, 0); reason.copy(p, 2);
      socket.end(Buffer.concat([Buffer.from([0x88, p.length]), p]));
      return;
    }
    if (ext) { try { ext.socket.end(); } catch (e) { /* old one */ } }
    const me = { socket, version: '' };
    ext = me;
    log('extension connected');
    const drop = () => {
      if (ext === me) {
        ext = null;
        for (const [id, p] of pending) { clearTimeout(p.timer); p.rej(Object.assign(new Error('The extension disconnected'), { status: 503 })); pending.delete(id); }
        log('extension disconnected');
      }
    };
    socket.on('data', wsReader((text) => {
      let msg; try { msg = JSON.parse(text); } catch (e) { return; }
      if (msg.hello) { me.version = msg.version || ''; return; }
      if (msg.id == null || !pending.has(msg.id)) return;
      const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timer);
      if (msg.error) p.rej(Object.assign(new Error(msg.error), { status: /^job\./.test(msg.error) ? 400 : 502 })); else p.res(msg.result);
    }, () => { try { socket.end(Buffer.from([0x88, 0])); } catch (e) { /* gone */ } drop(); },
    (payload) => { try { socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); } catch (e) { /* gone */ } }));
    socket.on('close', drop);
    socket.on('error', drop);
  });

  return { server, connected: () => !!ext };
}

function args(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) o[a.slice(2)] = argv[++i];
  }
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = args(process.argv.slice(2));
  if (a.help) {
    console.log('node bridge/bemorflow-bridge.mjs [--port 8787] [--host 127.0.0.1] [--out ./bemorflow-out] [--token T]');
    process.exit(0);
  }
  const host = a.host || '127.0.0.1';
  const port = Number(a.port || 8787);
  const token = loadToken({ token: a.token });
  const outDir = path.resolve(a.out || 'bemorflow-out');
  const { server } = createBridge({ token, outDir, log: (m) => console.log(new Date().toISOString(), m) });
  server.listen(port, host, () => {
    console.log(`Bemor.Flow bridge on http://${host}:${port}  (extension socket ws://${host}:${port}/ext)`);
    console.log(`Token: ${token}`);
    console.log(`Images saved under: ${outDir}`);
    if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1') {
      console.log('Warning: listening beyond this computer. Anyone on that network with the token can spend your Flow generations.');
    }
  });
}
