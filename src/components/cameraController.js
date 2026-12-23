import {
  HOVER_DELAY_MS, IDLE_MS, SHOW_GAP_MS,
  buildShow, ease, focusPose, hoverPose, lerpPose, orbitPose, overviewPose, pickShowId, poseFromCamera, poseToPosition, sampleKeyframes, shortestAz,
} from './cameraRig';

/**
 * The map camera's behaviour: fly-to a district, hover around it, return to the top view, auto-orbit and the screen saver
 * (random camera shows that start after a while without input and keep going, one after another, until someone touches the map).
 * It only touches `camera` and `controls` through a few properties (position.set, target.set, fov, aspect,
 * updateProjectionMatrix), so tests can drive it with plain objects and a fake clock.
 *
 *   kind: 'free'  OrbitControls steers (a fly-to tween may be running)
 *         'orbit' | 'hover' | 'show'  this controller steers
 *   ui:   what the camera buttons should show: 'top' | 'tilt' | 'orbit' | 'show' | 'free'
 */
export function createCameraController({
  camera, controls, boxes,
  reduce = false,
  now = () => performance.now(),
  random = Math.random,
  isIdleShowOn = () => true,
  isHidden = () => false,
  onMode = () => {},
}) {
  const rig = { kind: 'free', ui: 'top', tween: null, base: null, kt0: 0, focus: null, pending: null, show: null, lastShow: null, showT0: 0, lastInput: now(), touched: false };
  const aspectNow = () => camera.aspect || 1.6;
  const overview = (mode) => overviewPose(mode, aspectNow());

  const report = (mode) => {
    if (rig.ui === mode) return;
    rig.ui = mode;
    onMode(mode);
  };
  const readPose = () => poseFromCamera(camera.position, controls.target, camera.fov);
  const applyPose = (pose) => {
    const pos = poseToPosition(pose);
    camera.position.set(pos.x, pos.y, pos.z);
    controls.target.set(pose.tx, pose.ty, pose.tz);
    if (Math.abs(camera.fov - pose.fov) > 1e-3) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  };

  // Glide from wherever the camera is now; `then(pose)` runs on arrival. Reduced motion jumps instead.
  const flyTo = (pose, ms, then) => {
    const from = readPose();
    const to = { ...pose, az: shortestAz(from.az, pose.az) };
    rig.kind = 'free';
    rig.pending = null;
    rig.touched = false;
    if (reduce) {
      rig.tween = null;
      applyPose(to);
      then?.(to);
    } else {
      rig.tween = { from, to, t0: now(), dur: ms, then };
    }
  };

  // The camera buttons. With a district open they act on that district, otherwise on the whole island.
  const go = (mode) => {
    const view = mode === 'top' ? 'top' : 'tilt';
    const pose = rig.focus ? focusPose(boxes.get(rig.focus), aspectNow(), view) : overview(view);
    report(mode);
    flyTo(pose, 1300, (to) => {
      if (mode === 'orbit' && !reduce) {
        rig.kind = rig.focus ? 'hover' : 'orbit';
        rig.base = to;
        rig.kt0 = now();
      }
    });
  };

  // Open a district: zoom in, then (after a short pause) hover around it. Closing it returns to the top view.
  const select = (name) => {
    if (!name) {
      if (!rig.focus) return;
      rig.focus = null;
      report('top');
      flyTo(overview('top'), 1700);
      return;
    }
    const box = boxes.get(name);
    if (!box) return;
    rig.focus = name;
    report('tilt');
    flyTo(focusPose(box, aspectNow(), 'tilt'), 1500, (to) => {
      if (!reduce) rig.pending = { at: now() + HOVER_DELAY_MS, base: to };
    });
  };

  // `natural`: the show ran to its end. The screen saver then waits only a short gap before the next one, whereas an
  // interrupted show (any input) restarts the full inactivity wait.
  const endShow = (natural = false) => {
    rig.lastInput = natural ? now() - IDLE_MS + SHOW_GAP_MS : now();
    report('top');
    flyTo(overview('top'), 1800);
  };
  const startShow = (id) => {
    const show = buildShow(id ?? pickShowId(random, rig.lastShow), { aspect: aspectNow(), from: readPose(), boxes, rng: random });
    rig.show = show;
    rig.lastShow = show.id;
    rig.kind = 'show';
    rig.tween = null;
    rig.showT0 = now();
    report('show');
  };
  // "Play a show now" from the menu: works with the screen saver off, and leaves any open district.
  const playShow = () => {
    rig.focus = null;
    rig.pending = null;
    startShow();
  };

  // The person is steering (a drag or a zoom): stop whatever the camera was doing and hand over to OrbitControls.
  const userMoved = () => {
    rig.lastInput = now();
    if (rig.kind === 'show') {
      endShow();
      return;
    }
    rig.tween = null;
    rig.pending = null;
    rig.kind = 'free';
    rig.touched = true;
    report('free');
  };
  // Any input at all (also over the buttons, or the keyboard) restarts the inactivity clock and ends the show.
  const activity = () => {
    rig.lastInput = now();
    if (rig.kind === 'show') endShow();
  };

  // Called every frame.
  const drive = (tNow = now()) => {
    let pose = null;
    if (rig.tween) {
      const tw = rig.tween;
      const k = Math.min((tNow - tw.t0) / tw.dur, 1);
      pose = lerpPose(tw.from, tw.to, ease(k));
      if (k >= 1) {
        rig.tween = null;
        tw.then?.(tw.to);
      }
    } else if (rig.kind === 'orbit') {
      pose = orbitPose(rig.base, (tNow - rig.kt0) / 1000);
    } else if (rig.kind === 'hover') {
      pose = hoverPose(rig.base, (tNow - rig.kt0) / 1000);
    } else if (rig.kind === 'show') {
      const secs = (tNow - rig.showT0) / 1000;
      if (secs >= rig.show.seconds) endShow(true);
      else pose = sampleKeyframes(rig.show.frames, secs);
    } else if (rig.pending && tNow >= rig.pending.at) {
      rig.kind = 'hover';
      rig.base = rig.pending.base;
      rig.kt0 = tNow;
      rig.pending = null;
      report('orbit');
    } else if (isIdleShowOn() && !reduce && !rig.focus && !isHidden() && tNow - rig.lastInput > IDLE_MS) {
      startShow();
    }
    if (pose) applyPose(pose);
  };

  // After a resize, re-frame the resting view for the new shape (unless the person has moved the camera).
  const refit = () => {
    if (rig.kind !== 'free' || rig.tween || rig.touched || rig.pending) return;
    if (rig.ui !== 'top' && rig.ui !== 'tilt') return;
    applyPose(rig.focus ? focusPose(boxes.get(rig.focus), aspectNow(), rig.ui) : overview(rig.ui));
  };

  // The map opens looking straight down, north up.
  const start = () => applyPose(overview('top'));

  return { select, go, playShow, userMoved, activity, drive, refit, start, state: rig, readPose };
}
