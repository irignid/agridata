import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** A chunky toy-like 3D sky object. It sways on its own; drag to spin it. */
export default function WeatherObject({ sky, night, time = 720 }) {
  const host = useRef(null);
  const clock = useRef(time); // read by the animation loop, so scrubbing never rebuilds the scene
  clock.current = time;
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return undefined; // no WebGL: the numbers still work
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.z = 8;
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-3, 4, 5);
    scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x556070, 1.4));

    const group = new THREE.Group();
    scene.add(group);
    const add = (geo, color, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.35 }));
      m.position.set(x, y, z);
      group.add(m);
      return m;
    };
    const ball = (r) => new THREE.SphereGeometry(r, 40, 28);
    const orb = night ? 0xe9e6ff : 0xffc62e;
    if (sky === 'clear') {
      add(ball(1.35), orb);
      if (!night) {
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          add(ball(0.26), 0xff8a1f, Math.cos(a) * 2, Math.sin(a) * 2);
        }
      }
    } else {
      const color = sky === 'storm' ? 0x6b6890 : sky === 'rain' ? 0xb9c8e6 : 0xffffff;
      if (sky === 'cloud') add(ball(0.8), orb, 1.1, 0.9, -1);
      [[-1.1, 0.1, 0.75], [0, 0.55, 1.05], [1.1, 0.15, 0.8], [0, -0.05, 0.9]].forEach(([x, y, r]) => add(ball(r), color, x, y));
      if (sky === 'rain') [-1, 0, 1].forEach((x) => add(ball(0.22), 0x39c6ff, x, -1.45).scale.set(1, 1.6, 1));
      if (sky === 'storm') {
        add(new THREE.ConeGeometry(0.35, 1.3, 4), 0xffd60a, 0.1, -1.4, 0.3).rotation.z = Math.PI - 0.35;
      }
      if (sky === 'fog') [-1.25, -1.75].forEach((y) => add(new THREE.CapsuleGeometry(0.14, 2.4, 6, 12), 0xdfe5e8, 0, y).rotation.set(0, 0, Math.PI / 2));
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      renderer.setSize(w, h);
      camera.aspect = w / h || 1;
      camera.updateProjectionMatrix();
    };
    const watcher = new ResizeObserver(resize);
    watcher.observe(el);
    resize();

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spin = 0;
    let last = clock.current;
    let kick = 1; // 1 right after a change, fading to 0: drives the little pop
    let lastX = null;
    const down = (e) => { lastX = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (lastX == null) return;
      spin += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const up = () => { lastX = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    renderer.setAnimationLoop((ms) => {
      if (lastX == null) spin *= 0.95; // spring back to face front
      if (clock.current !== last) {
        if (!still) { kick = Math.min(1, kick + 0.25); spin += Math.sign(clock.current - last) * 0.12; }
        last = clock.current;
      }
      kick *= 0.9;
      group.scale.setScalar(1 - kick * (still ? 0 : 0.18));
      const angle = ((clock.current - 360) / 1440) * Math.PI * 2; // light rises 06:00, peaks at noon, sets 18:00
      sun.position.set(-Math.cos(angle) * 6, Math.max(Math.sin(angle), 0.15) * 6, 4);
      sun.color.set(night ? 0xaab4ff : Math.sin(angle) < 0.35 ? 0xffb37a : 0xffffff);
      group.rotation.y = spin + (still ? 0 : Math.sin(ms / 1400) * 0.25);
      group.position.y = still ? 0 : Math.sin(ms / 900) * 0.08;
      renderer.render(scene, camera);
    });
    return () => {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [sky, night]);
  return <div ref={host} className="h-full w-full cursor-grab touch-none" aria-hidden="true" />;
}
