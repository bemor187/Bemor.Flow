#!/usr/bin/env node
// Bemor.Flow MCP server (stdio). Lets an MCP client (Claude Desktop, Claude Code, others) call the local bridge.
// No npm packages. Needs the bridge running and the extension connected to it.
//
// Config: BEMORFLOW_URL (default http://127.0.0.1:8787), BEMORFLOW_TOKEN (default: ~/.bemorflow/token).
// Tools: bemorflow_status, bemorflow_generate. See docs/API.md.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { loadToken } from './bemorflow-bridge.mjs';

const VERSION = '0.6.0';
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

export const TOOLS = [
  {
    name: 'bemorflow_status',
    description: 'Is the Bemor.Flow extension connected, is a Google Flow project tab open and ready, and is it busy.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'bemorflow_generate',
    description: 'Generate images in Google Flow through the Bemor.Flow extension. Uses one Flow generation per call. ' +
      'Optionally give a source image to edit, and a relative output name to save the results under the bridge\'s output folder.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'The prompt. Start it with the image name if you use that habit.' },
        image_path: { type: 'string', description: 'Optional source image (jpg, png or webp) on the bridge machine.' },
        count: { type: 'integer', enum: [1, 2], description: 'How many results to keep (1 or 2). Default 1.' },
        out: { type: 'string', description: 'Optional relative name, e.g. "hero/angry". Saved as hero/angry.jpg (and _2).' },
        timeout_sec: { type: 'integer', minimum: 30, maximum: 900, description: 'Give up after this long. Default 240.' },
        flow_url: { type: 'string', description: 'Optional Flow project link to open if no Flow tab is open.' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
  },
];

export function makeClient({ base, token, fetchImpl = fetch }) {
  return async function bridge(method, p, body) {
    const res = await fetchImpl(base.replace(/\/$/, '') + p, {
      method,
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'bridge answered ' + res.status);
    return data;
  };
}

export async function callTool(bridge, name, a = {}) {
  if (name === 'bemorflow_status') {
    const s = await bridge('GET', '/v1/status');
    return { content: [{ type: 'text', text: JSON.stringify(s) }] };
  }
  if (name === 'bemorflow_generate') {
    const job = { prompt: a.prompt, count: a.count, timeoutSec: a.timeout_sec, flowUrl: a.flow_url, out: a.out };
    if (a.image_path) {
      const ext = path.extname(a.image_path).toLowerCase();
      if (!MIME[ext]) throw new Error('image_path must be a .jpg, .png or .webp file');
      job.image = { b64: fs.readFileSync(a.image_path).toString('base64'), mime: MIME[ext], name: path.basename(a.image_path) };
    }
    const r = await bridge('POST', '/v1/run', job);
    const content = [{ type: 'text', text: `Flow returned ${(r.images || []).length} image(s).` + (r.files && r.files.length ? ' Saved: ' + r.files.join(', ') : '') }];
    for (const img of r.images || []) content.push({ type: 'image', data: img.b64, mimeType: img.type || 'image/jpeg' });
    return { content };
  }
  throw new Error('unknown tool ' + name);
}

export async function handle(msg, bridge) {
  const { id, method, params } = msg;
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    return ok({ protocolVersion: (params && params.protocolVersion) || '2025-06-18', capabilities: { tools: {} },
      serverInfo: { name: 'bemorflow', version: VERSION } });
  }
  if (method === 'notifications/initialized' || id === undefined) return null;
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: TOOLS });
  if (method === 'tools/call') {
    try { return ok(await callTool(bridge, params && params.name, params && params.arguments)); }
    catch (e) { return ok({ isError: true, content: [{ type: 'text', text: String(e.message || e) }] }); }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bridge = makeClient({
    base: process.env.BEMORFLOW_URL || 'http://127.0.0.1:8787',
    token: loadToken({ create: false }),
  });
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      return;
    }
    const out = await handle(msg, bridge);
    if (out) process.stdout.write(JSON.stringify(out) + '\n');
  });
}
