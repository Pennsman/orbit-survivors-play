// Beaming down and up. A run starts with the player flashing in high above the landing pad and settling out
// of the beam onto it. Leaving: stand on the pad for HOLD seconds while the portal powers up, then rays of
// light stretch space and the player upward and they flash out of existence, arriving at the station.
import * as THREE from 'three';
import { PAD_RADIUS } from '../core/config.js?v=960f7a5';

export const HOLD = 3;          // seconds on the pad before the portal takes you
const LAUNCH = 1.25;            // the stretch upward
const FLASH = 0.4;              // the flash out
const SETTLE_FRAMES = 12;       // beaming down waits this many drawn frames, so the planet is there first
const UNVEIL = 0.3;             // and the dark over them lifts this quickly
const ARRIVE_FLASH = 0.35;      // beaming down: the flash in
const DESCEND = 1.1;            // and the settle onto the pad
const REARM = PAD_RADIUS + 0.5; // after a visit, step this far off the pad before it works again
const RAYS = 40;
const STREAKS = 48;
const BLUE = new THREE.Color(0x8fe6ff);
const WHITE = new THREE.Color(0xffffff);
const fract = (v) => v - Math.floor(v);

const CSS = `
.extract-meter { position: absolute; left: 50%; top: 27%; width: 124px; height: 124px; margin: -62px 0 0 -62px; border-radius: 50%; pointer-events: none;
  display: grid; place-content: center; text-align: center; font: 700 11px/1.1 system-ui, sans-serif; letter-spacing: 0.06em; color: #dff6ff;
  text-shadow: 0 0 8px #3cc8ff, 0 1px 3px #000; }
.extract-meter[hidden] { display: none; }
.extract-meter b { display: block; font: 800 34px/1 var(--display); }
.extract-flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 30; }
.extract-veil { position: absolute; inset: 0; background: #05060c; opacity: 0; pointer-events: none; z-index: 29; }
`;

/** Pure timing, kept apart so it can be tested: what the portal is doing after `charge` seconds on the pad. */
export const chargeShare = (charge) => Math.min(1, Math.max(0, charge / HOLD));

