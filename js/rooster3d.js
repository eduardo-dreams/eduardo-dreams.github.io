// The 3D rooster. Loads the real model (GLB, textured) if configured, otherwise
// builds a simple low-poly stand-in. Either way you get one mesh,
// normalised to 1 unit tall, standing on y = 0, facing +z.
//
// The head can nod (dozing off) through a small vertex-shader bend: every
// vertex above the neck rotates forward around a pivot.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './config.js';

// where the neck bends, in normalised model space (overridden per real model in config)
const STANDIN_RIG = {
  sitting: { neck: 0.6, band: 0.06, pivot: [0, 0.58, 0.1], eyes: [[-0.085, 0.76, 0.29], [0.085, 0.76, 0.29]] },
  standing: { neck: 0.78, band: 0.06, pivot: [0, 0.76, 0.1], eyes: [[-0.085, 0.94, 0.29], [0.085, 0.94, 0.29]] },
};

const COL = {
  body: '#f1e6cf', shade: '#d9c39a', comb: '#d8322b', beak: '#f2b632', tail: '#1f5e4f', tail2: '#2c7a5f',
  wing: '#b06a32', neck: '#e08a2e', leg: '#e8a83a', eye: '#1a120c',
};

function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const cols = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < cols.length; i += 3) { cols[i] = c.r; cols[i + 1] = c.g; cols[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.deleteAttribute('uv');
  return g;
}

// a chunky low-poly rooster made of primitives (temporary until the real model is in)
function standInGeometry(kind) {
  const sit = kind === 'sitting';
  const dy = sit ? -0.18 : 0;
  const S = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
  const parts = [
    part(S(0.3), COL.body, { p: [0, 0.48 + dy, 0], s: [0.9, 0.82, 1.15] }),
    part(S(0.22), COL.shade, { p: [0, 0.4 + dy, 0.08], s: [0.85, 0.7, 1] }),
    part(S(0.2), COL.wing, { p: [-0.22, 0.5 + dy, -0.02], s: [0.35, 0.7, 1.1] }),
    part(S(0.2), COL.wing, { p: [0.22, 0.5 + dy, -0.02], s: [0.35, 0.7, 1.1] }),
    part(new THREE.CylinderGeometry(0.1, 0.15, 0.3, 6), COL.neck, { p: [0, 0.74 + dy, 0.16], r: [0.35, 0, 0] }),
    part(S(0.14), COL.body, { p: [0, 0.94 + dy, 0.2] }),
    part(new THREE.ConeGeometry(0.045, 0.13, 5), COL.beak, { p: [0, 0.93 + dy, 0.36], r: [Math.PI / 2, 0, 0] }),
    part(S(0.05, 5, 4), COL.comb, { p: [0, 0.84 + dy, 0.31], s: [0.7, 1.3, 0.7] }),
    part(S(0.05, 5, 4), COL.comb, { p: [0, 1.08 + dy, 0.26] }),
    part(S(0.055, 5, 4), COL.comb, { p: [0, 1.1 + dy, 0.18] }),
    part(S(0.05, 5, 4), COL.comb, { p: [0, 1.07 + dy, 0.1] }),
  ];
  [[-0.5, 0.0, COL.tail], [-0.75, 0.12, COL.tail2], [-1.0, -0.1, COL.tail], [-0.62, -0.14, COL.tail2]].forEach(([tilt, yaw, c], i) => {
    parts.push(part(new THREE.ConeGeometry(0.07, 0.48 - i * 0.04, 4), c, { p: [0, 0.68 + dy + i * 0.02, -0.36], r: [tilt, yaw, 0] }));
  });
  if (!sit) {
    [-0.09, 0.09].forEach((x) => {
      parts.push(part(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 5), COL.leg, { p: [x, 0.11, 0.02] }));
      parts.push(part(new THREE.BoxGeometry(0.09, 0.02, 0.14), COL.leg, { p: [x, 0.01, 0.06] }));
    });
  }
  return mergeGeometries(parts);
}

