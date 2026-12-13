// Builds the dream room: low-poly geometry, tiny nearest-filtered canvas
// textures, Lambert materials and fog for a PS2-ish look. The back of the
// room dissolves into a starry void (see effects.js).
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { meltAll, lightShaft, lightCone, voidSky, MELT } from './effects.js';
import { canvasTex, rand, lambert, box, cyl, glow } from './util.js';
import { buildOutside } from './outside.js';
import { createRubik } from './rubik.js';

// ---------- textures ----------
const woodFloor = canvasTex(64, 64, (g, w, h) => {
  for (let y = 0; y < h; y += 8) {
    const base = 105 + rand() * 25;
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < 8; k++) {
        const n = base + Math.sin((x + y * 3) * 0.4 + k) * 6 + rand() * 10;
        g.fillStyle = `rgb(${n + 45 | 0},${n | 0},${n * 0.6 | 0})`;
        g.fillRect(x, y + k, 1, 1);
      }
    }
    g.fillStyle = '#4a2e18'; g.fillRect(0, y, w, 1);
    const off = (rand() * w) | 0; g.fillRect(off, y, 1, 8);
  }
}, [3, 4]);

// muted blue-teal wallpaper with small faded gold diamonds
const wallpaper = canvasTex(32, 32, (g, w, h) => {
  g.fillStyle = '#4a6672'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#527080';
  for (let i = 0; i < w; i += 8) g.fillRect(i, 0, 3, h);
  g.fillStyle = '#b79a5a';
  [[4, 6], [20, 22]].forEach(([x, y]) => { g.fillRect(x, y - 1, 1, 1); g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y + 1, 1, 1); });
}, [9, 5]);

const ceilingTex = canvasTex(16, 16, (g, w, h) => {
  g.fillStyle = '#56687a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#5e7184'; g.fillRect(rand() * w | 0, rand() * h | 0, 2, 2); }
}, [4, 5]);

// woven rug in earthy Colombian colours with zigzags
const rugTex = canvasTex(32, 48, (g, w, h) => {
  const cols = ['#b5523a', '#d9a441', '#2e4a6b', '#e8dcc4'];
  for (let y = 0; y < h; y++) { g.fillStyle = cols[Math.floor(y / 6) % 4]; g.fillRect(0, y, w, 1); }
  g.fillStyle = '#1e1a16';
  for (let band = 3; band < h; band += 12) for (let x = 0; x < w; x++) g.fillRect(x, band + Math.abs((x % 6) - 3) - 1, 1, 1);
  g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
});

// ---------- objects ----------
// A little old-master style portrait of a hen, painted pixel by pixel (40 x 48).
export function paintChickenPortrait(g, W, H) {
  const px = Array.from({ length: H }, () => new Array(W).fill(null));
  const mask = Array.from({ length: H }, () => new Array(W).fill(false));
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const dith = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
  const pick = (pal, t, x, y) => pal[Math.max(0, Math.min(pal.length - 1, Math.floor(t * pal.length + dith(x, y) - 0.5)))];
  const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  // background: dark teal, lighter behind the head, dithered
  const bg = ['#3f7270', '#33605f', '#284f50', '#1e3f42', '#152f33', '#0f2328'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px[y][x] = pick(bg, Math.min(1, Math.hypot(x - 19, (y - 18) * 0.9) / 30), x, y);
  // the hen: warm buff feathers lit from the upper left
  const feather = ['#f6dcaa', '#ebbf7e', '#d9a25c', '#b97d3e', '#8e5a2a'];
  const shade = (x, y, cx, cy, rx, ry) => 0.45 + ((x - cx) / rx) * 0.35 + ((y - cy) / ry) * 0.25;
  const paintBlob = (cx, cy, rx, ry) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ell(x, y, cx, cy, rx, ry)) {
      let c = pick(feather, shade(x, y, cx, cy, rx, ry), x, y);
      if (y > cy - ry * 0.3 && (x + ((y / 3) | 0) * 2) % 5 === 0 && y % 3 === 0) c = feather[Math.min(4, feather.indexOf(c) + 1)]; // feather scallops
      px[y][x] = c; mask[y][x] = true;
    }
  };
  paintBlob(19, 43, 18, 13);  // chest and shoulders
  paintBlob(20, 28, 9.5, 7.5); // neck
  paintBlob(21, 17, 8.5, 7.5); // head
  // a folded wing on the near side, a shade darker
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ell(x, y, 12, 41, 7, 9.5) && mask[y][x]) {
    px[y][x] = pick(feather.slice(1), shade(x, y, 12, 41, 7, 9.5) + 0.1, x, y);
    if (!ell(x, y, 12, 41, 6, 8.5)) px[y][x] = '#7a4a22';
    if ((y - 34) % 4 === 0 && x > 7 && x < 16) px[y][x] = '#9a6432';
  }
  // comb
  [[17.8, 9.6, 2.4], [21.2, 8.3, 2.7], [24.6, 9.4, 2.3]].forEach(([cx, cy, r]) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - cx, y - cy) <= r) {
      px[y][x] = x < cx - 0.5 && y < cy ? '#f0604c' : y > cy + 0.8 ? '#a8221d' : '#d8322b'; mask[y][x] = true;
    }
  });
  // red face patch, wattle and beak
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (ell(x, y, 25.3, 16.6, 3.2, 3.4)) px[y][x] = y > 17 ? '#c8443a' : '#e2604c';
    if (ell(x, y, 28, 22.6, 1.8, 2.8)) { px[y][x] = x < 28 ? '#e0483a' : '#a8221d'; mask[y][x] = true; }
    const inBeak = x >= 28 && x <= 34 && Math.abs(y - (17.4 + (x - 28) * 0.15)) <= 2.4 - (x - 28) * 0.4;
    if (inBeak) { px[y][x] = y < 17.4 + (x - 28) * 0.15 ? '#f5c242' : '#c98a1e'; mask[y][x] = true; }
  }
  // outline the figure
  const out = px.map((r) => r.slice());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mask[y][x]) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X < 0 || Y < 0 || X >= W || Y >= H || !mask[Y][X]; });
    if (edge && y < H - 1) out[y][x] = '#3a2414';
  }
  // the eye: black with a glint, and pretty lashes
  [[24, 15], [25, 15], [24, 16], [25, 16]].forEach(([x, y]) => { out[y][x] = '#1a120c'; });
  out[15][24] = '#ffffff';
  [[23, 14], [24, 13], [26, 13], [27, 14]].forEach(([x, y]) => { out[y][x] = '#2a1a12'; });
  // a string of pearls
  for (let x = 11; x <= 29; x += 2) {
    const y = Math.round(30 + ((x - 20) ** 2) / 26);
    if (mask[y] && mask[y][x]) { out[y][x] = '#f8f4ea'; if (out[y + 1]) out[y + 1][x] = '#a89e8c'; }
  }
  // a little pink blossom tucked behind the comb
  [[14, 10, '#ffd24a'], [13, 10], [15, 10], [14, 9], [14, 11], [13, 9, '#d8709a'], [15, 11, '#d8709a']].forEach(([x, y, c]) => { out[y][x] = c || '#f59ac0'; });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = out[y][x]; g.fillRect(x, y, 1, 1); }
}

