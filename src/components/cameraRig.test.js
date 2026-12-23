import { describe, expect, it } from 'vitest';
import {
  FOV, HOVER_SPEED, IDLE_MS, IDLE_SECONDS, SHOW_SECONDS, TOP_POLAR,
  SHOW_IDS, buildShow, distanceFor, ease, focusPose, hoverPose, lerpPose, orbitPose, overviewPose, pickShowId, poseFromCamera, poseToPosition, sampleKeyframes, shortestAz, showFrames,
} from './cameraRig';

const near = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('overview poses', () => {
  it('top view is straight down with a narrow lens, far away, framing the whole island', () => {
    const p = overviewPose('top', 1.6);
    expect(p.polar).toBe(TOP_POLAR);
    expect(p.fov).toBe(FOV.top);
    expect(p.radius).toBeGreaterThan(15);
    near(2 * p.radius * Math.tan((FOV.top * Math.PI) / 360), 4.7, 1e-9); // visible height
  });
  it('top view makes room for a tall, narrow screen', () => {
    const portrait = overviewPose('top', 0.5);
    near(2 * portrait.radius * Math.tan((FOV.top * Math.PI) / 360), 6, 1e-9);
  });
  it('tilt view matches the original 3D camera and pulls back on narrow screens', () => {
    const wide = overviewPose('tilt', 1.6);
    near(wide.radius, 6.44);
    near(wide.polar, 0.84);
    expect(overviewPose('tilt', 0.5).radius).toBeGreaterThan(wide.radius);
  });
});

describe('focusPose', () => {
  const small = { cx: -0.3, cz: 0.5, w: 0.1, h: 0.12 };
  const big = { cx: 0.2, cz: -0.4, w: 0.7, h: 0.9 };
  it('looks at the district centre', () => {
    const p = focusPose(big);
    expect([p.tx, p.tz]).toEqual([0.2, -0.4]);
  });
  it('backs off further for a bigger district, but never closer than the minimum', () => {
    expect(focusPose(big).radius).toBeGreaterThan(focusPose(small).radius);
    expect(focusPose({ cx: 0, cz: 0, w: 0.01, h: 0.01 }).radius).toBeGreaterThanOrEqual(1.1);
  });
  it('top mode uses the narrow lens and looks straight down', () => {
    const p = focusPose(big, 1.6, 'top');
    expect(p.fov).toBe(FOV.top);
    expect(p.polar).toBe(TOP_POLAR);
  });
});

describe('pose maths', () => {
  it('converts a pose to a camera position and back', () => {
    const pose = { tx: 0.2, ty: 0.1, tz: -0.3, radius: 4, polar: 0.9, az: 1.1, fov: 40 };
    const back = poseFromCamera(poseToPosition(pose), { x: pose.tx, y: pose.ty, z: pose.tz }, pose.fov);
    for (const k of ['tx', 'ty', 'tz', 'radius', 'polar', 'az']) near(back[k], pose[k]);
  });
  it('lerp hits both ends and blends zoom multiplicatively', () => {
    const a = { tx: 0, ty: 0, tz: 0, radius: 4, polar: 0, az: 0, fov: 10 };
    const b = { tx: 2, ty: 0, tz: 0, radius: 16, polar: 1, az: 2, fov: 40 };
    expect(lerpPose(a, b, 0)).toEqual(a);
    near(lerpPose(a, b, 1).radius, 16);
    near(lerpPose(a, b, 0.5).radius, 8); // geometric mean, not 10
    near(lerpPose(a, b, 0.5).tx, 1);
  });
  it('eases in and out', () => {
    expect([ease(0), ease(1), ease(0.5)]).toEqual([0, 1, 0.5]);
    expect(ease(0.1)).toBeLessThan(0.1);
    expect(ease(0.9)).toBeGreaterThan(0.9);
  });
  it('turns the short way round', () => {
    near(shortestAz(3, 0), 0);
    near(shortestAz(0.35 + 3 * Math.PI, 0), 4 * Math.PI); // end of the idle show: unwind to the nearest north, not 3 turns back
    near(shortestAz(0, 0.5), 0.5);
    near(shortestAz(0, 2 * Math.PI + 0.1), 0.1);
    near(shortestAz(-3, 3), 3 - 2 * Math.PI);
  });
  it('distanceFor inverts the visible height', () => {
    near(2 * distanceFor(5, 40) * Math.tan((40 * Math.PI) / 360), 5, 1e-9);
  });
});

