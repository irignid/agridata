import { beforeEach, describe, expect, it } from 'vitest';
import { createCameraController } from './cameraController';
import { FOV, HOVER_DELAY_MS, IDLE_MS, SHOW_GAP_MS, SHOW_IDS, SHOW_SECONDS, TOP_POLAR, poseFromCamera } from './cameraRig';

const KANDY = { cx: -0.2, cz: 0.3, w: 0.2, h: 0.3 };

// A fake camera, fake OrbitControls target and a clock we move by hand.
function setup(opts = {}) {
  let t = 1000;
  const camera = {
    position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } },
    target: null,
    fov: FOV.top,
    aspect: 1.6,
    updateProjectionMatrix() {},
  };
  const controls = { target: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } } };
  const modes = [];
  const flags = { idleShow: true, hidden: false };
  const cam = createCameraController({
    camera, controls, boxes: new Map([['Kandy', KANDY]]),
    now: () => t,
    random: () => 0, // the first show (coast), not mirrored, unless a test brings its own
    isIdleShowOn: () => flags.idleShow,
    isHidden: () => flags.hidden,
    onMode: (m) => modes.push(m),
    ...opts,
  });
  cam.start();
  const pose = () => poseFromCamera(camera.position, controls.target, camera.fov);
  // Advance the fake clock, running a frame every 100 ms like a (slow) render loop.
  const run = (ms) => {
    for (let spent = 0; spent < ms; spent += 100) {
      t += 100;
      cam.drive(t);
    }
  };
  return { cam, camera, controls, modes, flags, pose, run, tick: () => t };
}

