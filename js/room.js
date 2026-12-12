// Builds the dream room: low-poly geometry, tiny nearest-filtered canvas
// textures, vertex-lit (Lambert) materials and fog for a PS2-ish look.
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';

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
    const base = 90 + rand() * 30;
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < 8; k++) {
        const n = base + Math.sin((x + y * 3) * 0.4 + k) * 6 + rand() * 10;
        g.fillStyle = `rgb(${n + 40 | 0},${n | 0},${n * 0.55 | 0})`;
        g.fillRect(x, y + k, 1, 1);
      }
    }
    g.fillStyle = '#3a2412'; g.fillRect(0, y, w, 1);
    const off = (rand() * w) | 0; g.fillRect(off, y, 1, 8);
  }
}, [4, 4]);

const wallpaper = canvasTex(32, 32, (g, w, h) => {
  g.fillStyle = '#3c2f6b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#47387d';
  for (let i = 0; i < w; i += 8) g.fillRect(i, 0, 3, h);
  g.fillStyle = '#6b5aa6';
  [[4, 4], [20, 18]].forEach(([x, y]) => {
    g.fillRect(x, y - 1, 1, 3); g.fillRect(x - 1, y, 3, 1);
  });
}, [10, 5]);

const ceilingTex = canvasTex(16, 16, (g, w, h) => {
  g.fillStyle = '#221a40'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#2b2150'; g.fillRect(rand() * w | 0, rand() * h | 0, 2, 2); }
}, [6, 6]);