// an AeroPress on a mug next to a slim silver hand grinder (one tappable object)
function coffeeSet() {
  const grp = new THREE.Group();
  // grinder: a slim silver hand grinder with a dark grip band, a crank and a wooden knob
  const grinder = new THREE.Group();
  const silver = lambert({ color: '#c4c8cf' }), steel = lambert({ color: '#8a8f98' }), grip = lambert({ color: '#4a4448' }), walnut = lambert({ color: '#8a5a32' });
  const body = cyl(0.035, 0.035, 0.2, 14, silver); body.position.y = 0.1; grinder.add(body);
  const band = cyl(0.0365, 0.0365, 0.085, 14, grip); band.position.y = 0.13; grinder.add(band);
  const ring = cyl(0.037, 0.037, 0.008, 14, steel); ring.position.y = 0.075; grinder.add(ring);
  const lid = cyl(0.033, 0.035, 0.015, 14, steel); lid.position.y = 0.2075; grinder.add(lid);
  const shaft = cyl(0.006, 0.006, 0.03, 6, silver); shaft.position.y = 0.23; grinder.add(shaft);
  const arm = box(0.12, 0.008, 0.012, silver); arm.position.set(0.058, 0.244, 0); arm.rotation.z = -0.12; grinder.add(arm);
  const drop = cyl(0.005, 0.005, 0.03, 6, silver); drop.position.set(0.115, 0.232, 0); grinder.add(drop);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), walnut); knob.scale.set(1, 1.15, 1); knob.position.set(0.115, 0.255, 0); grinder.add(knob);
  grinder.rotation.y = 0.5;
  grp.add(grinder);
  // AeroPress standing on a mug
  const press = new THREE.Group();
  const mug = cyl(0.045, 0.04, 0.09, 10, lambert({ color: '#e8dcc4' })); mug.position.y = 0.045; press.add(mug);
  const handleM = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 4, 8), lambert({ color: '#e8dcc4' }));
  handleM.position.set(0.05, 0.05, 0); press.add(handleM);
  const cap = cyl(0.042, 0.042, 0.012, 10, lambert({ color: '#2a2a2e' })); cap.position.y = 0.096; press.add(cap);
  const chamber = cyl(0.04, 0.04, 0.16, 10, lambert({ color: '#7a8088', emissive: '#1a1a20' })); chamber.position.y = 0.18; press.add(chamber);
  const coffee = cyl(0.038, 0.038, 0.05, 10, lambert({ color: '#3a2010' })); coffee.position.y = 0.13; press.add(coffee);
  const flange = cyl(0.062, 0.062, 0.01, 6, lambert({ color: '#6a7078' })); flange.position.y = 0.26; press.add(flange);
  const plunger = cyl(0.036, 0.036, 0.09, 10, lambert({ color: '#3a3a40' })); plunger.position.y = 0.3; press.add(plunger);
  const top = cyl(0.045, 0.045, 0.012, 10, lambert({ color: '#2a2a2e' })); top.position.y = 0.35; press.add(top);
  const logo = box(0.03, 0.04, 0.002, lambert({ color: '#c0392b' })); logo.position.set(0, 0.2, 0.041); press.add(logo);
  press.position.set(-0.21, 0, 0.04);
  grp.add(press);
  return grp;
}

function brainModel() {
  // an anatomical model of the human brain on a little stand
  const grp = new THREE.Group();
  const folds = canvasTex(32, 32, (g) => {
    g.fillStyle = '#e3a7a2'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#b06b72';
    for (let y = 1; y < 32; y += 4) for (let x = 0; x < 32; x++) g.fillRect(x, y + Math.round(Math.sin(x * 0.7 + y) * 1.4), 1, 1);
    for (let x = 3; x < 32; x += 7) for (let y = 0; y < 32; y++) if ((y + x) % 9 < 4) g.fillRect(x + Math.round(Math.sin(y * 0.8) * 1.2), y, 1, 1);
  });
  const brain = lambert({ map: folds });
  const inner = new THREE.Group();
  [-1, 1].forEach((side) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 9), brain);
    h.scale.set(0.8, 0.76, 1.12); h.position.set(side * 0.036, 0, 0); inner.add(h);
  });
  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 6), lambert({
    map: canvasTex(16, 16, (g) => { g.fillStyle = '#d49098'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#9a5a64'; for (let y = 0; y < 16; y += 2) g.fillRect(0, y, 16, 1); }),
  }));
  cere.scale.set(1.5, 0.72, 0.9); cere.position.set(0, -0.042, -0.06); inner.add(cere);
  const stem = cyl(0.016, 0.012, 0.07, 6, lambert({ color: '#d4a098' })); stem.position.set(0, -0.075, -0.028); stem.rotation.x = 0.3; inner.add(stem);
  const rod = cyl(0.006, 0.006, 0.05, 5, lambert({ color: '#a0a0a8' })); rod.position.set(0, -0.12, -0.03); inner.add(rod);
  const base = cyl(0.07, 0.078, 0.018, 12, lambert({ color: '#4a3020' })); base.position.set(0, -0.153, -0.01); inner.add(base);
  inner.position.y = 0.162;
  grp.add(inner);
  return grp;
}

// floating chess pieces, a board and dice for the void
export function boardGame() {
  const pieces = [];
  const prof = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const shapes = {
    pawn: prof([[0, 0], [0.05, 0], [0.05, 0.015], [0.035, 0.025], [0.018, 0.075], [0.03, 0.085], [0.017, 0.092], [0.03, 0.105], [0.032, 0.12], [0.022, 0.138], [0, 0.145]]),
    rook: prof([[0, 0], [0.055, 0], [0.055, 0.02], [0.04, 0.03], [0.033, 0.12], [0.05, 0.13], [0.05, 0.175], [0.035, 0.175], [0.035, 0.16], [0, 0.16]]),
    bishop: prof([[0, 0], [0.052, 0], [0.052, 0.018], [0.036, 0.03], [0.02, 0.12], [0.034, 0.13], [0.02, 0.14], [0.032, 0.17], [0.02, 0.205], [0.008, 0.215], [0, 0.22]]),
    queen: prof([[0, 0], [0.058, 0], [0.058, 0.02], [0.04, 0.035], [0.022, 0.15], [0.04, 0.16], [0.026, 0.17], [0.045, 0.22], [0.02, 0.23], [0.012, 0.245], [0, 0.25]]),
    king: prof([[0, 0], [0.06, 0], [0.06, 0.02], [0.042, 0.035], [0.024, 0.17], [0.042, 0.18], [0.028, 0.19], [0.04, 0.24], [0, 0.245]]),
  };
  const cream = lambert({ color: '#e8dcc4' }), ebony = lambert({ color: '#2a2420' });
  const make = (kind, mat) => {
    const grp = new THREE.Group();
    if (kind === 'knight') {
      const base = new THREE.Mesh(new THREE.LatheGeometry(shapes.pawn.slice(0, 5), 8), mat); grp.add(base);
      const neck = box(0.05, 0.11, 0.035, mat); neck.position.set(0, 0.12, 0); neck.rotation.z = 0.25; grp.add(neck);
      const head = box(0.07, 0.04, 0.035, mat); head.position.set(-0.03, 0.165, 0); head.rotation.z = -0.35; grp.add(head);
      const ear = box(0.015, 0.03, 0.02, mat); ear.position.set(0.012, 0.19, 0); grp.add(ear);
    } else {
      grp.add(new THREE.Mesh(new THREE.LatheGeometry(shapes[kind], 8), mat));
      if (kind === 'king') { const v = box(0.014, 0.06, 0.014, mat); v.position.y = 0.27; const h = box(0.04, 0.014, 0.014, mat); h.position.y = 0.275; grp.add(v, h); }
    }
    grp.scale.setScalar(2.2);
    return grp;
  };
  ['king', 'queen', 'knight', 'rook', 'bishop', 'pawn', 'pawn', 'knight', 'rook', 'pawn'].forEach((k, i) => pieces.push(make(k, i % 2 ? ebony : cream)));
  const boardTex = canvasTex(8, 8, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2a2420' : '#d8c8a8'; g.fillRect(x, y, 1, 1); } });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), [lambert({ color: '#5a3a20' }), lambert({ color: '#5a3a20' }), lambert({ map: boardTex }), lambert({ color: '#5a3a20' }), lambert({ color: '#5a3a20' }), lambert({ color: '#5a3a20' })]);
  pieces.push(board);
  const dieTex = (n) => canvasTex(9, 9, (g) => {
    g.fillStyle = '#f0ece0'; g.fillRect(0, 0, 9, 9); g.fillStyle = '#a8322b';
    const pips = { 1: [[4, 4]], 2: [[2, 2], [6, 6]], 3: [[2, 2], [4, 4], [6, 6]], 4: [[2, 2], [6, 2], [2, 6], [6, 6]], 5: [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]], 6: [[2, 2], [6, 2], [2, 4], [6, 4], [2, 6], [6, 6]] }[n];
    pips.forEach(([x, y]) => g.fillRect(x, y, 1, 1));
  });
  for (let d = 0; d < 2; d++) pieces.push(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), [1, 6, 2, 5, 3, 4].map((n) => lambert({ map: dieTex(n) }))));
  return pieces;
}

