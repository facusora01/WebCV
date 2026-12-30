# WebCV design guide

The site is Facundo's real room, modelled low-poly from photos (kept locally in
`images/Reference/`, which is git-ignored because it includes an ID photo). You
start in the hallway in front of a white door with a crooked name sign, the sun
coming from a window behind you and your own shadow on the left wall. Clicking
the handle opens the door and walks you in. Inside, the view is first person:
drag to look around, click an object to fly to it, click anywhere else to leave.

## Palette

| Token | Hex | Use |
|---|---|---|
| night | `#15132a` | Panels background |
| dusk | `#221f3d` | Panels, cards |
| cream | `#f3ead8` | Text, primary buttons |
| lamp | `#ffcf8a` | Markers, warm light, highlights |
| peach | `#f4b393` | Eyebrows, links, bullets |
| mint | `#8fd6b8` | Tech chips, "on" states, server LEDs |
| pink / lavender | `#e98ea0` / `#a69cd9` | Room accents |

The 3D colours live in `C` at the top of `src/room.js`; the CSS tokens in
`src/style.css`. Keep both in sync.

## Type

- Fraunces (serif): name, headings. Soft and warm, sets the lofi tone.
- Inter: body text in the room and its panels.
- JetBrains Mono: tags, labels, the terminal on the monitor.
- Mansalva (pen handwriting): the classic CV's name, headings, dates, contact and tags.
- Shantell Sans (neat handwriting): the classic CV's subtitles and text.
- Caveat (handwriting): the notebook and the notes inside the 3D room.

## Room map

No side panels: every piece of information lives in the room. From the room you
walk up to a zone (the desk, the printer table); there each object becomes
clickable. Clicking outside, or Esc, always steps back one level.