describe('the map camera', () => {
  let s;
  beforeEach(() => {
    s = setup();
  });

  it('opens looking straight down through a narrow, orthographic-like lens, north up', () => {
    const p = s.pose();
    expect(p.polar).toBeCloseTo(TOP_POLAR, 5);
    expect(p.fov).toBe(FOV.top);
    expect(p.az).toBeCloseTo(0, 5);
    expect(p.radius).toBeGreaterThan(15);
    expect(s.cam.state.ui).toBe('top');
  });

  describe('opening a district', () => {
    it('zooms in on it with a normal lens and a tilted view', () => {
      s.cam.select('Kandy');
      expect(s.modes).toEqual(['tilt']);
      s.run(1600);
      const p = s.pose();
      expect(p.tx).toBeCloseTo(KANDY.cx, 5);
      expect(p.tz).toBeCloseTo(KANDY.cz, 5);
      expect(p.fov).toBe(FOV.tilt);
      expect(p.polar).toBeGreaterThan(0.5);
      expect(p.radius).toBeLessThan(3);
    });

    it('does not move for a district it has no outline for', () => {
      const before = s.pose();
      s.cam.select('Atlantis');
      s.run(2000);
      expect(s.pose()).toEqual(before);
      expect(s.modes).toEqual([]);
    });

    it('holds still for a few seconds, then hovers around it', () => {
      s.cam.select('Kandy');
      s.run(1600);
      const arrived = s.pose();
      s.run(HOVER_DELAY_MS - 500); // still inside the pause
      expect(s.pose().az).toBeCloseTo(arrived.az, 5);
      expect(s.modes).toEqual(['tilt']);
      s.run(1500); // pause over
      expect(s.modes).toEqual(['tilt', 'orbit']);
      const a1 = s.pose().az;
      s.run(3000);
      expect(s.pose().az).toBeGreaterThan(a1 + 0.5); // drifting round
      expect(s.pose().tx).toBeCloseTo(KANDY.cx, 5); // still centred on the district
    });

    it('flies back to the top-down view when it is closed, even while hovering', () => {
      s.cam.select('Kandy');
      s.run(6000);
      expect(s.cam.state.kind).toBe('hover');
      s.cam.select(null);
      expect(s.modes.at(-1)).toBe('top');
      s.run(1800);
      const p = s.pose();
      expect(p.polar).toBeCloseTo(TOP_POLAR, 3);
      expect(p.fov).toBe(FOV.top);
      expect(p.tx).toBeCloseTo(0, 5);
      expect(Math.cos(p.az)).toBeGreaterThan(0.99); // north is up again, whatever turns the hover had made
      expect(s.cam.state.kind).toBe('free');
    });

    it('closing nothing does nothing', () => {
      const before = s.pose();
      s.cam.select(null);
      s.run(2000);
      expect(s.pose()).toEqual(before);
      expect(s.modes).toEqual([]);
    });

    it('moves straight from one district to another', () => {
      s = setup();
      s.cam = createCameraController({
        camera: s.camera, controls: s.controls, now: s.tick.bind(null), onMode: () => {},
        boxes: new Map([['Kandy', KANDY], ['Galle', { cx: 0.1, cz: 1.4, w: 0.15, h: 0.2 }]]),
      });
      s.cam.start();
      s.cam.select('Kandy');
      s.cam.select('Galle');
      expect(s.cam.state.focus).toBe('Galle');
    });
  });

  describe('taking the controls', () => {
    it('stops the hover as soon as someone drags, and leaves the camera where it was', () => {
      s.cam.select('Kandy');
      s.run(6000);
      s.cam.userMoved();
      expect(s.cam.state.kind).toBe('free');
      expect(s.modes.at(-1)).toBe('free');
      const frozen = { ...s.camera.position };
      s.run(3000);
      expect({ ...s.camera.position }).toEqual(frozen);
    });

    it('a drag during the zoom-in cancels it, and no hover follows', () => {
      s.cam.select('Kandy');
      s.run(700);
      s.cam.userMoved();
      s.run(6000);
      expect(s.cam.state.kind).toBe('free');
      expect(s.modes).not.toContain('orbit');
    });
  });

  describe('the camera buttons', () => {
    it('Tilt flies to the classic 3D angle', () => {
      s.cam.go('tilt');
      s.run(1400);
      const p = s.pose();
      expect(p.fov).toBe(FOV.tilt);
      expect(p.polar).toBeCloseTo(0.84, 2);
      expect(s.modes).toEqual(['tilt']);
    });

    it('Orbit tilts, then turns slowly round the island until someone takes over', () => {
      s.cam.go('orbit');
      s.run(1400);
      expect(s.cam.state.kind).toBe('orbit');
      const a = s.pose().az;
      s.run(5000);
      expect(s.pose().az).toBeGreaterThan(a + 0.5);
      s.cam.userMoved();
      expect(s.cam.state.kind).toBe('free');
    });

    it('Top returns to the top-down view from anywhere', () => {
      s.cam.go('orbit');
      s.run(5000);
      s.cam.go('top');
      s.run(1400);
      expect(s.pose().polar).toBeCloseTo(TOP_POLAR, 3);
      expect(s.cam.state.kind).toBe('free');
      expect(s.modes.at(-1)).toBe('top');
    });

    it('with a district open they act on that district, and Orbit means hover now', () => {
      s.cam.select('Kandy');
      s.run(1600);
      s.cam.go('top');
      s.run(1400);
      expect(s.pose().fov).toBe(FOV.top);
      expect(s.pose().tx).toBeCloseTo(KANDY.cx, 5);
      s.cam.go('orbit');
      s.run(1400);
      expect(s.cam.state.kind).toBe('hover');
    });
  });

  describe('the idle show', () => {
    it('starts after a long enough wait with no input, and not before', () => {
      s.run(IDLE_MS - 1000);
      expect(s.cam.state.kind).toBe('free');
      s.run(2000);
      expect(s.cam.state.kind).toBe('show');
      expect(s.modes.at(-1)).toBe('show');
    });

    it('flies low over the island: much closer than the overview, with a wider lens', () => {
      s.run(IDLE_MS + 500);
      const start = s.pose().radius;
      s.run(3500);
      const p = s.pose();
      expect(p.radius).toBeLessThan(start / 3);
      expect(p.fov).toBeGreaterThan(FOV.tilt + 5); // the smooth path may overshoot the 50 degree lens a little
      expect(p.fov).toBeLessThan(60);
      expect(p.polar).toBeGreaterThan(1);
    });

    it('any input ends it and flies back to the top view', () => {
      s.run(IDLE_MS + 5000);
      expect(s.cam.state.kind).toBe('show');
      s.cam.activity();
      expect(s.modes.at(-1)).toBe('top');
      s.run(1900);
      expect(s.pose().polar).toBeCloseTo(TOP_POLAR, 3);
      expect(s.pose().fov).toBe(FOV.top);
    });

    it('finishes by itself and returns to the top view', () => {
      s.run(IDLE_MS + SHOW_SECONDS * 1000 + 500);
      expect(s.modes).toContain('show');
      s.run(2000);
      expect(s.modes.at(-1)).toBe('top');
      expect(s.pose().polar).toBeCloseTo(TOP_POLAR, 3);
      expect(s.cam.state.kind).toBe('free');
    });

    it('chains a different show after a short gap, like a screen saver, until someone touches the map', () => {
      s.run(IDLE_MS + 500);
      const first = s.cam.state.show.id;
      expect(first).toBe('coast');
      s.run(SHOW_SECONDS * 1000 + 100); // first show over, flying back to the top
      expect(s.modes.at(-1)).toBe('top');
      s.run(SHOW_GAP_MS + 2500); // the short gap, not another 25 seconds
      expect(s.cam.state.kind).toBe('show');
      expect(s.cam.state.show.id).not.toBe(first);
      s.cam.activity();
      expect(s.modes.at(-1)).toBe('top');
      s.run(5000);
      expect(s.cam.state.kind).toBe('free'); // touched: back to waiting the full idle time
      s.run(IDLE_MS - 7000);
      expect(s.cam.state.kind).toBe('free');
      s.run(9000);
      expect(s.cam.state.kind).toBe('show');
    });

    it('plays every kind of show over a long idle spell, in random order and never the same one twice running', () => {
      let n = 0;
      const rng = () => {
        n += 1;
        return ((n * 0.6180339887) % 1);
      };
      s = setup({ random: rng, boxes: new Map([['Kandy', KANDY], ['Galle', { cx: 0.1, cz: 1.4, w: 0.15, h: 0.2 }]]) });
      const seen = [];
      let last = null;
      for (let i = 0; i < 4000; i += 1) {
        s.run(1000);
        const id = s.cam.state.show?.id;
        if (s.cam.state.kind === 'show' && id !== last) {
          seen.push(id);
          last = id;
        }
      }
      expect(new Set(seen)).toEqual(new Set(SHOW_IDS));
      for (let i = 1; i < seen.length; i += 1) expect(seen[i]).not.toBe(seen[i - 1]);
    });

    it('a tour goes to districts the map has, and falls back to the coast show when it has fewer than two', () => {
      const galle = { cx: 0.1, cz: 1.4, w: 0.15, h: 0.2 };
      s = setup({ random: () => 0.99, boxes: new Map([['Kandy', KANDY], ['Galle', galle]]) }); // 0.99 picks the last show: the tour
      s.cam.playShow();
      expect(s.cam.state.show.id).toBe('tour');
      const stops = s.cam.state.show.frames.filter((f) => Math.abs(f.pose.polar - 0.85) < 1e-9);
      expect(stops.length).toBeGreaterThanOrEqual(2);
      for (const f of stops) expect([KANDY.cx, galle.cx]).toContain(f.pose.tx);

      s = setup({ random: () => 0.99 }); // only Kandy has an outline: nothing to tour
      s.cam.playShow();
      expect(s.cam.state.show.id).toBe('coast');
    });

    it('"play a show now" works with the screen saver switched off, and leaves an open district', () => {
      s.flags.idleShow = false;
      s.cam.select('Kandy');
      s.run(2000);
      s.cam.playShow();
      expect(s.cam.state.kind).toBe('show');
      expect(s.cam.state.focus).toBeNull();
      expect(s.modes.at(-1)).toBe('show');
      s.cam.select(null); // the panel closing afterwards must not cancel the show
      s.run(1000);
      expect(s.cam.state.kind).toBe('show');
    });

    it('a manually played show does not chain into more when the screen saver is off', () => {
      s.flags.idleShow = false;
      s.cam.playShow();
      s.run(SHOW_SECONDS * 1000 + 2500);
      s.run(SHOW_GAP_MS + 5000);
      expect(s.cam.state.kind).toBe('free');
    });

    it('never starts when switched off, while a district is open, in a hidden tab, or while orbiting', () => {
      s.flags.idleShow = false;
      s.run(IDLE_MS * 2);
      expect(s.cam.state.kind).toBe('free');

      s = setup();
      s.cam.select('Kandy');
      s.run(IDLE_MS * 2);
      expect(s.modes).not.toContain('show');

      s = setup();
      s.flags.hidden = true;
      s.run(IDLE_MS * 2);
      expect(s.cam.state.kind).toBe('free');

      s = setup();
      s.cam.go('orbit');
      s.run(IDLE_MS * 2);
      expect(s.modes).not.toContain('show');
    });

    it('is restarted by input, so a busy person never sees it', () => {
      for (let i = 0; i < 6; i += 1) {
        s.run(IDLE_MS / 2);
        s.cam.activity();
      }
      expect(s.cam.state.kind).toBe('free');
      expect(s.modes).not.toContain('show');
    });
  });

  describe('resizing', () => {
    it('re-frames the resting view for the new screen shape', () => {
      const wide = s.pose().radius;
      s.camera.aspect = 0.5; // a phone held upright
      s.cam.refit();
      expect(s.pose().radius).toBeGreaterThan(wide);
    });

    it('leaves a camera the person has moved alone', () => {
      s.cam.userMoved();
      const before = { ...s.camera.position };
      s.camera.aspect = 0.5;
      s.cam.refit();
      expect({ ...s.camera.position }).toEqual(before);
    });
  });

  describe('reduced motion', () => {
    it('jumps instead of gliding, and never hovers or plays the show', () => {
      s = setup({ reduce: true });
      s.cam.select('Kandy');
      expect(s.pose().tx).toBeCloseTo(KANDY.cx, 5); // already there, no tween
      s.run(HOVER_DELAY_MS + 3000);
      expect(s.cam.state.kind).toBe('free');
      s.cam.select(null);
      expect(s.pose().polar).toBeCloseTo(TOP_POLAR, 3);
      s.run(IDLE_MS * 2);
      expect(s.modes).not.toContain('show');
    });
  });
});
