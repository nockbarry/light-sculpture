# Lightart studio

![The walkable museum](renders/museum-overview.png)

A browser tool for designing mirror and light sculptures, a walkable museum of them, and buildable 3D models of a few. The studio and museum need no installs or build step: plain WebGL2 and a small Python server.

To see the museum without a server, download `light-museum.html` and open it.

```bash
python3 serve.py
```

Then open http://localhost:8471. "Save image" writes to `renders/`.

## How the light works
- **View**: path traced from the camera, through any number of mirror bounces (up to 14 total).
- **Cast light**: photons go lamp -> mirrors -> walls/floor/ceiling, so reflections thrown into the room are simulated, including curved mirrors focusing light.
- **Bounce light**: a coarse, continuously updated irradiance cache on the room surfaces.

Limits: mirrors are perfect surfaces unless "Brushed" is raised; the pieces with mechanisms also have a "Real mirror flaws" slider; photons land only on the room, so the bench and visitor do not catch mirror-thrown light, though they do block it.

## Pieces with mechanisms
| Mechanism | Pieces | Motors | How it moves |
|---|---|---|---|
| Flat gears | Aurora, Reed, Eclipse | 2 | Two rows of thin gears against the wall, one gear per strip. A ball on each gear sits in a fork behind the strip and swings it. 37 mm deep in all |
| Joystick plate | Helia, Enso | 3 | Mirrors on ball-jointed rods, tails held by one plate that slides and turns |
| Cam mast | Vertebra | 1 | Planar four-bar per slat, one camshaft |

The linkages are solved exactly each frame (`src/machines.js`), so what moves on screen is what the parts would do. Choose View > Workshop to walk behind a piece, hide mirrors or pull it apart. The panel shows swing, clearances, loads and the parts list.

Estimates, not measurements: torque uses an assumed 1 N drag per ball or push rod, acrylic shear stiffness of 1.1 GPa, and springs carrying the joystick plate's weight. Backlash adds up along a gear row and is not modelled; nor are joint play, plate sag, cable routing, noise, fatigue of twisted acrylic. Print and test one unit before making a full set.

The flat-gear pieces (Aurora, Reed, Eclipse) take their print files from the test rig model in `models/test-rig`; their shapes in the studio are simplified. For the others, `parts/<piece>/` holds STL and SVG files at the default settings; `-x84` in a name is the quantity. After changing a design, use the download buttons in the panel, or rerun `tools/shoot.py tools/export.html` and `tools/check_parts.py`.

## Files
- `src/machines.js`: the six pieces with mechanisms: kinematics, checks, parts lists.
- `src/parts.js`: printable part shapes, STL export.
- `src/concepts.js`: four new ideas (Apparition, Syzygy, Mercury, Bloom). Form and motion only; no parts yet.
- `src/sculptures.js`: the five form studies. Add one by adding an entry with `params` and `build(mesh, params, t)`; metres, z out of the wall.
- `src/world.js`: room, furniture, lamps, lighting presets.
- `src/shaders.js`, `src/renderer.js`, `src/mesh.js`: the light simulation.
- `tools/shoot.py tools/shots.json`: batch stills with headless Edge. `tools/shoot.py tools/check.html`: physics and UI self check.

## 3D models

`models/` holds the source of six movable 3D models with parts lists and build steps: the flat-gear test rig, the ten-strip Reed, Shoal, Trefoil, and two weight-driven Aurora clocks that need no electricity. See `models/README.md`, and read its safety notes before building a clock. `clock-tools/` holds the scripts that generate and check the clocks.

## Speed and grain in motion

While something moves (playing, orbiting, dragging a slider) the studio uses a separate live path in `src/renderer.js` (`renderLive`):
one light sample per pixel, reuse of earlier frames, and a filter that only touches the noisy part of the light, so mirror edges stay sharp.
Depth of field is off, and mechanisms on the wall are simplified or hidden. When things stop, the live image stays up while the exact render builds behind it, then cross-fades.

- `tools/shoot.py tools/bench.html` compares the old and live paths: time per frame and closeness to a finished render. Add `?only=` in a browser for one piece.
- `tools/shoot.py tools/motion.html` logs the live frame rate of every piece in the real page.

## Museum

`http://localhost:8471/museum.html` is a walkable gallery with 27 moving pieces in nine rooms. Click once and the mouse looks around; W A S D or a click walks, scroll zooms, M lists the pieces, T starts the tour, Esc frees the mouse. On touch screens, drag to look and tap to walk.

- `src/museum.js`: rooms, skylights, lamps, colours and where each piece stands. `src/sculptures3d.js`: the five freestanding pieces. `src/sculptures-cosmic.js`: the seven in the south wing (Horologium, Dyson, Threshold, Leviathan, Chimera, Event Horizon, Tesseract).
- Soft room light is prerendered into `museum/light.bin`. After changing a room, its lamps or its pieces, redo that room by number: `python3 tools/shoot.py "tools/bake.html?rooms=4,5" 600`. All nine take about 5 minutes. Each room's result is kept in `museum/room-N.bin`.
- Sun, lamps, reflections and the light thrown by mirrors are traced live (`src/museum-render.js`, `src/museum-shaders.js`). `src/museum-worker.js` animates the pieces in the background.
- Speed: surfaces and shadows are drawn the ordinary way at full size; only reflections and thrown light are ray traced. The page aims for the screen's own pace (60 a second) and gives up reflection detail first, then surface sharpness, then picture size; each room keeps its own setting. `tools/perf.html` times every pass, `tools/museum-walk.html` walks through and reports frame times.
- `tools/museum-shots.html` saves stills of every room and piece. `tools/museum-check.html` checks speed, controls and the tour.

To share it as one file: `python3 tools/standalone.py` writes `light-museum.html`, which opens with a double-click. Run it again after changing the museum.