| Where | Object | What it does |
|---|---|---|
| Desk | Main monitor (cheat sheet on the bezel) | Interactive terminal: `ls`, `cd`, `cat`, Tab completion |
| Desk | Second monitor | Browser with the web projects (martusorasio.com, Amankay, Wantit) |
| Desk | TV | From afar, a start screen: sunset over the pampas and the time. Up close it slides away and leaves the hobby projects (`free` only, plus ShapeShifter; never client work), each with its real icon from `public/images/hobbies/`, or a drawing if it has none |
| Desk | Purple DualSense on the PC tower | The same menu, with the controller in your hands |
| Desk | Creeper plush under the TV | Turns the TV into a Minecraft menu: the mods |
| Desk | Phone | Contact app; the buttons open email and GitHub |
| Printer table | Wallet | Opens like the real bifold; a card taken out flies to the centre and flips over |
| Printer table | Printer touch screen | Print queue: Showcase 3D |
| Printer table | Block cow, in Minecraft's style (its coat is our own, painted in `room.js`) | Moos, and shows its ear tag: Agropampa, with a link to the site |
| Room | Backpack | The notebook inside: education and experience, page by page |
| Room | Old laptop on the shelf | The server: `pm2 list`, MotiBot, vikunja-extra, AILive and SmartHome |
| Room | Appointa name tag | Flips over to show Appointa |
| Room | Simón y Manolo | Their staff badge |
| Room | Pendant lamp | Turns the light on and off |
| Desk | Mate | You pick it up, the thermos from the printer table pours hot water, you sip through the bombilla (now and then you burn your tongue) and put it back |
| Desk | Claudio | Chirps, shuts his eyes and jumps |
| Room | MotiBot, on the shelf above the server | Walk up to him; each click is a motivational phrase (a small copy of MotiBot's own library) |

CDF is never shown anywhere on the site. Neither is Facundo's phone number: contact is email
and GitHub only. AgroScanner and Farmacéutica are not shown until
Facundo says they are ready (`npm test` checks it). The ID and the cards in the wallet are
made up: no real document numbers, no real bank or government branding.

## Rules

- Content lives only in `src/content.js`. The room panels and the classic CV both
  render from it.
- New public GitHub repos join on their own, once a day and on every deploy: `tools/repos.js` writes
  them to `src/auto.js`, and they show under "More projects" and in the terminal, never in the
  carousel or as objects. The repo's description is the text, as `English | Español`; without one it
  does not appear. Topic `free-time` puts it under "Free time", `no-cv` hides it. If it goes private
  it leaves. Private projects, and anything that deserves a better text, go by hand in `content.js`,
  which wins over the automatic entry. Never commit a filled `src/auto.js`.
- Search engines and AI assistants read what `tools/seo.js` writes on every build from `content.js`: the
  CV inside `index.html`, plain pages at `/cv/` and `/cv/es/`, structured data, `llms.txt` and
  `sitemap.xml`. Never edit those by hand; only `public/robots.txt` is a plain file.
- The classic CV is the accessible path and the fallback when WebGL is missing.
- A sticky note under the Classic CV button points it out to first-time visitors, at the door and for
  8 seconds in the room. It never blocks the camera, and once seen it does not come back.
- Going into the classic CV you look down at the floor: the room slides up, the parquet comes from
  below and the sheets drop onto it. Going out, the floor sinks in one piece
  with its sheets on it, and the room comes back down.
- Videos never run below 30 frames a second. They go to the graphics card as a video texture, never
  through a canvas: that alone slowed the whole room down to 40 frames a second.
- The classic CV (`src/cv.js`) is loose sheets from the backpack's notebook on the parquet, each a
  little tilted: three holes, blank head and foot, ruled paper, blue ink, red dates. It reads top to bottom like a PDF and prints as
  one. Text sits on the rules, so its spacing goes in multiples of `--rule`.
- Everything on the sheets is something you would find on paper, never a web widget: tags are sticky
  flags and the stack is label maker strips (each tag and each technology keeps its own colour), links are boxed with the pen,
  a private or upcoming project has a rubber stamp, and the arrows are drawn with the pen.
- The main projects are a notepad with a wire binding on top (`src/notepad.js`). Its pages are real
  sheets, bent without stretching and drawn in perspective: the bottom right corner leads, the page
  covers what is written above and hangs down behind; its holes ride the wire, which stays in sight
  over the margin; going back is the same
  path in reverse. Paper is matt (it only gets lighter or darker, never shines), and pages turned
  quickly fly together: a turn is never cut short.
- `stack` lists only what matters to understand the project, not every tool in the repo.
- In `projects`, `featured` puts a project in the CV's carousel and `free` under "Free time": mods
  and games never mix with the professional work.
- Respect `prefers-reduced-motion`: camera moves become instant.
- No external models or textures: everything is built from primitives and
  canvas textures, so the page loads in one JS file.

## Generated models

The dogs, the backpack and the DualSense in `public/models/` were made with
fal.ai: a reference image from a text prompt (flux/dev), then image-to-3D
(Trellis), then `gltf-transform optimize` (simplify, WebP textures, meshopt).
Each is about 50 KB.

MotiBot is modelled from scratch in Blender by `tools/motibot.py`, after his avatar
(`images/Reference/MotiBot.jpg`): low-poly geometry shaped with bmesh, colours as
materials per face (no image textures), one closed mesh with a skeleton (Body, Head,
LegL, LegR, Tail) and smoothed weights, so his legs bend over the shelf's edge without
tearing. The command to rebuild it is at the top of the script; the comparison sheets
against the reference go to `images/Reference/motibot-sheets/` (kept out of git). Keep the bone names: `room.js`
animates them by name. Everything else is built from primitives in `room.js`.

## Performance

Static meshes are merged into one draw call per material at load. Shadows are
rendered on demand, not every frame. Canvas screens redraw only as often as
they change. Software renderers (no GPU) start at half resolution, and the
resolution drops further on its own if the frame rate falls under 45 fps.
