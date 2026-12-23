// Camera poses and motion for the 3D map, as plain numbers (no three.js) so the maths can be unit-tested.
//
// A pose is: where the camera looks (tx, ty, tz), how far away it is (radius), the angle down from straight up
// (polar: 0 = looking straight down), the compass angle around the target (az: 0 = camera south of the target, so
// north is up the screen) and the lens (fov, degrees).
// The "orthographic-like" top view is a very narrow lens from very far away: nearly parallel rays, no perspective.

const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;

export const FOV = { top: 10, tilt: 40, show: 50 };
export const TOP_POLAR = 0.02; // not exactly 0, so the compass direction stays defined
export const TILT_POLAR = 0.84;
export const IDLE_SECONDS = 25;
export const IDLE_MS = IDLE_SECONDS * 1000;
export const HOVER_DELAY_MS = 2500;
export const SHOW_SECONDS = 19;   // the 'coast' show
export const SHOW_GAP_MS = 15000; // pause between one show and the next, while nobody touches the map
export const ORBIT_SPEED = 0.22;  // rad/s, overview auto-orbit
export const HOVER_SPEED = 0.32;  // rad/s, drifting around a selected district

const KEYS = ['tx', 'ty', 'tz', 'radius', 'polar', 'az', 'fov'];

/** Distance at which a lens of `fovDeg` sees `visibleHeight` world units top to bottom. */
export const distanceFor = (visibleHeight, fovDeg) => visibleHeight / (2 * Math.tan(rad(fovDeg) / 2));

/** The whole island: `top` (orthographic-like, north up) or `tilt` (the classic 3D angle). */
export function overviewPose(mode, aspect = 1.6) {
  const a = Math.max(aspect, 0.2);
  if (mode === 'top') {
    const h = Math.max(4.7, 3.0 / a); // the island is about 2.7 wide and 4 tall
    return { tx: 0, ty: 0.1, tz: 0, radius: distanceFor(h, FOV.top), polar: TOP_POLAR, az: 0, fov: FOV.top };
  }
  const fit = Math.max(1, 0.62 / a); // pull back on tall, narrow screens
  return { tx: 0, ty: 0.1, tz: 0, radius: 6.44 * fit, polar: TILT_POLAR, az: 0, fov: FOV.tilt };
}

/** One district, from its bounding box { cx, cz, w, h } in world units. */
export function focusPose(box, aspect = 1.6, mode = 'tilt') {
  const a = Math.max(aspect, 0.2);
  const top = mode === 'top';
  const visible = Math.max(box.h * 1.9, (box.w * 1.9) / a, 0.9) * (top ? 1 : 1.25); // a tilted view needs more room
  const fov = top ? FOV.top : FOV.tilt;
  return {
    tx: box.cx,
    ty: 0.15,
    tz: box.cz,
    radius: Math.max(distanceFor(visible, fov), 1.1),
    polar: top ? TOP_POLAR : 0.85,
    az: 0,
    fov,
  };
}

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Blend two poses. Zoom is blended multiplicatively, so a long dolly does not rush at the start. */
export function lerpPose(a, b, t) {
  const out = {};
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.radius = a.radius * (b.radius / a.radius) ** t;
  return out;
}

/** `to` rewritten (by whole turns) to the angle nearest `from`, so a fly-to never spins the long way round. */
export function shortestAz(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return from + d;
}

export function poseFromCamera(position, target, fov) {
  const dx = position.x - target.x;
  const dy = position.y - target.y;
  const dz = position.z - target.z;
  const radius = Math.hypot(dx, dy, dz) || 1;
  return { tx: target.x, ty: target.y, tz: target.z, radius, polar: Math.acos(Math.min(1, Math.max(-1, dy / radius))), az: Math.atan2(dx, dz), fov };
}

export function poseToPosition(p) {
  const s = Math.sin(p.polar);
  return { x: p.tx + p.radius * s * Math.sin(p.az), y: p.ty + p.radius * Math.cos(p.polar), z: p.tz + p.radius * s * Math.cos(p.az) };
}