function guitar() {
  const grp = new THREE.Group();
  const top = lambert({ color: '#d9a35b' });
  const side = lambert({ color: '#7a4a24' });
  const dark = lambert({ color: '#4a2a14' });
  // flat details sit on the body; polygonOffset keeps them from flickering against it
  const decal = (geo, color, y, z, offset = -2) => {
    const m = new THREE.Mesh(geo, lambert({ color, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
    m.position.set(0, y, z); return m;
  };
  const lower = cyl(0.21, 0.21, 0.1, 14, [side, top, top]); lower.rotation.x = Math.PI / 2;
  const upper = cyl(0.16, 0.16, 0.1, 14, [side, top, top]); upper.rotation.x = Math.PI / 2; upper.position.y = 0.24;
  const rosette = decal(new THREE.RingGeometry(0.06, 0.078, 14), '#5a3418', 0.17, 0.0505, -1);
  const hole = decal(new THREE.CircleGeometry(0.06, 14), '#140c08', 0.17, 0.051, -3);
  const bridge = box(0.12, 0.025, 0.02, dark); bridge.position.set(0, -0.06, 0.06);
  const neck = box(0.055, 0.62, 0.03, dark); neck.position.set(0, 0.66, 0.045);
  const head = box(0.08, 0.16, 0.035, dark); head.position.set(0, 1.04, 0.035); head.rotation.x = -0.2;
  grp.add(lower, upper, rosette, hole, bridge, neck, head);
  // all six strings as one textured strip, smoothly filtered so they don't shimmer
  const c = document.createElement('canvas'); c.width = 32; c.height = 4;
  const g = c.getContext('2d');
  for (let i = 0; i < 6; i++) { g.fillStyle = i < 3 ? '#f4e6c4' : '#e8e8ee'; g.fillRect(3 + i * 5, 0, i < 3 ? 2 : 1, 4); }
  const strTex = new THREE.CanvasTexture(c);
  strTex.colorSpace = THREE.SRGBColorSpace;
  strTex.anisotropy = 4;
  const strings = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 1.03), new THREE.MeshLambertMaterial({
    map: strTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: '#444444',
  }));
  strings.position.set(0, 0.455, 0.072);
  strings.renderOrder = 2;
  grp.add(strings);
  for (let i = 0; i < 6; i++) { // tuning pegs
    const p = cyl(0.008, 0.008, 0.04, 5, lambert({ color: '#cfcfcf' }));
    p.rotation.z = Math.PI / 2; p.position.set(i < 3 ? -0.05 : 0.05, 0.99 + (i % 3) * 0.04, 0.035);
    grp.add(p);
  }
  return grp;
}

function sombreroVueltiao() {
  // concentric black/cream braids: a lathe whose v-coordinate runs along the profile
  const tex = canvasTex(4, 64, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const band = Math.floor(y / 3) % 2;
      g.fillStyle = band ? '#1a1410' : '#efe2c0';
      g.fillRect(0, y, w, 1);
      if (y % 6 === 1) { g.fillStyle = band ? '#efe2c0' : '#1a1410'; g.fillRect(y % 4, y, 1, 1); }
    }
  });
  const pts = [
    [0.0, 0.2], [0.09, 0.2], [0.115, 0.185], [0.125, 0.12], [0.135, 0.04],
    [0.15, 0.015], [0.3, 0.005], [0.42, 0.0], [0.43, -0.012], [0.41, -0.012], [0.15, 0.0], [0.13, 0.0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mat = lambert({ map: tex, side: THREE.DoubleSide });
  const hat = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mat);
  const grp = new THREE.Group(); grp.add(hat);
  return grp;
}

function magicSet() {
  const grp = new THREE.Group();
  const black = lambert({ color: '#18121f' });
  // top hat
  const hat = new THREE.Group();
  const crown = cyl(0.11, 0.105, 0.22, 12, black); crown.position.y = 0.11 + 0.01;
  const brim = cyl(0.17, 0.17, 0.012, 14, black); brim.position.y = 0.006;
  const band = cyl(0.107, 0.107, 0.04, 12, lambert({ color: '#b8322b' })); band.position.y = 0.04;
  hat.add(crown, brim, band);
  // bunny ears peeking out
  const white = lambert({ color: '#f3eee6' });
  [-0.03, 0.035].forEach((x, i) => {
    const ear = box(0.03, 0.12, 0.012, white);
    ear.position.set(x, 0.27, 0); ear.rotation.z = i ? -0.25 : 0.2;
    hat.add(ear);
  });
  hat.position.set(-0.12, 0, 0);
  hat.rotation.z = 0.0;
  // wand
  const wand = new THREE.Group();
  const stick = cyl(0.008, 0.008, 0.3, 6, black);
  const tip1 = cyl(0.009, 0.009, 0.04, 6, white); tip1.position.y = 0.13;
  const tip2 = tip1.clone(); tip2.position.y = -0.13;
  wand.add(stick, tip1, tip2);
  wand.rotation.z = Math.PI / 2; wand.rotation.y = 0.6; wand.position.set(0.1, 0.01, 0.12);
  // fanned cards
  const cardTex = (suit, red) => canvasTex(16, 24, (g) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 16, 24);
    g.fillStyle = red ? '#c0261d' : '#18121f';
    g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.fillText(suit, 8, 16);
    g.fillRect(1, 1, 3, 1); g.fillRect(12, 22, 3, 1);
  });
  const suits = [['A', true], ['♠', false], ['♥', true], ['♣', false], ['K', true]];
  suits.forEach(([s, red], i) => {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.1), lambert({ map: cardTex(s, red), side: THREE.DoubleSide }));
    card.rotation.x = -Math.PI / 2; card.rotation.z = -0.5 + i * 0.25;
    card.position.set(0.12 + i * 0.012, 0.003 + i * 0.001, -0.06);
    grp.add(card);
  });
  grp.add(hat, wand);
  return grp;
}

