// Builds the dream room: low-poly geometry, tiny nearest-filtered canvas
// textures, vertex-lit (Lambert) materials and fog for a PS2-ish look.
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { drawRooster } from './rooster.js';

// ---------- helpers ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// deterministic pseudo random so the room looks the same every visit
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const lambert = (opts) => new THREE.MeshLambertMaterial(opts);
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const cyl = (rt, rb, h, seg, mat) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);

// ---------- textures ----------
const woodFloor = canvasTex(64, 64, (g, w, h) => {
  for (let y = 0; y < h; y += 8) {
    const base = 140 + rand() * 30;
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < 8; k++) {
        const n = base + Math.sin((x + y * 3) * 0.4 + k) * 6 + rand() * 10;
        g.fillStyle = `rgb(${Math.min(255, n + 50) | 0},${n | 0},${n * 0.62 | 0})`;
        g.fillRect(x, y + k, 1, 1);
      }
    }
    g.fillStyle = '#8a5a34'; g.fillRect(0, y, w, 1);
    const off = (rand() * w) | 0; g.fillRect(off, y, 1, 8);
  }
}, [4, 4]);

// pastel lavender wallpaper with little stars
const wallpaper = canvasTex(32, 32, (g, w, h) => {
  g.fillStyle = '#c4b2f0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#cfbff5';
  for (let i = 0; i < w; i += 8) g.fillRect(i, 0, 3, h);
  g.fillStyle = '#fff6d6';
  [[4, 4], [20, 18]].forEach(([x, y]) => {
    g.fillRect(x, y - 1, 1, 3); g.fillRect(x - 1, y, 3, 1);
  });
  g.fillStyle = '#f6c8e4'; g.fillRect(12, 10, 1, 1); g.fillRect(28, 26, 1, 1);
}, [10, 5]);

// a pale painted sky on the ceiling
const ceilingTex = canvasTex(32, 32, (g, w, h) => {
  g.fillStyle = '#d9e4ff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f4f7ff';
  [[3, 5, 9], [18, 14, 11], [6, 24, 7]].forEach(([x, y, l]) => { g.fillRect(x, y, l, 2); g.fillRect(x + 2, y - 1, l - 4, 1); });
  g.fillStyle = '#ffe9a8'; g.fillRect(26, 4, 1, 1); g.fillRect(12, 18, 1, 1);
}, [3, 3]);

// round rug: concentric rings drawn into a square texture
const roundRugTex = canvasTex(64, 64, (g, w) => {
  const cols = ['#f6c8e4', '#f2b632', '#fff3d6', '#8fd3e8', '#e88aa8', '#fff3d6', '#c4b2f0'];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - w / 2 + 0.5, y - w / 2 + 0.5);
    g.fillStyle = cols[Math.floor(r / 4.6) % cols.length];
    g.fillRect(x, y, 1, 1);
  }
});

// soft glow used for lights (additive sprites = cheap fake bloom)
const glowTex = canvasTex(32, 32, (g, w) => {
  const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, w, w);
});
glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter;
function glow(color, size, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.set(size, size, 1);
  return s;
}

// ---------- objects ----------
function rubikCube() {
  const colors = ['#e8e8e8', '#f2d22e', '#d8322b', '#f07a22', '#2c63c9', '#2f9e4a'];
  const mats = [];
  for (let f = 0; f < 6; f++) {
    mats.push(lambert({
      map: canvasTex(24, 24, (g) => {
        g.fillStyle = '#111'; g.fillRect(0, 0, 24, 24);
        for (let i = 0; i < 9; i++) {
          // mostly the face's colour, a little scrambled
          const c = rand() < 0.55 ? colors[f] : colors[(rand() * 6) | 0];
          g.fillStyle = c; g.fillRect(1 + (i % 3) * 8, 1 + ((i / 3) | 0) * 8, 6, 6);
        }
      }),
    }));
  }
  const s = 0.16;
  const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mats);
  m.position.y = s / 2;
  const grp = new THREE.Group(); grp.add(m);
  grp.rotation.y = 0.35;
  return grp;
}

