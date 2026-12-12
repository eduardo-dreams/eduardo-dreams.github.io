// What you see through the window: a little night town in the hills,
// wax palms, a church, mountains fading into the fog, and paper lanterns
// floating up into the sky. Everything low-poly; fog does the depth.
import * as THREE from '../vendor/three.module.min.js';
import { canvasTex, rand, lambert, box, cyl, glow } from './util.js';

const GROUND_Y = -1.3; // the room is a little above street level

export function buildOutside(scene) {
  const grp = new THREE.Group();
  const animated = [];
  scene.add(grp);

  // ground and a few hills
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), lambert({ color: '#1f2e3a' }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, GROUND_Y, -22); grp.add(ground);
  const hillMat = lambert({ color: '#26394a', flatShading: true });
  [[-7, -16, 4, 1.6], [6, -15, 5, 1.3], [0, -19, 6, 1.8]].forEach(([x, z, r, h]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
    hill.scale.y = h / r; hill.position.set(x, GROUND_Y, z); grp.add(hill);
  });

  // mountains, far away; the fog turns them into soft silhouettes
  const mtnMat = lambert({ color: '#3a4a6a', flatShading: true });
  [[-11, -22, 4.5, 7], [-4, -23, 5, 8.5], [3, -22.5, 4, 6.5], [9, -21, 5, 8], [15, -20, 4, 6]].forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6, 1), mtnMat);
    m.position.set(x, GROUND_Y + h / 2 - 0.5, z); m.rotation.y = rand() * 2; grp.add(m);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.22, h * 0.22, 6, 1), lambert({ color: '#c8d4ec', flatShading: true }));
    snow.position.set(x, GROUND_Y + h - 0.5 - h * 0.11, z); snow.rotation.y = m.rotation.y; grp.add(snow);
  });

  // the moon
  const moonTex = canvasTex(32, 32, (g) => {
    g.fillStyle = '#fff3d0';
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if ((x - 15.5) ** 2 + (y - 15.5) ** 2 < 196) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#e8d8b0'; [[10, 10, 4], [19, 18, 5], [12, 21, 3]].forEach(([x, y, r]) => g.fillRect(x, y, r, r));
  });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, transparent: true }));
  moon.scale.set(2.2, 2.2, 1); moon.position.set(3.2, 4.6, -22); grp.add(moon);
  const moonGlow = glow('#a8c4ff', 7, 0.35); moonGlow.position.copy(moon.position); grp.add(moonGlow);

  // houses: whitewashed and pastel colonial facades with terracotta roofs
  const facades = ['#d8cfbe', '#c9b48a', '#8fb0b0', '#c48a6a', '#d8cfbe', '#a8b88a'];
  const roofMat = lambert({ color: '#8a3e28', flatShading: true });
  const windowMat = new THREE.MeshBasicMaterial({ color: '#ffcf70', fog: false }); // lit windows shine through the fog
  const darkWin = lambert({ color: '#1a2230' });
  const lit = [];
  const house = (x, z, w, h, d) => {
    const hs = new THREE.Group();
    const body = box(w, h, d, lambert({ color: facades[(rand() * facades.length) | 0] }));
    body.position.y = h / 2; hs.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 0.55, 4), roofMat);
    roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    roof.position.y = h + 0.27; hs.add(roof);
    // windows on the side facing us
    const cols = Math.max(1, Math.round(w / 0.45)), rows = Math.max(1, Math.round(h / 0.7));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = rand() < 0.55;
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22), on ? windowMat.clone() : darkWin);
      wm.position.set((c - (cols - 1) / 2) * (w / cols), 0.45 + r * 0.7, d / 2 + 0.005);
      hs.add(wm);
      if (on) { lit.push(wm); wm.userData.phase = rand() * 10; }
    }
    if (rand() < 0.5) { // chimney with a soft wisp of smoke
      const ch = box(0.12, 0.35, 0.12, lambert({ color: '#6a4a3a' })); ch.position.set(w * 0.25, h + 0.35, 0); hs.add(ch);
      const puffs = [];
      for (let i = 0; i < 3; i++) { const p = glow('#9aa8c8', 0.35, 0.18); p.material.blending = THREE.NormalBlending; hs.add(p); puffs.push(p); }
      animated.push((t) => puffs.forEach((p, i) => {
        const k = (t * 0.12 + i / 3) % 1;
        p.position.set(w * 0.25 + k * 0.4, h + 0.55 + k * 1.2, 0);
        p.scale.setScalar(0.25 + k * 0.6); p.material.opacity = 0.2 * (1 - k);
      }));
    }
    hs.position.set(x, GROUND_Y, z);
    hs.rotation.y = (rand() - 0.5) * 0.3;
    grp.add(hs);
  };
  // rows of houses climbing the hill
  [
    [-3.2, -7, 1.4, 1.6, 1.2], [-1.4, -7.5, 1.2, 2.0, 1.2], [0.4, -7.2, 1.5, 1.5, 1.2], [2.3, -7.8, 1.3, 2.2, 1.2], [4.2, -7.3, 1.6, 1.7, 1.2],
    [-4.5, -10, 1.4, 2.3, 1.3], [-2.4, -10.5, 1.5, 2.6, 1.3], [1.6, -10.2, 1.3, 2.4, 1.3], [3.6, -10.8, 1.5, 2.9, 1.3], [5.8, -10, 1.4, 2.2, 1.3],
    [-5.5, -13, 1.6, 2.8, 1.4], [-0.5, -13.5, 1.5, 3.0, 1.4], [2.8, -13.2, 1.6, 3.2, 1.4], [6.5, -13.5, 1.5, 2.7, 1.4],
    [-3.5, -15.5, 1.5, 3.4, 1.4], [1.2, -16, 1.6, 3.6, 1.4], [4.8, -15.8, 1.5, 3.3, 1.4],
  ].forEach((h) => house(...h));

  // the church on the hill: a white tower with a pointed top
  const church = new THREE.Group();
  const nave = box(1.6, 2.4, 2.2, lambert({ color: '#e0d8c8' })); nave.position.y = 1.2; church.add(nave);
  const tower = box(0.8, 4.4, 0.8, lambert({ color: '#e8e0d0' })); tower.position.set(0, 2.2, 1.0); church.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), roofMat); spire.rotation.y = Math.PI / 4; spire.position.set(0, 5.0, 1.0); church.add(spire);
  const bell = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.45), windowMat); bell.position.set(0, 3.7, 1.41); church.add(bell);
  const crossV = box(0.05, 0.4, 0.05, lambert({ color: '#c9a24a' })); crossV.position.set(0, 5.8, 1.0);
  const crossH = box(0.25, 0.05, 0.05, lambert({ color: '#c9a24a' })); crossH.position.set(0, 5.85, 1.0);
  church.add(crossV, crossH);
  church.position.set(-1.8, GROUND_Y + 0.8, -17.5); grp.add(church);

  // wax palms: impossibly tall and thin
  const trunkMat = lambert({ color: '#b8a888' });
  const frondMat = lambert({ color: '#2f5a44', flatShading: true });
  [[-2.6, -8.8, 4.2], [3.2, -9.2, 5.0], [-6, -11.5, 5.5], [6.8, -12, 4.8], [0.9, -11.8, 5.8], [-4.2, -14.5, 6.2]].forEach(([x, z, h]) => {
    const palm = new THREE.Group();
    const trunk = cyl(0.04, 0.06, h, 5, trunkMat); trunk.position.y = h / 2; palm.add(trunk);
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.9, 3), frondMat);
      const a = (i / 7) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.3, h - 0.1, Math.sin(a) * 0.3);
      f.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9);
      palm.add(f);
    }
    palm.position.set(x, GROUND_Y, z); grp.add(palm);
    animated.push((t) => { palm.rotation.z = Math.sin(t * 0.5 + x) * 0.015; });
  });

  // street lamps along the nearest row
  [-2.3, 1.4, 4.6].forEach((x) => {
    const post = cyl(0.025, 0.03, 1.6, 5, lambert({ color: '#1a1a20' })); post.position.set(x, GROUND_Y + 0.8, -6.2); grp.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), windowMat); bulb.position.set(x, GROUND_Y + 1.65, -6.2); grp.add(bulb);
    const gl = glow('#ffc870', 1.1, 0.55); gl.position.copy(bulb.position); grp.add(gl);
  });

  // paper lanterns drifting up into the night
  const lanterns = [];
  for (let i = 0; i < 14; i++) {
    const l = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 6), new THREE.MeshBasicMaterial({ color: '#ffb35a', fog: false }));
    const gl = glow('#ff9a3c', 0.7, 0.6);
    l.add(body, gl);
    l.userData = { x: (rand() - 0.5) * 12, z: -8 - rand() * 10, speed: 0.12 + rand() * 0.12, off: rand() * 12, sway: rand() * 6 };
    grp.add(l); lanterns.push(l);
  }

  animated.push((t) => {
    lit.forEach((w) => { w.material.color.setScalar(0.85 + 0.15 * Math.sin(t * 0.7 + w.userData.phase)).multiply(windowMat.color); });
    lanterns.forEach((l) => {
      const u = l.userData;
      const y = ((t * u.speed + u.off) % 12) - 1;
      l.position.set(u.x + Math.sin(t * 0.3 + u.sway) * 0.4, GROUND_Y + 1 + y, u.z);
      l.children[1].material.opacity = 0.6 * Math.min(1, (12 - y) / 4);
    });
  });

  return { update: (t) => animated.forEach((f) => f(t)) };
}