describe('orbit and hover', () => {
  const base = { tx: 0, ty: 0.1, tz: 0, radius: 5, polar: 0.84, az: 1, fov: 40 };
  it('orbit turns steadily and changes nothing else', () => {
    const p = orbitPose(base, 10);
    expect(p.az).toBeGreaterThan(base.az);
    expect([p.radius, p.polar]).toEqual([5, 0.84]);
  });
  it('hover drifts round, bobs and breathes within small limits', () => {
    for (let s = 0; s < 60; s += 0.5) {
      const p = hoverPose(base, s);
      expect(Math.abs(p.polar - base.polar)).toBeLessThanOrEqual(0.0701);
      expect(Math.abs(p.radius / base.radius - 1)).toBeLessThanOrEqual(0.0351);
    }
    near(hoverPose(base, 10).az, 1 + HOVER_SPEED * 10);
  });
  it('hover never dips below straight down', () => {
    for (let s = 0; s < 30; s += 0.25) expect(hoverPose({ ...base, polar: TOP_POLAR }, s).polar).toBeGreaterThanOrEqual(TOP_POLAR);
  });
});

describe('idle show', () => {
  const frames = showFrames(1.6);
  it('starts where it is told to, in time order, and ends at SHOW_SECONDS', () => {
    expect(frames[0].pose).toEqual(overviewPose('top', 1.6));
    expect(frames[0].t).toBe(0);
    for (let i = 1; i < frames.length; i += 1) expect(frames[i].t).toBeGreaterThan(frames[i - 1].t);
    expect(frames.at(-1).t).toBe(SHOW_SECONDS);
    const custom = { tx: 1, ty: 0, tz: 1, radius: 9, polar: 0.3, az: 0.2, fov: 25 };
    expect(showFrames(1.6, custom)[0].pose).toEqual(custom);
  });
  it('passes exactly through every keyframe', () => {
    for (const f of frames) for (const k of ['tx', 'tz', 'radius', 'az', 'fov']) near(sampleKeyframes(frames, f.t)[k], f.pose[k], 1e-9);
  });
  it('clamps outside the timeline and keeps the camera above the ground', () => {
    expect(sampleKeyframes(frames, -5)).toEqual(frames[0].pose);
    expect(sampleKeyframes(frames, 999)).toEqual(frames.at(-1).pose);
    for (let s = 0; s <= SHOW_SECONDS; s += 0.1) {
      const p = sampleKeyframes(frames, s);
      expect(p.polar).toBeGreaterThanOrEqual(TOP_POLAR);
      expect(p.polar).toBeLessThanOrEqual(1.4);
      expect(p.radius).toBeGreaterThan(1.5);
      expect(p.radius).toBeLessThan(60); // inside the controls' max distance
    }
  });
  it('ends after one full extra turn, so it can ease back to the top view', () => {
    near(frames.at(-1).pose.az - frames.at(-2).pose.az, 2 * Math.PI);
  });
  it('waits 25 seconds of inactivity', () => {
    expect(IDLE_SECONDS).toBe(25);
    expect(IDLE_MS).toBe(25000);
  });
});

