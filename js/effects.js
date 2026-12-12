// Visual effects: the room dissolving into the void, fake volumetric light
// shafts ("god rays") and the starry void around everything.
import * as THREE from '../vendor/three.module.min.js';

// ---------- melt: pixel-dither dissolve along +z ----------
// Fragments fade out (screen-door dithering, very PS1/PS2) between meltStart
// and meltEnd on the world z axis, with a wobbly edge that glows faintly.
export const MELT = { start: 1.35, end: 2.9 };

export function applyMelt(material) {
  if (material.userData.melted) return;
  material.userData.melted = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMeltA = { value: MELT.start };
    shader.uniforms.uMeltB = { value: MELT.end };
    shader.uniforms.uTime = MELT.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMeltPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMeltPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vMeltPos;
uniform float uMeltA, uMeltB, uTime;
float meltAmount() {
  vec3 p = vMeltPos;
  float n = sin(p.x * 3.1 + p.y * 1.7 + uTime * 0.4) * 0.22 + sin(p.y * 5.3 - p.x * 2.3) * 0.14 + sin(p.x * 11.0 + p.y * 7.0) * 0.05;
  return smoothstep(uMeltA, uMeltB, p.z + n);
}
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float melt = meltAmount();
ivec2 bp = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
if (melt > (BAYER[bp.x + bp.y * 4] + 0.5) / 16.0) discard;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
gl_FragColor.rgb += vec3(0.45, 0.6, 1.0) * smoothstep(0.05, 0.35, melt) * (1.0 - smoothstep(0.35, 0.8, melt)) * 0.55;`);
  };
  material.customProgramCacheKey = () => 'melt';
  material.needsUpdate = true;
}
MELT.time = { value: 0 };

/** Patch every lit material in `root` so it dissolves into the void. */
export function meltAll(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => { if (m.isMeshLambertMaterial || m.isMeshBasicMaterial) applyMelt(m); });
  });
}

// ---------- light shafts ----------
const beamMaterial = (color, strength) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: MELT.time },
  vertexShader: `
    attribute float along;
    attribute float side;
    varying float vAlong; varying float vSide;
    void main() { vAlong = along; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uStrength; uniform float uTime;
    varying float vAlong; varying float vSide;
    void main() {
      float edge = 1.0 - pow(abs(vSide * 2.0 - 1.0), 2.0);
      float fade = pow(1.0 - vAlong, 1.6) * smoothstep(0.0, 0.08, vAlong);
      float shimmer = 0.85 + 0.15 * sin(uTime * 0.8 + vAlong * 6.0 + vSide * 3.0);
      gl_FragColor = vec4(uColor * edge * fade * shimmer * uStrength, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});

/**
 * A frustum-shaped shaft of light from a rectangle (4 corners, in order)
 * travelling along `dir` for `length`, widening by `spread`.
 */
export function lightShaft(corners, dir, length, spread, color, strength = 0.35) {
  const center = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(0.25);
  const ends = corners.map((c) => c.clone().sub(center).multiplyScalar(spread).add(center).addScaledVector(dir, length));
  const pos = [], along = [], side = [], idx = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4], c = ends[(i + 1) % 4], d = ends[i];
    const base = pos.length / 3;
    [a, b, c, d].forEach((v) => pos.push(v.x, v.y, v.z));
    along.push(0, 0, 1, 1); side.push(0, 1, 1, 0);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, beamMaterial(color, strength));
  m.renderOrder = 5;
  return m;
}

/** An open cone of light pointing down from `apex` (e.g. under a lamp shade). */
export function lightCone(radiusTop, radiusBottom, height, color, strength = 0.3) {
  const g = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 12, 1, true);
  const pos = g.attributes.position;
  const along = [], side = [];
  for (let i = 0; i < pos.count; i++) {
    along.push(pos.getY(i) > 0 ? 0 : 1);
    side.push(0.5 + 0.5 * Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 3.0) * 0.4);
  }
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
  g.translate(0, -height / 2, 0);
  const m = new THREE.Mesh(g, beamMaterial(color, strength));
  m.renderOrder = 5;
  return m;
}

// ---------- the void ----------
export function voidSky() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#0b1030'); grad.addColorStop(0.5, '#1b2452'); grad.addColorStop(1, '#0d1028');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
  // soft nebula clouds
  [[60, 50, 50, '#3b5ba8'], [170, 70, 60, '#2f7f8a'], [120, 40, 35, '#6a4fa0'], [220, 45, 40, '#a8743a'], [20, 80, 40, '#2f6f9a']]
    .forEach(([x, y, r, col]) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col + 'aa'); rg.addColorStop(1, col + '00');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  // stars
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rnd() < 0.15 ? '#ffe9b0' : '#ffffff';
    g.globalAlpha = 0.4 + rnd() * 0.6;
    g.fillRect(rnd() * 256 | 0, rnd() * 128 | 0, 1, 1);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(25, 24, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
  return sky;
}
