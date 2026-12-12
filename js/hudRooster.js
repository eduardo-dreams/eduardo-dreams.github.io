// The little 3D rooster (Eduardo) that tumbles next to the speech bubble. It has its own
// tiny renderer, so it stays put on screen however you turn in the room.
import * as THREE from '../vendor/three.module.min.js';

export function createHudRooster(canvas, { width = 72, height = 80 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false); // low internal resolution, upscaled with crisp pixels by CSS
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 20);
  camera.position.set(0, 0, 3.1); // far enough that he fits whichever way he is turned
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#3a2a40', 1.6));
  const key = new THREE.DirectionalLight('#ffe2b0', 1.6); key.position.set(1.5, 2, 2); scene.add(key);
  const rim = new THREE.DirectionalLight('#9fb4ff', 1.0); rim.position.set(-2, 1, -2); scene.add(rim);

  const pivot = new THREE.Group(); // spins around his middle
  scene.add(pivot);
  let rooster = null, squawkAt = -10;
  return {
    canvas,
    setRooster(r) { rooster = r; r.group.position.set(0, -0.5, 0); pivot.add(r.group); },
    squawk(now) { squawkAt = now; },
    render(t) {
      if (!rooster) return;
      // tumbling slowly in all directions, as if there were no gravity
      pivot.rotation.set(t * 0.7 + Math.sin(t * 0.37) * 0.8, t * 1.05, t * 0.45 + Math.cos(t * 0.29) * 0.6);
      pivot.position.set(Math.sin(t * 0.8) * 0.06, Math.sin(t * 1.1) * 0.08, 0);
      const k = t - squawkAt; // a little puff when he speaks
      const puff = k >= 0 && k < 0.45 ? Math.sin((k / 0.45) * Math.PI) : 0;
      pivot.scale.setScalar(1 + puff * 0.08);
      renderer.render(scene, camera);
    },
  };
}
