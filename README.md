<p align="center"><img src="docs/icon.png" width="96" alt="Bemor.Flow icon"></p>

<h1 align="center">Bemor.Flow</h1>
<p align="center"><b>Many prompts. One image or a whole folder. Named your way.</b></p>
<p align="center">A free, open-source Chrome extension that runs <a href="https://labs.google/fx/tools/flow">Google Flow</a> prompts over a folder of images, over one image, or as plain text to image, and saves every result with your own file names.</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#whats-new-in-v060">What's new</a> ·
  <a href="docs/API.md">Agent API</a> ·
  <a href="#naming-your-results">Naming</a> ·
  <a href="#example-prompts">Examples</a> ·
  <a href="#troubleshooting">Troubleshooting</a> ·
  <a href="#support-the-project">Support</a>
</p>

<p align="center"><a href="https://github.com/bemor187/Bemor.Flow/raw/main/dist/Bemor.Flow-v0.6.0.zip"><b>⬇ Download Bemor.Flow v0.6.0</b></a></p>

<p align="center"><img src="docs/panel.png" width="320" alt="The Bemor.Flow side panel next to Google Flow"></p>

---

## What's new in v0.6.0
- **Agent API:** AI agents and scripts can run Bemor.Flow jobs without clicking the panel: from headless Chromium (Playwright, Puppeteer), from JavaScript on the Flow page (`window.bemorFlow`, for agents like Claude in Chrome), over a local HTTP bridge (desktop agents, a Raspberry Pi), and as an MCP server. A ready-made headless batch runner is in `tools/headless.mjs`. Both switches are off until you tick them in the new **Agents** card. See [docs/API.md](docs/API.md).