function sparkle() {
  const tex = canvasTex(8, 8, (g) => {
    g.fillStyle = '#fff6c8';
    g.fillRect(3, 0, 2, 8); g.fillRect(0, 3, 8, 2);
    g.fillStyle = '#ffffff'; g.fillRect(3, 3, 2, 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(0.06, 0.06, 1);
  return s;
}

// ---------- room ----------
// Small room: window wall ahead, the back (where the door was) melts into a void.
export function buildRoom(scene) {
  const VOID = '#141a36';
  scene.background = new THREE.Color(VOID);
  scene.fog = new THREE.FogExp2(VOID, 0.055); // clear up close, thick in the distance
  const animated = []; // functions called every frame with (time, dt)

  const W = 4, H = 2.8, FRONT = -2.2, BACK = 3.4;
  const WX = 0.2, WY = 1.7, WW = 1.4, WH = 1.1; // window opening
  const L = BACK - FRONT, MZ = (FRONT + BACK) / 2;
  const shell = new THREE.Group(); // everything in here dissolves towards the back
  scene.add(shell);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), lambert({ map: woodFloor }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = MZ; shell.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), lambert({ map: ceilingTex }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, MZ); shell.add(ceil);
  const wallMat = lambert({ map: wallpaper });
  const trim = lambert({ color: '#e8dcc4' });
  [[0, FRONT, 0, W], [-W / 2, MZ, Math.PI / 2, L], [W / 2, MZ, -Math.PI / 2, L]].forEach(([x, z, ry, len]) => {
    if (z !== FRONT) { // the front wall is built in pieces around the window below
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
      wall.position.set(x, H / 2, z); wall.rotation.y = ry; shell.add(wall);
    }
    const skirting = box(len, 0.1, 0.03, trim);
    skirting.position.set(x, 0.05, z); skirting.rotation.y = ry; skirting.translateZ(0.015); shell.add(skirting);
    const crown = box(len, 0.06, 0.04, trim);
    crown.position.set(x, H - 0.03, z); crown.rotation.y = ry; crown.translateZ(0.02); shell.add(crown);
  });

  // front wall with a real opening for the window; UVs follow world position so the wallpaper lines up
  [[-W / 2, WX - WW / 2, 0, H], [WX + WW / 2, W / 2, 0, H], [WX - WW / 2, WX + WW / 2, 0, WY - WH / 2], [WX - WW / 2, WX + WW / 2, WY + WH / 2, H]]
    .forEach(([x0, x1, y0, y1]) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
      geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L, p.getY(i) / H);
      const piece = new THREE.Mesh(geo, wallMat); piece.position.z = FRONT; shell.add(piece);
    });
  // the wall's thickness inside the opening
  [[WX, WY + WH / 2, WW, 0.02], [WX, WY - WH / 2, WW, 0.02], [WX - WW / 2, WY, 0.02, WH], [WX + WW / 2, WY, 0.02, WH]].forEach(([x, y, w, h]) => {
    const r = box(w, h, 0.2, trim); r.position.set(x, y, FRONT - 0.1); shell.add(r);
  });

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.1), lambert({ map: rugTex }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0.15, 0.006, -0.35); shell.add(rug);

  // ---------- the window, straight ahead ----------
  const win = new THREE.Group();
  // a faint bluish sheen of glass; the town outside is real geometry (outside.js)
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({
    color: '#0a1020', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  const frameMat = lambert({ color: '#e8dcc4' });
  [[0, 0.58, 1.52, 0.07], [0, -0.58, 1.52, 0.07], [-0.72, 0, 0.07, 1.23], [0.72, 0, 0.07, 1.23], [0, 0, 0.05, 1.1], [0, 0.1, 1.4, 0.04]]
    .forEach(([x, y, w, h]) => { const f = box(w, h, 0.06, frameMat); f.position.set(x, y, 0.03); win.add(f); });
  const sill = box(1.7, 0.05, 0.2, frameMat); sill.position.set(0, -0.63, 0.08); win.add(sill);
  win.position.set(WX, WY, FRONT + 0.01); shell.add(win);
  const rod = cyl(0.015, 0.015, 2.3, 6, lambert({ color: '#8a6a3a' }));
  rod.rotation.z = Math.PI / 2; rod.position.set(WX, 2.45, FRONT + 0.12); shell.add(rod);
  const curtainTex = canvasTex(16, 4, (g) => {
    for (let x = 0; x < 16; x++) { g.fillStyle = x % 4 < 2 ? '#b8893a' : '#9c722c'; g.fillRect(x, 0, 1, 4); }
  });
  [-0.95, 0.95].forEach((x) => {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.0), lambert({ map: curtainTex, side: THREE.DoubleSide }));
    c.position.set(WX + x, 1.43, FRONT + 0.1); shell.add(c);
  });
  // moonlight shafts through the two window panes
  const beamDir = new THREE.Vector3(0.1, -0.72, 1).normalize();
  [[-0.68, -0.03], [0.03, 0.68]].forEach(([x0, x1]) => {
    const z = FRONT + 0.03;
    const corners = [
      new THREE.Vector3(WX + x0, WY + 0.53, z), new THREE.Vector3(WX + x1, WY + 0.53, z),
      new THREE.Vector3(WX + x1, WY - 0.53, z), new THREE.Vector3(WX + x0, WY - 0.53, z),
    ];
    scene.add(lightShaft(corners, beamDir, 3.0, 1.25, '#9fc0ff', 0.38));
  });

  // ---------- desk under the window ----------
  const wood = lambert({ color: '#8a5a32' });
  const desk = new THREE.Group();
  const deskTopY = 0.78;
  const top = box(1.3, 0.05, 0.6, wood); top.position.y = deskTopY - 0.025; desk.add(top);
  [[-0.6, -0.25], [0.6, -0.25], [-0.6, 0.25], [0.6, 0.25]].forEach(([x, z]) => {
    const leg = box(0.05, deskTopY - 0.05, 0.05, wood); leg.position.set(x, (deskTopY - 0.05) / 2, z); desk.add(leg);
  });
  desk.position.set(WX, 0, FRONT + 0.35); shell.add(desk);

  const lamp = new THREE.Group();
  const lampMat = lambert({ color: '#2f5a4a' });
  const lb = cyl(0.08, 0.09, 0.02, 10, lampMat); lb.position.y = 0.01;
  const arm = cyl(0.012, 0.012, 0.4, 6, lampMat); arm.position.y = 0.21;
  const shade = cyl(0.04, 0.12, 0.12, 10, lampMat); shade.position.set(0.03, 0.42, 0.04); shade.rotation.x = 0.4;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff1b0' }));
  bulb.position.set(0.03, 0.37, 0.07);
  const bulbGlow = glow('#ffc870', 0.45, 0.7); bulbGlow.position.copy(bulb.position);
  lamp.add(lb, arm, shade, bulb, bulbGlow);
  lamp.position.set(-0.45, deskTopY, -0.08); desk.add(lamp);
  const cone = lightCone(0.1, 0.32, 0.38, '#ffc870', 0.4);
  cone.position.set(WX - 0.42, deskTopY + 0.38, FRONT + 0.35 - 0.03); scene.add(cone);
  const lampLight = new THREE.PointLight('#ffc870', 2.6, 3.5, 1.4);
  lampLight.position.set(-0.42, deskTopY + 0.32, -0.02); desk.add(lampLight);

  ['#8a3a2a', '#2e4a6b', '#c9a24a', '#4a6b4a'].forEach((c, i) => {
    const b = box(0.05, 0.22 + (i % 2) * 0.03, 0.16, lambert({ color: c }));
    b.position.set(0.56 - i * 0.055, deskTopY + 0.12, -0.16);
    desk.add(b);
  });
  const mug = new THREE.Group();
  const cup = cyl(0.045, 0.04, 0.1, 10, lambert({ color: '#e8dcc4' })); cup.position.y = 0.05;
  const coffee = cyl(0.04, 0.04, 0.005, 10, lambert({ color: '#3a2010' })); coffee.position.y = 0.095;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 4, 8), lambert({ color: '#e8dcc4' }));
  handle.position.set(0.05, 0.05, 0);
  const stripe = cyl(0.046, 0.046, 0.02, 10, lambert({ color: '#d9a441' })); stripe.position.y = 0.06;
  mug.add(cup, coffee, handle, stripe);
  mug.position.set(0.36, deskTopY, 0.12); desk.add(mug);
  const steam = [];
  for (let i = 0; i < 3; i++) { const p = glow('#ffffff', 0.07, 0.4); desk.add(p); steam.push(p); }
  animated.push((t) => steam.forEach((p, i) => {
    const k = (t * 0.4 + i / 3) % 1;
    p.position.set(0.36 + Math.sin(t * 2 + i) * 0.02, deskTopY + 0.12 + k * 0.3, 0.12);
    p.material.opacity = 0.4 * (1 - k);
  }));

  // ---------- bed along the left wall ----------
  const bed = new THREE.Group();
  const bedWood = lambert({ color: '#7a5034' });
  const frame = box(1.1, 0.3, 2.0, bedWood); frame.position.y = 0.15;
  const mattress = box(1.0, 0.16, 1.92, lambert({ color: '#e8e0d0' })); mattress.position.y = 0.38;
  const quiltTex = canvasTex(16, 16, (g) => {
    const cols = ['#b5523a', '#2e4a6b', '#d9a441', '#e8dcc4'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[(x + y * 3) % 4]; g.fillRect(x * 4, y * 4, 4, 4); }
    g.fillStyle = '#1e1a16'; for (let i = 0; i < 16; i += 4) { g.fillRect(i, 0, 1, 16); g.fillRect(0, i, 16, 1); }
  });
  quiltTex.wrapS = quiltTex.wrapT = THREE.RepeatWrapping; quiltTex.repeat.set(2, 3);
  const blanket = box(1.08, 0.07, 1.3, lambert({ map: quiltTex })); blanket.position.set(0, 0.48, 0.32);
  const pillow = box(0.7, 0.12, 0.32, lambert({ color: '#d8d0c0' })); pillow.position.set(0, 0.52, -0.7); pillow.rotation.x = -0.15;
  const headboard = box(1.15, 0.95, 0.08, bedWood); headboard.position.set(0, 0.48, -0.98);
  bed.add(frame, mattress, blanket, pillow, headboard);
  bed.position.set(-W / 2 + 0.58, 0, FRONT + 1.05); shell.add(bed);
  const bedTopY = 0.515;

  // nightstand with an amber lava lamp
  const stand = new THREE.Group();
  const body = box(0.36, 0.5, 0.36, bedWood); body.position.y = 0.25;
  const drawer = box(0.3, 0.13, 0.01, lambert({ color: '#6a4428' })); drawer.position.set(0, 0.32, 0.185);
  stand.add(body, drawer);
  const lava = new THREE.Group();
  const lavaBase = cyl(0.045, 0.07, 0.09, 8, lambert({ color: '#8a8a96' })); lavaBase.position.y = 0.045;
  const lavaGlass = cyl(0.03, 0.055, 0.24, 8, new THREE.MeshBasicMaterial({ color: '#ff8a3c' })); lavaGlass.position.y = 0.21;
  const lavaCap = cyl(0.018, 0.03, 0.05, 8, lambert({ color: '#8a8a96' })); lavaCap.position.y = 0.355;
  const blob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
  const lavaGlow = glow('#ff8a3c', 0.8, 0.5); lavaGlow.position.y = 0.22;
  lava.add(lavaBase, lavaGlass, lavaCap, blob, lavaGlow);
  lava.position.y = 0.5; stand.add(lava);
  stand.position.set(-0.66, 0, FRONT + 0.24); shell.add(stand);
  const lavaLight = new THREE.PointLight('#ff9a3c', 1.3, 2.5, 1.4);
  lavaLight.position.set(-0.66, 0.9, FRONT + 0.4); scene.add(lavaLight);
  animated.push((t) => { blob.position.y = 0.14 + (Math.sin(t * 0.8) * 0.5 + 0.5) * 0.13; });

  // a pretty pixel-art chicken portrait above the bed
  const portrait = canvasTex(40, 48, paintChickenPortrait);
  const pf = new THREE.Group();
  pf.add(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), lambert({ map: portrait })));
  const pframe = box(0.52, 0.6, 0.03, lambert({ color: '#b08a4a' })); pframe.position.z = -0.02; pf.add(pframe);
  const pinner = box(0.46, 0.54, 0.01, lambert({ color: '#6a4a20' })); pinner.position.z = -0.012; pf.add(pinner);
  pf.position.set(-W / 2 + 0.03, 1.55, FRONT + 1.0); pf.rotation.y = Math.PI / 2; shell.add(pf);

  // hanging star mobile above the bed
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.035 : 0.09, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starMat = lambert({ color: '#e8c060', emissive: '#6a5010', side: THREE.DoubleSide });
  const stringMat = new THREE.LineBasicMaterial({ color: '#c8c0b0' });
  const mobile = new THREE.Group();
  [[0, 0.45, 0], [-0.25, 0.7, 0.15], [0.24, 0.6, -0.2], [0.05, 0.8, 0.3]].forEach(([x, drop, z]) => {
    const st = new THREE.Mesh(new THREE.ShapeGeometry(starShape), starMat);
    st.position.set(x, -drop, z); mobile.add(st);
    mobile.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, -drop + 0.09, z)]), stringMat));
  });
  mobile.position.set(-W / 2 + 0.58, H, FRONT + 1.2); shell.add(mobile);
  animated.push((t) => { mobile.rotation.y = t * 0.25; mobile.children.forEach((c, i) => { if (c.isMesh) c.rotation.y = t * (0.6 + i * 0.1); }); });

  // ---------- left wall, nearer: dresser + travel poster ----------
  const dresser = new THREE.Group();
  const dBody = box(1.0, 0.85, 0.42, bedWood); dBody.position.y = 0.425; dresser.add(dBody);
  [0.2, 0.45, 0.7].forEach((y) => {
    const dr = box(0.9, 0.2, 0.01, lambert({ color: '#6a4428' })); dr.position.set(0, y, 0.215); dresser.add(dr);
    [-0.25, 0.25].forEach((x) => { const k = new THREE.Mesh(new THREE.SphereGeometry(0.016, 4, 3), lambert({ color: '#c9a24a' })); k.position.set(x, y, 0.225); dresser.add(k); });
  });
  const cactus = cyl(0.04, 0.045, 0.16, 6, lambert({ color: '#4f8a5f', flatShading: true })); cactus.position.set(-0.3, 0.98, 0);
  const cPot = cyl(0.06, 0.05, 0.08, 6, lambert({ color: '#b5523a' })); cPot.position.set(-0.3, 0.89, 0);
  const candle = cyl(0.03, 0.03, 0.1, 8, lambert({ color: '#e8dcc4' })); candle.position.set(0.3, 0.9, 0.05);
  const flame = glow('#ffbf5a', 0.18, 0.9); flame.position.set(0.3, 0.98, 0.05);
  dresser.add(cactus, cPot, candle, flame);
  animated.push((t) => { flame.material.opacity = 0.75 + Math.sin(t * 9) * 0.1 + Math.sin(t * 13) * 0.08; });
  dresser.position.set(-W / 2 + 0.22, 0, 0.45); dresser.rotation.y = Math.PI / 2; shell.add(dresser);

  const travelTex = canvasTex(24, 34, (g, w, h) => {
    for (let y = 0; y < h; y++) { g.fillStyle = y < 12 ? '#e8b878' : y < 20 ? '#f0cf98' : '#5f9a6f'; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#e8873a'; g.fillRect(15, 4, 5, 5);
    g.fillStyle = '#4f8064'; for (let x = 0; x < w; x++) { const hh = 6 + Math.round(Math.abs(Math.sin(x * 0.3)) * 7); g.fillRect(x, 26 - hh, 1, hh); }
    [[5, 9], [11, 6], [19, 11]].forEach(([x, tp]) => {
      g.fillStyle = '#b8a07a'; g.fillRect(x, tp, 1, 26 - tp);
      g.fillStyle = '#2f6a4a'; g.fillRect(x - 2, tp, 5, 1); g.fillRect(x - 1, tp - 1, 3, 1); g.fillRect(x - 3, tp + 1, 2, 1); g.fillRect(x + 2, tp + 1, 2, 1);
    });
    // a strip of valley meadow along the bottom
    g.fillStyle = '#4a7a58'; g.fillRect(0, 26, w, h - 26);
    g.fillStyle = '#6a9a6a'; for (let x = 0; x < w; x += 3) g.fillRect(x + (x % 2), 28 + (x % 4), 1, 1);
    g.fillStyle = '#d8c8a8'; for (let y = 26; y < h; y++) g.fillRect(9 + Math.round((y - 26) * 0.6), y, 2, 1); // a little path
  });
  const travel = new THREE.Group();
  travel.add(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.88), lambert({ map: travelTex })));
  const tFrame = box(0.68, 0.94, 0.02, lambert({ color: '#2a2420' })); tFrame.position.z = -0.015; travel.add(tFrame);
  travel.position.set(-W / 2 + 0.03, 1.6, 0.45); travel.rotation.y = Math.PI / 2; shell.add(travel);

  // ---------- right wall: plant, guitar corner, photos, poster, bookshelf ----------
  const plant = new THREE.Group();
  const pot = cyl(0.15, 0.11, 0.26, 8, lambert({ color: '#a8553a' })); pot.position.y = 0.13;
  plant.add(pot);
  const leaf = lambert({ color: '#4f8a5f', flatShading: true });
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5 + rand() * 0.3, 4), leaf);
    const a = (i / 7) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.05, 0.48, Math.sin(a) * 0.05);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    plant.add(l);
  }
  plant.position.set(W / 2 - 0.3, 0, FRONT + 0.3); shell.add(plant);

  // a pile of books on the floor next to the plant
  const pile = new THREE.Group();
  const pileCols = ['#8a3a2a', '#2e4a6b', '#c9a24a', '#4a6b4a', '#5a3a6a', '#e8dcc4', '#b5523a'];
  const pageMat = lambert({ color: '#efe6d0' });
  let py = 0;
  for (let i = 0; i < 8; i++) {
    const h = 0.035 + rand() * 0.03, w = 0.2 + rand() * 0.09, d = 0.15 + rand() * 0.05;
    const b = new THREE.Group();
    const cover = box(w, h, d, lambert({ color: pileCols[i % pileCols.length] }));
    const pages = box(w - 0.012, h - 0.01, d + 0.002, pageMat); pages.position.x = 0.007;
    b.add(cover, pages);
    b.position.set((rand() - 0.5) * 0.05, py + h / 2, (rand() - 0.5) * 0.05);
    b.rotation.y = (rand() - 0.5) * 0.6;
    pile.add(b); py += h;
  }
  const lean = box(0.04, 0.26, 0.18, lambert({ color: '#2e4a6b' })); lean.position.set(0.19, 0.125, 0.02); lean.rotation.z = 0.28; pile.add(lean);
  const lean2 = box(0.035, 0.22, 0.16, lambert({ color: '#c9a24a' })); lean2.position.set(0.23, 0.105, -0.02); lean2.rotation.z = 0.32; pile.add(lean2);
  const open = new THREE.Group(); // one lying open in front of the pile
  [-1, 1].forEach((sd) => { const pg = box(0.12, 0.012, 0.17, pageMat); pg.position.x = sd * 0.06; pg.rotation.z = -sd * 0.08; open.add(pg); });
  const spine = box(0.25, 0.006, 0.18, lambert({ color: '#8a3a2a' })); spine.position.y = -0.008; open.add(spine);
  open.position.set(-0.05, 0.01, 0.24); open.rotation.y = 0.3; pile.add(open);
  pile.position.set(1.22, 0, FRONT + 0.4); pile.rotation.y = -0.3; shell.add(pile);

  const amp = new THREE.Group();
  const ampBody = box(0.42, 0.4, 0.24, lambert({ color: '#2a2630' })); ampBody.position.y = 0.2;
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), lambert({
    map: canvasTex(8, 6, (g) => { g.fillStyle = '#5a5262'; g.fillRect(0, 0, 8, 6); g.fillStyle = '#3a3442'; for (let y = 0; y < 6; y += 2) g.fillRect(0, y, 8, 1); }),
  }));
  grille.position.set(0, 0.17, 0.121);
  const ampLed = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }));
  ampLed.position.set(0.16, 0.35, 0.121);
  amp.add(ampBody, grille, ampLed);
  amp.position.set(W / 2 - 0.25, 0, -0.45); amp.rotation.y = -Math.PI / 2 - 0.3; shell.add(amp);

  const photos = CONFIG.photos || [];
  const placeholders = [
    (g) => {
      g.fillStyle = '#e8b878'; g.fillRect(0, 0, 20, 16); g.fillStyle = '#e8873a'; g.fillRect(13, 3, 4, 4);
      g.fillStyle = '#4f8064'; for (let x = 0; x < 20; x++) { const h = 5 + Math.round(Math.abs(Math.sin(x * 0.4)) * 6); g.fillRect(x, 16 - h, 1, h); }
    },
    (g) => { // the rubik's cube, as pixel art
      g.fillStyle = '#2a2420'; g.fillRect(0, 0, 20, 16);
      const cs = ['#d8322b', '#f2d22e', '#2c63c9', '#2f9e4a', '#f07a22', '#e8e8e8'];
      for (let i = 0; i < 9; i++) { g.fillStyle = cs[(i * 5) % 6]; g.fillRect(5 + (i % 3) * 4, 2 + ((i / 3) | 0) * 4, 3, 3); }
    },
    (g) => {
      g.fillStyle = '#c8b890'; g.fillRect(0, 0, 20, 16); g.fillStyle = '#2e4a6b';
      g.fillRect(11, 3, 1, 9); g.fillRect(11, 3, 4, 1); g.fillRect(14, 3, 1, 3); g.fillRect(8, 11, 4, 2);
    },
  ];
  [[FRONT + 0.75, 1.75, 0.46, 0.36], [FRONT + 1.3, 1.55, 0.36, 0.3], [FRONT + 1.3, 1.95, 0.36, 0.3]].forEach(([z, y, w, h], i) => {
    const mat = lambert({ map: canvasTex(20, 16, placeholders[i]) });
    if (photos[i]) new THREE.TextureLoader().load(photos[i], (t) => { t.colorSpace = THREE.SRGBColorSpace; mat.map = t; mat.needsUpdate = true; });
    const grp = new THREE.Group();
    const fr = box(w + 0.05, h + 0.05, 0.03, lambert({ color: '#2a2420' })); fr.position.z = -0.02;
    grp.add(fr, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
    grp.position.set(W / 2 - 0.03, y, z); grp.rotation.y = -Math.PI / 2; shell.add(grp);
  });


  const showTex = canvasTex(24, 34, (g, w, h) => {
    g.fillStyle = '#2a1e3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9a441'; for (let i = 0; i < w; i += 3) { g.fillRect(i, 0, 1, 1); g.fillRect(i + 1, h - 1, 1, 1); }
    g.fillStyle = '#0e0a12'; g.fillRect(8, 10, 8, 9); g.fillRect(5, 19, 14, 2);
    g.fillStyle = '#a8322b'; g.fillRect(8, 17, 8, 2);
    g.fillStyle = '#e8dcc4'; g.fillRect(10, 7, 1, 3); g.fillRect(13, 6, 1, 4);
    g.fillStyle = '#d9a441'; [[3, 5], [20, 7], [4, 14], [19, 15], [12, 3]].forEach(([x, y]) => { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); });
    g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.fillText(CONFIG.labels.poster, w / 2, 28); g.fillRect(4, 30, 16, 1);
  });
  const show = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.82), lambert({ map: showTex }));
  show.position.set(W / 2 - 0.02, 1.6, 0.45); show.rotation.y = -Math.PI / 2; shell.add(show);

  const tbl = new THREE.Group();
  const tTop = cyl(0.32, 0.32, 0.04, 12, wood); tTop.position.y = 0.7;
  const tLeg = cyl(0.04, 0.05, 0.7, 6, wood); tLeg.position.y = 0.35;
  const cloth = cyl(0.33, 0.37, 0.2, 12, lambert({ color: '#5a2a3a' })); cloth.position.y = 0.61;
  tbl.add(tTop, tLeg, cloth);
  tbl.position.set(1.3, 0, 0.4); shell.add(tbl);

  const shelf = new THREE.Group();
  const shelfMat = lambert({ color: '#6a4428' });
  [-0.58, 0.58].forEach((x) => { const s = box(0.04, 1.6, 0.3, shelfMat); s.position.set(x, 0.8, 0); shelf.add(s); });
  [0.02, 0.55, 1.05, 1.58].forEach((y) => { const s = box(1.2, 0.04, 0.3, shelfMat); s.position.y = y; shelf.add(s); });
  const bookCols = ['#8a3a2a', '#2e4a6b', '#c9a24a', '#4a6b4a', '#5a3a6a', '#b5523a', '#e8dcc4'];
  [0.04, 0.57, 1.07].forEach((y) => {
    let x = -0.52;
    while (x < 0.45) {
      const bw = 0.04 + rand() * 0.04, bh = 0.26 + rand() * 0.14;
      const b = box(bw, bh, 0.22, lambert({ color: bookCols[(rand() * bookCols.length) | 0] }));
      b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0); b.rotation.z = rand() < 0.1 ? 0.2 : 0;
      shelf.add(b); x += bw + 0.005;
    }
  });
  shelf.position.set(W / 2 - 0.17, 0, 1.6); shelf.rotation.y = -Math.PI / 2; shell.add(shelf);

  // ---------- warm fairy lights along the walls ----------
  const fairy = [];
  const bulbGeo = new THREE.SphereGeometry(0.022, 5, 4);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd89a' });
  const runs = [
    [new THREE.Vector3(-W / 2 + 0.05, 0, FRONT + 0.05), new THREE.Vector3(W / 2 - 0.05, 0, FRONT + 0.05)],
    [new THREE.Vector3(-W / 2 + 0.05, 0, FRONT + 0.05), new THREE.Vector3(-W / 2 + 0.05, 0, 2.4)],
    [new THREE.Vector3(W / 2 - 0.05, 0, FRONT + 0.05), new THREE.Vector3(W / 2 - 0.05, 0, 2.4)],
  ];
  runs.forEach(([a, b]) => {
    const pts = [], n = 22;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = a.clone().lerp(b, u);
      p.y = H - 0.1 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.16;
      pts.push(p);
      if (i % 2 === 1) {
        const bl = new THREE.Mesh(bulbGeo, bulbMat); bl.position.copy(p).y -= 0.03; shell.add(bl);
        const gl = glow('#ffcf80', 0.2, 0.6); gl.position.copy(bl.position); scene.add(gl);
        gl.userData.fade = 1 - THREE.MathUtils.smoothstep(p.z, 0.9, 2.0); // fade out towards the void
        fairy.push(gl);
      }
    }
    shell.add(new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.004, 3),
      new THREE.MeshBasicMaterial({ color: '#3a3028' })));
  });
  animated.push((t) => fairy.forEach((g, i) => { g.material.opacity = (0.4 + 0.3 * Math.sin(t * 1.5 + i * 1.7)) * g.userData.fade; }));

  // everything built so far is part of the room shell and melts away at the back
  meltAll(shell);

  // ---------- outside the window ----------
  const outside = buildOutside(scene);
  animated.push((t) => outside.update(t));

  // ---------- low mist creeping in from the void ----------
  const mistTex = canvasTex(64, 64, (g, w) => {
    const img = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const v = 0.5 + 0.25 * Math.sin(x * 0.2 + Math.sin(y * 0.15) * 2) + 0.25 * Math.sin(y * 0.18 + Math.cos(x * 0.1) * 3);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.max(0, v - 0.35) * 255;
    }
    g.putImageData(img, 0, 0);
  }, [2, 2]);
  mistTex.magFilter = mistTex.minFilter = THREE.LinearFilter;
  const mists = [];
  [[0.05, 0.22, '#8fa6d8'], [0.16, 0.14, '#a8b8e8'], [0.3, 0.07, '#c0c8f0']].forEach(([y, op, col], i) => {
    const tex = mistTex.clone(); tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, 12), new THREE.MeshBasicMaterial({
      map: tex, color: col, transparent: true, opacity: op, depthWrite: false,
    }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, 2.5); m.renderOrder = 3;
    scene.add(m); mists.push([tex, i]);
  });
  animated.push((t) => mists.forEach(([tex, i]) => { tex.offset.set(t * 0.006 * (i + 1), -t * 0.01 * (1 + i * 0.5)); }));

  // ---------- the void behind you ----------
  scene.add(voidSky());

  // the door, no longer in any wall, floating just behind you and slightly ajar
  const doorGrp = new THREE.Group();
  const doorFrameMat = lambert({ color: '#e8dcc4' });
  [[-0.5, 1.05, 0.08, 2.15], [0.5, 1.05, 0.08, 2.15], [0, 2.1, 1.08, 0.08]].forEach(([x, y, w, h]) => {
    const f = box(w, h, 0.1, doorFrameMat); f.position.set(x, y, 0); doorGrp.add(f);
  });
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.05), new THREE.MeshBasicMaterial({ color: '#ffe2a8', fog: false }));
  doorway.position.set(0, 1.03, -0.02); doorGrp.add(doorway);
  const hinge = new THREE.Group(); hinge.position.set(0.46, 0, 0);
  const doorPanel = box(0.9, 2.02, 0.045, lambert({ color: '#5a6b78' })); doorPanel.position.set(-0.45, 1.02, 0);
  [0.55, 1.45].forEach((y) => { const p = box(0.6, 0.6, 0.01, lambert({ color: '#4e5e6a' })); p.position.set(-0.45, y, -0.028); hinge.add(p); });
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), lambert({ color: '#c9a24a' })); knob.position.set(-0.8, 1.0, -0.05);
  hinge.add(doorPanel, knob); hinge.rotation.y = -1.1;
  doorGrp.add(hinge);
  const doorGlow = glow('#ffd08a', 2.8, 0.35); doorGlow.position.set(0, 1.0, 0.1); doorGrp.add(doorGlow);
  doorGrp.position.set(0.35, 0.05, 3.7); doorGrp.rotation.set(0, Math.PI - 0.25, 0.04);
  scene.add(doorGrp);
  const doorLight = new THREE.PointLight('#ffd08a', 1.4, 3.2, 1.3); doorLight.position.set(0.35, 1.2, 3.3); scene.add(doorLight);
  // warm light spilling from the doorway towards you
  const dz = 3.65;
  scene.add(lightShaft([
    new THREE.Vector3(-0.1, 2.05, dz), new THREE.Vector3(0.8, 2.05, dz),
    new THREE.Vector3(0.8, 0.1, dz), new THREE.Vector3(-0.1, 0.1, dz),
  ], new THREE.Vector3(-0.05, -0.2, -1).normalize(), 2.6, 1.4, '#ffcf80', 0.2));
  animated.push((t) => { doorGrp.position.y = 0.15 + Math.sin(t * 0.6) * 0.04; doorGrp.rotation.z = 0.04 + Math.sin(t * 0.4) * 0.015; });

  // pieces of the room drifting away into the void
  const debrisMats = [lambert({ map: woodFloor }), lambert({ map: wallpaper, side: THREE.DoubleSide }), lambert({ color: '#8a3a2a' }), lambert({ color: '#2e4a6b' }), lambert({ color: '#c9a24a' })];
  const debris = [];
  for (let i = 0; i < 16; i++) {
    const kind = i % 4;
    let m;
    if (kind === 0) m = box(0.5 + rand() * 0.4, 0.03, 0.12, debrisMats[0]); // floorboard
    else if (kind === 1) m = new THREE.Mesh(new THREE.PlaneGeometry(0.3 + rand() * 0.4, 0.3 + rand() * 0.4), debrisMats[1]); // wallpaper scrap
    else m = box(0.05, 0.22, 0.16, debrisMats[2 + (i % 3)]); // book
    m.position.set((rand() - 0.5) * 6, 0.2 + rand() * 2.8, 3.2 + rand() * 6);
    m.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    m.userData.spin = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.6);
    m.userData.base = m.position.clone();
    m.userData.phase = rand() * 6;
    scene.add(m); debris.push(m);
  }
  // the pieces of a board game drifting through the void
  boardGame().forEach((m, i) => {
    m.position.set(-2.4 + (i % 6) * 0.95 + rand() * 0.3, 0.3 + rand() * 2.4, 2.9 + rand() * 4.2);
    m.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    m.userData.spin = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5);
    m.userData.base = m.position.clone();
    m.userData.phase = rand() * 6;
    scene.add(m); debris.push(m);
  });

  // a melting clock among them
  const clockTex = canvasTex(24, 24, (g) => {
    g.fillStyle = '#f0e6cc'; g.fillRect(0, 0, 24, 24);
    g.fillStyle = '#2e4a6b';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(12 + Math.round(Math.cos(a) * 9), 12 + Math.round(Math.sin(a) * 9), 1, 1); }
  });
  const clock = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), lambert({ map: clockTex, side: THREE.DoubleSide }));
  const cp = face.geometry.attributes.position;
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); if (y < 0) cp.setY(i, y * (1.9 - Math.abs(cp.getX(i)) * 2.2)); }
  const rim = new THREE.Mesh(face.geometry.clone(), lambert({ color: '#c9a24a', side: THREE.DoubleSide })); rim.scale.set(1.1, 1.08, 1); rim.position.z = -0.01;
  const hand1 = box(0.015, 0.17, 0.01, lambert({ color: '#2e4a6b' })); hand1.geometry.translate(0, 0.085, 0); hand1.position.z = 0.01;
  const hand2 = box(0.02, 0.12, 0.01, lambert({ color: '#a8322b' })); hand2.geometry.translate(0, 0.06, 0); hand2.position.z = 0.012;
  clock.add(rim, face, hand1, hand2);
  clock.position.set(-1.3, 1.9, 3.4); clock.rotation.y = Math.PI + 0.4;
  scene.add(clock);
  animated.push((t) => {
    hand1.rotation.z = -t * 0.9; hand2.rotation.z = t * 0.12;
    clock.position.y = 1.9 + Math.sin(t * 0.5) * 0.08; clock.rotation.z = Math.sin(t * 0.3) * 0.2;
    debris.forEach((m) => {
      m.rotation.x += m.userData.spin.x * 0.01; m.rotation.y += m.userData.spin.y * 0.01; m.rotation.z += m.userData.spin.z * 0.01;
      m.position.y = m.userData.base.y + Math.sin(t * 0.4 + m.userData.phase) * 0.15;
      m.position.z = m.userData.base.z + Math.sin(t * 0.1 + m.userData.phase) * 0.4;
    });
  });

  // ---------- interactables ----------
  const items = [];
  const addItem = (key, obj, sparkleOffset = 0.35) => {
    obj.userData.key = key;
    obj.updateMatrixWorld(true);
    const sp = sparkle();
    sp.position.copy(obj.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0, sparkleOffset, 0));
    scene.add(sp);
    items.push({
      key, obj, sparkle: sp,
      home: obj.position.clone(), homeQuat: obj.quaternion.clone(),
      t: 0, held: false, spin: 0, timesPicked: 0,
    });
    return obj;
  };

  const deskWorld = (x, z) => new THREE.Vector3(desk.position.x + x, deskTopY, desk.position.z + z);

  // the Rubik's cube: two twists away from solved (see rubik.js)
  const rubik = createRubik(0.16);
  rubik.obj.position.copy(deskWorld(0.05, 0.05)).add(new THREE.Vector3(0, 0.08, 0));
  rubik.obj.rotation.y = 0.35;
  scene.add(rubik.obj);
  addItem('rubik', rubik.obj, 0.24);

  // an AeroPress and a coffee grinder on the floor, to the left of the dresser
  const coffeeKit = coffeeSet();
  // floating in the void behind you, a little to the left: easy to see once you turn around
  coffeeKit.position.set(-0.85, 0.95, 2.55);
  coffeeKit.rotation.set(0.25, Math.PI - 0.5, 0.15);
  coffeeKit.scale.setScalar(1.5);
  coffeeKit.userData.float = { bob: 0.07, sway: 0.18, speed: 0.5 }; // drifts gently while nobody holds it
  scene.add(coffeeKit);
  addItem('coffee', coffeeKit, 0.72);

  // the brain model on the dresser
  const brain = brainModel();
  brain.position.set(-W / 2 + 0.22, 0.85, 0.45);
  brain.rotation.y = Math.PI / 2 + 0.4;
  brain.scale.setScalar(1.6);
  scene.add(brain);
  addItem('brain', brain, 0.42);

  const g = guitar();
  g.position.set(W / 2 - 0.22, 0.22, FRONT + 1.05);
  g.rotation.set(0, -Math.PI / 2, 0.22);
  scene.add(g);
  addItem('guitar', g, 1.05);

  const hat = sombreroVueltiao();
  hat.position.set(bed.position.x + 0.05, bedTopY + 0.012, bed.position.z + 0.55);
  hat.rotation.set(0.05, 0.4, 0.04);
  scene.add(hat);
  addItem('hat', hat, 0.4);

  const magic = magicSet();
  magic.position.set(1.3, 0.72, 0.4);
  magic.rotation.y = -Math.PI / 2 + 0.3;
  scene.add(magic);
  addItem('magic', magic, 0.5);

  // ---------- lighting: cosy lamps against a cool blue night ----------
  scene.add(new THREE.HemisphereLight('#b8c8ff', '#5a3e28', 1.15));
  scene.add(new THREE.AmbientLight('#7080a8', 0.45));
  const windowLight = new THREE.DirectionalLight('#a8c4ff', 0.9);
  windowLight.position.set(0.3, 2.5, -5); scene.add(windowLight);
  [[-1, -0.7], [1, 0.3]].forEach(([x, z]) => {
    const l = new THREE.PointLight('#ffd08a', 1.0, 4, 1.3); l.position.set(x, 2.4, z); scene.add(l);
  });

  // ---------- dream dust, slowly drifting out into the void ----------
  const N = 220;
  const pos = new Float32Array(N * 3);
  const spawn = (i, anywhere) => {
    let x, y, z;
    do {
      x = (rand() - 0.5) * W; y = rand() * H;
      z = anywhere ? FRONT + rand() * 8 : FRONT + rand() * 3;
    } while (Math.hypot(x, y - 1.45, z - 1.1) < 0.9); // keep clear of the viewer's face
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  };
  for (let i = 0; i < N; i++) spawn(i, true);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#ffe8c0', size: 0.014, transparent: true, opacity: 0.7, depthWrite: false,
  }));
  scene.add(dust);
  const speeds = Float32Array.from({ length: N }, () => 0.05 + rand() * 0.12);
  animated.push((t, dt) => {
    for (let i = 0; i < N; i++) {
      pos[i * 3 + 2] += speeds[i] * dt;
      pos[i * 3 + 1] += Math.sin(t * 0.7 + i) * 0.002;
      if (pos[i * 3 + 2] > 6) spawn(i, false);
    }
    dustGeo.attributes.position.needsUpdate = true;
    MELT.time.value = t;
  });

  let last = 0;
  return {
    items,
    rubik,
    cloudRest: new THREE.Vector3(WX, 1.95, -1.05), // where the code cloud settles, above the desk
    update: (t) => { const dt = Math.min(0.05, t - last); last = t; animated.forEach((f) => f(t, dt)); },
  };
}
