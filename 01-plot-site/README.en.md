# Charlie and the Chocolate Factory — 2005 Plot Timeline

An English edition of `README.md`. The Chinese original remains the primary document; this file
describes the same project, the same files and the same limitations.

A fan-made timeline page built around the 2005 Tim Burton film *Charlie and the Chocolate Factory*.

- Horizontally scrolling timeline covering **17 plot beats** across four acts (Prologue / The Golden
  Ticket Craze / Inside the Factory / Resolution)
- Each beat carries film stills. Clicking a still opens a **scene view**: stills on the left
  (switchable thumbnails), a written description of that beat on the right
- **Nine characters** appear at the beats where they enter the story. Clicking a name or portrait
  opens a profile card: names in both languages, the 2005 cast member, a short biography and source links
- The whole site switches between **Chinese and English** from the header button; the choice is remembered
- **Self-running demo**: after 5 seconds without mouse, wheel or keyboard input the timeline starts
  playing on its own — each beat holds for **30 seconds** (its card scrolls to the centre and its still
  dialog opens, cycling through that beat's three stills every 10 seconds). After all 17 beats it
  returns to the first and loops. Any input stops the demo immediately and hands control back; another
  5 idle seconds start it again

## Running it

A static page: no build step, no dependencies. Either way works:

```sh
# Option 1 — open the file directly
open index.html          # double-clicking index.html also works

# Option 2 — a local server (recommended; any static server will do)
python3 -m http.server 8765
# then visit http://127.0.0.1:8765/
```

## Project layout

```
charlie-chocolate-factory/
├── index.html          # page skeleton
├── css/style.css       # styling (golden-ticket cards, horizontal timeline, two-column scene dialog)
├── js/data.js          # data: UI strings / film facts / characters / plot beats (bilingual)
├── js/app.js           # interaction: rendering, language switch, dialogs, horizontal scroll, auto-play
├── assets/img/
│   ├── chars/          # nine character portraits
│   ├── scenes/         # 51 stills (three per beat)
│   └── poster.jpg      # film poster
├── scripts/
│   ├── assets-manifest.json  # image download manifest (source and destination)
│   └── fetch_assets.sh       # re-download and re-compress every image
└── README.md
```

## Sources

Plot and character material is drawn from Baidu Baike entries and cross-checked against Wikipedia:

| Material | Link |
|---|---|
| Film entry (plot summary and so on) | https://baike.baidu.com/item/查理和巧克力工厂/85490 |
| Willy Wonka | https://baike.baidu.com/item/威利·旺卡/61185718 |
| Charlie Bucket | https://baike.baidu.com/item/查理·巴克特/61185428 |
| Grandpa Joe (Joseph) | https://baike.baidu.com/item/约瑟夫/61185427 |
| Augustus Gloop | https://baike.baidu.com/item/奥古斯特斯·格卢普/61185722 |
| Veruca Salt | https://baike.baidu.com/item/薇露卡·索尔特/61185725 |
| Violet Beauregarde | https://baike.baidu.com/item/紫罗兰·博雷加德/67723901 |
| Mike Teavee | https://baike.baidu.com/item/迈克·蒂维/61185724 |
| The Oompa-Loompas | https://baike.baidu.com/item/奥帕·伦帕人/67845827 |
| Wilbur Wonka (a 2005-film-original character) | https://baike.baidu.com/item/威尔伯·旺卡/61185803 |
| Wikipedia (cross-reference) | https://zh.wikipedia.org/wiki/查理和巧克力工厂 |

Note: Wikipedia article bodies could not be reached from the scraping environment, so the page keeps
those links as cross-references only. No Wikipedia prose is quoted.

## Image sources and copyright

- All photographs come from Baidu Baike galleries: character portraits, film stills and the poster
  (2005 film).
- Copyright in the film, the character designs and the stills belongs to **Warner Bros. Pictures**
  and the relevant rights holders.
- This page is a **non-commercial** fan project. Commercial use requires a licence from the rights
  holders.
- To change an image: edit `scripts/assets-manifest.json` and re-run `bash scripts/fetch_assets.sh`.

## Known limitations

- Images are mapped to beats automatically, favouring each character's own gallery (still from the
  matching character entry, topped up with film stills). Some pairings are therefore approximate;
  they can be replaced after a manual check.