/** Slow turn around the island. */
export const orbitPose = (base, secs) => ({ ...base, az: base.az + ORBIT_SPEED * secs });

/** Drift around a district with a gentle bob and breathing zoom. */
export const hoverPose = (base, secs) => ({
  ...base,
  az: base.az + HOVER_SPEED * secs,
  polar: Math.max(TOP_POLAR, base.polar + 0.07 * Math.sin(secs * 0.9)),
  radius: base.radius * (1 + 0.035 * Math.sin(secs * 0.6 + 1)),
});

/** Smooth path through keyframes [{ t, pose }]: a Catmull-Rom spline per pose value (zoom in log space). */
export function sampleKeyframes(frames, secs) {
  const n = frames.length;
  if (secs <= frames[0].t) return { ...frames[0].pose };
  if (secs >= frames[n - 1].t) return { ...frames[n - 1].pose };
  let i = 0;
  while (secs > frames[i + 1].t) i += 1;
  const u = (secs - frames[i].t) / (frames[i + 1].t - frames[i].t);
  const at = (k) => frames[Math.min(Math.max(k, 0), n - 1)].pose;
  const pts = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const out = {};
  for (const k of KEYS) {
    const f = k === 'radius' ? Math.log : (x) => x;
    const [a, b, c, d] = pts.map((p) => f(p[k]));
    const v = 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    out[k] = k === 'radius' ? Math.exp(v) : v;
  }
  out.polar = Math.min(Math.max(out.polar, TOP_POLAR), 1.4);
  return out;
}

const fitFor = (aspect) => Math.max(1, 0.62 / Math.max(aspect, 0.2)); // keep the island in frame on narrow screens
// A show keyframe pose: low `ty` keeps the camera over the ground; fov defaults to the normal 3D lens.
const P = (tx, tz, radius, polar, az, fov = FOV.tilt, ty = 0.12) => ({ tx, ty, tz, radius, polar, az, fov });

/** 'coast': dive to the south coast, fly north low over the island, then climb and spin. */
function coastFrames(aspect, from) {
  const fit = fitFor(aspect);
  const high = (az) => ({ tx: 0, ty: 0.1, tz: 0, radius: 7.2 * fit, polar: 0.62, az, fov: FOV.tilt });
  return [
    { t: 0, pose: from },
    { t: 3, pose: P(0, 1.75, 2.7 * fit, 1.18, 0, FOV.show) },
    { t: 7, pose: P(0.1, 0.2, 2.9 * fit, 1.05, -0.45, FOV.show) },
    { t: 11, pose: P(0, -1.7, 2.7 * fit, 1.12, 0.35, FOV.show) },
    { t: 14, pose: high(0.35 + Math.PI) },
    { t: SHOW_SECONDS, pose: high(0.35 + Math.PI + TAU) },
  ];
}

/** 'spiral': corkscrew down from high above to a close pass over the middle, then back out. */
function spiralFrames(aspect, from) {
  const fit = fitFor(aspect);
  return [
    { t: 0, pose: from },
    { t: 2.5, pose: P(0, 0, 9 * fit, 0.35, 1.5, FOV.tilt, 0.1) },
    { t: 6.5, pose: P(0, 0, 5 * fit, 0.7, 3.9, FOV.tilt, 0.1) },
    { t: 10, pose: P(0.1, 0.3, 2.8 * fit, 1.0, 6.1, FOV.show) },
    { t: 13.5, pose: P(0, 0, 6 * fit, 0.5, 8.1, FOV.tilt, 0.1) },
    { t: 16, pose: P(0, 0, 7.2 * fit, 0.62, 9.0, FOV.tilt, 0.1) },
  ];
}