## What's new in v0.5.0
- **Sponsored link slot:** room for one uShip link on every Bemor.Flow page, clearly marked **Sponsored · uShip**. It stays hidden until a uShip affiliate link is added, and anyone can hide it. See [Sponsored link](#sponsored-link).

## What's new in v0.4.0
- **Three modes:** a folder of images, **one image**, or **no image** (text to image).
- **Many prompts per run:** one prompt per line. Every image gets every prompt, and each result is saved as its own file.
- **Character emotions without losing the likeness:** pick **One image**, load the built-in **Emotions (character sheet)** set, and leave **Keep likeness** on. You get 12 expressions of the same character, each named after its tag (`hero_happy.png`, `hero_sad.png` …).
- **Prompt sets:** built-in sets (Emotions, Turnaround angles, Seasons, Product backgrounds) plus your own. Save, load, delete, export and import them as JSON.
- **Contact sheet:** with 2 or more prompts, a grid of every result for a source is saved as `<name>_sheet.png`.
- **Queue with live status:** every job shows pending, generating, done, failed or skipped, with a thumbnail, a **Redo** button and **Retry failed**.
- **Random cooldown** between a min and a max, a rainbow progress bar, optional serial numbers in file names, and a stop if Flow's Agent mode is switched on.
- **Six languages:** English, Español, Tiếng Việt, 中文, 한국어, 日本語.
- **No output folder needed:** results go to `Downloads/Bemor.Flow/` if you don't pick one.

## Why
Making the same edit to 50 images in Flow by hand means 50 uploads, 50 prompts, 50 downloads and 50 renames. Bemor.Flow does all of that while you do something else:

- Takes every `.jpg`, `.png` and `.webp` in a folder.
- Uploads each one to your Flow project, attaches it, types your prompt and clicks Generate.
- Saves the results straight into your output folder, named with a **pattern** you choose.
- Skips images that are already done, so you can stop at any time and pick up where you left off.

**Good for:** product photos on a new background · one style across a whole photo set · game sprite variants (damaged, night, snow) · real-estate photo clean-up · consistent edits over a shoot.

## Requirements
- Google Chrome 116 or newer (desktop). Other Chromium browsers such as Edge and Brave usually work too.
- A Google account with access to Google Flow, and Flow credits. **Every image uses one generation.**

## Install
Bemor.Flow isn't on the Chrome Web Store yet, so you load it yourself. It takes about two minutes.

1. **Download.** Grab **[Bemor.Flow-v0.5.0.zip](https://github.com/bemor187/Bemor.Flow/raw/main/dist/Bemor.Flow-v0.5.0.zip)** and unzip it somewhere you'll keep it, e.g. `Documents\Bemor.Flow`.
2. **Open extensions.** In Chrome, go to `chrome://extensions`.
3. **Developer mode.** Switch on **Developer mode** (top right).
4. **Load it.** Click **Load unpacked** and select the unzipped **`Bemor.Flow`** folder (the one that contains `manifest.json`). If you cloned the repo instead, pick its `extension` folder.
5. **Pin it.** Click the puzzle-piece icon in Chrome's toolbar and pin **Bemor.Flow**.

**Updating:** download the newest ZIP from the [`dist`](dist) folder, replace the old folder, then press ↻ on the Bemor.Flow card in `chrome://extensions`.

## Quick start
1. **Open Flow.** Go to Google Flow, open or create a project (the address looks like `flow.google.com/project/...`), and make sure you're signed in.
2. **Open the panel.** Click the Bemor.Flow icon. The panel opens in Chrome's side panel, right next to Flow.
3. **① Source.** Pick a mode:
   - **Folder of images**: click **Source images…** and pick the folder.
   - **One image**: click **Pick an image…**.
   - **No image (text to image)**: nothing to pick.
   - **Save results to…** (optional): an empty folder for the results. Chrome asks permission to save there; allow it. Skip it and results go to `Downloads/Bemor.Flow/`.
4. **② Prompts.** One prompt per line. Start a line with a tag and a colon to name it, for example:
   ```
   studio: Same product, same angle and framing. Put it on a clean white studio background with a soft shadow.
   night: Same product, same angle. Put it on a dark table lit by a single warm lamp.
   ```
   The tag goes into the file name through `{tag}`. Lines starting with `#` are skipped. Or pick a **Prompt set** and click **Load**.
   With **Start each prompt with its file name** ticked, Bemor.Flow puts the file name at the front of what it types, because Flow names its image from the first words of the prompt.
5. **③ Naming.** Leave the defaults to start (see [below](#naming-your-results)).
6. **④ Hit the gas.**
   - Leave **Images this run** at **1** for your first test.
   - Click **LET 'EM RIP** and **keep the Flow tab visible** while it runs. Chrome slows down hidden tabs.
   - Watch the **Scanner** box. When it says `saved`, check the result in your output folder.
7. Happy with it? Raise **Images this run** (e.g. 50) and run again. With **Skip images whose result already exists** ticked, finished images are left alone.

Click **PULL OVER** to stop after the current job. The **Queue** shows every job; click **Redo** on any row, or **Retry failed** to rerun the failures.

### Settings
| Setting | What it does |
|---|---|
| Only names or tags containing | Run just the jobs whose source name or prompt tag contains these words, comma-separated. Blank means all. |
| Jobs this run | Maximum number of jobs (image × prompt) in this run. |
| Cooldown min / max (s) | Pause between jobs, picked at random between the two. Be gentle with Flow; 8 to 15 seconds is the default. |
| Give up after (s) | How long to wait for Flow to finish one image before marking it failed. |
| Retries | How many more times to try an image that fails (default 2). Each try reloads Flow first. A retry after Generate was clicked uses another generation. |
| Skip jobs whose result already exists | Leaves alone any job whose Image 1 file is already in the output folder (needs an output folder). |
| Keep likeness | Adds a "keep the exact same character" instruction before every prompt when an image is attached. You can edit the text. |
| Number the files | Adds `01_`, `02_` … in front of each file name. |
| Contact sheet | With 2+ prompts, saves one grid image per source showing every result. |

## Naming your results
Flow returns two images for every generation. You choose a name pattern for each.

| Token | Becomes | Example |
|---|---|---|
| `{base}` | the source file name without its extension (empty in text-to-image mode) | `sneaker_red` |
| `{tag}` | the prompt's tag (the word before the colon) | `happy` |
| `{i}` | the job's position in this run | `01`, `02`, `03` |
| `{n}` | the prompt's line number | `01`, `02` |
| `{date}` | today's date, YYYYMMDD | `20261028` |
| `/` | a subfolder (created for you) | `alt/{base}` |

The file extension (`.jpg`, `.png`, `.webp`) is added automatically. **Leave Image 2 blank** to keep only the first result. The panel shows a live preview of the names and blocks **Start** if two jobs would save to the same file. Defaults: Image 1 `{base}_{tag}`, Image 2 `alt/{base}_{tag}_b`.

**Examples** for the source file `sneaker_red.png`:

| Image 1 pattern | Image 2 pattern | Saved as |
|---|---|---|
| `{base}_{tag}` | `alt/{base}_{tag}_b` | `sneaker_red_studio.jpg` + `alt/sneaker_red_studio_b.jpg` (default, tag `studio`) |
| `{base}` | `alt/{base}_b` | `sneaker_red.jpg` + `alt/sneaker_red_b.jpg` (one prompt only) |
| `{base}_studio` | *(blank)* | `sneaker_red_studio.jpg` |
| `{date}/{i}_{base}` | `{date}/{i}_{base}_alt` | `20261028/01_sneaker_red.jpg` + `20261028/01_sneaker_red_alt.jpg` |
| `v1/{base}` | `v2/{base}` | `v1/sneaker_red.jpg` + `v2/sneaker_red.jpg` |

### Rename map (optional)
`extension/renamemap.json` lets you swap a source file name for a better one before naming, which is handy when the sources are camera or download names:
```json
{ "IMG_0042.jpg": "hero_shot.jpg", "IMG_0043.jpg": "side_view.jpg" }
```
After editing it, press ↻ on the extension. Leave it as `{}` if you don't need it.

## Example prompts
Start each line with a tag and a colon, and describe what to keep as well as what to change. Being explicit about what stays the same is what keeps a batch consistent.

### Emotions on one character
Pick **One image**, then load **Emotions (character sheet)**, or write your own lines:
```
happy: Change only the facial expression to a big, genuine smile.
angry: Change only the facial expression to angry: furrowed brows, clenched jaw.
crying: Change only the facial expression to crying, with tears on the cheeks.
```
Keep **Keep likeness** ticked so every prompt starts with the "same character, same face, same outfit, same style" instruction.

### More
- **Product shots:** `white: Edit this image. Same product, same angle, same size in frame. Pure white seamless background, soft natural shadow underneath. No text.`
- **Season change:** `winter: Edit this image. Same scene and camera angle. Make it a snowy winter day: snow on the ground and roofs, overcast sky. Keep every building and object in place.`
- **Game sprite variant:** `wrecked: Edit this image. Same car, same top-down view, position and scale, plain white background. Show it after a crash: crushed front end, dents, scratched paint. No debris, no shadows.`
- **Style pass:** `ink: Redraw this image as a black ink illustration with clean line work on white paper. Same composition.`

## Troubleshooting
| Scanner says | What to do |
|---|---|
| `Open your Flow project ... in a tab first` | Open a Flow **project** page (`flow.google.com/project/...`), not the Flow home page. |
| `Flow page did not become ready` | Check that you're signed in and that no popup or banner is covering Flow. Keep the Flow tab in front and try again. |
| `Upload media button never appeared` | Flow's layout may have changed. Widen the Flow window and retry. If it keeps happening, open an issue with the full message. |
| `Timed out waiting for uploaded asset` | The upload didn't show up in Flow's picker. Retry; if it repeats, open an issue with the Scanner lines. |
| `Agent mode is on` | Switch off Flow's Agent mode, then start again. Bemor.Flow can't drive Flow while it's on. |
| `Generation timed out` | Flow was slow or refused the prompt. Raise **Give up after**, or check the Flow tab for a policy or credit message. |
| `Could not type the prompt into Flow` | Click into the Flow page once and run again. |

**"Started debugging this browser" bar:** this is expected. Flow ignores clicks made by scripts, so Bemor.Flow sends a real click through Chrome's debugger API. It attaches only to the Flow tab, only for that click, then detaches.

**Nothing happens when I click the icon:** go to `chrome://extensions`, press ↻ on Bemor.Flow, and reload the Flow tab.

**Reporting a problem:** click **⬇ Download log** under the Scanner and attach the file to a [new issue](../../issues/new). It includes your settings and every step of the run.

## Sponsored link
Bemor.Flow can show one small sponsored link to [uShip](https://www.uship.com) at the bottom of its panel, marked **Sponsored · uShip**. It is an affiliate link: if you click it and book a shipment, uShip may pay the project a commission. Nothing loads from uShip and nothing is tracked until you click. Untick **Show the sponsored link** (or press **Hide**) to remove it.

For maintainers: the link is empty in the code, so the slot is hidden. To turn it on, paste your own uShip affiliate link into `LINK` at the top of `extension/sponsor.js`. Only `https` links on `uship.com` or Impact's tracking domains are accepted. If you publish on the Chrome Web Store, say on the listing that the extension shows a uShip affiliate link, because the store's affiliate rules ask for that disclosure before install.

## Privacy and safety
- Everything runs locally in your browser. Bemor.Flow has no server, no tracking and no analytics. The optional sponsored link only contacts uShip if you click it.
- Your images go only to Google Flow, in your own signed-in session, just as if you uploaded them by hand.
- Permissions used: `tabs` (find the Flow tab), `debugger` (real clicks on the Flow tab), `sidePanel` (the panel), `downloads` (saving to `Downloads/Bemor.Flow` when no output folder is picked), `storage` and `alarms` (the Agents card's switches and keeping the optional bridge connected), and access to `flow.google.com` and `labs.google/fx` only.
- The extension can read and write only the folders you pick, and only while the panel is open.
- The agent API is off by default. With it on, anything that can run code on the Flow page (page API) or that holds the bridge token (bridge) can run jobs and spend your Flow generations. The bridge listens only on this computer unless you start it with `--host`, and refuses requests from web pages.

## Disclaimer
Bemor.Flow is an unofficial community tool. It is not affiliated with or endorsed by Google. It automates your own Flow session, so you're responsible for using it within Google's terms and for the credits it uses. Flow's page changes from time to time, which can break automation until Bemor.Flow is updated.

## Roadmap
More features are on the way. Ideas so far:
- [x] Prompt presets you can save and switch between (v0.4.0)
- [x] Many prompts on one image, saved as separate files (v0.4.0)
- [x] Contact sheet of results (v0.4.0)
- [ ] Per-image prompts from a CSV
- [ ] Before/after preview gallery in the panel (the queue shows thumbnails)
- [x] Agent API: headless, page API, local bridge, MCP (v0.6.0)
- [ ] Chrome Web Store release

Have an idea? [Open an issue](../../issues/new).

## Contributing
Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Support the project
Bemor.Flow is free and always will be. If it saves you time:
- ⭐ **Star this repo.** It helps other people find it.
- 📣 **Share it** with a before/after of what you made, and tag the repo.
- 💵 **Donate, any amount:** Cash App [$bemor187](https://cash.app/$bemor187) · PayPal [kultivatedkustoms@gmail.com](https://www.paypal.com/donate/?business=kultivatedkustoms%40gmail.com&currency_code=USD)
- 🖥️ **Hardware or compute:** I am hoping for PS4 Pros, Dell PowerEdge servers (or similar), GPU compute or cloud credits and a gigabit switch, for Stage 2 of my PS4 language-model project [DarkGarlic LLM](https://github.com/bemor187/garlic-llm/tree/darkgarlic). [Open an issue](https://github.com/bemor187/Bemor.Flow/issues/new) to offer any of it.

Thank you. It really does help. 🙏

## License
[MIT](LICENSE) © bemor187
