// The little 3D rooster that floats next to the speech bubble. It has its own
// tiny renderer, so it stays put on screen however you turn in the room.
import * as THREE from '../vendor/three.module.min.js';

export function createHudRooster(canvas, { width = 72, height = 80 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false); // low internal resolution, upscaled with crisp pixels by CSS
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 20);
  camera.position.set(0, 0.62, 2.35);
  camera.lookAt(0, 0.5, 0);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#3a2a40', 1.6));
  const key = new THREE.DirectionalLight('#ffe2b0', 1.6); key.position.set(1.5, 2, 2); scene.add(key);
  const rim = new THREE.DirectionalLight('#9fb4ff', 1.0); rim.position.set(-2, 1, -2); scene.add(rim);

  let rooster = null, squawkAt = -10;
  return {
    canvas,
    setRooster(r) { rooster = r; scene.add(r.group); },
    squawk(now) { squawkAt = now; },
    render(t) {
      if (!rooster) return;
      const g = rooster.group;
      g.rotation.y = t * 1.1;                           // slowly turning
      g.position.y = Math.sin(t * 2.2) * 0.035;          // floating
      const k = t - squawkAt;                           // a little hop when he speaks
      const hop = k >= 0 && k < 0.45 ? Math.sin((k / 0.45) * Math.PI) : 0;
      g.position.y += hop * 0.08;
      g.scale.set(1 - hop * 0.05, 1 + hop * 0.08, 1 - hop * 0.05);
      renderer.render(scene, camera);
    },
    /** a still, three-quarter view of the rooster (for the portrait above the bed) */
    snapshot() {
      if (!rooster) return null;
      const g = rooster.group;
      const prev = [g.rotation.y, g.position.y, g.scale.y];
      g.rotation.y = 0.6; g.position.y = 0; g.scale.set(1, 1, 1);
      renderer.render(scene, camera);
      [g.rotation.y, g.position.y] = prev; g.scale.set(1, prev[2], 1);
      return canvas;
    },
  };
}
