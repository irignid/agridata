import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { canonicalName } from '../data/districts';

// Equirectangular projection centred on the island, in "degree units".
const LON0 = 80.75;
const LAT0 = 7.9;
const COS = Math.cos((LAT0 * Math.PI) / 180);
const project = ([lon, lat]) => new THREE.Vector2((lon - LON0) * COS, lat - LAT0);

const RAMP = [new THREE.Color(0x0f4c45), new THREE.Color(0x22c55e), new THREE.Color(0xfde047)];
const NO_DATA = new THREE.Color(0x2a3430);

function ramp(t) {
  const c = new THREE.Color();
  return t < 0.5 ? c.lerpColors(RAMP[0], RAMP[1], t * 2) : c.lerpColors(RAMP[1], RAMP[2], (t - 0.5) * 2);
}

function shapesOf(feature) {
  const g = feature.geometry;
  if (!g) return [];
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys
    .filter((rings) => Array.isArray(rings) && Array.isArray(rings[0]) && rings[0].length >= 3)
    .map((rings) => {
      const shape = new THREE.Shape(rings[0].map(project));
      rings.slice(1).forEach((hole) => {
        if (Array.isArray(hole) && hole.length >= 3) shape.holes.push(new THREE.Path(hole.map(project)));
      });
      return shape;
    });
}

function applyValues(entries, values) {
  const nums = Object.values(values).filter(Number.isFinite);
  if (!nums.length) {
    entries.forEach((e) => {
      e.target = 0.04;
      e.targetColor.copy(NO_DATA);
    });
    return;
  }
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  entries.forEach((e, name) => {
    const v = values[name];
    if (!Number.isFinite(v)) {
      e.target = 0.04;
      e.targetColor.copy(NO_DATA);
      return;
    }
    const t = max > min ? (v - min) / (max - min) : 0.5;
    e.target = 0.06 + 0.55 * t;
    e.targetColor.copy(ramp(t));
  });
}

export default function MapScene({ geo, values, selected, onSelect, format, label = (n) => n, noData = 'no data' }) {
  const mountRef = useRef(null);
  const tipRef = useRef(null);
  const sceneRef = useRef(null);
  // Latest props for event handlers / the render loop, without re-creating the scene.
  const live = useRef({});
  live.current = { values, selected, onSelect, format, label, noData };

  // Build the scene once per boundary file.
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !geo) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const aspect = el.clientWidth / Math.max(el.clientHeight, 1);
    const fit = Math.max(1, 0.62 / aspect); // pull back on tall/narrow screens
    camera.position.set(0, 4.4 * fit, 4.8 * fit);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 2.5;
    controls.maxDistance = 12;
    controls.target.set(0, 0.1, 0);
    controls.update();

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x7dd3a8, 0.5);
    rim.position.set(-4, 3, -3);
    scene.add(rim);

    const entries = new Map();
    const pickables = [];
    const disposables = [];

    for (const feature of geo.features) {
      const name = canonicalName(feature.properties);
      if (!name) continue;
      let entry = entries.get(name);
      if (!entry) {
        const group = new THREE.Group();
        group.rotation.x = -Math.PI / 2; // shape XY -> ground plane, extrusion -> up
        group.scale.z = 0.001;
        const mat = new THREE.MeshStandardMaterial({ color: NO_DATA, roughness: 0.55, metalness: 0.1 });
        const lineMat = new THREE.LineBasicMaterial({ color: 0xb8f5d0, transparent: true, opacity: 0.4 });
        scene.add(group);
        disposables.push(mat, lineMat);
        entry = {
          group, mat, lineMat,
          cur: 0.001, target: 0.06, hover: 0, sel: 0,
          color: NO_DATA.clone(), targetColor: NO_DATA.clone(),
        };
        entries.set(name, entry);
      }
      for (const shape of shapesOf(feature)) {
        const geom = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 1 });
        const mesh = new THREE.Mesh(geom, entry.mat);
        mesh.userData.name = name;
        const edges = new THREE.EdgesGeometry(geom, 30);
        entry.group.add(mesh, new THREE.LineSegments(edges, entry.lineMat));
        pickables.push(mesh);
        disposables.push(geom, edges);
      }
    }

    // --- interaction ---
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let hoverName = null;
    let down = null;

    const pick = (ev) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      return hit ? hit.object.userData.name : null;
    };

    const onMove = (ev) => {
      hoverName = pick(ev);
      renderer.domElement.style.cursor = hoverName ? 'pointer' : 'grab';
      const tip = tipRef.current;
      if (!tip) return;
      if (!hoverName) {
        tip.style.opacity = '0';
        return;
      }
      const r = el.getBoundingClientRect();
      const v = live.current.values?.[hoverName];
      tip.textContent = `${live.current.label(hoverName)} · ${Number.isFinite(v) ? live.current.format(v) : live.current.noData}`;
      tip.style.opacity = '1';
      tip.style.transform = `translate(${ev.clientX - r.left + 14}px, ${ev.clientY - r.top + 14}px)`;
    };
    const onLeave = () => {
      hoverName = null;
      if (tipRef.current) tipRef.current.style.opacity = '0';
    };
    const onDown = (ev) => { down = { x: ev.clientX, y: ev.clientY }; };
    const onUp = (ev) => {
      if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) {
        live.current.onSelect(pick(ev));
      }
      down = null;
    };
    const cv = renderer.domElement;
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointerup', onUp);

    // --- sizing ---
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // --- render loop ---
    let raf;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const sel = live.current.selected;
      entries.forEach((e, name) => {
        e.cur += (e.target - e.cur) * 0.09;
        e.group.scale.z = Math.max(e.cur, 0.001);
        e.hover += ((hoverName === name ? 1 : 0) - e.hover) * 0.2;
        e.sel += ((sel === name ? 1 : 0) - e.sel) * 0.15;
        e.color.lerp(e.targetColor, 0.1);
        e.mat.color.copy(e.color);
        e.mat.emissive.setRGB(0.1 * e.hover + 0.22 * e.sel, 0.28 * e.hover + 0.3 * e.sel, 0.16 * e.hover + 0.12 * e.sel);
        e.group.position.y = 0.06 * e.sel + 0.03 * e.hover;
        e.lineMat.opacity = 0.4 + 0.55 * Math.max(e.sel, e.hover);
      });
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    sceneRef.current = { entries };
    applyValues(entries, live.current.values || {});

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerleave', onLeave);
      cv.removeEventListener('pointerdown', onDown);
      cv.removeEventListener('pointerup', onUp);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, [geo]);

  // Re-target heights/colours whenever the data or metric changes.
  useEffect(() => {
    if (sceneRef.current) applyValues(sceneRef.current.entries, values || {});
  }, [values, geo]);

  return (
    <div ref={mountRef} className="absolute inset-0">
      <div
        ref={tipRef}
        className="pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 text-xs text-emerald-50 opacity-0 backdrop-blur transition-opacity"
      />
    </div>
  );
}