- The Oompa-Loompa entry also covers the 2023 film *Wonka*; if its portrait shows the *Wonka* design,
  swap it for a film still in `scripts/assets-manifest.json`.
- The English text is a full parallel rewrite of the Chinese material (same facts, rewritten — not
  machine translated).
- Only the 2005 film is covered; neither the 1971 *Willy Wonka & the Chocolate Factory* nor the 2023
  *Wonka* is included.

## Public access

The site is fully static and served by GitHub Pages; no server is required.

- Plot site: `https://ree-29lab.github.io/winter-concert/01-plot-site/`
- Hub page: `https://ree-29lab.github.io/winter-concert/`

Local preview is unaffected: double-click `启动/启动剧情站.command` in the project root, or run `python3 -m http.server` here.


## 3D scene (offline since 19 October 2026)

- **No longer served**: the “◈ 3D scene” button in the site header and the 3D entry in the admin
  toolbar have both been removed. `scene3d.html` and `js/scene3d.js` are still in the folder — nothing
  links to them, but typing the URL directly still opens the page.
- To bring it back: copy `index.html`, `js/app.js` and `admin/index.html` from
  `.backup/3doff-2026-10-19/` back into place.
- The notes below describe that page as it was when it was online:

- Page: `scene3d.html`
- State at the time: **stage 3 — the Bucket house (exterior, ground-floor living room, attic, seven
  people)**. Exterior: timber walls, sagging roof, crooked chimney, snow at the base of the walls, a
  doorway. Ground floor: the big bed, table, two chairs, cupboard, stove, firewood, coat rail, oil
  lamp, the standing parents, and the four grandparents lying in bed with only heads and shoulders
  showing. Attic: thin mattress, toothpaste-cap furniture, a miniature factory built from toothpaste
  caps, roof trusses, the gable, and Charlie standing. Interior light spills outside through the
  doorway and a gap in the east wall. **The factory, its interior and the town in front of it were
  never modelled.** All materials were flat colours, no textures.
- How to extend it: see the comment block at the top of `js/scene3d.js`. The mountable empty groups
  are `house` (with `frontGroup` / `roofGroup` / `interiorGroup` / `atticGroup`, the last three hidden
  per mode), `factory` (with `factoryExt` / `factoryInt`, world origin (18, 0, -2)) and `townGroup`.
- Three tables drive the behaviour: `MOVE_BOUNDS` / `MOVE_SPEED` (movement box and speed per mode),
  `STATIONS` (camera positions inside the factory, matched by `#stations` buttons) and `TOUR` (the
  order of the tour stops, matched by the bottom buttons and “▶ 自动巡览”).
- Camera: the bottom tour buttons step through `TOUR` (four stops: exterior / indoor / attic /
  workshop); “▶ 自动巡览” advances automatically; adding `?view=<stop key>` to the URL jumps straight
  to a stop; `window.__CCTF3D` is available in the console for debugging.
- Implementation: three.js r128, vendored in `js/lib/` so it works offline. No build step, no external
  dependencies.

## Image replacement backend (local only)

- Start: `bash bin/admin.sh start` (or “网站-换图后台” in the 🍫巧克力工厂 Desktop folder), then open
  `http://127.0.0.1:8770/`
- Stop: `bash bin/admin.sh stop`. Status: `bash bin/admin.sh status`
- What it does: lists all 61 replaceable slots (poster, nine characters, 51 stills). The interface and
  every slot name and note are **bilingual on one screen**. An uploaded image is converted to JPEG
  (longest edge 1200 px) and written over the site file; the first replacement backs up the original,
  and every slot can be restored in one click. Refresh the site to see the change.
- Security: the backend binds to `127.0.0.1` only, so public visitors cannot reach it. Write endpoints
  require an `x-cctf-admin` header, which blocks cross-site submissions from other pages.
- After changing image paths in `js/data.js`, re-run `node scripts/gen-slots.cjs` to refresh the slot
  list.
