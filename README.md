# A rooster's dream

A small gift website you reach by scanning a QR code. It opens on Eduardo, a low-poly rooster, floating awake in the dark; tapping "GOOD NIGHT" (which also unlocks tilt on every phone) makes him doze off; a starry void forms around him, a dream bubble opens above his head, and the view flies through hyperspace into the bubble (tap to skip ahead). Inside is his dream: a low-poly, PS2-style room full of objects that belong to the gift's recipient. You stand at the back of a small room whose back wall has dissolved into a starry void, with the door floating out there. Look around by tilting the phone (or dragging). Tap an object to pick it up, and the rooster pops in to shout something pseudo-intellectual about it. The Rubik's cube only appears on the desk once you have looked away from it (so you have to look around first). It is two twists from solved (tap a face to turn it: right face, then top face). Solving it makes a dream cloud rise with the code for the gift's lock. Putting the cube down unsolved resets it to two twists away.

![Preview](docs/preview.png)

## Publish on GitHub Pages

One-time setup in the repo on github.com: **Settings → Pages → Build and deployment → Source: "Deploy from a branch" → Branch: `claude/happy-hypatia-27als7`, folder `/ (root)` → Save.**
After a minute the site is live at **https://trnk27.github.io/eduardo-dreams/**, and every push to that branch updates it. Point the QR code at that URL.

## Run locally

Any static file server works (ES modules don't load over `file://`):

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

The phone's gyroscope only works over **HTTPS** (GitHub Pages is fine). Locally, use drag.

## What to change

Everything personal is in `js/config.js`:

- `code`: the three digits shown in the cloud when the cube is solved (must match the real lock)
- intro texts and the rooster's welcome line
- the rooster's lines for each object (`first` is said on the first pickup, then a random one from `lines`)
- `rooster3d`: the rooster models (GLB) and where the neck bends for nodding off
- `welcome`: the rooster's first lines in the room
- `hints`: the small hint lines at the bottom of the screen
- `cubeGlowAfter`: seconds without a tap before the Rubik's cube starts to glow
- `objectGlowAfter`: seconds without a tap before objects nobody has picked up yet glow faintly
- `photos`: up to 3 images for the picture frames on the right wall (placeholders until then)
- `renderHeight`: lower means chunkier pixels

## Structure

| File | What it does |
|---|---|
| `index.html`, `style.css` | intro screen, HUD, rooster speech bubble |
| `js/main.js` | renderer, gyro/drag look-around, tap to pick up, rooster talking |
| `js/room.js` | the room and all objects, built in code (no model files yet) |
| `js/effects.js` | the room dissolving into the void, fake light rays, starry void sky |
| `js/intro.js` | the opening: Eduardo nodding off, void forming, dream bubble (live view of the room), hyperspace flight |
| `js/rooster3d.js` | loads the rooster GLBs (or a stand-in), head-nod bend, eyes open/closed |
| `js/hudRooster.js` | the small 3D rooster tumbling weightlessly next to the speech bubble |
| `js/rubik.js` | the turnable Rubik's cube (27 pieces, tap a face to twist, solved check) |
| `js/codecloud.js` | the dream cloud with the code that appears when the cube is solved |
| `js/outside.js` | the night town seen through the window: houses, church, wax palms, mountains, floating lanterns |
| `js/util.js` | small shared helpers (pixel textures, glow sprites) |
| `vendor/three.module.min.js` | three.js r170, vendored so it needs no CDN |
| `assets/fonts/` | Press Start 2P + VT323 (OFL) |

## Status: placeholder vs. final

| Piece | Now | Could become |
|---|---|---|
| Rooster | the real low-poly Blender model (sitting + standing) | done |
| Room and objects | procedural low-poly shapes and tiny canvas textures (bed, desk, window, rug, fairy lights, clouds, posters...) | optional: low-poly `.glb` models and/or generated textures |
| Sound | none | optional: lo-fi dream loop, rooster squawk on pop-up |
| Photos in frames | pixel placeholders | 3 real photos via `photos` in config |
| Hosting + QR | Pages needs the one-time switch above | QR code to the Pages URL |

## The rooster models

`assets/rooster/source/` holds the Blender files. The web versions in `assets/rooster/` were exported with
`export_glb.py` (also there), which additionally makes `rooster-sitting-asleep.glb`: the same model with the
pupils squashed into closed-eye slits. To re-export after editing in Blender:

```sh
blender -b --python assets/rooster/source/export_glb.py -- assets/rooster/source/rooster_sitting.blend assets/rooster rooster-sitting
blender -b --python assets/rooster/source/export_glb.py -- assets/rooster/source/rooster.blend assets/rooster rooster-standing
```
