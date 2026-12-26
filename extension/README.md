# Bemor.Flow

Chrome extension (Manifest V3, load unpacked) that runs **many prompts over a folder of images, one image,
or no image (text to image)** in Google Flow and saves every result under a **naming pattern** you choose.

## Setup
1. `chrome://extensions` -> Developer mode -> Load unpacked -> this folder.
2. Open a Flow project (`https://flow.google.com/project/...`) and stay signed in.
3. Click the Bemor.Flow icon. The panel opens in Chrome's side panel next to the Flow tab (keep the Flow tab in front).

## Using it
1. **Source**: pick a mode. Folder of images (jpg, png, webp), one image, or no image. The output folder is
   optional; without one, results go to `Downloads/Bemor.Flow/`.
2. **Prompts**: one per line, `tag: body`. The tag goes into `{tag}`; untagged lines get `p01`, `p02`…
   when there are several. `#` lines are skipped. Built-in and saved prompt sets load here.
   - **Keep likeness** puts an editable "same character, change only this" line before every prompt when an
     image is attached.
   - **Start each prompt with its file name** puts the output name first, because Flow names the image from it.
3. **Naming**: patterns for the two images Flow returns.
   - `{base}` source name, `{tag}` prompt tag, `{i}` job number, `{n}` prompt number, `{date}` YYYYMMDD,
     `/` makes a subfolder. Optional serial number prefix.
   - Defaults: image 1 `{base}_{tag}`, image 2 `alt/{base}_{tag}_b`. Leave image 2 blank to skip it.
   - Start is blocked if two jobs would write the same file.
4. **Run**: filter by name or tag, limit jobs, random cooldown between min and max, timeout, retries.
   Test with 1 job first. With 2+ prompts a contact sheet per source is saved as `<name>_sheet.png`.
5. **Queue**: live status per job, Redo per row, Retry failed.

Optional `renamemap.json` maps a source file name to the name used for `{base}` (e.g. Flow's own
download names to your own names). Leave it as `{}` if you don't need it.

Each job (image × prompt) costs one Flow generation (two images) of credits.

## How it works
- For each job the panel reloads the Flow tab (no leftover ingredient), uploads the source through Flow's
  own upload button (`inject.js` hands the file to the page's file dialog), attaches it as an ingredient,
  types the prompt and clicks Generate.
- Each upload gets a unique name (`<base>_src_<id>.jpg`) so an older upload with the same name is never
  picked by mistake.
- Flow ignores script-made clicks on Generate (and sometimes on fresh picker rows), so `background.js` sends
  real clicks through the debugger protocol (permission `debugger`; Chrome briefly shows "started debugging
  this browser").
- If Flow's Agent mode looks switched on (a pressed control labelled "Agent"), the run stops. This check is a
  guess from labels and has not been tried against every Flow layout.
- `lib.js` holds the pure logic (prompt parsing, job list, naming, collisions, cooldown, sheet layout) and is
  covered by `npm test`.

## Agent API
`agent.js` (loaded by `background.js`) exposes `self.bemorFlowAgent.run(job)` / `status()` for headless runners
and serves the optional local bridge (`bridge/bemorflow-bridge.mjs`) over a WebSocket. `inject.js` adds
`window.bemorFlow` to the Flow page and `flow.js` answers it when the page API switch is on. `agents.js` is the
panel's Agents card. Jobs are checked by `validateAgentJob` in `lib.js`. Full guide: `docs/API.md`.

## Sponsored link
`sponsor.js` fills a small "Sponsored · uShip" link at the bottom of every extension page. It is hidden until
`LINK` at the top of `sponsor.js` holds an https uShip affiliate link (uship.com or an Impact tracking
domain). Users can hide it with **Hide** or the **Show the sponsored link** box. Any new extension page needs
the `.sponsor-slot` and `.sponsor-setting` elements and `<script src="sponsor.js">`.
