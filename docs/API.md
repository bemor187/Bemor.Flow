# Bemor.Flow agent API (v0.6.0)

Bemor.Flow can be driven by AI agents and scripts, not only by clicking the side panel. There are four ways in.
They all run the same job, one at a time, on the same Flow project tab.

| You are | Use | Needs |
|---|---|---|
| A headless runner (Playwright, Puppeteer) | **Background API**, `tools/headless.mjs` | Chromium with the extension loaded |
| An agent that runs JavaScript in the Flow page (Claude in Chrome, Playwright `page.evaluate`) | **Page API**, `window.bemorFlow` | "Let agents use the page API" ticked |
| A desktop agent, a script on a Pi, anything that speaks HTTP | **Local bridge**, `POST /v1/run` | `bridge/bemorflow-bridge.mjs` running, "Connect to the local bridge" ticked |
| An MCP client (Claude Desktop, Claude Code) | **MCP server**, `bridge/mcp.mjs` | the bridge, as above |

Every job uses one Flow generation on the signed-in Google account. Both panel switches are **off** until you tick them.

## The job

```json
{
  "prompt": "hero_angry: furrowed brows, clenched jaw",
  "image": { "b64": "<base64>", "mime": "image/png", "name": "hero.png" },
  "count": 1,
  "timeoutSec": 240,
  "save": "hero/angry",
  "flowUrl": "https://labs.google/fx/tools/flow/project/..."
}
```

- `prompt` (required, up to 8000 characters).
- `image` (optional): a source image to edit, jpeg, png or webp, 15 MB at most. Leave it out for text to image.
- `count`: 1 or 2 results. Default 1.
- `timeoutSec`: 30 to 900. Default 240.
- `save` (background API only): also save to `Downloads/Bemor.Flow/<save>.jpg` (and `_2`). Relative, no `..`.
- `flowUrl` (background API and bridge): a Flow project link to open if no Flow project tab is open.
- `tabId` (background API): use this tab instead of the active Flow tab.

The answer: `{ "ok": true, "images": [{ "type": "image/jpeg", "b64": "..." }], "saved": [], "tabId": 7 }`.
Errors throw (or come back as `{ "error": "..." }`) with a plain message, e.g. `job.count must be 1 or 2`,
`Agent mode is on in Flow. Turn it off first.`, `The Flow tab is busy with another job.`

The background API and the bridge reload the Flow tab before each job (a fresh prompt box with no leftover
ingredient), the same as the side panel. The page API cannot reload the page it lives in: reload between jobs
yourself if an earlier source image could still be attached.

`status()` answers `{ version, api: 1, ready, busy, agentMode, tab }`.

## 1. Background API (headless Chromium, Chrome)

The extension's service worker exposes `self.bemorFlowAgent` with `status()` and `run(job)`.

```js
// Playwright
const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
const res = await sw.evaluate((job) => self.bemorFlowAgent.run(job), { prompt: 'a red fox', flowUrl });
```

### Headless runner

`tools/headless.mjs` does the whole batch: prompts file (one per line, `tag:` prefixes, `#` comments, same as the
panel), an optional source folder or image, naming patterns, results saved to a folder.

```sh
npm i -D playwright && npx playwright install chromium          # once; not part of this repo's dependencies
node tools/headless.mjs --login                                    # once: a window opens, sign in to Google
node tools/headless.mjs --project "https://labs.google/fx/tools/flow/project/..." \
  --prompts prompts.txt --source ./faces --out ./results --name1 "{base}_{tag}" --pause 8
```

Options: `--headed`, `--count 2`, `--name2`, `--timeout`, `--limit`, `--likeness "..."`, `--serial`,
`--no-name-first`, `--profile <dir>` (default `~/.bemorflow/chromium`).

Extensions only load in Chromium's new headless mode. Playwright's `channel: 'chromium'` uses it. With plain
Chrome or Chromium on the command line use `--headless=new --load-extension=<path to extension>
--disable-extensions-except=<same path>`. The side panel itself cannot be opened headlessly; use the APIs.

