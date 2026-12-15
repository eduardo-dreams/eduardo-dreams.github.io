import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { buildRoom } from './room.js';
import { createRooster } from './rooster3d.js';
import { createHudRooster } from './hudRooster.js';
import { createIntro } from './intro.js';
import { createCodeCloud } from './codecloud.js';
import { glow } from './util.js';

const $ = (id) => document.getElementById(id);

// ---------- film grain overlay ----------
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  document.getElementById('grain').style.backgroundImage = `url(${c.toDataURL()})`;
}

// ---------- three.js setup ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 30);
const EYE = new THREE.Vector3(0, 1.45, 1.1); // standing where the door used to be
const NECK_OFFSET = new THREE.Vector3(0, 0.08, -0.1);
camera.position.copy(EYE);
camera.rotation.order = 'YXZ';

const room = buildRoom(scene);
const { items, rubik } = room;
const cloud = createCodeCloud(scene, CONFIG.code, room.cloudRest);
const intro = createIntro({ renderer, roomScene: scene, roomEye: EYE, onArrive: () => enterRoom() });
const hud = createHudRooster($('pop-rooster'));

// the real (or stand-in) 3D rooster: sitting and dozing in the intro, standing next to the speech bubble.
// The loading bar (index.html) covers the page until he is there: the code is in by now (a third),
// the rooster downloads fill the rest.
const loader = window.__loader || { progress() {}, done() {} };
const modelUrls = ['sitting', 'standing'].flatMap((k) => {
  const c = (CONFIG.rooster3d || {})[k] || {};
  return [c.url, c.asleepUrl].filter(Boolean);
});
const modelProgress = {};
function onModelProgress(url, f) {
  modelProgress[url] = f;
  const sum = modelUrls.reduce((a, u) => a + (modelProgress[u] || 0), 0);
  loader.progress(0.33 + 0.62 * (modelUrls.length ? sum / modelUrls.length : 1));
}
loader.progress(0.33);
Promise.all([createRooster('sitting', onModelProgress), createRooster('standing', onModelProgress)]).then(([sitting, standing]) => {
  intro.setRooster(sitting);
  hud.setRooster(standing);
}).catch((e) => console.error('rooster failed to load', e)).finally(() => {
  // let him render once, then fade the room in and the bar out
  requestAnimationFrame(() => { canvas.classList.add('on'); loader.done(); });
});
// soft light from the viewer so things you hold up are never in shadow
const headlight = new THREE.PointLight('#ffe2c4', 1.4, 2.2, 1.2);
camera.add(headlight);
scene.add(camera);

// How each object behaves while held: fraction of the way to the camera,
// extra lift, tilt toward the viewer, spin style, visual centre, hit radius, scale.
const HELD = {
  // the cube comes close and holds still, showing its front, right and top faces
  rubik:  { f: 0.8,  up: -0.06, tilt: 0.55, spin: 'fixed', spinAngle: -0.65, center: 0, hit: 0.2, scale: 1.3 },
  brain:  { f: 0.6,  up: 0.0,  tilt: 0.25, spin: 'full', center: 0.13, hit: 0.16, scale: 1.1 },
  coffee: { f: 0.4,  up: 0.1,  tilt: 0.3,  spin: 'sway', center: 0.14, hit: 0.22, scale: 0.85 },
  guitar: { f: 0.45, up: 0.0,  tilt: 0.0, spin: 'sway', center: 0.45, hit: 0.4,  scale: 1 },
  hat:    { f: 0.5,  up: 0.1,  tilt: 0.7, spin: 'full', center: 0.1,  hit: 0.42, scale: 1 },
  magic:  { f: 0.5,  up: 0.1,  tilt: 0.6, spin: 'sway', center: 0.12, hit: 0.38, scale: 1.2 },
};

// generous invisible hit spheres so small things are easy to tap on a phone
const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const hitTargets = [];
for (const it of items) {
  const cfg = HELD[it.key];
  const proxy = new THREE.Mesh(new THREE.SphereGeometry(cfg.hit, 8, 6), hitMat);
  proxy.position.y = cfg.center;
  if (cfg.upright) proxy.position.set(0, 0, 0);
  proxy.userData.item = it;
  it.obj.add(proxy);
  it.proxy = proxy;
  it.homeScale = it.obj.scale.clone();
  hitTargets.push(proxy);
}
const byKey = Object.fromEntries(items.map((it) => [it.key, it]));