const rugTex = canvasTex(32, 32, (g, w, h) => {
  const cols = ['#b8322b', '#f2b632', '#1f4f8a', '#f5ead2', '#2a1a12'];
  for (let y = 0; y < h; y++) {
    g.fillStyle = cols[Math.floor(y / 3) % cols.length]; g.fillRect(0, y, w, 1);
  }
  g.fillStyle = '#2a1a12';
  for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 6) g.fillRect(x + ((y / 6) % 2) * 2, y, 2, 2);
});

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
  scene.background = new THREE.Color('#1a1236');
  scene.fog = new THREE.Fog('#2a1a4a', 3.5, 9);

  const W = 6, D = 6, H = 3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert({ map: woodFloor }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert({ map: ceilingTex }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  const wallMat = lambert({ map: wallpaper });
  [[0, -D / 2, 0], [0, D / 2, Math.PI], [-W / 2, 0, Math.PI / 2], [W / 2, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
    wall.position.set(x, H / 2, z); wall.rotation.y = ry; scene.add(wall);
    const skirting = box(W, 0.1, 0.03, lambert({ color: '#2a1a12' }));
    skirting.position.set(x, 0.05, z); skirting.rotation.y = ry;
    skirting.translateZ(0.015); scene.add(skirting);
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), lambert({ map: rugTex }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.005, -0.4); scene.add(rug);

  // window with moon on the back-left
  const win = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.2), new THREE.MeshBasicMaterial({
    map: canvasTex(20, 24, (g) => {
      g.fillStyle = '#10204a'; g.fillRect(0, 0, 20, 24);
      g.fillStyle = '#fff6c8'; g.fillRect(12, 4, 4, 4); g.fillRect(13, 3, 2, 6); g.fillRect(11, 5, 6, 2);
      g.fillStyle = '#10204a'; g.fillRect(14, 4, 2, 2);
      g.fillStyle = '#ffffff'; [[3, 3], [6, 10], [2, 16], [9, 19], [16, 14], [7, 6]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
    }),
    fog: false,
  }));
  win.add(sky);
  const frameMat = lambert({ color: '#e9dcc0' });
  [[0, 0.62, 1.1, 0.06], [0, -0.62, 1.1, 0.06], [-0.52, 0, 0.06, 1.3], [0.52, 0, 0.06, 1.3], [0, 0, 0.04, 1.2], [0, 0, 1.0, 0.04]]
    .forEach(([x, y, w, h]) => { const f = box(w, h, 0.05, frameMat); f.position.set(x, y, 0.02); win.add(f); });
  win.position.set(-1.6, 1.7, -D / 2 + 0.01); scene.add(win);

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
  pennant.position.set(W / 2 - 0.02, 2.1, 0.4); pennant.rotation.y = -Math.PI / 2;
  scene.add(pennant);

  // desk with lamp (straight ahead)
  const wood = lambert({ color: '#7a4a26' });
  const desk = new THREE.Group();
  const deskTopY = 0.78;
  const top = box(1.6, 0.05, 0.7, wood); top.position.y = deskTopY - 0.025; desk.add(top);
  [[-0.74, -0.3], [0.74, -0.3], [-0.74, 0.3], [0.74, 0.3]].forEach(([x, z]) => {
    const leg = box(0.06, deskTopY - 0.05, 0.06, wood); leg.position.set(x, (deskTopY - 0.05) / 2, z); desk.add(leg);
  });
  desk.position.set(0.3, 0, -D / 2 + 0.4); scene.add(desk);

  const lamp = new THREE.Group();
  const lampMat = lambert({ color: '#2c6e5a' });
  const lb = cyl(0.08, 0.09, 0.02, 10, lampMat); lb.position.y = 0.01;
  const arm = cyl(0.012, 0.012, 0.4, 6, lampMat); arm.position.y = 0.21;
  const shade = cyl(0.04, 0.12, 0.12, 10, lampMat); shade.position.set(0.03, 0.42, 0.04); shade.rotation.x = 0.4;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff1b0' }));
  bulb.position.set(0.03, 0.37, 0.07);
  lamp.add(lb, arm, shade, bulb);
  lamp.position.set(-0.4, deskTopY, -0.1); desk.add(lamp);
  const lampLight = new THREE.PointLight('#ffcc77', 3.2, 4.5, 1.6);
  lampLight.position.set(-0.37, deskTopY + 0.35, -0.03); desk.add(lampLight);

  // a few books on the desk
  ['#c0261d', '#1f4f8a', '#f2b632'].forEach((c, i) => {
    const b = box(0.05, 0.24, 0.17, lambert({ color: c }));
    b.position.set(0.62 - i * 0.055, deskTopY + 0.12, -0.18); b.rotation.z = i === 2 ? 0.25 : 0;
    if (i === 2) b.position.x -= 0.03;
    desk.add(b);
  });

  // stool for the sombrero (left)
  const stool = new THREE.Group();
  const seat = cyl(0.22, 0.22, 0.05, 10, wood); seat.position.y = 0.55; stool.add(seat);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = cyl(0.02, 0.025, 0.55, 5, wood);
    leg.position.set(Math.cos(a) * 0.14, 0.27, Math.sin(a) * 0.14); stool.add(leg);
  }
  stool.position.set(-2.1, 0, -1.0); scene.add(stool);

  // small round table for the magic set (behind, right)
  const tbl = new THREE.Group();
  const tTop = cyl(0.35, 0.35, 0.04, 12, lambert({ color: '#5a2e14' })); tTop.position.y = 0.7;
  const tLeg = cyl(0.04, 0.05, 0.7, 6, lambert({ color: '#5a2e14' })); tLeg.position.y = 0.35;
  const cloth = cyl(0.36, 0.4, 0.2, 12, lambert({ color: '#5b1f6e' })); cloth.position.y = 0.61;
  tbl.add(tTop, tLeg, cloth);
  tbl.position.set(1.3, 0, 2.1); scene.add(tbl);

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
  hat.position.set(-2.1, 0.585, -1.0);
  hat.rotation.set(0.12, 0, 0.08);
  scene.add(hat);
  addItem('hat', hat, 0.45);

  const magic = magicSet();
  magic.position.set(1.3, 0.72, 2.1);
  magic.rotation.y = Math.PI + 0.4;
  scene.add(magic);
  addItem('magic', magic, 0.5);

  // ---------- lighting ----------
  scene.add(new THREE.HemisphereLight('#8f7fd6', '#3a2412', 1.1));
  scene.add(new THREE.AmbientLight('#4a3a80', 0.6));
  const moon = new THREE.DirectionalLight('#9fb4ff', 0.9);
  moon.position.set(-2, 3, -4); scene.add(moon);
  const fill = new THREE.PointLight('#ff9ad5', 1.6, 6, 1.5);
  fill.position.set(1.5, 2.4, 1.5); scene.add(fill);

  // ---------- floating dream dust ----------
  const N = 140;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    let x, z;
    do { x = (rand() - 0.5) * W; z = (rand() - 0.5) * D; } while (Math.hypot(x, z - 0.4) < 1.2); // keep clear of the viewer
    pos[i * 3] = x; pos[i * 3 + 1] = rand() * H; pos[i * 3 + 2] = z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#fff3c4', size: 0.025, transparent: true, opacity: 0.7, depthWrite: false,
  }));
  scene.add(dust);

  return { items, dust };
}
