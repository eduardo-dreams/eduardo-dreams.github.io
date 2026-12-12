# A rooster's dream

A small gift website you reach by scanning a QR code. A pixel rooster is asleep and dreaming. You enter his dream: a low-poly, PS2-style room full of objects that belong to the gift's recipient. You stand at the back of a small room whose back wall has dissolved into a starry void, with the door floating out there. Look around by tilting the phone (or dragging). Tap an object to pick it up, and the rooster pops in to shout something pseudo-intellectual about it. The Rubik's cube is two twists from solved (tap a face to turn it: right face, then top face). Solving it makes a dream cloud rise with the code for the gift's lock. Putting the cube down unsolved resets it to two twists away.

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
- `roosterImages`: drop in real pixel art when it exists
- `photos`: up to 3 images for the picture frames on the right wall (placeholders until then)
- `renderHeight`: lower means chunkier pixels

## Structure

| File | What it does |
|---|---|
| `index.html`, `style.css` | intro screen, HUD, rooster speech bubble |
| `js/main.js` | renderer, gyro/drag look-around, tap to pick up, rooster talking |
| `js/room.js` | the room and all objects, built in code (no model files yet) |
| `js/effects.js` | the room dissolving into the void, fake light rays, starry void sky |
| `js/rubik.js` | the turnable Rubik's cube (27 pieces, tap a face to twist, solved check) |
| `js/codecloud.js` | the dream cloud with the code that appears when the cube is solved |
| `js/outside.js` | the night town seen through the window: houses, church, wax palms, mountains, floating lanterns |
| `js/util.js` | small shared helpers (pixel textures, glow sprites) |
| `js/rooster.js` | placeholder pixel rooster drawn from a character map |
| `vendor/three.module.min.js` | three.js r170, vendored so it needs no CDN |
| `assets/fonts/` | Press Start 2P + VT323 (OFL) |

## Status: placeholder vs. final

| Piece | Now | Could become |
|---|---|---|
| Rooster (sleeping / awake) | hand-made 26×23 pixel sprite | generated pixel art, 2 PNGs (transparent background) |
| Room and objects | procedural low-poly shapes and tiny canvas textures (bed, desk, window, rug, fairy lights, clouds, posters...) | optional: low-poly `.glb` models and/or generated textures |
| Sound | none | optional: lo-fi dream loop, rooster squawk on pop-up |
| Photos in frames | pixel placeholders | 3 real photos via `photos` in config |
| Hosting + QR | Pages needs the one-time switch above | QR code to the Pages URL |