// The cube is not there when you arrive: it slips onto the desk the first time its spot is
// out of view, so the puzzle can't be solved without looking around first.
let cubeShown = false;
byKey.rubik.obj.visible = false;
byKey.rubik.sparkle.visible = false;
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4();
const cubeSpot = new THREE.Sphere(byKey.rubik.home.clone(), 0.8); // generous: you have to really look to the side
function maybeShowCube() {
  if (cubeShown) return;
  camera.updateMatrixWorld();
  _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (_frustum.intersectsSphere(cubeSpot)) return;
  cubeShown = true;
  byKey.rubik.obj.visible = true;
  byKey.rubik.sparkle.visible = true;
}

// a very faint, soft glow around objects nobody has picked up yet, after a while without taps
const GLOW_SIZE = { guitar: 1.2, hat: 1.05, magic: 0.95, brain: 0.7, coffee: 0.75 };
const softGlows = items.filter((it) => GLOW_SIZE[it.key]).map((it, i) => {
  const g = glow('#ffe6b8', GLOW_SIZE[it.key], 0);
  it.obj.updateMatrixWorld(true);
  g.position.copy(it.obj.localToWorld(new THREE.Vector3(0, HELD[it.key].center, 0)));
  g.visible = false;
  scene.add(g);
  return { it, g, phase: i * 1.3 };
});
let softGlow = 0;
const _gv = new THREE.Vector3();
window.__dream = { camera, items, THREE, rubik }; // handy for debugging in the console

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.renderHeight / h));
  renderer.setSize(w, h, true);
  camera.aspect = w / h;
  // tall phone screens get a wider vertical FOV so you still see enough of the room sideways
  camera.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) / camera.aspect)), 70, 92);
  camera.updateProjectionMatrix();
  intro.resize(w / h);
}
window.addEventListener('resize', resize);
resize();

// ---------- looking around: drag + gyroscope ----------
let yaw = 0, pitch = -0.02;            // used when gyro is off
let gyroOn = false, gyroAvailable = false;
let yawOffset = 0, needCalibrate = true;
const deviceQ = new THREE.Quaternion();
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const Q_X = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // -90deg about X
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

function onOrientation(ev) {
  if (ev.alpha == null) return;
  if (!gyroAvailable) { gyroAvailable = true; if (mode === 'room') enableTilt(); }
  const d = Math.PI / 180;
  const orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * d;
  _e.set(ev.beta * d, ev.alpha * d, -ev.gamma * d, 'YXZ');
  deviceQ.setFromEuler(_e).multiply(Q_X).multiply(_q.setFromAxisAngle(Z, -orient));
  if (gyroOn && needCalibrate) {
    // keep the current view direction when gyro takes over
    const devYaw = new THREE.Euler().setFromQuaternion(deviceQ, 'YXZ').y;
    yawOffset = yaw - devYaw;
    needCalibrate = false;
  }
}

function startGyro() {
  // listen straight away: Android (and any browser that doesn't ask) sends tilt data without a tap
  window.addEventListener('deviceorientation', onOrientation);
  // iPhone/iPad only send it after the visitor allowed it, and Apple only lets a page ask
  // from inside a tap. So ask on the very first tap anywhere (skipping the intro counts too).
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    let asked = false;
    const ask = () => {
      if (asked) return; asked = true;
      DeviceOrientationEvent.requestPermission().catch(() => {});
    };
    window.addEventListener('touchend', ask, { once: true });
    window.addEventListener('click', ask, { once: true });
  }
}

// tilt-to-look is simply always on once the phone's sensor answers (dragging still turns you too)
function enableTilt() { if (!gyroOn) { gyroOn = true; needCalibrate = true; } }

function updateCamera(time) {
  if (gyroOn && !needCalibrate) {
    camera.quaternion.copy(_q2.setFromAxisAngle(Y, yawOffset)).multiply(deviceQ);
  } else {
    camera.quaternion.setFromEuler(_e.set(pitch, yaw, 0, 'YXZ'));
  }
  // neck model: the eye sits a little in front of and above the pivot, so turning
  // your head shifts it slightly and the town outside shows real parallax
  camera.position.copy(NECK_OFFSET).applyQuaternion(camera.quaternion).sub(NECK_OFFSET).add(EYE);
  camera.position.y += Math.sin(time * 0.6) * 0.012; // gentle dreamy breathing
}

// pointer handling: drag to look, short tap to pick
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'room') return; // taps during the intro only skip ahead, they never touch the room
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
  down.lx = e.clientX; down.ly = e.clientY;
  down.moved += Math.abs(dx) + Math.abs(dy);
  const k = 2.4 / window.innerHeight;
  if (gyroOn) yawOffset += dx * k;
  else {
    yaw += dx * k;
    pitch = THREE.MathUtils.clamp(pitch + dy * k, -1.3, 1.3);
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (down && down.moved < 10 && performance.now() - down.t < 500) tap(e.clientX, e.clientY);
  down = null;
});
canvas.addEventListener('pointercancel', () => { down = null; });