## 2. Page API (`window.bemorFlow`)

On a Flow project page, with "Let agents use the page API" ticked in the panel's Agents card:

```js
await window.bemorFlow.status();
const { images } = await window.bemorFlow.run({ prompt: 'hero_happy: big smile' });
```

The page API does not save files (`save` is refused). Take `images[k].b64` and save it yourself.

## 3. Local bridge (desktop agents, scripts, Raspberry Pi)

```sh
node bridge/bemorflow-bridge.mjs            # prints the token; images saved under ./bemorflow-out
```

Then in the panel's Agents card tick "Connect to the local bridge", leave the address as
`ws://127.0.0.1:8787/ext` and paste the token. The extension connects out to the bridge and reconnects on its own.

```sh
TOKEN=$(cat ~/.bemorflow/token)
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8787/v1/status
curl -s -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"prompt":"a red fox in snow","out":"tests/fox"}' http://127.0.0.1:8787/v1/run
```

- `POST /v1/run` takes the job plus `out`: a relative name saved under the bridge's `--out` folder
  (`tests/fox.jpg`, `tests/fox_2.jpg`). The answer adds `files`.
- `GET /v1/status`: `{ extension: false }` until the extension connects.
- Status codes: 401 wrong token, 403 request from a web page, 400 bad job, 503 extension not connected,
  502 Flow or the extension failed, 504 no answer in time.
- Options: `--port 8787`, `--host 127.0.0.1`, `--out <dir>`, `--token <t>` (or `BEMORFLOW_TOKEN`).
  The token is made once and kept in `~/.bemorflow/token` (mode 600).

Safety built in: the bridge listens on 127.0.0.1 only unless you pass `--host`; every call needs the token;
requests that carry a browser `Origin` are refused, so web pages cannot use it; the extension socket accepts only
a `chrome-extension://` origin; the extension only uses `ws://` to this computer (use `wss://` for anything else).

### On a Raspberry Pi

Run Chromium, the extension and the bridge on the same Pi (`node` 20 or newer, no npm packages). For agents on
other machines, keep the bridge on 127.0.0.1 and reach it through an SSH tunnel or `tailscale serve` rather than
`--host 0.0.0.0`. Flow is a heavy web app; a 4 GB Pi may be slow. Not yet tried on a Pi.

## 4. MCP server

```json
{ "mcpServers": { "bemorflow": { "command": "node", "args": ["/path/to/Bemor.Flow/bridge/mcp.mjs"] } } }
```

Tools: `bemorflow_status` and `bemorflow_generate` (`prompt`, optional `image_path`, `count`, `out`,
`timeout_sec`, `flow_url`). It reads `BEMORFLOW_URL` (default `http://127.0.0.1:8787`) and the same token file.
Results come back as MCP image content and, with `out`, as saved files.

## Google's terms, and your account

Google's Terms of Service (policies.google.com/terms, read 2026-12-26) forbid "bypassing our systems or
protective measures" and automated access that breaks a site's machine-readable instructions. Bemor.Flow drives
Flow's own buttons in your own signed-in session; it does not get past sign-in, bot checks or limits. Flow's own
product terms were not read here. Heavy unattended use can still look like abuse to Google and put the account
at risk: keep the cooldown between jobs, stay within your credits, and stop if Flow shows a check or a warning.
If Google shows a CAPTCHA, a person has to deal with it; nothing here solves it.

## Honest limits

- Built and tested with fakes only (fake Chrome, fake Flow tab, a Node WebSocket as the extension). Not yet run in
  real Chrome, headless Chromium, on a Pi, or against the live Flow page.
- Google may refuse sign-in in an automated browser. If so, sign in with `--login` (a normal window) first; the
  profile keeps the session.
- Flow's generate button needs a trusted click, sent through `chrome.debugger`; under Playwright a second debugger
  client is usually allowed, but this is not confirmed.
- One job at a time per Flow tab. The panel and agents share it; a second job is refused as busy, not queued
  (the background API and the bridge queue their own calls).