/** Make the geometry 1 unit tall, centred on x/z, standing on y = 0. */
function normalise(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, size = b.getSize(new THREE.Vector3());
  const s = 1 / size.y;
  const off = new THREE.Vector3(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  geo.translate(off.x, off.y, off.z);
  geo.scale(s, s, s);
  geo.computeVertexNormals();
  return { off, s };
}

function nodMaterial(rig, map) {
  const mat = map
    ? new THREE.MeshLambertMaterial({ map, flatShading: true })
    : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const gate = rig.zGate || [-10, -9]; // only vertices this far forward bend (keeps the tail still)
  const uniforms = {
    uNod: { value: 0 },
    uNeck: { value: rig.neck }, uBand: { value: rig.band },
    uGate: { value: new THREE.Vector2(...gate) },
    uPivot: { value: new THREE.Vector3(...rig.pivot) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uNod, uNeck, uBand; uniform vec2 uGate; uniform vec3 uPivot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float nodW = smoothstep(uNeck - uBand, uNeck + uBand, position.y) * smoothstep(uGate.x, uGate.y, position.z);
        float nodA = uNod * nodW, nodC = cos(nodA), nodS = sin(nodA);
        vec3 nodP = transformed - uPivot;
        transformed = vec3(nodP.x, nodC * nodP.y - nodS * nodP.z, nodS * nodP.y + nodC * nodP.z) + uPivot;`);
  };
  mat.userData.uniforms = uniforms;
  return mat;
}

/** Same bend as the shader, on the CPU, for things attached to the head (eyes). */
function bendPoint(rig, nod, p, out) {
  const g = rig.zGate || [-10, -9];
  const w = THREE.MathUtils.smoothstep(p.y, rig.neck - rig.band, rig.neck + rig.band) * THREE.MathUtils.smoothstep(p.z, g[0], g[1]);
  const a = nod * w, c = Math.cos(a), s = Math.sin(a);
  const y = p.y - rig.pivot[1], z = p.z - rig.pivot[2];
  return out.set(p.x, c * y - s * z + rig.pivot[1], s * y + c * z + rig.pivot[2]);
}

/** Load a GLB and return its (single) mesh geometry in world space plus its texture. */
async function loadModel(url, onProgress) {
  const gltf = await new GLTFLoader().loadAsync(url, (e) => {
    // some servers send no (or a compressed) length: fall back to the rough size of our GLBs
    if (onProgress) onProgress(url, Math.min(1, e.loaded / (e.lengthComputable && e.total ? e.total : 180000)));
  });
  if (onProgress) onProgress(url, 1);
  gltf.scene.updateMatrixWorld(true);
  let found = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !found) found = o; });
  const geo = found.geometry.clone().applyMatrix4(found.matrixWorld);
  const map = found.material && found.material.map;
  if (map) { map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; }
  return { geo: geo.index ? geo.toNonIndexed() : geo, map };
}

/**
 * Returns { group, mesh, setNod(angle), setEyesClosed(bool) }.
 * kind: 'sitting' | 'standing'; onProgress(url, fraction) reports the model downloads.
 */
export async function createRooster(kind, onProgress) {
  const cfg = (CONFIG.rooster3d || {})[kind];
  let geo, asleepGeo = null, map = null, rig;
  if (cfg && cfg.url) {
    try {
      ({ geo, map } = await loadModel(cfg.url, onProgress));
      if (cfg.asleepUrl) asleepGeo = (await loadModel(cfg.asleepUrl, onProgress)).geo;
      rig = cfg.rig || STANDIN_RIG[kind];
    } catch (e) { console.warn('rooster model failed, using stand-in', e); geo = null; }
  }
  let standIn = false;
  if (!geo) { geo = standInGeometry(kind); rig = STANDIN_RIG[kind]; standIn = true; }
  const { off, s } = normalise(geo);
  if (asleepGeo) { // same transform as the awake mesh, so they line up exactly
    asleepGeo.translate(off.x, off.y, off.z); asleepGeo.scale(s, s, s); asleepGeo.computeVertexNormals();
  }
  if (standIn) { // the stand-in rig is written in raw coordinates: bring it into normalised space
    const tp = (p) => [(p[0] + off.x) * s, (p[1] + off.y) * s, (p[2] + off.z) * s];
    rig = { neck: (rig.neck + off.y) * s, band: rig.band * s, pivot: tp(rig.pivot), eyes: rig.eyes.map(tp) };
  }
  const mat = nodMaterial(rig, map);
  const mesh = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(mesh);

  // eyes: small dark dots when awake, flat lines when asleep; they follow the head bend
  const eyeOpen = new THREE.SphereGeometry(0.022, 5, 4);
  const eyeShut = new THREE.BoxGeometry(0.05, 0.008, 0.012);
  const eyeMat = new THREE.MeshBasicMaterial({ color: COL.eye });
  const eyes = (rig.eyes || []).map((p) => {
    const e = new THREE.Mesh(eyeOpen, eyeMat);
    e.userData.rest = new THREE.Vector3(...p);
    e.position.copy(e.userData.rest);
    group.add(e);
    return e;
  });
  let nod = 0;
  const _p = new THREE.Vector3();
  const api = {
    group, mesh, rig,
    setNod(a) {
      nod = a; mat.userData.uniforms.uNod.value = a;
      eyes.forEach((e) => { bendPoint(rig, a, e.userData.rest, _p); e.position.copy(_p); e.rotation.x = a * 0.9; });
    },
    setEyesClosed(closed) {
      if (asleepGeo) mesh.geometry = closed ? asleepGeo : geo; // the real model has its eyes in the mesh
      eyes.forEach((e) => { e.geometry = closed ? eyeShut : eyeOpen; });
    },
    get nod() { return nod; },
  };
  return api;
}
