# Smart Garage — a two-level parking simulation

![smart-garage](https://mi2584728-code.github.io/assets/shots/garage.jpg)

**Live: https://mi2584728-code.github.io/smart-garage/**

A car park written in **raw WebGL** — no three.js, no libraries, no build step. Every matrix in the scene is built by hand and the page can show them to you.

## What you are looking at

- **Two decks**: a ground level and an upper deck, joined by a **spiral ramp** (a true arc, not a straight slope) and a **car lift**.
- **60 bays** in rows of ten. Cars arrive at the entry gate, wait for the barrier, drive the lane, pick a free bay, park nose-in or reverse out, then leave through the exit barrier.
- Pedestrians walk the lanes, rain falls over the whole scene, and the barriers lift only when a car is at them.
- The HUD counts free and occupied spaces, cars inside, cars waiting and both barrier states, live from the simulation.

## The QR code for the hall

<img src="qr.svg" width="180" alt="QR code to the live demo">

`qr.svg` (and `qr.png` for a print shop) points at the live demo, so a poster on
the stand opens the garage on a visitor's phone without typing a link.

## Controls

Mouse drag orbits, the wheel zooms, `1`–`8` fly to camera presets. The full list is in [docs/SHORTCUTS.md](docs/SHORTCUTS.md), and `?` shows the same list over the scene.

## The numbers

Every figure on the page is read from the simulation, never typed in. [docs/NUMBERS.md](docs/NUMBERS.md) explains each one and where it comes from.

## Arabic and Latin, on purpose

The interface is Arabic. The digits are Latin, by Mohamed's call: Arabic-Indic 5
is a closed ring and 0 is a dot, and at HUD size the two read as the same glyph,
so a counter saying 15 reads as "10". Every number goes through one formatter in
`script.js`, so the choice lives in a single place and is reversible in a minute.
Four things stay Latin for a different reason, and they should not be "fixed"
later:

- **Key names** in the key list: `F`, `Space`, `Mouse drag`. They are printed on
  the visitor's keyboard, not on the page.
- **Codes**: bay ids like `B7`, and the values printed in the matrix inspector.
  They are keyboard data and mathematical output, not counters.
- **Format names**: `CSV`, `WebGL`.
- **The wordmark** `CITY GARAGE`, under the Arabic title.

## The files, and what each one owns

| file | what it owns |
| --- | --- |
| `index.html` | the canvas, the HUD markup, the script order |
| `style.css` | the HUD, the panels, the phone layout |
| `script.js` | the renderer: WebGL setup, the seven shader programs, the geometry, the textures, the cars, the camera, the HUD writes, the keyboard |
| `framing.js` | how the camera frames the garage on a phone, a wide window and a tall one |
| `mobile.js` | touch: drag to orbit, pinch to zoom, and the touch strip |
| `drive.js` | the car you can drive yourself, and the world queries it needs: the ramp height, the deck, the walls, the gates |
| `minimap.js` | the 2D map panel |
| `replay.js` | recording and replaying a camera run |
| `views.js` | the extras layer: the numbers panel, the control sheet, the teaching and accessibility tools |

`views.js` is loaded last and every block inside it checks what it needs before it runs, so the page still works if it is removed.

## The garage layout

Rows are lettered and bays are numbered inside the row, so a bay is `A1` … `F10`:

```
        entry gate  (west, z = +8)
  A  A1 A2 A3 A4 A5 A6 A7 A8 A9 A10     z = -13.4
  B  B1 B2 B3 B4 B5 B6 B7 B8 B9 B10     z =  -2.6
  ---- lane ----
  C  C1 ... C10                          z =  +2.6
  D  D1 ... D10                          z = +13.4
        exit gate   (west, z = -8)
```

The upper deck repeats the pattern on two more rows, reached by the spiral ramp at the east end (`x ≈ 36`) or by the lift.

## The maths

- **View**: the camera is a yaw/pitch/distance orbit around a target point; the view matrix is built from that, so `cam.yaw`, `cam.pitch`, `cam.dist` and `cam.target` are the whole state.
- **Projection**: `perspective(fov, aspect, near, far)` with a 60° field of view, or `ortho(...)` for the plan view (`P` switches between them).
- **Ramp arc**: a real arc — `x = cx + r·cos a`, `z = cz + r·sin a` over a 3π sweep — and the leg carrying it rises linearly with the arc length, so a car's heading and height are both exact the whole way round.
- **Cars**: each car follows a path made of legs; a leg is a sampled path with a speed profile, so the car's position and heading come from one number, `s`, along the leg.

Press `M` at any time to see the real view and projection matrices, or open the control sheet and use **المصفوفات نص** to copy them as text.

## The shaders

Seven programs, all written by hand in `script.js`:

| program | what it draws |
| --- | --- |
| `progObj` | everything solid: decks, walls, cars, people — lit, textured |
| `progLine` | the rain, drawn as pairs of points |
| `progSky` | the sky gradient behind the scene |
| `progBright` | the bright pass of the bloom |
| `progBlur` | the blur pass of the bloom |
| `progComp` | the composite that puts the bloom back over the scene |
| `progSoft` | soft-edged sprites for the lamp glows |

The control sheet has **كود الشيدر**, which prints the object shader's source on screen.

## Collision and bay choice

A car does not plan a route through the garage; it asks the world a few questions each frame:

- `gapAhead(car)` — is the car in front too close?
- `laneClear(bay)` — is the lane behind this bay free to reverse into?
- `onDeck(x, z)` and `rampHeight(x, z)` — is this point on a deck or on the ramp, and how high is the floor there?

A waiting car takes the first free bay whose lane is clear; if none is free it stays in the queue. That is why the garage sometimes looks like it is hesitating: it is waiting for a gap, not for a timer.

## Draw order and transparency

Opaque geometry goes first, then the rain (blended lines), then the sky, then the bloom passes, then the HUD (which is HTML, not WebGL). Rain and lamp glows are drawn with blending on and depth writes off, so they never hide a car behind them.

## Textures

Every texture is painted in code on a 2D canvas at load: 256×256 for the deck and wall surfaces, 128×128 for the small markings, 512×160 for the LED display, 1024×256 for the big sign, 64×64 for the noise. Sizes are powers of two so WebGL 1 can repeat and mipmap them; the LED display is redrawn while the page runs, so it uses a non-power-of-two canvas with no mips.

## The phone layout, and why there is a control sheet

On a phone the scene is the whole screen, so every panel has to earn its space. The HUD stays at the bottom, the numbers panel folds away, and everything else lives behind one small **🎚 تحكم** button that opens a sheet with a capped height that scrolls inside itself. The sheet is closed on load; nothing covers the garage unless you ask for it.

Touch: drag to orbit, pinch to zoom, and the round pad at the bottom left orbits with one thumb.

## Running it locally

```bash
git clone https://github.com/mi2584728-code/smart-garage
cd smart-garage
open index.html          # or: python3 -m http.server 8000
```

No build step, no dependencies. If you open the file directly and the browser blocks something, serve the folder over HTTP instead.

## Browsers tested

Chrome 120+ and Safari 17+ on macOS and iOS, and Chrome on Android. The page needs WebGL 1; if the context cannot be created it says so instead of showing a blank canvas.

## Changelog

- **Round 1** — the garage itself: geometry, the ramp, the lift, the cars, the barriers, the camera, the HUD.
- **Round 2** — the driving car, the minimap, the replay, the framing for phones.
- **Round 3** — the numbers panel: occupancy chart, per-deck split, bay finder, session log, CSV and PNG export, share link, undo.
- **Round 4** — the control sheet: rain strength, freeze, single step, fill, empty, send out, nearest car, frame rate, traffic modes, sound off by default, a bay dot map, the teaching tools (matrices as text, shader source, draw calls and triangles, the printable command sheet) and the accessibility pass.

`IDEAS.md` in this repo lists every idea for the project, numbered, with its state.

## Licence

MIT. The code is mine; the car and texture art is painted in code, so there is no third-party asset in the repo.
