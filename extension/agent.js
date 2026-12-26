// Bemor.Flow agent API, background side. Loaded by background.js after lib.js.
//
//   self.bemorFlowAgent.status()   -> { version, api, ready, tab, busy, agentMode }
//   self.bemorFlowAgent.run(job)   -> { ok: true, images: [{ type, b64 }], saved: [paths] }  (throws on failure)
//
// Headless runners (Playwright, Puppeteer) call these by evaluating code in the extension's service worker.
// The optional local bridge (bridge/bemorflow-bridge.mjs) sends the same calls over a WebSocket, so desktop
// agents and MCP clients can use them too. Jobs run one at a time; the side panel and agents share the tab.
(function (root) {
  'use strict';
  const BF = root.BF;
  const FLOW_TABS = ['https://flow.google.com/project/*', 'https://labs.google/fx/*'];
  const FLOW_PROJECT = /^https:\/\/(flow\.google\.com\/project\/|labs\.google\/fx\/([a-z-]+\/)?tools\/flow\/project\/)/;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chromeApi = () => root.chrome;

  // ---------- settings (chrome.storage.local, written by the panel's Agents card) ----------
  const DEFAULTS = { bfAgentPage: false, bfBridge: false, bfBridgeUrl: 'ws://127.0.0.1:8787/ext', bfBridgeToken: '' };
  async function settings() {
    try { return Object.assign({}, DEFAULTS, await chromeApi().storage.local.get(Object.keys(DEFAULTS))); }
    catch (e) { return Object.assign({}, DEFAULTS); }
  }

  // ---------- the Flow tab ----------
  async function flowTab(opts = {}) {
    const c = chromeApi();
    if (opts.tabId != null) {
      const tab = await c.tabs.get(opts.tabId);
      if (!FLOW_PROJECT.test(tab.url || '')) throw new Error('tab ' + opts.tabId + ' is not a Flow project page');
      return tab;
    }
    const tabs = (await c.tabs.query({ url: FLOW_TABS })).filter((t) => FLOW_PROJECT.test(t.url || ''));
    const tab = tabs.find((t) => t.active) || tabs[0];
    if (tab) return tab;
    if (opts.flowUrl) {
      if (!FLOW_PROJECT.test(opts.flowUrl)) throw new Error('flowUrl must be a Flow project link (flow.google.com/project/... or labs.google/fx/.../flow/project/...)');
      return c.tabs.create({ url: opts.flowUrl, active: true });
    }
    throw new Error('No Flow project tab is open. Open one, or pass flowUrl.');
  }
  async function waitReady(tabId, timeout = 60000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { const r = await chromeApi().tabs.sendMessage(tabId, { cmd: 'ping' }); if (r && r.ready) return r; } catch (e) { /* loading */ }
      await sleep(api._pollMs);
    }
    throw new Error('Flow page did not become ready (signed in? project open?)');
  }

  // ---------- one job at a time ----------
  let chain = Promise.resolve();
  let busy = false;
  function serial(fn) {
    const p = chain.then(() => { busy = true; return fn(); }).finally(() => { busy = false; });
    chain = p.catch(() => {});
    return p;
  }

  async function saveToDownloads(path, img) {
    const c = chromeApi();
    const url = 'data:' + (img.type || 'image/jpeg') + ';base64,' + img.b64;
    const filename = 'Bemor.Flow/' + path + BF.extFor(img.type);
    await c.downloads.download({ url, filename, conflictAction: 'overwrite', saveAs: false });
    return filename;
  }

  async function runOne(raw, opts = {}) {
    const job = BF.validateAgentJob(raw);
    const c = chromeApi();
    const tab = await flowTab({ tabId: raw.tabId, flowUrl: raw.flowUrl });
    if (!opts.noReload) { await c.tabs.reload(tab.id); await sleep(api._settleMs); }   // fresh prompt box, no old ingredient
    const ping = await waitReady(tab.id);
    if (ping.agent) throw new Error('Agent mode is on in Flow. Turn it off first.');
    if (ping.busy) throw new Error('The Flow tab is busy with another job (the side panel may be running).');
    const res = await c.tabs.sendMessage(tab.id, {
      cmd: 'run',
      job: {
        name: job.image ? job.image.base + '_src_' + Date.now().toString(36) + '.jpg' : '',
        mime: job.image ? job.image.mime : '',
        b64: job.image ? job.image.b64 : null,
        prompt: job.prompt,
        count: job.count,
        timeout: job.timeoutSec * 1000,
      },
    });
    if (!res || !res.ok) throw new Error(res ? res.error : 'no answer from the Flow tab');
    const images = res.images || [];
    const saved = [];
    if (job.save) {
      for (const [k, img] of images.entries()) saved.push(await saveToDownloads(k ? job.save + '_' + (k + 1) : job.save, img));
    }
    return { ok: true, images, saved, tabId: tab.id };
  }

  async function status() {
    const out = { version: chromeApi().runtime.getManifest().version, api: BF.AGENT_API_VERSION, busy, ready: false, tab: null, agentMode: false };
    try {
      const tabs = (await chromeApi().tabs.query({ url: FLOW_TABS })).filter((t) => FLOW_PROJECT.test(t.url || ''));
      const tab = tabs.find((t) => t.active) || tabs[0];
      if (tab) {
        out.tab = { id: tab.id, url: tab.url };
        const r = await chromeApi().tabs.sendMessage(tab.id, { cmd: 'ping' }).catch(() => null);
        if (r) { out.ready = !!r.ready; out.agentMode = !!r.agent; out.busy = busy || !!r.busy; }
      }
    } catch (e) { out.error = String(e.message || e); }
    return out;
  }

  // ---------- local bridge client (off unless turned on in the panel) ----------
  let ws = null, wsState = 'off', wsError = '', beat = null;
  async function call(method, params) {
    if (method === 'status') return status();
    if (method === 'run') return serial(() => runOne(params || {}));
    throw new Error('unknown method ' + method);
  }
  async function connectBridge() {
    const s = await settings();
    if (!s.bfBridge) { closeBridge('off'); return; }
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    let url;
    try {
      url = new URL(s.bfBridgeUrl);
      if (url.protocol !== 'ws:' && url.protocol !== 'wss:') throw new Error('bridge URL must start with ws:// or wss://');
      if (url.protocol === 'ws:' && !/^(127\.0\.0\.1|localhost|\[::1\])$/.test(url.hostname)) throw new Error('ws:// is only allowed to this computer; use wss:// for other hosts');
      url.searchParams.set('token', s.bfBridgeToken || '');
    } catch (e) { wsState = 'error'; wsError = e.message; return; }
    wsState = 'connecting';
    const sock = new root.WebSocket(url.toString());
    ws = sock;
    sock.onopen = () => {
      wsState = 'connected'; wsError = '';
      sock.send(JSON.stringify({ hello: 'bemor.flow', version: chromeApi().runtime.getManifest().version, api: BF.AGENT_API_VERSION }));
      clearInterval(beat);
      beat = setInterval(() => { try { sock.send('{"beat":1}'); } catch (e) { /* closed */ } }, 20000);   // keeps the worker awake
    };
    sock.onmessage = async (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg || msg.id == null || typeof msg.method !== 'string') return;
      let reply;
      try { reply = { id: msg.id, result: await call(msg.method, msg.params) }; }
      catch (e) { reply = { id: msg.id, error: String(e && e.message || e) }; }
      try { sock.send(JSON.stringify(reply)); } catch (e) { /* bridge gone */ }
    };
    sock.onclose = (ev) => {
      if (ws === sock) { ws = null; clearInterval(beat); }
      if (wsState !== 'off') { wsState = 'disconnected'; if (ev && ev.code === 4001) wsError = 'bridge refused the token'; }
    };
    sock.onerror = () => { wsError = wsError || 'could not reach the bridge at ' + s.bfBridgeUrl; };
  }
  function closeBridge(state) {
    wsState = state || 'off';
    clearInterval(beat);
    if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) { /* already */ } }
  }
  const bridgeState = () => ({ state: wsState, error: wsError });

  const api = {
    version: () => chromeApi().runtime.getManifest().version,
    status,
    run: (job) => serial(() => runOne(job)),
    connectBridge, closeBridge, bridgeState, settings,
    _pollMs: 1000, _settleMs: 2500, _runOne: runOne, _call: call,
  };
  root.bemorFlowAgent = api;

  // ---------- wiring (only inside the extension) ----------
  const c = chromeApi();
  if (c && c.runtime && c.runtime.id) {
    c.runtime.onMessage.addListener((msg, _sender, send) => {
      if (msg && msg.cmd === 'agent-bridge-state') { send(bridgeState()); return; }
      if (msg && msg.cmd === 'agent-bridge-reconnect') { closeBridge('reconnecting'); connectBridge().then(() => send(bridgeState())); return true; }
    });
    if (c.storage && c.storage.onChanged) {
      c.storage.onChanged.addListener((ch, area) => {
        if (area === 'local' && (ch.bfBridge || ch.bfBridgeUrl || ch.bfBridgeToken)) { closeBridge('reconnecting'); connectBridge(); }
      });
    }
    if (c.alarms) {
      c.alarms.create('bf-bridge', { periodInMinutes: 1 });
      c.alarms.onAlarm.addListener((a) => { if (a.name === 'bf-bridge') connectBridge(); });
    }
    connectBridge();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