export function createExtraction(game, { avatar, onArrive }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const meter = document.createElement('div');
  meter.className = 'extract-meter';
  meter.hidden = true;
  const flashScreen = document.createElement('div');
  flashScreen.className = 'extract-flash';
  const veil = document.createElement('div');
  veil.className = 'extract-veil';
  game.uiRoot.append(meter, veil, flashScreen);

  const additive = (opacity = 1) => new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const root = new THREE.Group();
  root.visible = false;

  // Glowing floor and a ring that fills as the portal charges.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(PAD_RADIUS, 48).rotateX(-Math.PI / 2), additive(0));
  floor.material.color.copy(BLUE);
  floor.position.y = 0.12;
  const arc = new THREE.Mesh(new THREE.RingGeometry(PAD_RADIUS - 0.75, PAD_RADIUS - 0.2, 64, 1, Math.PI / 2, -Math.PI * 2).rotateX(-Math.PI / 2), additive(0.95));
  arc.material.color.copy(WHITE);
  arc.position.y = 0.16;
  const arcIndices = arc.geometry.index.count;

  // Shafts of light rising from the pad; at the end they close in on the player and reach for the sky.
  const rays = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16).translate(0, 0.5, 0), additive(0.75), RAYS);
  rays.frustumCulled = false;
  const rayAt = Array.from({ length: RAYS }, (_, i) => ({
    angle: (i / RAYS) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2,
    radius: PAD_RADIUS * (0.35 + 0.6 * fract(Math.sin(i * 12.9898) * 43758.5453)),
    phase: i * 1.7,
    width: 0.6 + ((i * 37) % 10) / 10,
  }));
  // Fast streaks running up past the player, as if space itself were pulled upward.
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, 0.5, 0), additive(0.9), STREAKS);
  streaks.frustumCulled = false;
  const streakAt = Array.from({ length: STREAKS }, (_, i) => ({ angle: i * 2.39996, radius: 0.6 + (i % 7) * 0.45, offset: (i * 0.618) % 1 }));
  // The beam that carries the player off, and the flash they vanish in.
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), additive(0));
  beam.material.color.copy(BLUE);
  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), additive(0));
  root.add(floor, arc, rays, streaks, beam, flash);
  game.addBent(root);

  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const tint = new THREE.Color();

  let charge = 0;     // seconds stood on the pad
  let armed = false;  // only after stepping off the pad, so arriving from the station does not send you back
  let stage = 'idle'; // 'idle' | 'launch' | 'arrive'
  let t = 0;          // seconds into the launch
  let clock = 0;
  let settling = 0;   // frames still to draw before the arrival starts

  function reset() {
    charge = 0;
    stage = 'idle';
    armed = false;
    t = 0;
    settling = 0;
    root.visible = false;
    meter.hidden = true;
    flashScreen.style.opacity = 0;
    veil.style.opacity = 0;
    avatar.root.visible = true;
    avatar.root.scale.set(1, 1, 1);
    avatar.root.position.y = 0;
    game.resume('extract');
  }
  /** A new run: the player beams down onto the pad. The weapon demo just starts. */
  function beamDown() {
    reset();
    if (game.demo) return;
    stage = 'arrive';
    t = 0;
    settling = SETTLE_FRAMES;
    veil.style.opacity = 1;
    avatar.root.visible = false;
    game.pause('extract');
  }
  game.events.on('run:reset', beamDown);

  function launch() {
    stage = 'launch';
    t = 0;
    meter.hidden = true;
    game.pause('extract');
    game.events.emit('extract:launch');
  }

  function finish() {
    reset();
    onArrive();
  }

  /**
   * Draws everything for a charge share `p` (0..1), beam share `l` (0..1), fade-out `f` (0..1) and the
   * white burst's share `burst` (0..1; 0 for none).
   */
  function draw(p, l, f, burst = f) {
    const { player, map } = game;
    const cx = map.start.x - player.x;
    const cz = map.start.z - player.z;
    root.visible = p > 0 || l > 0;
    if (!root.visible) return;
    const pulse = 0.5 + 0.5 * Math.sin(clock * (6 + p * 14));
    floor.position.set(cx, 0.12, cz);
    floor.material.opacity = (0.05 + p * 0.25 + pulse * 0.06 * p) * (1 - l);
    arc.position.set(cx, 0.16, cz);
    arc.geometry.setDrawRange(0, Math.floor(arcIndices * p / 6) * 6);
    arc.material.opacity = 1 - l;

    // Rays: grow taller and brighter with the charge, then converge on the player and shoot skyward.
    const converge = l * l;
    for (let i = 0; i < RAYS; i++) {
      const r = rayAt[i];
      const live = Math.min(1, Math.max(0, p * 1.4 - (i / RAYS) * 0.4)); // they light up one after another
      const angle = r.angle + clock * (0.2 + p * 0.8 + l * 6);
      const radius = r.radius * (1 - converge * 0.92);
      const x = cx * (1 - converge) + Math.cos(angle) * radius;
      const z = cz * (1 - converge) + Math.sin(angle) * radius;
      const flicker = 0.75 + 0.25 * Math.sin(clock * 23 + r.phase);
      const height = live * (2 + p * 9 + Math.sin(clock * 3 + r.phase) * 1.2) + l * 70;
      const width = r.width * (0.4 + live * 0.8) * (1 - l * 0.6);
      matrix.compose(spot.set(x, 0, z), turn.identity(), size.set(width, Math.max(0.001, height), width));
      rays.setMatrixAt(i, matrix);
      rays.setColorAt(i, tint.copy(BLUE).lerp(WHITE, 0.3 + l * 0.7).multiplyScalar(live * flicker * (1 - f)));
    }
    rays.instanceMatrix.needsUpdate = true;
    rays.instanceColor.needsUpdate = true;

    // Streaks: appear in the last stretch of charging and race upward during the launch.
    const warp = Math.max(0, (p - 0.6) / 0.4) * 0.6 + l;
    for (let i = 0; i < STREAKS; i++) {
      const s = streakAt[i];
      const rise = (s.offset + clock * (0.6 + warp * 2.5)) % 1;
      const radius = s.radius * (1 - l * 0.5);
      const length = 1 + warp * 9;
      matrix.compose(spot.set(Math.cos(s.angle) * radius, rise * (6 + warp * 18), Math.sin(s.angle) * radius),
        turn.identity(), size.set(1, length, 1));
      streaks.setMatrixAt(i, matrix);
      streaks.setColorAt(i, tint.copy(WHITE).multiplyScalar(Math.min(1, warp) * Math.sin(rise * Math.PI) * (1 - f)));
    }
    streaks.instanceMatrix.needsUpdate = true;
    streaks.instanceColor.needsUpdate = true;

    // The carrying beam narrows onto the player.
    beam.scale.set(2.2 - l * 1.6, 90, 2.2 - l * 1.6);
    beam.material.opacity = l * (0.16 + pulse * 0.08) * (1 - f);
    // The flash: a burst of white where the player was.
    flash.position.set(0, 1.4 + l * 4, 0);
    flash.scale.setScalar(0.1 + burst * 7);
    flash.material.opacity = burst > 0 ? (1 - burst) * 1.2 : 0;
  }

  return {
    /** Drops any beaming at once (the station was opened straight from a menu). */
    skip: reset,
    /** Call every frame on the planet (not on the station). */
    update(dt) {
      clock += dt;
      const { player, map } = game;
      if (stage === 'arrive') {
        // Terrain, weather and plants are built and drawn under the dark before anything happens.
        if (settling > 0) {
          avatar.root.visible = false;
          if (--settling === 0) game.events.emit('extract:arrive');
          return;
        }
        // The reverse of leaving: a flash high up, then the player drops out of the beam, unstretching.
        t += dt;
        veil.style.opacity = String(Math.max(0, 1 - t / UNVEIL));
        const burst = Math.min(1, t / ARRIVE_FLASH);
        const d = Math.min(1, Math.max(0, (t - ARRIVE_FLASH * 0.5) / DESCEND));
        const l = 1 - d;
        const e = l * l * (3 - 2 * l);
        avatar.root.scale.set(1 - e * 0.85, 1 + e * 5, 1 - e * 0.85);
        avatar.root.position.y = e * e * 5;
        avatar.root.visible = burst > 0.3;
        flashScreen.style.opacity = burst < 1 ? String(Math.sin(burst * Math.PI) * 0.55) : 0;
        draw(0, l, 0, burst < 1 ? burst : 0);
        if (d >= 1) reset();
        return;
      }
      if (stage === 'launch') {
        t += dt;
        const l = Math.min(1, t / LAUNCH);
        const f = Math.max(0, (t - LAUNCH) / FLASH);
        // Stretched thin and tall, pulled up into the beam.
        const e = l * l * (3 - 2 * l);
        avatar.root.scale.set(1 - e * 0.85, 1 + e * 5, 1 - e * 0.85);
        avatar.root.position.y = e * e * 5;
        avatar.root.visible = f < 0.08;
        flashScreen.style.opacity = f > 0 ? String(Math.sin(Math.min(1, f) * Math.PI) * 0.9) : 0;
        draw(1, l, Math.min(1, f));
        if (f >= 1) finish();
        return;
      }
      const distance = Math.hypot(player.x - map.start.x, player.z - map.start.z);
      if (distance > REARM) armed = true;
      if (!player.alive) charge = 0;
      else if (!game.isPaused()) {
        if (armed && !game.demo && distance <= PAD_RADIUS) charge += dt; // the weapon demo never leaves
        else charge = Math.max(0, charge - dt * 3); // stepping off drains it quickly
      }
      const p = chargeShare(charge);
      meter.hidden = !(p > 0 && armed && distance <= PAD_RADIUS);
      if (!meter.hidden) meter.innerHTML = `Beaming up<b>${Math.max(0, HOLD - charge).toFixed(1)}</b>`;
      draw(p, 0, 0);
      if (charge >= HOLD) launch();
    },
    /** How far along the hold is, 0..1. */
    get progress() { return chargeShare(charge); },
    get launching() { return stage === 'launch'; },
    get arriving() { return stage === 'arrive'; },
  };
}