function codeNote() {
  const tex = canvasTex(48, 48, (g, w, h) => {
    g.fillStyle = '#fff3c4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9b77a'; for (let y = 10; y < h; y += 8) g.fillRect(2, y, w - 4, 1);
    g.fillStyle = '#c0261d';
    g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(CONFIG.code.join(' '), w / 2, h / 2 + 1);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13),
    lambert({ map: tex, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function guitar() {
  const grp = new THREE.Group();
  const top = lambert({ color: '#d9a35b' });
  const dark = lambert({ color: '#4a2a14' });
  const black = lambert({ color: '#140c08' });
  const lower = cyl(0.21, 0.21, 0.1, 12, top); lower.rotation.x = Math.PI / 2;
  const upper = cyl(0.16, 0.16, 0.1, 12, top); upper.rotation.x = Math.PI / 2; upper.position.y = 0.24;
  const hole = cyl(0.06, 0.06, 0.102, 10, black); hole.rotation.x = Math.PI / 2; hole.position.y = 0.17;
  const bridge = box(0.12, 0.025, 0.11, dark); bridge.position.y = -0.06;
  const neck = box(0.055, 0.62, 0.04, dark); neck.position.set(0, 0.66, 0.02);
  const head = box(0.08, 0.16, 0.035, dark); head.position.set(0, 1.04, 0.0); head.rotation.x = -0.2;
  grp.add(lower, upper, hole, bridge, neck, head);
  const strMat = lambert({ color: '#eeeeee', emissive: '#555555' });
  for (let i = 0; i < 6; i++) {
    const s = box(0.003, 1.0, 0.003, strMat); s.position.set(-0.02 + i * 0.008, 0.44, 0.055);
    grp.add(s);
  }
  for (let i = 0; i < 6; i++) { // tuning pegs
    const p = cyl(0.008, 0.008, 0.04, 5, lambert({ color: '#cfcfcf' }));
    p.rotation.z = Math.PI / 2; p.position.set(i < 3 ? -0.05 : 0.05, 0.99 + (i % 3) * 0.04, 0.0);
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
export function buildRoom(scene) {
  const HAZE = '#f3d2ee';
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 5, 13);
  const animated = []; // functions called every frame with (time)

  const W = 6, D = 6, H = 3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert({ map: woodFloor }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert({ map: ceilingTex, emissive: '#3a3a55' }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  const wallMat = lambert({ map: wallpaper });
  const trim = lambert({ color: '#fff3e0' });
  [[0, -D / 2, 0], [0, D / 2, Math.PI], [-W / 2, 0, Math.PI / 2], [W / 2, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
    wall.position.set(x, H / 2, z); wall.rotation.y = ry; scene.add(wall);
    const skirting = box(W, 0.1, 0.03, trim);
    skirting.position.set(x, 0.05, z); skirting.rotation.y = ry; skirting.translateZ(0.015); scene.add(skirting);
    const crown = box(W, 0.06, 0.04, trim);
    crown.position.set(x, H - 0.03, z); crown.rotation.y = ry; crown.translateZ(0.02); scene.add(crown);
  });

  // big round rug in the middle of the room
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.35, 20), lambert({ map: roundRugTex }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, -0.2); scene.add(rug);

  // ---------- the window, straight ahead ----------
  const skyTex = canvasTex(48, 36, (g, w, h) => {
    const stops = ['#7d6fd8', '#a58be6', '#d99ad8', '#f6a8c8', '#ffc9b0', '#ffe2b8'];
    for (let y = 0; y < h; y++) {
      g.fillStyle = stops[Math.min(stops.length - 1, Math.floor((y / h) * stops.length))];
      g.fillRect(0, y, w, 1);
    }
    // crescent moon
    g.fillStyle = '#fff8d8';
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      if (x * x + y * y <= 30 && (x - 3) * (x - 3) + (y + 2) * (y + 2) > 22) g.fillRect(34 + x, 9 + y, 1, 1);
    }
    g.fillStyle = '#ffffff';
    [[5, 3], [12, 7], [20, 2], [26, 11], [8, 14], [44, 4], [41, 17], [17, 15]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
    // pixel clouds
    g.fillStyle = '#fff3f8';
    [[4, 26, 12], [22, 22, 10], [34, 28, 13], [14, 31, 16]].forEach(([x, y, l]) => {
      g.fillRect(x, y, l, 3); g.fillRect(x + 2, y - 2, l - 5, 2); g.fillRect(x + 4, y - 3, 3, 1);
    });
    // distant hills
    g.fillStyle = '#b98ad6';
    for (let x = 0; x < w; x++) { const hh = 3 + Math.round(Math.sin(x * 0.25) * 1.5 + Math.sin(x * 0.11) * 2); g.fillRect(x, h - hh, 1, hh); }
  });
  const win = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
  win.add(sky);
  const frameMat = lambert({ color: '#fff3e0' });
  [[0, 0.63, 1.72, 0.07], [0, -0.63, 1.72, 0.07], [-0.82, 0, 0.07, 1.33], [0.82, 0, 0.07, 1.33], [0, 0, 0.05, 1.2], [0, 0.1, 1.6, 0.05]]
    .forEach(([x, y, w, h]) => { const f = box(w, h, 0.06, frameMat); f.position.set(x, y, 0.03); win.add(f); });
  const sill = box(1.9, 0.05, 0.2, frameMat); sill.position.set(0, -0.68, 0.08); win.add(sill);
  const winGlow = glow('#ffd6ec', 2.6, 0.35); winGlow.position.set(0, 0, 0.3); win.add(winGlow);
  win.position.set(0, 1.85, -D / 2 + 0.01); scene.add(win);
  // curtains + rod
  const rod = cyl(0.015, 0.015, 2.8, 6, lambert({ color: '#d8b46a' }));
  rod.rotation.z = Math.PI / 2; rod.position.set(0, 2.62, -D / 2 + 0.12); scene.add(rod);
  const curtainTex = canvasTex(16, 4, (g) => {
    for (let x = 0; x < 16; x++) { g.fillStyle = x % 4 < 2 ? '#f9c6de' : '#f0a9cb'; g.fillRect(x, 0, 1, 4); }
  });
  [-1.15, 1.15].forEach((x) => {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.2), lambert({ map: curtainTex, side: THREE.DoubleSide }));
    c.position.set(x, 1.52, -D / 2 + 0.1); scene.add(c);
  });

  // ---------- desk under the window ----------
  const wood = lambert({ color: '#b9804a' });
  const desk = new THREE.Group();
  const deskTopY = 0.78;
  const top = box(1.6, 0.05, 0.7, wood); top.position.y = deskTopY - 0.025; desk.add(top);
  [[-0.74, -0.3], [0.74, -0.3], [-0.74, 0.3], [0.74, 0.3]].forEach(([x, z]) => {
    const leg = box(0.06, deskTopY - 0.05, 0.06, wood); leg.position.set(x, (deskTopY - 0.05) / 2, z); desk.add(leg);
  });
  desk.position.set(0, 0, -D / 2 + 0.4); scene.add(desk);

  const lamp = new THREE.Group();
  const lampMat = lambert({ color: '#5fb39a' });
  const lb = cyl(0.08, 0.09, 0.02, 10, lampMat); lb.position.y = 0.01;
  const arm = cyl(0.012, 0.012, 0.4, 6, lampMat); arm.position.y = 0.21;
  const shade = cyl(0.04, 0.12, 0.12, 10, lampMat); shade.position.set(0.03, 0.42, 0.04); shade.rotation.x = 0.4;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff1b0' }));
  bulb.position.set(0.03, 0.37, 0.07);
  const bulbGlow = glow('#ffd27a', 0.5, 0.7); bulbGlow.position.copy(bulb.position);
  lamp.add(lb, arm, shade, bulb, bulbGlow);
  lamp.position.set(-0.55, deskTopY, -0.1); desk.add(lamp);
  const lampLight = new THREE.PointLight('#ffcc77', 2.5, 4, 1.4);
  lampLight.position.set(-0.52, deskTopY + 0.35, -0.03); desk.add(lampLight);

  ['#e86a6a', '#6a9ae8', '#f2c14e', '#8fd3a8'].forEach((c, i) => {
    const b = box(0.05, 0.22 + (i % 2) * 0.03, 0.17, lambert({ color: c }));
    b.position.set(0.7 - i * 0.055, deskTopY + 0.12, -0.18);
    desk.add(b);
  });
  // coffee mug with a little steam
  const mug = new THREE.Group();
  const cup = cyl(0.045, 0.04, 0.1, 10, lambert({ color: '#fff3e0' })); cup.position.y = 0.05;
  const coffee = cyl(0.04, 0.04, 0.005, 10, lambert({ color: '#4a2a14' })); coffee.position.y = 0.095;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 4, 8), lambert({ color: '#fff3e0' }));
  handle.position.set(0.05, 0.05, 0);
  const stripe = cyl(0.046, 0.046, 0.02, 10, lambert({ color: '#f2c14e' })); stripe.position.y = 0.06;
  mug.add(cup, coffee, handle, stripe);
  mug.position.set(0.45, deskTopY, 0.12); desk.add(mug);
  const steam = [];
  for (let i = 0; i < 3; i++) {
    const p = glow('#ffffff', 0.08, 0.5); desk.add(p); steam.push(p);
  }
  animated.push((t) => steam.forEach((p, i) => {
    const k = (t * 0.4 + i / 3) % 1;
    p.position.set(0.45 + Math.sin(t * 2 + i) * 0.02, deskTopY + 0.12 + k * 0.3, 0.12);
    p.material.opacity = 0.5 * (1 - k);
  }));

  // ---------- bed along the left wall ----------
  const bed = new THREE.Group();
  const bedWood = lambert({ color: '#e8c9a0' });
  const frame = box(1.15, 0.3, 2.05, bedWood); frame.position.y = 0.15;
  const mattress = box(1.05, 0.16, 1.95, lambert({ color: '#fffaf2' })); mattress.position.y = 0.38;
  const quiltTex = canvasTex(16, 16, (g) => {
    const cols = ['#f9c6de', '#c4e6f5', '#fff0b8', '#d8c8f5'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[(x + y * 2) % 4]; g.fillRect(x * 4, y * 4, 4, 4); }
    g.fillStyle = '#ffffff'; for (let i = 0; i < 16; i += 4) { g.fillRect(i, 0, 1, 16); g.fillRect(0, i, 16, 1); }
  });
  quiltTex.wrapS = quiltTex.wrapT = THREE.RepeatWrapping; quiltTex.repeat.set(2, 3);
  const blanket = box(1.12, 0.07, 1.35, lambert({ map: quiltTex })); blanket.position.set(0, 0.48, 0.32);
  const pillow = box(0.72, 0.12, 0.34, lambert({ color: '#fde3ef' })); pillow.position.set(0, 0.52, -0.72); pillow.rotation.x = -0.15;
  const headboard = box(1.2, 1.0, 0.08, bedWood); headboard.position.set(0, 0.5, -1.0);
  const heart = new THREE.Mesh(new THREE.CircleGeometry(0.12, 3), lambert({ color: '#f59ac0' }));
  heart.position.set(0, 0.8, -0.955); heart.rotation.z = -Math.PI / 2;
  bed.add(frame, mattress, blanket, pillow, headboard, heart);
  bed.position.set(-2.4, 0, -1.9); scene.add(bed);
  const bedTopY = 0.515;

  // nightstand with a lava lamp between bed and desk
  const stand = new THREE.Group();
  const body = box(0.45, 0.5, 0.4, bedWood); body.position.y = 0.25;
  const drawer = box(0.36, 0.14, 0.01, lambert({ color: '#d4b186' })); drawer.position.set(0, 0.32, 0.205);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 4, 3), lambert({ color: '#d8b46a' })); knob.position.set(0, 0.32, 0.215);
  stand.add(body, drawer, knob);
  const lava = new THREE.Group();
  const lavaBase = cyl(0.05, 0.08, 0.1, 8, lambert({ color: '#c0c0d8' })); lavaBase.position.y = 0.05;
  const lavaGlass = cyl(0.035, 0.06, 0.26, 8, new THREE.MeshBasicMaterial({ color: '#ff8ec7' })); lavaGlass.position.y = 0.23;
  const lavaCap = cyl(0.02, 0.035, 0.05, 8, lambert({ color: '#c0c0d8' })); lavaCap.position.y = 0.385;
  const blob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
  const lavaGlow = glow('#ff8ec7', 0.9, 0.6); lavaGlow.position.y = 0.25;
  lava.add(lavaBase, lavaGlass, lavaCap, blob, lavaGlow);
  lava.position.y = 0.5; stand.add(lava);
  stand.position.set(-1.5, 0, -2.65); scene.add(stand);
  const lavaLight = new THREE.PointLight('#ff8ec7', 1.6, 3, 1.4);
  lavaLight.position.set(-1.5, 0.9, -2.5); scene.add(lavaLight);
  animated.push((t) => { blob.position.y = 0.16 + (Math.sin(t * 0.8) * 0.5 + 0.5) * 0.14; });

  // a portrait of the dreamer himself above the bed
  const portrait = canvasTex(28, 26, (g) => {
    g.fillStyle = '#bfe3f5'; g.fillRect(0, 0, 28, 26);
    const c = document.createElement('canvas'); drawRooster(c, { awake: true });
    g.drawImage(c, 1, 2);
  });
  const pf = new THREE.Group();
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.52), lambert({ map: portrait }));
  const pframe = box(0.66, 0.62, 0.03, lambert({ color: '#d8b46a' })); pframe.position.z = -0.02;
  pf.add(pframe, pic);
  pf.position.set(-W / 2 + 0.03, 1.55, -1.9); pf.rotation.y = Math.PI / 2; scene.add(pf);

  // hanging star mobile above the bed
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.04 : 0.1, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starMat = lambert({ color: '#ffe27a', emissive: '#a0781a', side: THREE.DoubleSide });
  const stringMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
  const mobile = new THREE.Group();
  [[0, 0.5, 0], [-0.3, 0.75, 0.2], [0.28, 0.65, -0.25], [0.05, 0.85, 0.35]].forEach(([x, drop, z]) => {
    const st = new THREE.Mesh(new THREE.ShapeGeometry(starShape), starMat);
    st.position.set(x, -drop, z); mobile.add(st);
    mobile.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, -drop + 0.1, z)]), stringMat));
  });
  mobile.position.set(-2.4, H, -1.6); scene.add(mobile);
  animated.push((t) => { mobile.rotation.y = t * 0.25; mobile.children.forEach((c, i) => { if (c.isMesh) c.rotation.y = t * (0.6 + i * 0.1); }); });

  // ---------- right wall: photos, amp, plant ----------
  const photos = CONFIG.photos || [];
  const placeholders = [
    (g) => { // mountains + sun
      g.fillStyle = '#ffd8b0'; g.fillRect(0, 0, 20, 16); g.fillStyle = '#ffb347'; g.fillRect(13, 3, 4, 4);
      g.fillStyle = '#7fb38a'; for (let x = 0; x < 20; x++) { const h = 5 + Math.round(Math.abs(Math.sin(x * 0.4)) * 6); g.fillRect(x, 16 - h, 1, h); }
    },
    (g) => { // heart
      g.fillStyle = '#c4e6f5'; g.fillRect(0, 0, 20, 16); g.fillStyle = '#f26d8f';
      [[6, 4, 3], [11, 4, 3], [5, 5, 10], [5, 6, 10], [6, 7, 8], [7, 8, 6], [8, 9, 4], [9, 10, 2]].forEach(([x, y, l]) => g.fillRect(x, y, l, 1));
    },
    (g) => { // music note
      g.fillStyle = '#fff0b8'; g.fillRect(0, 0, 20, 16); g.fillStyle = '#5a4a9a';
      g.fillRect(11, 3, 1, 9); g.fillRect(11, 3, 4, 1); g.fillRect(14, 3, 1, 3); g.fillRect(8, 11, 4, 2);
    },
  ];
  [[-2.05, 1.75, 0.5, 0.4], [-1.45, 1.55, 0.4, 0.32], [-1.45, 1.95, 0.4, 0.32]].forEach(([z, y, w, h], i) => {
    const mat = lambert({ map: canvasTex(20, 16, placeholders[i]) });
    if (photos[i]) new THREE.TextureLoader().load(photos[i], (t) => { t.colorSpace = THREE.SRGBColorSpace; mat.map = t; mat.needsUpdate = true; });
    const grp = new THREE.Group();
    const fr = box(w + 0.06, h + 0.06, 0.03, lambert({ color: i === 1 ? '#f59ac0' : '#ffffff' })); fr.position.z = -0.02;
    grp.add(fr, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
    grp.position.set(W / 2 - 0.03, y, z); grp.rotation.y = -Math.PI / 2; scene.add(grp);
  });

  const amp = new THREE.Group();
  const ampBody = box(0.45, 0.42, 0.25, lambert({ color: '#3a3446' })); ampBody.position.y = 0.21;
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), lambert({
    map: canvasTex(8, 6, (g) => { g.fillStyle = '#6a6278'; g.fillRect(0, 0, 8, 6); g.fillStyle = '#4a4458'; for (let y = 0; y < 6; y += 2) g.fillRect(0, y, 8, 1); }),
  }));
  grille.position.set(0, 0.18, 0.126);
  const ampLed = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#7dffb0' }));
  ampLed.position.set(0.17, 0.37, 0.126);
  amp.add(ampBody, grille, ampLed);
  amp.position.set(2.7, 0, -0.15); amp.rotation.y = -Math.PI / 2 - 0.3; scene.add(amp);

  const plant = new THREE.Group();
  const pot = cyl(0.16, 0.12, 0.28, 8, lambert({ color: '#e07a5f' })); pot.position.y = 0.14;
  plant.add(pot);
  const leaf = lambert({ color: '#6fcf97', flatShading: true });
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.55 + rand() * 0.3, 4), leaf);
    const a = (i / 7) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.06, 0.5, Math.sin(a) * 0.06);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    plant.add(l);
  }
  plant.position.set(2.55, 0, -2.55); scene.add(plant);

  // Colombian pennant on the right wall
  const pennant = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0.9, 0, 0),
  ]), lambert({
    side: THREE.DoubleSide,
    map: canvasTex(4, 4, (g) => {
      g.fillStyle = '#f2d22e'; g.fillRect(0, 0, 4, 2);
      g.fillStyle = '#1f4f8a'; g.fillRect(0, 2, 4, 1);
      g.fillStyle = '#c0261d'; g.fillRect(0, 3, 4, 1);
    }),
  }));
  pennant.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0.5], 2));
  pennant.geometry.computeVertexNormals();
  pennant.position.set(W / 2 - 0.02, 2.1, 0.6); pennant.rotation.y = -Math.PI / 2;
  scene.add(pennant);

  // ---------- behind you: door, bookshelf, magic table ----------
  const door = new THREE.Group();
  const doorPanel = box(0.9, 2.0, 0.05, lambert({ color: '#f5e6d0' })); doorPanel.position.y = 1.0;
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), lambert({ color: '#d8b46a' })); doorKnob.position.set(-0.35, 1.0, -0.04);
  [[0.55], [1.45]].forEach(([y]) => { const p = box(0.6, 0.6, 0.01, lambert({ color: '#ecd8bd' })); p.position.set(0, y, -0.03); door.add(p); });
  door.add(doorPanel, doorKnob);
  door.position.set(-0.1, 0, D / 2 - 0.03); scene.add(door);

  const shelf = new THREE.Group();
  const shelfMat = lambert({ color: '#e8c9a0' });
  [[-0.58, 0.8, 0.04, 1.6], [0.58, 0.8, 0.04, 1.6]].forEach(([x, y, w, h]) => { const s = box(w, h, 0.3, shelfMat); s.position.set(x, y, 0); shelf.add(s); });
  [0.02, 0.55, 1.05, 1.58].forEach((y) => { const s = box(1.2, 0.04, 0.3, shelfMat); s.position.y = y; shelf.add(s); });
  const bookCols = ['#e86a6a', '#6a9ae8', '#f2c14e', '#8fd3a8', '#c49af0', '#f59ac0', '#fff3e0'];
  [0.04, 0.57].forEach((y) => {
    let x = -0.52;
    while (x < 0.45) {
      const bw = 0.04 + rand() * 0.04, bh = 0.26 + rand() * 0.14;
      const b = box(bw, bh, 0.22, lambert({ color: bookCols[(rand() * bookCols.length) | 0] }));
      b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0); shelf.add(b); x += bw + 0.005;
    }
  });
  // a little globe on the top shelf
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), lambert({ color: '#7cc6e8', flatShading: true }));
  globe.position.set(-0.2, 1.25, 0); shelf.add(globe);
  const globeStand = cyl(0.04, 0.07, 0.06, 6, lambert({ color: '#d8b46a' })); globeStand.position.set(-0.2, 1.1, 0); shelf.add(globeStand);
  shelf.position.set(-1.7, 0, D / 2 - 0.18); shelf.rotation.y = Math.PI; scene.add(shelf);
  animated.push((t) => { globe.rotation.y = t * 0.3; });

  const tbl = new THREE.Group();
  const tTop = cyl(0.35, 0.35, 0.04, 12, lambert({ color: '#b9804a' })); tTop.position.y = 0.7;
  const tLeg = cyl(0.04, 0.05, 0.7, 6, lambert({ color: '#b9804a' })); tLeg.position.y = 0.35;
  const cloth = cyl(0.36, 0.4, 0.2, 12, lambert({ color: '#9b5fc0' })); cloth.position.y = 0.61;
  tbl.add(tTop, tLeg, cloth);
  tbl.position.set(1.3, 0, 2.1); scene.add(tbl);

  // ---------- left wall: dresser + travel poster ----------
  const dresser = new THREE.Group();
  const dBody = box(1.2, 0.85, 0.45, bedWood); dBody.position.y = 0.425;
  dresser.add(dBody);
  [0.2, 0.45, 0.7].forEach((y) => {
    const dr = box(1.08, 0.2, 0.01, lambert({ color: '#d4b186' })); dr.position.set(0, y, 0.226); dresser.add(dr);
    [-0.3, 0.3].forEach((x) => { const k = new THREE.Mesh(new THREE.SphereGeometry(0.018, 4, 3), lambert({ color: '#d8b46a' })); k.position.set(x, y, 0.235); dresser.add(k); });
  });
  // tiny cactus and a candle on top
  const cactus = cyl(0.04, 0.045, 0.16, 6, lambert({ color: '#6fcf97', flatShading: true })); cactus.position.set(-0.35, 0.98, 0);
  const cPot = cyl(0.06, 0.05, 0.08, 6, lambert({ color: '#f59ac0' })); cPot.position.set(-0.35, 0.89, 0);
  const candle = cyl(0.03, 0.03, 0.1, 8, lambert({ color: '#fff3e0' })); candle.position.set(0.35, 0.9, 0.05);
  const flame = glow('#ffcf6a', 0.18, 0.9); flame.position.set(0.35, 0.98, 0.05);
  dresser.add(cactus, cPot, candle, flame);
  animated.push((t) => { flame.material.opacity = 0.75 + Math.sin(t * 9) * 0.1 + Math.sin(t * 13) * 0.08; });
  dresser.position.set(-W / 2 + 0.25, 0, 1.0); dresser.rotation.y = Math.PI / 2; scene.add(dresser);

  const travelTex = canvasTex(24, 34, (g, w, h) => {
    for (let y = 0; y < h; y++) { g.fillStyle = y < 12 ? '#ffd3a8' : y < 20 ? '#ffe2b8' : '#8fd3a8'; g.fillRect(0, y, w, 1); }
    g.fillStyle = '#ffb347'; g.fillRect(15, 4, 5, 5);
    g.fillStyle = '#6aa88a'; for (let x = 0; x < w; x++) { const hh = 6 + Math.round(Math.abs(Math.sin(x * 0.3)) * 7); g.fillRect(x, 26 - hh, 1, hh); }
    // tall wax palms
    [[5, 9], [11, 6], [19, 11]].forEach(([x, top]) => {
      g.fillStyle = '#c9b38a'; g.fillRect(x, top, 1, 26 - top);
      g.fillStyle = '#2f8a5a'; g.fillRect(x - 2, top, 5, 1); g.fillRect(x - 1, top - 1, 3, 1); g.fillRect(x - 3, top + 1, 2, 1); g.fillRect(x + 2, top + 1, 2, 1);
    });
    g.fillStyle = '#f2d22e'; g.fillRect(0, 27, w, 3);
    g.fillStyle = '#1f4f8a'; g.fillRect(0, 30, w, 2);
    g.fillStyle = '#c0261d'; g.fillRect(0, 32, w, 2);
  });
  const travel = new THREE.Group();
  travel.add(new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.02), lambert({ map: travelTex })));
  const tFrame = box(0.78, 1.08, 0.02, lambert({ color: '#ffffff' })); tFrame.position.z = -0.015; travel.add(tFrame);
  travel.position.set(-W / 2 + 0.03, 1.65, 1.0); travel.rotation.y = Math.PI / 2; scene.add(travel);

  // ---------- right wall: magic show poster ----------
  const showTex = canvasTex(24, 34, (g, w, h) => {
    g.fillStyle = '#5b2a86'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe27a'; for (let i = 0; i < w; i += 3) { g.fillRect(i, 0, 1, 1); g.fillRect(i + 1, h - 1, 1, 1); }
    // top hat + wand + stars
    g.fillStyle = '#18121f'; g.fillRect(8, 10, 8, 9); g.fillRect(5, 19, 14, 2);
    g.fillStyle = '#c0261d'; g.fillRect(8, 17, 8, 2);
    g.fillStyle = '#fff3e0'; g.fillRect(10, 7, 1, 3); g.fillRect(13, 6, 1, 4);
    g.fillStyle = '#ffe27a'; [[3, 5], [20, 7], [4, 14], [19, 15], [12, 3]].forEach(([x, y]) => { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); });
    g.fillStyle = '#ffe27a'; g.font = 'bold 6px monospace'; g.textAlign = 'center';
    g.fillText('MAGIC', w / 2, 28); g.fillStyle = '#f6c8e4'; g.fillRect(4, 30, 16, 1);
  });
  const show = new THREE.Group();
  show.add(new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.94), lambert({ map: showTex })));
  show.position.set(W / 2 - 0.02, 1.6, 1.8); show.rotation.y = -Math.PI / 2; scene.add(show);

  // ---------- melting dream clock above the door ----------
  const clockTex = canvasTex(24, 24, (g) => {
    g.fillStyle = '#fff8e6'; g.fillRect(0, 0, 24, 24);
    g.fillStyle = '#5a4a9a';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(12 + Math.round(Math.cos(a) * 9), 12 + Math.round(Math.sin(a) * 9), 1, 1); }
  });
  const clock = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), lambert({ map: clockTex }));
  // droop the bottom of the clock face like it is melting
  const cp = face.geometry.attributes.position;
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); if (y < 0) cp.setY(i, y * (1.6 + Math.abs(cp.getX(i)) * -1.2)); }
  const rim = new THREE.Mesh(face.geometry.clone(), lambert({ color: '#d8b46a' })); rim.scale.set(1.1, 1.08, 1); rim.position.z = -0.01;
  const hand1 = box(0.015, 0.17, 0.01, lambert({ color: '#5a4a9a' })); hand1.geometry.translate(0, 0.085, 0); hand1.position.z = 0.01;
  const hand2 = box(0.02, 0.12, 0.01, lambert({ color: '#c0261d' })); hand2.geometry.translate(0, 0.06, 0); hand2.position.z = 0.012;
  clock.add(rim, face, hand1, hand2);
  clock.position.set(-0.1, 2.45, D / 2 - 0.03); clock.rotation.y = Math.PI; scene.add(clock);
  animated.push((t) => { hand1.rotation.z = -t * 0.9; hand2.rotation.z = t * 0.12; });

  // ---------- fairy lights along the top of every wall ----------
  const bulbCols = ['#ffe08a', '#ffb3d9', '#a8f0d8', '#c9b3ff'];
  const fairy = [];
  const bulbGeo = new THREE.SphereGeometry(0.025, 5, 4);
  [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([sx, sz]) => {
    const pts = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const u = i / n - 0.5;
      const along = u * (W - 0.2);
      const x = sx ? sx * (W / 2 - 0.06) : along;
      const z = sz ? sz * (D / 2 - 0.06) : along;
      const y = H - 0.12 - Math.abs(Math.sin(u * Math.PI * 5)) * 0.18;
      pts.push(new THREE.Vector3(x, y, z));
      if (i % 2 === 1) {
        const col = bulbCols[fairy.length % bulbCols.length];
        const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: col }));
        b.position.set(x, y - 0.03, z);
        const gl = glow(col, 0.22, 0.7); gl.position.copy(b.position);
        scene.add(b, gl); fairy.push(gl);
      }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#6b5a8a' })));
  });
  animated.push((t) => fairy.forEach((g, i) => { g.material.opacity = 0.45 + 0.35 * Math.sin(t * 2 + i * 1.7); }));

  // ---------- fluffy clouds drifting under the ceiling ----------
  const cloudMat = lambert({ color: '#ffffff', emissive: '#7a5a80', flatShading: true });
  const clouds = [];
  [[-2.1, 2.45, 0.9], [1.9, 2.5, -1.6], [0.9, 2.45, 2.4], [-1.6, 2.5, 2.5], [2.2, 2.45, 1.1]].forEach(([x, y, z], i) => {
    const c = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + rand() * 0.12, 0), cloudMat);
      p.position.set((k - 2) * 0.17, Math.sin(k) * 0.05 + (k % 2) * 0.06, (rand() - 0.5) * 0.15);
      c.add(p);
    }
    c.scale.setScalar(0.7);
    c.position.set(x, y + 0.1, z); c.userData.base = c.position.clone(); c.userData.phase = i * 1.7;
    scene.add(c); clouds.push(c);
  });
  animated.push((t) => clouds.forEach((c) => {
    c.position.x = c.userData.base.x + Math.sin(t * 0.15 + c.userData.phase) * 0.3;
    c.position.y = c.userData.base.y + Math.sin(t * 0.5 + c.userData.phase) * 0.05;
  }));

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

  const cube = rubikCube();
  cube.position.copy(deskWorld(0.05, 0.05));
  scene.add(cube);
  addItem('rubik', cube, 0.32);

  const note = codeNote();
  note.position.copy(deskWorld(0.05, 0.05)).add(new THREE.Vector3(0, 0.002, 0));
  note.rotation.z = 0.35;
  scene.add(note);
  addItem('note', note, 0.12); // only reachable once the cube is lifted (see main.js)

  const g = guitar();
  g.position.set(2.75, 0.22, -0.9);
  g.rotation.set(0, -Math.PI / 2, 0.22);
  scene.add(g);
  addItem('guitar', g, 1.05);

  const hat = sombreroVueltiao();
  hat.position.set(-2.35, bedTopY + 0.012, -1.25);
  hat.rotation.set(0.05, 0.4, 0.04);
  scene.add(hat);
  addItem('hat', hat, 0.4);

  const magic = magicSet();
  magic.position.set(1.3, 0.72, 2.1);
  magic.rotation.y = Math.PI + 0.4;
  scene.add(magic);
  addItem('magic', magic, 0.5);

  // ---------- lighting: soft, warm and bright ----------
  scene.add(new THREE.HemisphereLight('#fff4ff', '#e0b088', 1.6));
  scene.add(new THREE.AmbientLight('#ffe6f5', 0.55));
  const windowLight = new THREE.DirectionalLight('#ffd0e8', 1.1);
  windowLight.position.set(0.5, 2.5, -5); scene.add(windowLight);
  [[-1.5, 0.5], [1.5, 1.0]].forEach(([x, z]) => {
    const l = new THREE.PointLight('#ffd8b0', 1.3, 5, 1.2); l.position.set(x, 2.6, z); scene.add(l);
  });

  // ---------- floating dream dust ----------
  const N = 160;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    let x, z;
    do { x = (rand() - 0.5) * W; z = (rand() - 0.5) * D; } while (Math.hypot(x, z - 0.4) < 1.2); // keep clear of the viewer
    pos[i * 3] = x; pos[i * 3 + 1] = rand() * H; pos[i * 3 + 2] = z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#ffffff', size: 0.022, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  scene.add(dust);
  animated.push((t) => { dust.rotation.y = t * 0.02; dust.position.y = Math.sin(t * 0.3) * 0.05; });

  return { items, update: (t) => animated.forEach((f) => f(t)) };
}
