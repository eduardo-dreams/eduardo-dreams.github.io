// The opening: Eduardo the rooster dozes off, floating in the dark, the void forms behind him,
// a dream bubble opens above his head (showing the actual room, live), and then
// the camera shoots through hyperspace into the bubble.
import * as THREE from '../vendor/three.module.min.js';
import { voidSky } from './effects.js';
import { glow, lambert, cyl, canvasTex, rand } from './util.js';
import { boardGame } from './room.js';

const DARK = new THREE.Color('#04050b');
const VOIDC = new THREE.Color('#141a36');
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

// keyframes for the head nodding off: [time, angle]
const NOD = [[0, 0], [1.4, 0.02], [2.3, 0.34], [2.5, 0.06], [2.9, 0.1], [3.8, 0.42], [4.4, 0.5]];
function nodAt(t) {
  if (t >= NOD[NOD.length - 1][0]) return NOD[NOD.length - 1][1] + Math.sin(t * 1.1) * 0.025;
  for (let i = 1; i < NOD.length; i++) {
    if (t < NOD[i][0]) {
      const [t0, a0] = NOD[i - 1], [t1, a1] = NOD[i];
      const k = (t - t0) / (t1 - t0);
      return a0 + (a1 - a0) * (k * k * (3 - 2 * k));
    }
  }
  return 0;
}

const FLIGHT_AT = 8.6; // seconds: the bubble is open, off we go
const SKIP_TO = 7.4;  // tapping during the intro jumps here