/** 'sweep': a slow low pan from the west coast across to the east, then up the north-east and out. */
function sweepFrames(aspect, from) {
  const fit = fitFor(aspect);
  return [
    { t: 0, pose: from },
    { t: 3, pose: P(-1.0, 0.9, 3.0 * fit, 1.05, 0.5, FOV.show) },
    { t: 9, pose: P(1.0, 0.3, 3.2 * fit, 1.0, -0.5, FOV.show) },
    { t: 12, pose: P(0.6, -1.2, 3.0 * fit, 1.1, -0.9, FOV.show) },
    { t: 15, pose: P(0, 0, 7.2 * fit, 0.62, 0.2, FOV.tilt, 0.1) },
  ];
}

/** 'crane': start almost level with the south coast, then rise slowly, turning, until the whole island is below. */
function craneFrames(aspect, from) {
  const fit = fitFor(aspect);
  return [
    { t: 0, pose: from },
    { t: 2.5, pose: P(0, 2.1, 2.2 * fit, 1.38, 0.1, FOV.show) },
    { t: 7, pose: P(0, 0.6, 3.6 * fit, 1.0, 0.6) },
    { t: 12, pose: P(0, 0, 8 * fit, 0.35, 1.1, FOV.tilt, 0.1) },
  ];
}

function shuffled(items, rng) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 'tour': visit four random districts in turn (a short drift round each), rising between them. `boxes`: name -> box. */
function tourFrames(aspect, from, boxes, rng) {
  const picks = shuffled([...boxes.keys()], rng).slice(0, 4);
  const frames = [{ t: 0, pose: from }];
  picks.forEach((name, i) => {
    const base = focusPose(boxes.get(name), aspect, 'tilt');
    const at = 3 + i * 5.4;
    const az = 0.3 + i * 0.5;
    frames.push({ t: at, pose: { ...base, az } }, { t: at + 1.8, pose: { ...base, az: az + 0.4 } });
    const next = boxes.get(picks[i + 1]);
    if (next) {
      const nb = focusPose(next, aspect, 'tilt');
      frames.push({ t: at + 3.6, pose: { ...base, tx: (base.tx + nb.tx) / 2, tz: (base.tz + nb.tz) / 2, radius: Math.max(base.radius, nb.radius) * 2.2, polar: 0.7, az: az + 0.8 } });
    }
  });
  return frames;
}

export const SHOW_IDS = ['coast', 'spiral', 'sweep', 'crane', 'tour'];

/** A random show id, never the same one twice in a row. `rng` returns [0, 1). */
export function pickShowId(rng = Math.random, last = null) {
  const ids = SHOW_IDS.filter((id) => id !== last);
  return ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
}

/**
 * One camera show as { id, frames, seconds }. Each show starts from `from` (where the camera is now), so it begins
 * without a jump, and is randomly mirrored (turning, or sweeping, the other way). A tour needs at least two district
 * boxes; without them it becomes the coast show.
 */
export function buildShow(id, { aspect = 1.6, from = overviewPose('top', aspect), boxes = new Map(), rng = Math.random } = {}) {
  const resolved = id === 'tour' && boxes.size < 2 ? 'coast' : SHOW_IDS.includes(id) ? id : 'coast';
  let frames = {
    coast: () => coastFrames(aspect, from),
    spiral: () => spiralFrames(aspect, from),
    sweep: () => sweepFrames(aspect, from),
    crane: () => craneFrames(aspect, from),
    tour: () => tourFrames(aspect, from, boxes, rng),
  }[resolved]();
  if (rng() >= 0.5) {
    // A tour's targets are real places, so only its turning direction is mirrored.
    frames = frames.map((f, i) => (i === 0 ? f : { ...f, pose: { ...f.pose, az: -f.pose.az, tx: resolved === 'tour' ? f.pose.tx : -f.pose.tx } }));
  }
  return { id: resolved, frames, seconds: frames[frames.length - 1].t };
}

/** The original coast show's keyframes (kept for the tests and as the fallback). */
export const showFrames = (aspect = 1.6, from = overviewPose('top', aspect)) => coastFrames(aspect, from);
