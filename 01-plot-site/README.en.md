# Charlie and the Chocolate Factory — Scene Guide

A **scene-by-scene companion** to the HC Winter Concert stage production:
19 scenes on one horizontal timeline, each with rehearsal stills and a bilingual note.

> 中文版：[README.md](README.md)

## What the site is

- **Five part cards + 19 scene cards**: each part opens with a purple card carrying the programme's
  part title, a short description of that part and its scene count; the scenes follow, numbered 01–19,
  each with a small part label in its top-right corner
  (Part One The Announcement & Golden Ticket Fever / Part Two Meet the Winners / Part Three Meet Charlie /
  Part Four The Factory Tour / Part Five Wonka's Secret & Finale)
- 2–5 stills per scene (51 in total). Clicking a still opens the **scene view**: stills on the left (switchable
  thumbnails), the written note for that scene on the right
- **Chinese by default**: the first screen every visitor sees is Chinese; the header button switches to
  English for the current page only (a reload returns to Chinese)
- **Self-running demo**: after **25 seconds** without mouse, wheel or keyboard input the timeline
  starts on its own. How long each card holds depends on its still count — **26 seconds minimum, plus
  6 seconds per photo** (32 s for one still, 56 s for five) — enough to read the note and look at the
  pictures (the card scrolls to the centre and its still dialog opens).
  After all 19 it returns to the first and loops. Any input stops the demo and hands control back

## Running it

A static page: no build step, no dependencies.

```sh
open index.html                       # just open the file
python3 -m http.server 8765           # or serve it, then visit http://127.0.0.1:8765/
```

## Project layout

```
01-plot-site/
├── index.html          # page skeleton
├── css/style.css       # styling (golden-ticket cards, horizontal timeline, two-column scene dialog)
├── js/data.js          # data: UI strings / the 19 scenes (bilingual)
├── js/app.js           # interaction: rendering, language switch, dialogs, horizontal scroll, auto-play
├── assets/img/
│   ├── scenes/         # 51 rehearsal stills
│   └── poster.jpg      # hero image (the factory gates)
├── PHOTO-MAP.md        # still ↔ scene map, traceable back to the original filenames
├── scene3d.html        # 3D scene page (unlinked since 19 Oct 2026; the URL still opens it)
├── js/scene3d.js
└── README.md
```

## Sources

- **Script**: `CCF Official Script V2`, the Mr. Matt production draft; scene content follows the script.
- **Part titles**: taken verbatim from the printed programme.
- **Stills**: the rehearsal of 9 December 2026 — 60 original photographs in two batches, 51 of them used here, resized
  to 1280 px wide (`sips -Z 1280 -s format jpeg -s formatOptions 70`).
- **Running time**: the script's own estimates add up to about 67 minutes.

## Images and rights

- The stills are photographs of our own rehearsals; use of performers' likenesses follows the school's
  and parents' arrangements.
- The characters and story come from Roald Dahl's *Charlie and the Chocolate Factory*; rights remain
  with the rights holders. This site is a non-commercial companion to a school production.

## Editing content

Either:

1. Double-click `04-editor/start-editor.command` in the project root and edit in the browser (it
   validates and backs up before saving).
2. Edit `js/data.js` directly — the whole file is JSON — and reload.

> In the editor, do **not** press “按顺序重排编号” (renumber in order): it rewrites the card numbers.

## Public access

Fully static, served by GitHub Pages:

- Scene guide: `https://ree-29lab.github.io/winter-concert/01-plot-site/`
- Hub page: `https://ree-29lab.github.io/winter-concert/`

Local preview: double-click `lan/start-plot-site.command` in the project root.

## History

- The site began as a 17-beat timeline of the 2005 Tim Burton film, built as an EAP AI Foundations
  project; since 10 December 2026 it is the 19-scene guide to this production. The old version can be
  recovered from the git tag `pre-production-rework`.
- `scene3d.html` and `js/scene3d.js` are the 3D scene page left over from that project. Nothing links
  to it now, but it is kept in the folder.
