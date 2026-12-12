// A real, turnable 3x3 Rubik's cube, scrambled two moves away from solved.
// Tap a face to turn it a quarter turn clockwise (as seen from that face).
// Solution: right face, then top face.
import * as THREE from '../vendor/three.module.min.js';
import { glow } from './util.js';

const COLORS = { px: '#d8322b', nx: '#f07a22', py: '#f4f4f0', ny: '#f2d22e', pz: '#2f9e4a', nz: '#2c63c9' };
const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const Z = new THREE.Vector3(0, 0, 1);

export function createRubik(size = 0.16) {
  const obj = new THREE.Group(); // origin at the cube's centre
  const sp = size / 3;
  const cubies = [];
  const bodyGeo = new THREE.BoxGeometry(sp * 0.97, sp * 0.97, sp * 0.97);
  const bodyMat = new THREE.MeshLambertMaterial({ color: '#141414' });
  const stickerGeo = new THREE.PlaneGeometry(sp * 0.8, sp * 0.8);
  const stickerMat = Object.fromEntries(Object.entries(COLORS).map(([k, c]) =>
    [k, new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.18 })]));

  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const c = new THREE.Group();
    c.position.set(x * sp, y * sp, z * sp);
    c.add(new THREE.Mesh(bodyGeo, bodyMat));
    const sticker = (key, n) => {
      const s = new THREE.Mesh(stickerGeo, stickerMat[key]);
      s.position.copy(n).multiplyScalar(sp * 0.49);
      s.quaternion.setFromUnitVectors(Z, n);
      s.userData.color = key;
      c.add(s);
    };
    if (x === 1) sticker('px', new THREE.Vector3(1, 0, 0));
    if (x === -1) sticker('nx', new THREE.Vector3(-1, 0, 0));
    if (y === 1) sticker('py', new THREE.Vector3(0, 1, 0));
    if (y === -1) sticker('ny', new THREE.Vector3(0, -1, 0));
    if (z === 1) sticker('pz', new THREE.Vector3(0, 0, 1));
    if (z === -1) sticker('nz', new THREE.Vector3(0, 0, -1));
    c.userData.home = c.position.clone();
    obj.add(c); cubies.push(c);
  }

  // a soft pulsing glow to draw the eye when nobody has tapped anything for a while
  const halo = glow('#ffd27a', size * 7.5, 0);
  halo.renderOrder = 8;
  obj.add(halo);
  const stickerList = Object.values(stickerMat);

  let anim = null;
  let solved = false;
  let moves = 0;
  const api = { obj, cubies, onSolved: null };

  function snap(c) {
    c.position.divideScalar(sp).round().multiplyScalar(sp);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
    for (let i = 0; i < 16; i++) m.elements[i] = Math.round(m.elements[i]);
    c.quaternion.setFromRotationMatrix(m);
  }

  function finish() {
    anim.pivot.quaternion.setFromAxisAngle(AXIS[anim.axis], anim.angle);
    anim.pivot.updateMatrixWorld(true);
    anim.sel.forEach((c) => { obj.attach(c); snap(c); });
    obj.remove(anim.pivot);
    const counted = anim.counted;
    anim = null;
    if (counted && !solved && isSolved()) { solved = true; api.onSolved && api.onSolved(); }
  }

  // turn the layer at `layer` (-1/0/1) on `axis` by a quarter turn; dir = +1/-1 about +axis
  function turn(axis, layer, dir, instant, counted = true) {
    const sel = cubies.filter((c) => Math.round(c.position[axis] / sp) === layer);
    const pivot = new THREE.Group();
    obj.add(pivot);
    obj.updateMatrixWorld(true);
    sel.forEach((c) => pivot.attach(c));
    anim = { pivot, sel, axis, angle: dir * Math.PI / 2, t: 0, counted };
    if (instant) finish();
  }

  function isSolved() {
    const faces = {};
    const n = new THREE.Vector3();
    for (const c of cubies) for (const s of c.children) {
      if (!s.userData.color) continue;
      n.set(0, 0, 1).applyQuaternion(s.quaternion).applyQuaternion(c.quaternion).round();
      const k = `${n.x},${n.y},${n.z}`;
      (faces[k] ||= new Set()).add(s.userData.color);
    }
    return Object.values(faces).every((set) => set.size === 1);
  }

  function scramble() {
    // the inverse of the solution (R, then U): U' then R'
    turn('y', 1, +1, true, false);
    turn('x', 1, +1, true, false);
  }

  api.reset = () => {
    if (anim) finish();
    cubies.forEach((c) => { c.position.copy(c.userData.home); c.quaternion.identity(); });
    solved = false; moves = 0;
    scramble();
  };
  api.isSolved = () => solved;
  api.setGlow = (level, t) => {
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
    halo.material.opacity = level * pulse * 0.95;
    halo.visible = level > 0.01;
    stickerList.forEach((m) => { m.emissiveIntensity = 0.18 + level * pulse * 1.1; });
  };
  api.moves = () => moves;
  api.busy = () => !!anim;

  /** Handle a tap that hit part of the cube. Returns true if it caused (or is blocked by) a turn. */
  api.twistFromHit = (hit) => {
    if (solved) return false;
    if (anim) return true;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const q = obj.getWorldQuaternion(new THREE.Quaternion()).invert();
    n.applyQuaternion(q);
    const ax = ['x', 'y', 'z'].reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) ? b : a));
    const sign = Math.sign(n[ax]);
    turn(ax, sign, -sign, false); // clockwise as seen from the tapped face
    moves++;
    return true;
  };

  api.update = (dt) => {
    if (!anim) return;
    anim.t = Math.min(1, anim.t + dt * 4);
    const e = 1 - Math.pow(1 - anim.t, 3);
    anim.pivot.quaternion.setFromAxisAngle(AXIS[anim.axis], anim.angle * e);
    if (anim.t >= 1) finish();
  };

  scramble();
  return api;
}