// ---------- picking things up ----------
const ray = new THREE.Raycaster();
const stack = []; // things currently held (one at a time)
const top = () => stack[stack.length - 1];

function tap(x, y) {
  lastTap = clock.elapsedTime;
  ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera);
  // while the cube is held up close, tapping one of its faces twists that face
  const cubeItem = byKey.rubik;
  if (cubeItem.held && cubeItem.t > 0.95) {
    const cubeHits = ray.intersectObjects(rubik.cubies, true);
    if (cubeHits.length && rubik.twistFromHit(cubeHits[0])) return;
  }
  const hits = ray.intersectObjects(hitTargets.filter((p) => p.userData.item.obj.visible), false);
  const it = hits.length ? hits[0].object.userData.item : null;
  if (top() && (!it || it.held)) { putDown(top()); return; } // tapping empty space or the held thing puts it back
  if (it) pickUp(it);
}

function pickUp(it) {
  while (stack.length) putDown(top());
  stack.push(it); it.held = true; it.spin = 0;
  it.sparkle.visible = false;
  const lines = CONFIG.objects[it.key];
  let text = it.timesPicked === 0 ? lines.first : pickLine(it.key, lines.lines);
  it.timesPicked++;
  say(text);
  if (it.key === 'rubik' && !rubik.isSolved() && CONFIG.hints.cube) showHint(CONFIG.hints.cube);
  else hideHint();
}

function putDown(it) {
  it.held = false;
  stack.splice(stack.indexOf(it), 1);
  if (it.key === 'rubik') {
    hideHint();
    // an unsolved cube quietly rearranges itself back to two twists away once it lands
    if (!rubik.isSolved() && rubik.moves() > 0) it.needsReset = true;
  }
}

rubik.onSolved = () => {
  hideHint();
  setTimeout(() => {
    cloud.show(rubik.obj.getWorldPosition(new THREE.Vector3()), clock.elapsedTime);
    say(CONFIG.cubeSolved);
  }, 450);
};

const lastLine = {};
function pickLine(key, lines) {
  let i;
  do { i = Math.floor(Math.random() * lines.length); } while (lines.length > 1 && i === lastLine[key]);
  lastLine[key] = i;
  return lines[i];
}

// held animation targets
const _v = new THREE.Vector3(), _home = new THREE.Vector3(), _tq = new THREE.Quaternion();
function animateItems(dt, time) {
  for (const it of items) {
    const cfg = HELD[it.key];
    it.t = THREE.MathUtils.clamp(it.t + (it.held ? dt * 2.5 : -dt * 3), 0, 1);
    const s = it.t * it.t * (3 - 2 * it.t); // smoothstep
    if (it.t === 0) {
      it.obj.position.copy(it.home); it.obj.quaternion.copy(it.homeQuat); it.obj.scale.copy(it.homeScale);
      const fl = it.obj.userData.float;
      if (fl) { // things floating in the void bob and turn slowly
        it.obj.position.y += Math.sin(time * fl.speed * 1.7) * fl.bob;
        it.obj.rotateY(Math.sin(time * fl.speed) * fl.sway);
        it.obj.rotateZ(Math.sin(time * fl.speed * 0.8 + 1) * fl.sway * 0.4);
      }
      if (it.needsReset) { rubik.reset(); it.needsReset = false; }
      continue;
    }
    // target position: part of the way toward the eye, lifted a little
    _home.copy(it.home); _home.y += cfg.center;
    _v.copy(_home).lerp(camera.position, cfg.f);
    _v.y += cfg.up - cfg.center + Math.sin(time * 2) * 0.02;
    it.obj.position.lerpVectors(it.home, _v, s);
    // target rotation: face the viewer, tilt, spin
    if (it.held) it.spin += dt;
    const face = Math.atan2(camera.position.x - _v.x, camera.position.z - _v.z);
    const spin = cfg.spin === 'full' ? it.spin * 1.2
      : cfg.spin === 'fixed' ? cfg.spinAngle + Math.sin(it.spin * 0.8) * 0.04
      : Math.sin(it.spin * 1.5) * 0.35;
    _tq.setFromAxisAngle(Y, face)
      .multiply(_q.setFromAxisAngle(X, cfg.tilt))
      .multiply(_q2.setFromAxisAngle(Y, spin));
    it.obj.quaternion.copy(it.homeQuat).slerp(_tq, s);
    it.obj.scale.copy(it.homeScale).multiplyScalar(1 + (cfg.scale - 1) * s);
  }
  // sparkles twinkle
  for (const it of items) {
    if (!it.sparkle.visible) continue;
    const k = 0.05 + 0.025 * Math.sin(time * 4 + it.home.x * 3);
    it.sparkle.scale.set(k, k, 1);
    it.sparkle.material.rotation = time * 0.8;
  }
}