describe('screen-saver shows', () => {
  const boxes = new Map([
    ['Kandy', { cx: -0.2, cz: 0.3, w: 0.2, h: 0.3 }], ['Galle', { cx: 0.1, cz: 1.4, w: 0.15, h: 0.2 }],
    ['Jaffna', { cx: 0, cz: -1.8, w: 0.3, h: 0.2 }], ['Ampara', { cx: 0.8, cz: 0.2, w: 0.4, h: 0.4 }],
    ['Colombo', { cx: -0.45, cz: 0.9, w: 0.06, h: 0.07 }], ['Anuradhapura', { cx: 0, cz: -0.9, w: 0.6, h: 0.7 }],
  ]);
  const from = { tx: 0.3, ty: 0.1, tz: 0.2, radius: 20, polar: 0.3, az: 0.4, fov: 12 };
  // mulberry32: a small seeded generator whose first outputs differ properly between seeds
  const seeded = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  it('offers five different shows', () => {
    expect(SHOW_IDS).toEqual(['coast', 'spiral', 'sweep', 'crane', 'tour']);
  });

  it('never picks the same show twice in a row, and over time picks every one', () => {
    const rng = seeded(7);
    let last = null;
    const seen = new Set();
    for (let i = 0; i < 200; i += 1) {
      const id = pickShowId(rng, last);
      expect(id).not.toBe(last);
      seen.add(id);
      last = id;
    }
    expect([...seen].sort()).toEqual([...SHOW_IDS].sort());
  });

  for (const id of SHOW_IDS) {
    describe(id, () => {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        it(`builds a valid, smooth path that starts where the camera is (seed ${seed})`, () => {
          const show = buildShow(id, { aspect: 1.6, from, boxes, rng: seeded(seed) });
          expect(show.id).toBe(id);
          expect(show.frames[0].pose).toEqual(from);
          expect(show.frames[0].t).toBe(0);
          for (let i = 1; i < show.frames.length; i += 1) expect(show.frames[i].t).toBeGreaterThan(show.frames[i - 1].t);
          expect(show.seconds).toBe(show.frames.at(-1).t);
          expect(show.seconds).toBeGreaterThan(10);
          expect(show.seconds).toBeLessThan(30);
          for (let t = 0; t <= show.seconds; t += 0.1) {
            const p = sampleKeyframes(show.frames, t);
            for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
            expect(p.polar).toBeGreaterThanOrEqual(TOP_POLAR);
            expect(p.polar).toBeLessThanOrEqual(1.4); // inside the controls' polar limit
            expect(p.radius).toBeGreaterThan(0.8); // not closer than the controls allow
            expect(p.radius).toBeLessThan(60); // not further than they allow
            expect(p.fov).toBeGreaterThan(5);
            expect(p.fov).toBeLessThan(70);
          }
        });
      }
    });
  }

  it('also fits a tall, narrow phone screen without leaving the camera limits', () => {
    for (const id of SHOW_IDS) {
      const show = buildShow(id, { aspect: 0.45, from, boxes, rng: seeded(3) });
      for (let t = 0; t <= show.seconds; t += 0.25) expect(sampleKeyframes(show.frames, t).radius).toBeLessThan(60);
    }
  });

  it('a tour visits four different districts, centred on each one', () => {
    const show = buildShow('tour', { aspect: 1.6, from, boxes, rng: seeded(11) });
    const arrivals = show.frames.filter((f) => f.pose.polar > 0.8 && f.pose.polar < 0.9); // focus poses are 0.85
    const visited = new Set();
    for (const f of arrivals) {
      for (const [name, b] of boxes) if (Math.abs(f.pose.tx - b.cx) < 1e-9 && Math.abs(f.pose.tz - b.cz) < 1e-9) visited.add(name);
    }
    expect(visited.size).toBe(4);
  });

  it('a tour picks different districts on different runs', () => {
    const lists = new Set();
    for (let seed = 1; seed <= 8; seed += 1) {
      const show = buildShow('tour', { aspect: 1.6, from, boxes, rng: seeded(seed) });
      lists.add(show.frames.map((f) => f.pose.tx.toFixed(3)).join());
    }
    expect(lists.size).toBeGreaterThan(3);
  });

  it('a tour without enough districts falls back to the coast show', () => {
    expect(buildShow('tour', { aspect: 1.6, from, boxes: new Map([['Kandy', boxes.get('Kandy')]]), rng: seeded(1) }).id).toBe('coast');
    expect(buildShow('tour', { aspect: 1.6, from, rng: seeded(1) }).id).toBe('coast');
    expect(buildShow('nonsense', { aspect: 1.6, from, rng: seeded(1) }).id).toBe('coast');
  });

  it('is randomly mirrored: the same show can turn either way', () => {
    const dirs = new Set();
    for (let seed = 1; seed <= 12; seed += 1) {
      const show = buildShow('spiral', { aspect: 1.6, from, rng: seeded(seed) });
      dirs.add(Math.sign(show.frames[2].pose.az));
    }
    expect(dirs).toEqual(new Set([1, -1]));
  });

  it("keeps the original coast show's frames available", () => {
    expect(showFrames(1.6).at(-1).t).toBe(SHOW_SECONDS);
  });
});
