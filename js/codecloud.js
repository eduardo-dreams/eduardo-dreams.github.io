// The dreamy cloud that rises out of the solved Rubik's cube, carrying the code.
import * as THREE from '../vendor/three.module.min.js';
import { glow, rand } from './util.js';

export function createCodeCloud(scene, code, restPos) {
  const grp = new THREE.Group();
  grp.visible = false;
  scene.add(grp);
  const body = new THREE.Group();
  grp.add(body);

  const puffMat = new THREE.MeshLambertMaterial({ color: '#f6f2ff', emissive: '#6a74b8', flatShading: true });
  const puffs = [];
  [[0, 0, 0, 0.2], [-0.22, -0.03, 0.02, 0.15], [0.23, -0.02, 0, 0.16], [-0.38, -0.07, 0, 0.1], [0.4, -0.06, 0.02, 0.11],
    [-0.1, 0.1, -0.04, 0.14], [0.12, 0.09, -0.03, 0.13], [0, -0.1, 0.05, 0.13]].forEach(([x, y, z, r]) => {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), puffMat);
    p.position.set(x, y, z - 0.05);
    p.userData.phase = rand() * 6;
    body.add(p); puffs.push(p);
  });
  const halo = glow('#b8c4ff', 1.6, 0.45); halo.position.z = -0.15; body.add(halo);
  const gold = glow('#ffd88a', 0.9, 0.35); gold.position.z = 0.1; body.add(gold);

  // the code, written across the front of the cloud
  const c = document.createElement('canvas'); c.width = 128; c.height = 40;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const draw = (font) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 40);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = code.join(' ');
    g.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.fillText(text, 64 + dx, 21 + dy);
    g.fillStyle = '#2a2060'; g.fillText(text, 64, 21);
    tex.needsUpdate = true;
  };
  draw('bold 26px monospace');
  if (document.fonts) document.fonts.load('20px PressStart').then(() => draw('20px PressStart')).catch(() => {});
  const digits = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
  digits.position.z = 0.22; digits.renderOrder = 6;
  body.add(digits);

  // little twinkles circling the cloud
  const twinkles = [];
  for (let i = 0; i < 6; i++) { const t = glow('#fff3c8', 0.08, 0.9); body.add(t); twinkles.push(t); }

  let start = null; const from = new THREE.Vector3();
  return {
    /** Make the cloud billow out of `fromPos` and drift to its resting place. */
    show(fromPos, now) { from.copy(fromPos); start = now; grp.visible = true; },
    get shown() { return grp.visible; },
    update(t, camera) {
      if (!grp.visible) return;
      const k = Math.min(1, (t - start) / 2.4);
      const e = 1 - Math.pow(1 - k, 3);
      grp.position.lerpVectors(from, restPos, e);
      grp.position.y += Math.sin(t * 0.8) * 0.03 * e;
      grp.scale.setScalar(0.05 + 1.35 * e);
      grp.lookAt(camera.position);
      puffs.forEach((p) => p.scale.setScalar(1 + Math.sin(t * 1.3 + p.userData.phase) * 0.06));
      twinkles.forEach((tw, i) => {
        const a = t * 0.7 + (i / twinkles.length) * Math.PI * 2;
        tw.position.set(Math.cos(a) * 0.55, Math.sin(a * 1.3) * 0.18, Math.sin(a) * 0.15 + 0.1);
        tw.material.opacity = 0.5 + 0.5 * Math.sin(t * 5 + i);
      });
    },
  };
}