// ---------- the rooster speaks ----------
let sayTimer = null, typeTimer = null;
function say(text) {
  const pop = $('pop'), out = $('bubble-text');
  clearTimeout(sayTimer); clearInterval(typeTimer);
  pop.classList.remove('show');
  void pop.offsetWidth; // restart the pop animation
  pop.classList.add('show');
  out.textContent = '';
  let i = 0;
  typeTimer = setInterval(() => {
    out.textContent = text.slice(0, ++i);
    if (i >= text.length) clearInterval(typeTimer);
  }, 28);
  hud.squawk(clock.elapsedTime);
  sayTimer = setTimeout(() => pop.classList.remove('show'), 2500 + text.length * 55);
}
/** say several lines one after another */
function sayLines(lines, gap = 1400) {
  let delay = 0;
  lines.forEach((line) => { setTimeout(() => say(line), delay); delay += line.length * 28 + gap + 900; });
}

let hintTimer = null;
function hideHint() { clearTimeout(hintTimer); $('hint').classList.add('fade'); }
function showHint(text) { clearTimeout(hintTimer); $('hint').textContent = text; $('hint').classList.remove('fade'); }

// ---------- loop ----------
const clock = new THREE.Clock();
let mode = 'intro';
let lastTap = 0;     // for the idle hint: the cube starts glowing after a while without taps
let cubeGlow = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
  room.update(time); // keeps the room alive, also for the preview inside the dream bubble
  if (mode === 'intro') {
    intro.update(time, dt);
    intro.renderPreview(time);
    renderer.render(intro.scene, intro.camera);
  } else {
    updateCamera(time);
    animateItems(dt, time);
    rubik.update(dt);
    maybeShowCube();
    const wantGlow = cubeShown && !rubik.isSolved() && !byKey.rubik.held && time - lastTap > CONFIG.cubeGlowAfter ? 1 : 0;
    cubeGlow += (wantGlow - cubeGlow) * Math.min(1, dt * 1.5);
    softGlow += ((time - lastTap > CONFIG.objectGlowAfter ? 1 : 0) - softGlow) * Math.min(1, dt * 0.8);
    softGlows.forEach(({ it, g, phase }) => {
      const k = it.timesPicked || it.held ? 0 : softGlow;
      g.visible = k > 0.01;
      g.material.opacity = k * (0.3 + 0.1 * Math.sin(time * 1.4 + phase));
      if (it.obj.userData.float && g.visible) g.position.copy(it.obj.localToWorld(_gv.set(0, HELD[it.key].center, 0)));
    });
    rubik.setGlow(cubeGlow, time);
    cloud.update(time, camera);
    renderer.render(scene, camera);
    hud.render(time);
  }
  requestAnimationFrame(frame);
}
frame();
document.title = CONFIG.labels.pageTitle;
startGyro(); // listen during the intro already, so tilt is ready on arrival

// ---------- intro -> room ----------
// Tapping Eduardo (he glows softly while he waits) starts the story. Being a real tap, it also
// lets iPhones ask for tilt access and makes sure every browser hands out tilt data from here on.
canvas.addEventListener('click', (e) => {
  if (mode !== 'intro' || intro.started) return;
  const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  if (!intro.tryStart(ndc, clock.elapsedTime)) return;
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().catch(() => {});
  }
});
// once the story runs, tapping skips ahead; it then flies into the dream bubble by itself
canvas.addEventListener('pointerup', () => { if (mode === 'intro') intro.skip(clock.elapsedTime); });
function enterRoom() {
  // white flash at the end of the hyperspace flight, then the room
  const flash = $('flash');
  flash.style.transition = 'none'; flash.style.opacity = '1';
  mode = 'room';
  lastTap = clock.elapsedTime;
  $('hud').hidden = false;
  $('hint').textContent = CONFIG.hints.look;
  if (!CONFIG.hints.look) $('hint').classList.add('fade');
  if (gyroAvailable) enableTilt(); // tilt is live the moment you arrive
  requestAnimationFrame(() => { flash.style.transition = 'opacity 1.1s ease'; flash.style.opacity = '0'; });
  setTimeout(() => sayLines(CONFIG.welcome), 1100);
  hintTimer = setTimeout(hideHint, 14000);
}
