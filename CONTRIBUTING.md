# Contributing to Bemor.Flow

Thanks for helping out.

## Agent file claims

Agents (and people working beside them) claim files with a `CLAIM` comment on the issue or PR before changing them. The first claim on a file wins; if a file is taken, pick other work. Rules: [AGENT_CLAIMS.md](AGENT_CLAIMS.md).

## Reporting a bug
Open an issue and include:
- What you did and what you expected.
- The lines from the **Scanner** box (copy them as text).
- Your Chrome version (`chrome://version`) and whether Flow was in a wide or narrow window.

Flow's page changes often. Most bugs are a button or label that moved, so the exact Scanner message is the most useful thing you can send.

## Working on the code
1. Fork and clone the repo.
2. Load the `extension` folder with **Load unpacked** in `chrome://extensions`.
3. After each change press ↻ on the extension card and reload the Flow tab.
4. Run the tests: `npm install` once, then `npm test` and `npm run check`. They don't touch the real Flow page, so still try a 1-job run in Chrome.

Files:
| File | Role |
|---|---|
| `extension/runner.html`, `runner.js` | The side panel: source mode, prompts, naming, queue, run loop, saving, contact sheets. |
| `extension/lib.js` | Pure logic shared by the panel and the tests: prompt parsing, jobs, names, collisions, cooldown, sheet layout. |
| `extension/presets.js` | Built-in prompt sets and the default likeness text. |
| `extension/i18n.js` | Panel text in six languages. |
| `extension/sponsor.js` | The uShip sponsored-link slot. Hidden until `LINK` is set; every extension page needs the `.sponsor-slot` and `.sponsor-setting` elements and this script (a test checks). |
| `extension/flow.js` | Content script that drives the Flow page (upload, attach, prompt, generate, collect images). |
| `extension/inject.js` | Runs in the page and hands the file to Flow's upload dialog. |
| `extension/background.js` | Opens the side panel and sends real (trusted) clicks through the debugger API. |
| `tests/` | `node:test` tests. The panel tests load `runner.html` in jsdom with a fake Chrome API and a fake Flow tab. |

Guidelines:
- Find Flow elements by accessible labels (`aria-label`, visible text), not CSS class names. Class names change with every Flow release.
- Wait for evidence (an element appearing, a new image) rather than fixed delays.
- New panel text goes in `i18n.js` for all six languages (use `data-i18n`).
- Keep everything local. No servers, analytics or remote code.
- Test with 1 image before opening a pull request, and describe what you tested.