export function createIntro({ renderer, roomScene, roomEye, onArrive }) {
  const scene = new THREE.Scene();
  scene.background = DARK.clone();
  scene.fog = new THREE.FogExp2(DARK.clone(), 0.05);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
  scene.add(camera);
  const CAM0 = new THREE.Vector3(0, 0.95, 2.1);
  const LOOK = new THREE.Vector3(0, 1.05, 0);
  const SHIFT_X = -0.12; // his middle is far back (the tail), so nudge him left to centre his face and chest
  const BUBBLE = new THREE.Vector3(0.28 + SHIFT_X, 2.2, 0.1);

  // ---------- the sleeper ----------
  scene.add(new THREE.HemisphereLight('#7f8fc8', '#2a1a10', 0.7));
  const lantern = new THREE.PointLight('#ffbf6a', 3.2, 6, 1.4); lantern.position.set(1.1, 0.9, 1.1); scene.add(lantern);
  const rim = new THREE.DirectionalLight('#8fb0ff', 1.2); rim.position.set(-1.5, 2.5, -3); scene.add(rim);
  let rooster = null;
  // a soft glow behind him while he waits: tap Eduardo to send him to sleep
  const waitGlow = glow('#ffd9a0', 2.0, 0); waitGlow.position.set(SHIFT_X, 0.55, -0.45); scene.add(waitGlow);
  const waitGlow2 = glow('#9fb4ff', 2.8, 0); waitGlow2.position.set(SHIFT_X, 0.6, -0.6); scene.add(waitGlow2);
  const tapSphere = new THREE.Sphere(new THREE.Vector3(SHIFT_X, 0.55, 0), 0.75); // generous: anywhere on him counts
  const tapRay = new THREE.Raycaster();

  // ---------- the void ----------
  const sky = voidSky();
  sky.material.transparent = true; sky.material.opacity = 0; sky.material.depthWrite = false;
  sky.renderOrder = -10; // always draw the void first, behind everything (incl. the bubble)
  scene.add(sky);
  const floaters = [];
  const addFloater = (m, i) => {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.4;
    const r = 1.8 + rand() * 2.5;
    m.userData.base = new THREE.Vector3(Math.cos(a) * r, 0.6 + Math.sin(a) * 1.4 + rand() * 0.8, -1.5 - rand() * 4);
    m.userData.size = m.scale.x;
    m.userData.spin = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.7);
    m.userData.delay = 3.8 + i * 0.22;
    m.userData.phase = rand() * 6;
    m.scale.setScalar(0.0001);
    scene.add(m); floaters.push(m);
  };
  boardGame().forEach(addFloater);
  ['#8a3a2a', '#2e4a6b', '#c9a24a'].forEach((c, i) => addFloater(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.19), lambert({ color: c })), 13 + i));
  const dust = (() => {
    const N = 260, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (rand() - 0.5) * 12; pos[i * 3 + 1] = rand() * 6 - 1.5; pos[i * 3 + 2] = -rand() * 10 + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffe8c0', size: 0.03, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(pts); return pts;
  })();

  // ---------- Zzz ----------
  const zTex = canvasTex(16, 16, (g) => { g.fillStyle = '#c8d0ff'; g.font = 'bold 14px monospace'; g.textAlign = 'center'; g.fillText('z', 8, 13); });
  const zzz = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(s); return s;
  });

  // ---------- the dream bubble, with the room inside ----------
  const rt = new THREE.WebGLRenderTarget(256, 256);
  const previewCam = new THREE.PerspectiveCamera(78, 1, 0.05, 30);
  previewCam.position.copy(roomEye);
  previewCam.lookAt(roomEye.x + 0.05, roomEye.y - 0.12, roomEye.z - 1);
  // a wobbly, glowing dream blob: the edge ripples, the picture inside drifts like water
  const bubbleMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: rt.texture }, uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float uTime, uOpen; varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;             // -1..1 across the quad
        float r = length(c), a = atan(c.y, c.x);
        // the edge: a circle that breathes and ripples in slow waves
        float edge = 0.74 + 0.05 * sin(a * 3.0 + uTime * 0.9) + 0.035 * sin(a * 5.0 - uTime * 1.3)
                   + 0.02 * sin(a * 8.0 + uTime * 2.1) + 0.02 * sin(uTime * 0.7);
        float d = r / edge;                       // 1.0 on the edge
        // dreamy, watery picture inside
        vec2 w = c / 0.74;
        w += 0.035 * vec2(sin(w.y * 4.0 + uTime * 1.2), sin(w.x * 3.5 - uTime * 1.1));
        float ang = (1.0 - min(d, 1.0)) * 0.3 * sin(uTime * 0.5);
        w = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * w * (0.9 + 0.1 * d);
        vec3 col = texture2D(map, w * 0.5 + 0.5).rgb;
        // soft milky haze towards the edge, a faint shimmer of colour
        vec3 haze = mix(vec3(0.72, 0.78, 1.0), vec3(1.0, 0.86, 0.7), 0.5 + 0.5 * sin(a * 2.0 + uTime));
        col = mix(col, haze, smoothstep(0.55, 1.0, d) * 0.6);
        float inside = 1.0 - smoothstep(0.9, 1.0, d);
        // a glowing, feathered rim and an outer halo that fades into the void
        float rim = exp(-pow((d - 1.0) * 9.0, 2.0));
        float halo = exp(-max(d - 1.0, 0.0) * 6.0) * step(1.0, d) * 0.35;
        halo *= 1.0 - smoothstep(0.75, 0.98, max(abs(c.x), abs(c.y))); // fade out before the quad's edge
        vec3 rimCol = vec3(0.86, 0.9, 1.0);
        vec3 outCol = col * inside + rimCol * (rim * 0.9 + halo);
        float alpha = clamp(inside + rim * 0.9 + halo, 0.0, 1.0);
        gl_FragColor = vec4(outCol / max(alpha, 0.001), alpha * uOpen);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const bubble = new THREE.Group();
  const bubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), bubbleMat);
  bubbleMesh.renderOrder = 4; // after the little thought dots, so they sit behind it
  bubble.add(bubbleMesh);
  bubble.position.copy(BUBBLE); bubble.scale.setScalar(0.0001);
  scene.add(bubble);
  // little thought dots rising from his head, below the bubble
  const thoughts = [[0.1, 1.17, 0.1, 0.04, 6.0], [0.17, 1.31, 0.1, 0.06, 6.4], [0.24, 1.47, 0.08, 0.08, 6.8]].map(([x, y, z, r, at]) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: '#f0f2ff', transparent: true, opacity: 0.9, depthWrite: false })));
    const gl = glow('#b8c4ff', r * 5, 0.5); g.add(gl);
    g.children.forEach((m) => { m.renderOrder = 2; });
    g.position.set(x + SHIFT_X, y, z); g.scale.setScalar(0.0001); g.userData.at = at;
    scene.add(g); return g;
  });

  // ---------- hyperspace streaks (attached to the camera) ----------
  const NS = 420;
  const sPos = new Float32Array(NS * 6), sCol = new Float32Array(NS * 6);
  const streak = [];
  const palette = [new THREE.Color('#ffffff'), new THREE.Color('#a8c0ff'), new THREE.Color('#ffd89a'), new THREE.Color('#c8a8ff')];
  for (let i = 0; i < NS; i++) {
    const a = rand() * Math.PI * 2, r = 0.25 + Math.pow(rand(), 0.6) * 3;
    streak.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -rand() * 40, v: 0.6 + rand() * 0.8 });
    const c = palette[i % palette.length];
    for (let k = 0; k < 2; k++) { sCol[i * 6 + k * 3] = c.r; sCol[i * 6 + k * 3 + 1] = c.g; sCol[i * 6 + k * 3 + 2] = c.b; }
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const streaks = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streaks.frustumCulled = false;
  camera.add(streaks);

  // ---------- timeline ----------
  let flight = null; // { start, onDone }
  let offset = 0;        // skipping ahead shifts the intro's clock
  let started = null;    // the story waits (Eduardo awake, blinking) until "Good night" is tapped
  const timeline = (now) => (started === null ? 0 : now - started + offset);
  const _v = new THREE.Vector3(), _look = new THREE.Vector3();

  function update(now, dt) {
    const t = timeline(now); // story time (0 until started)
    const a = now;           // ambient time, for gentle idle motion
    // camera: a slow drift around the sleeper
    if (!flight) {
      camera.position.set(CAM0.x + Math.sin(a * 0.15) * 0.3, CAM0.y + Math.sin(a * 0.2) * 0.05 + smooth(5, 9, t) * 0.3, CAM0.z + smooth(4.5, 9, t) * 1.3);
      camera.lookAt(LOOK.x, LOOK.y - 0.35 + smooth(5, 9, t) * 0.9, LOOK.z);
    }

    if (rooster) {
      const nod = nodAt(t);
      rooster.setNod(nod);
      const blink = started === null && (a % 3.3) < 0.13; // awake and waiting: an occasional blink
      rooster.setEyesClosed(t > 3.0 || blink);
      const breathe = t > 4.4 ? Math.sin(t * 1.6) * 0.015 : 0;
      rooster.group.scale.set(1, 1 + breathe, 1);
      rooster.group.rotation.y = 0.6 + Math.sin(a * 0.3) * 0.05 + (started === null ? Math.sin(a * 0.5) * 0.12 : 0);
      rooster.group.position.y = 0.05 + Math.sin(a * 0.7) * 0.03; // floating, nothing under him
      rooster.group.rotation.z = Math.sin(a * 0.45) * 0.03;
    }

    // the waiting glow: gently breathing, fading away once he starts to doze
    const wait = started === null ? 1 : Math.max(0, 1 - (now - started) / 1.6);
    waitGlow.material.opacity = wait * (0.42 + 0.14 * Math.sin(a * 1.8));
    waitGlow2.material.opacity = wait * (0.22 + 0.08 * Math.sin(a * 1.3 + 1));
    waitGlow.visible = waitGlow2.visible = wait > 0.01;

    // the void forming
    const v = smooth(3.4, 7.2, t);
    scene.background.copy(DARK).lerp(VOIDC, v);
    scene.fog.color.copy(scene.background);
    sky.material.opacity = v;
    sky.rotation.y = t * 0.01;
    dust.material.opacity = v * 0.8;
    dust.rotation.y = t * 0.015;
    floaters.forEach((m) => {
      const k = smooth(m.userData.delay, m.userData.delay + 1.6, t);
      const b = m.userData.base;
      m.position.set(b.x, b.y + Math.sin(t * 0.5 + m.userData.phase) * 0.12, b.z - (1 - k) * 4);
      m.scale.setScalar(Math.max(0.0001, m.userData.size * k));
      m.rotation.x += m.userData.spin.x * dt; m.rotation.y += m.userData.spin.y * dt; m.rotation.z += m.userData.spin.z * dt;
    });

    // Zzz rising once he's asleep
    zzz.forEach((s, i) => {
      const k = ((t - 3.2 - i * 0.9) / 2.7) % 1;
      const on = t > 3.2 + i * 0.9 && !flight;
      s.material.opacity = on ? Math.sin(k * Math.PI) * 0.9 : 0;
      s.position.set(-0.22 + SHIFT_X - k * 0.35, 1.0 + k * 0.7, 0.25);
      const sc = 0.08 + k * 0.1; s.scale.set(sc, sc, 1);
    });

    // thought bubbles, then the big dream bubble
    thoughts.forEach((g) => {
      const k = smooth(g.userData.at, g.userData.at + 0.35, t);
      g.scale.setScalar(Math.max(0.0001, k * (1 + Math.sin(t * 2 + g.userData.at) * 0.05)));
      g.lookAt(camera.position);
    });
    const open = smooth(7.1, 8.3, t);
    const pop = open < 1 ? open * (1 + Math.sin(open * Math.PI) * 0.25) : 1;
    bubble.scale.setScalar(Math.max(0.0001, pop * (1 + Math.sin(t * 1.4) * 0.02)));
    bubble.lookAt(camera.position);
    bubbleMat.uniforms.uTime.value = t;
    bubbleMat.uniforms.uOpen.value = open;

    // flight into the bubble, as soon as it is open
    if (!flight && t >= FLIGHT_AT) {
      // remember where we were looking, so the turn towards the bubble is gradual
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(camera.position.distanceTo(BUBBLE)).add(camera.position);
      flight = { start: t, onDone: onArrive, from: camera.position.clone(), fov: camera.fov, look };
    }
    let flying = 0;
    if (flight) {
      const p = Math.min(1, (t - flight.start) / 2.8);
      const e = p * p * p;
      flying = p;
      _v.copy(BUBBLE).add(new THREE.Vector3(0, 0, 0.02));
      camera.position.copy(flight.from).lerp(_v, e);
      camera.lookAt(_look.copy(flight.look).lerp(BUBBLE, smooth(0, 0.45, p)));
      camera.fov = flight.fov + (112 - flight.fov) * smooth(0.3, 1, p);
      camera.updateProjectionMatrix();
      if (p >= 1 && !flight.done) { flight.done = true; flight.onDone(); }
    }
    streaks.material.opacity = smooth(0.08, 0.35, flying) * 0.9;
    if (flying > 0) {
      const speed = 6 + 70 * flying * flying;
      streak.forEach((s, i) => {
        s.z += s.v * speed * dt;
        if (s.z > -0.3) s.z -= 40;
        const len = 0.05 + s.v * speed * 0.012;
        sPos.set([s.x, s.y, s.z, s.x, s.y, s.z - len], i * 6);
      });
      sGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    scene, camera,
    setRooster(r) { rooster = r; r.group.position.x = SHIFT_X; scene.add(r.group); },
    resize(aspect) {
      camera.aspect = aspect;
      camera.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(26)) / aspect)), 50, 88);
      camera.updateProjectionMatrix();
    },
    /** render the room into the bubble texture (only while the bubble is visible) */
    renderPreview(t) {
      if (timeline(t) < 6.8) return;
      renderer.setRenderTarget(rt);
      renderer.render(roomScene, previewCam);
      renderer.setRenderTarget(null);
    },
    update,
    /** "Good night" was tapped: the story begins */
    start(now) { if (started === null) started = now; },
    /** tap at a screen point (normalised -1..1); starts the story if it hits Eduardo */
    tryStart(ndc, now) {
      if (started !== null) return false;
      tapRay.setFromCamera(ndc, camera);
      if (!tapRay.ray.intersectsSphere(tapSphere)) return false;
      started = now;
      return true;
    },
    get started() { return started !== null; },
    skip(now) { if (started !== null && !flight) offset = Math.max(offset, SKIP_TO - (now - started)); },
  };
}
