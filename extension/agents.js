// Bemor.Flow panel: the Agents card. Settings live in chrome.storage.local so the background (bridge) and
// the Flow page (page API) can read them. Both switches are off until the user ticks them.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  if (!$('agentsCard') || !chrome.storage) return;
  const t = BFi18n.t;
  const store = chrome.storage.local;
  const KEYS = ['bfAgentPage', 'bfBridge', 'bfBridgeUrl', 'bfBridgeToken'];

  async function paintState() {
    try {
      const s = await chrome.runtime.sendMessage({ cmd: 'agent-bridge-state' });
      const state = s ? s.state + (s.error ? ' (' + s.error + ')' : '') : t('bridgeUnknown');
      $('bridgeState').textContent = t('bridgeState', { s: state });
    } catch (e) { $('bridgeState').textContent = t('bridgeState', { s: t('bridgeUnknown') }); }
  }
  function paintLabels() {
    $('bridgeUrl').setAttribute('aria-label', t('bridgeAddr'));
    $('bridgeToken').setAttribute('aria-label', t('bridgeTokenLabel'));
  }
  paintLabels();
  $('lang').addEventListener('change', () => { paintLabels(); paintState(); });

  store.get(KEYS).then((s) => {
    $('agentPage').checked = !!s.bfAgentPage;
    $('agentBridge').checked = !!s.bfBridge;
    $('bridgeUrl').value = s.bfBridgeUrl || '';
    $('bridgeToken').value = s.bfBridgeToken || '';
    paintState();
  });
  $('agentPage').addEventListener('change', () => store.set({ bfAgentPage: $('agentPage').checked }));
  $('agentBridge').addEventListener('change', () => { store.set({ bfBridge: $('agentBridge').checked }); setTimeout(paintState, 1500); });
  $('bridgeUrl').addEventListener('change', () => store.set({ bfBridgeUrl: $('bridgeUrl').value.trim() }));
  $('bridgeToken').addEventListener('change', () => store.set({ bfBridgeToken: $('bridgeToken').value.trim() }));
  setInterval(paintState, 5000);
})();
