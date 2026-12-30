# HANDOFF

**Claim rule (owner, 2026-12-30):** before changing any file, check open issues and PRs for an active `CLAIM` comment on it and post your own `CLAIM` comment first. The first claim on a file wins; if it is taken, pick another task. Rules: `AGENT_CLAIMS.md`. Shared logs (`HANDOFF.md`, `promotion.md`) are never claimed: add only your own entry.

**Standing rule for every agent:** After each work session, add detailed updates (what changed, what works, what's next, honest limits) to `promotion.md` for the promotion team. Then re-add this exact note to the top of this handoff file whenever you rewrite it.

Agents: after each work session, update `promotion.md` with what changed, what works, what's next, and honest limits. See the README for project context.

## 2026-12-26: v0.6.0 agent API (branch `feat/agent-api`, not merged)
- Four ways for agents to run jobs, all one at a time on the same Flow tab, full guide in `docs/API.md`:
  background API `self.bemorFlowAgent` (`extension/agent.js`, for Playwright/Puppeteer), page API `window.bemorFlow`
  (`inject.js` + `flow.js`, off until "Let agents use the page API" is ticked), local bridge
  `bridge/bemorflow-bridge.mjs` (HTTP + token, extension connects out over WebSocket, off until ticked), MCP stdio
  server `bridge/mcp.mjs`. Headless batch runner `tools/headless.mjs` (needs Playwright, not a repo dependency).
- Job checks in `lib.js` (`validateAgentJob`, `safeRelPath`). `flow.js` now refuses a second job while one runs.
- New panel card `extension/agents.js` (English only, no translations yet). New permissions `storage`, `alarms` (no install warning).
- Tests: 26 new (agent, bridge, mcp-headless, pageapi), all with fakes and Node only. jsdom tests (flow, panel) not re-run in this session.
- Not done: any real Chrome, headless Chromium, Pi or live Flow run.

## 2026-12-22: v0.5.0 (branch `feat/uship-sponsor-slot`, not merged)
- Added `extension/sponsor.js`: a uShip sponsored-link slot on every extension page (today only `runner.html`, the side panel). Labeled "Sponsored · uShip", opens in a new tab with `rel="sponsored noopener noreferrer"`, text only, no remote assets. Hide button plus a "Show the sponsored link" box (Chrome Web Store: ads must be removable in settings).
- Hidden until `LINK` in `sponsor.js` holds an https link on uship.com or an Impact tracking domain (pxf.io, sjv.io, 7eer.net, ojrq.net, evyy.net). Ships empty.
- No ads on the Flow page itself (third-party site; store ads policy).
- Tests: 35 passing (`tests/sponsor.test.js`, a manifest test that every `.html` in `extension/` has the slot, two panel tests).
- Not done: the uShip affiliate application (owner's own step), the Web Store listing disclosure, a real Chrome check of the slot's look.

## 2026-12-16: v0.4.0 (branch `feat/v0.4-zapi-parity-batch`, not merged)
- Added: source modes (folder, one image, text to image), many prompts per line with tags, `{tag}`/`{n}` tokens, likeness lock, name-first prompts, prompt sets (built-in + save/load/delete/export/import), contact sheet per source, queue with Redo and Retry failed, random cooldown, VIBGYOR progress bar, serial numbers, Agent-mode stop, six UI languages, Downloads fallback, labs.google/fx host.
- Pure logic lives in `extension/lib.js`; tests in `tests/` (`npm test`, 30 passing; `npm run check`).
- Not checked against the real Flow page: agent-mode detection, labs.google/fx URLs, contact-sheet drawing, the Downloads fallback. Translations are machine-quality and need a native check.
- zapi.flow's "generation parameters" settings were not copied (Flow's settings markup is unknown). No zapi.flow code was used; it has no stated license.
