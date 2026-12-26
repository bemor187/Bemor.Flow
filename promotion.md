# promotion.md — Bemor.Flow

Last reviewed: 2026-12-16 (America/New_York).

## What it is

A free, open-source Chrome extension that runs one Google Flow (https://labs.google/fx/tools/flow) image-edit prompt over every image in a folder and saves the results with a naming pattern you choose. Repo: https://github.com/bemor187/Bemor.Flow

Current download: Bemor.Flow v0.3.2 zip, load unpacked. Not on the Chrome Web Store. v0.4.0 is built on a branch and waiting for review; do not promote it until it is merged.

## Current status

- Ships today as a load-unpacked extension, v0.3.2 (2026-10-29): finds uploads by thumbnail when Flow hides file names, picker diagnostics, downloadable log. v0.3.1 added automatic retries and a failure list.
- You load it yourself from the zip (`chrome://extensions` → Developer mode → Load unpacked). Chrome 116 or newer (desktop). A Google account with Flow access and Flow credits is required; every image uses one generation.
- Roadmap items in the README (prompt presets, per-image prompts from a CSV, a before/after gallery, Chrome Web Store release) are unchecked.

## Update 2026-12-16: v0.4.0 (in review, not released)

**What changed:** many prompts per run (one per line, tagged), three source modes (folder, one image, text to image), a keep-likeness line for character work, built-in and saved prompt sets (Emotions, Turnaround, Seasons, Product backgrounds), a contact sheet per source, a live queue with Redo and Retry failed, random cooldown, a rainbow progress bar, serial numbers, an Agent-mode stop, six panel languages, and a Downloads fallback when no output folder is picked.

**What works:** 30 automated tests pass, including the panel loaded in a simulated browser with a fake Flow tab (one image × 3 prompts saves 6 correctly named files; the Emotions set gives 12 prompts; duplicate file names block Start; Agent mode stops the run).

**What's next:** a real run in Chrome on Flow, merge, then the v0.4.0 zip becomes the download. CSV per-image prompts, a before/after gallery and a Chrome Web Store release are still planned.

**Honest limits:** not yet run against the real Flow page. Agent-mode detection is a label guess. The contact sheet and the Downloads fallback are untested in real Chrome. Translations need a native speaker's check. Likeness is helped by the prompt, not guaranteed; Flow decides the result.

## Update 2026-12-22: v0.5.0 (in review, not released)

**What changed:** a sponsored-link slot for uShip at the bottom of the panel, marked "Sponsored · uShip". It is off until an affiliate link is added, and users can hide it.

**What works:** 35 automated tests pass, including the slot staying hidden with no link, refusing links that aren't uShip, opening in a new tab and hiding on request.

**What's next:** the owner applies to uShip's affiliate program and pastes the link into `extension/sponsor.js`; merge; a quick look in real Chrome.

**Honest limits:** not seen in real Chrome yet. Promote the link as sponsored, never as a feature or a recommendation. A Web Store listing must say the extension shows an affiliate link. Translations of the four new labels are machine-quality.

## Update 2026-12-26: v0.6.0 agent API (in review, not released)

**What changed:** AI agents and scripts can run Bemor.Flow without clicking the panel: headless Chromium (Playwright), JavaScript on the Flow page (`window.bemorFlow`), a local HTTP bridge for desktop agents and Raspberry Pis, and an MCP server. A headless batch runner reads a prompts file and a source folder and saves named results. Off until switched on in the new Agents card.

**What works:** 26 new automated tests pass with a fake Chrome and a fake Flow tab: job checks, one-job-at-a-time, token and web-page refusal on the bridge, 3 MB images over the bridge socket, MCP tool calls, headless job naming.

**What's next:** merge, then a real run: headless Chromium with the extension, the bridge on the brain Pi, an MCP client.

**Honest limits:** never run in real Chrome, headless Chromium, on a Pi or against the live Flow page. Google may refuse sign-in in an automated browser. Each job still uses a Flow generation. Heavy unattended use can put a Google account at risk; nothing here gets past Google's checks.

## Real milestones

- v0.3.0: batch one prompt over a folder of images.
- v0.3.1: retry failed images; list failures for a re-run.
- v0.3.2: thumbnail upload matching, diagnostics, downloadable log.
- README install / usage / naming / troubleshooting, plus a support section (Cash App, PayPal, hardware for DarkGarlic Stage 2).

## Next up

Merge and real-world test of v0.4.0 (prompt presets, many prompts per image, contact sheets). Then per-image prompts from a CSV, a before/after gallery and a Chrome Web Store release, all still planned.

## Brag points

- One prompt, a whole folder of images, named your way. Stops and resumes (skips images already done).
- Useful for product-photo backgrounds, a single style across a shoot, sprite variants, real-estate clean-up.
- Free, open source, load unpacked in a couple of minutes.

## Never claim

- That the agent API (v0.6.0) is released or proven on the live Flow page before it is merged and run for real.
- That it runs Flow without a Google account, credits, or a person for sign-in and checks.
- That it is on the Chrome Web Store.
- That v0.4.0 features (presets, many prompts per image, contact sheet, six languages) are released before the PR is merged and the zip is the main download.
- That CSV per-image prompts, the gallery, or a CWS listing are done.
- That it guarantees a character's likeness; the prompt asks Flow to keep it.
- Invented batch sizes, success rates, or credit costs beyond "every image uses one generation."
- That it works unattended if the Flow tab is in the background; the README says to keep the Flow tab visible.

## Promo status

Public. Daily-build rotation. Fair game; unused as of the morning of 2026-11-29 (`bf-v032`).
