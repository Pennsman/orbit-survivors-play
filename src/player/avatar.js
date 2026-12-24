import * as THREE from 'three';
import { PLAYER_RADIUS, MAX_SHIELDS } from '../core/config.js?v=96c8b47';
import { ABILITIES } from '../combat/abilities.js?v=96c8b47';
import { bendScene } from '../horizonBend.js?v=96c8b47';
import { buildCharacter, poseCharacter, loadCharacter, strideRate } from './characters.js?v=96c8b47';
import { currentLook } from '../models/figure.js?v=96c8b47';
import { createWetSteps } from './wetSteps.js?v=96c8b47';
import { createMotes } from './motes.js?v=96c8b47';
import { levelView } from '../levels/views.js?v=96c8b47';

const GLOW = 0x5ee6ff;
const HURT = new THREE.Color(0xff1030);

const AIM_RANGE = 24;
const PUFFS = 14;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent easing factor. */
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * The chosen character at the render origin, with the pickup radius drawn on the ground. The legs follow
 * the movement while the upper body turns to aim the blaster at the nearest enemy.
 */
export function createAvatar(game, combat) {
  const flat = (color, opacity) =>
    new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide });

  function part(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  let rig = null;

  // ---- Ground markers: a bright halo with an arrow showing the facing. ----
  const markers = new THREE.Group();
  const lie = (mesh) => {
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  };
  const inner = PLAYER_RADIUS * 1.35;
  lie(part(markers, new THREE.CircleGeometry(inner, 32), flat(GLOW, 0.2), 0, 0.07, 0));
  lie(part(markers, new THREE.RingGeometry(inner, PLAYER_RADIUS * 1.6, 32), flat(GLOW, 0.95), 0, 0.08, 0));
  const arrow = new THREE.BufferGeometry();
  arrow.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 1.45, 0, 0, 2.15, 0.5, 0, 1.45], 3));
  part(markers, arrow, flat(GLOW, 0.95), 0, 0.09, 0);

  // A soft blob shadow under the feet, shrinking and fading as the body leaves the ground.
  const shadowTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d');
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0.75)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  })();
  const shadow = lie(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: shadowTexture, transparent: true, opacity: 0.55, depthWrite: false,
  })));
  shadow.position.y = 0.05;
  shadow.renderOrder = -1;

  const pickupRing = lie(new THREE.Mesh(new THREE.BufferGeometry(), flat(GLOW, 0.24)));
  pickupRing.position.y = 0.06;

  // Overhead pointer drawn over everything, so a crowd cannot hide the player.
  const beaconMaterial = flat(GLOW, 0.9);
  beaconMaterial.depthTest = false;
  const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), beaconMaterial);
  beacon.rotation.x = Math.PI;
  beacon.renderOrder = 10;

  // Dust kicked up by the boots; each puff stays where it was made on the ground.
  const dustGeometry = new THREE.IcosahedronGeometry(1, 0);
  const puffs = Array.from({ length: PUFFS }, () => {
    const mesh = new THREE.Mesh(dustGeometry, flat(0xd8d2e8, 0));
    mesh.visible = false;
    return { mesh, x: 0, z: 0, life: 0 };
  });
  let nextPuff = 0;

  // Shield charges circle the player, one plate each.
  const wardMaterial = flat(0xffd45e, 0.9);
  const wardGeometry = new THREE.CircleGeometry(0.34, 6);
  const wards = Array.from({ length: MAX_SHIELDS }, () => {
    const mesh = new THREE.Mesh(wardGeometry, wardMaterial);
    mesh.visible = false;
    return mesh;
  });

  // On wet ground the boots leave prints and splashes instead of dust.
  const wet = createWetSteps();
  const root = new THREE.Group();
  root.add(wet.group, ...wards);
  root.add(shadow, markers, pickupRing, beacon, ...puffs.map((p) => p.mesh));
  game.addBent(root);
  // Shadok's wounds circle him as blobs of shadow. Added after the bend: they have a shader of their own.
  const motes = createMotes();
  root.add(motes.mesh);

  /** Swaps in the chosen character's model. */
  function dress(id) {
    if (rig?.id === id && rig.style === currentLook()) return;
    if (rig) {
      root.remove(rig.model);
      rig.dispose();
    }
    rig = buildCharacter(id);
    bendScene(rig.model);
    rig.paint();
    root.add(rig.model);
  }
  dress(loadCharacter());
  game.events.on('character:changed', dress);
  game.events.on('look:changed', () => dress(rig.id));

  function kickDust(x, z, spread) {
    const puff = puffs[nextPuff = (nextPuff + 1) % PUFFS];
    puff.x = x + (Math.random() - 0.5) * spread;
    puff.z = z + (Math.random() - 0.5) * spread;
    puff.life = 1;
  }

  let ringRadius = 0;
  let heading = Math.atan2(game.player.dirX, game.player.dirZ);
  let time = 0;
  let stride = 0;
  let step = 0;     // footfalls so far in this stride
  let run = 0;      // 0 standing .. 1 running
  let bank = 0;
  let aim = 0;      // 0 arm swinging .. 1 arm raised
  let aimAngle = 0; // aim direction relative to the heading
  let recoil = 0;
  let hurt = 0;
  let fallen = 0;   // 0 standing .. 1 flat on the ground
  let veil = 0;     // 0 solid .. 1 cloaked
  let health = null;
  let cheer = 0;    // 1 -> 0: a surge of power, lifted on the jets

  function reset() {
    heading = Math.atan2(game.player.dirX, game.player.dirZ);
    stride = step = run = bank = aim = aimAngle = recoil = hurt = fallen = cheer = 0;
    health = null;
    wet.clear();
    motes.clear();
    for (const puff of puffs) {
      puff.life = 0;
      puff.mesh.visible = false;
    }
  }
  game.events.on('run:reset', reset);
  for (const name of ['level:up', 'prisoner:rescued']) game.events.on(name, () => { cheer = 1; });
  // Only guns kick: auras, satellites, traps and drones fire without the arm.
  game.events.on('weapon:fired', ({ recoil: kick }) => { if (kick) recoil = 1; });
  // Where the gun's muzzle is, relative to the player, so shots can leave from it (effectsView).
  game.muzzle = { x: 0, y: 1, z: 0, ready: false };
  const muzzleSpot = new THREE.Vector3();

  /** Direction to the closest enemy worth aiming at, or null. */
  function findTarget() {
    const pool = combat.enemies();
    const { player } = game;
    let best = AIM_RANGE * AIM_RANGE;
    let angle = null;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = dx * dx + dz * dz;
      if (d >= best) continue;
      best = d;
      angle = Math.atan2(dx, dz);
    }
    return angle;
  }

  function animate(dt) {
    const { player, stats } = game;
    time += dt;
    const moving = player.alive && player.moving;
    run += ((moving ? 1 : 0) - run) * ease(moving ? 12 : 8, dt);

    const wanted = Math.atan2(player.dirX, player.dirZ);
    const turn = wrap(wanted - heading);
    if (player.alive) heading += turn * ease(14, dt);
    bank += (clamp(-turn * 0.5, -0.35, 0.35) * run - bank) * ease(10, dt);

    if (moving) stride += dt * strideRate(stats.moveSpeed);
    const landed = Math.floor((stride + Math.PI / 2) / Math.PI);
    if (moving && landed !== step) {
      if (levelView(game.planet.id)?.wetSteps) wet.step(player.x, player.z, heading, landed % 2 ? 1 : -1);
      else kickDust(player.x - player.dirX * 0.3, player.z - player.dirZ * 0.3, 0.7);
    }
    step = landed;

    const target = player.alive ? findTarget() : null;
    aim += ((target === null ? 0 : 1) - aim) * ease(10, dt);
    const relative = target === null ? 0 : clamp(wrap(target - heading), -2.2, 2.2);
    aimAngle += (relative - aimAngle) * ease(14, dt);
    recoil = Math.max(0, recoil - dt * 7);
    cheer = Math.max(0, cheer - dt * 1.5);

    const now = player.hp + player.barrier;
    if (health !== null && now < health - 0.5) hurt = 1;
    health = now;
    hurt = Math.max(0, hurt - dt * 4);
    for (const { material, base } of rig.tinted) {
      material.emissive.copy(base).lerp(HURT, hurt);
      material.color.setRGB(1, 1 - hurt * 0.75, 1 - hurt * 0.7); // the dark parts flush too
    }

    fallen = player.alive ? 0 : Math.min(1, fallen + dt * 1.8);
    const down = fallen * fallen;
    const bounce = fallen > 0 ? Math.abs(Math.sin(fallen * Math.PI * 2)) * (1 - fallen) : 0;

    const bob = poseCharacter(rig, {
      time, stride, run, bank, aim, aimAngle, recoil, hurt, fallen, cheer, alive: player.alive, armed: true,
    });
    const { model, torso, head, legs, arms, flames, flash, gun, veiled } = rig;

    const ability = combat.ability();
    const using = (id) => player.alive && ability.id === id && ability.active > 0;

    // A tucked forward roll while the jets fire.
    const roll = using('jet') ? 1 - ability.active / ABILITIES.jet.duration : 0;
    if (using('jet')) {
      heading = Math.atan2(ability.dirX, ability.dirZ);
      for (const { hip, knee } of legs) {
        hip.rotation.x = -1.6;
        knee.rotation.x = 2.1;
      }
      torso.rotation.x = 0.7;
      for (const flame of flames) {
        flame.visible = true;
        flame.scale.set(1.5, 2.6, 1.5);
      }
    }
    const spin = roll * Math.PI * 2;
    model.rotation.set(spin - down * Math.PI / 2, heading, bank * (1 - fallen));
    // Spins about the body's middle, with a hop.
    const middle = 1.4;
    model.position.set(
      -Math.sin(heading) * Math.sin(spin) * middle,
      down * 0.5 + bounce * 0.7 + middle * (1 - Math.cos(spin)) + Math.sin(roll * Math.PI) * 1.2,
      -Math.cos(heading) * Math.sin(spin) * middle,
    );
    // Seated in the turret, head and shoulders showing above the shield.
    const seated = using('turret');
    if (seated) {
      model.position.y += 0.55;
      torso.rotation.set(0, 0, 0);
      head.rotation.y = 0;
      for (const { shoulder, elbow, side } of arms) {
        shoulder.rotation.set(-1.25, -side * 0.15, side * 0.55);
        elbow.rotation.x = -0.25;
      }
      flash.visible = false;
    }
    if (seated) {
      for (const { hip } of legs) hip.scale.setScalar(0.001);
      gun.visible = false;
    }
    markers.visible = pickupRing.visible = !seated;
    // The shadow stays on the ground under the body.
    const lift = Math.max(0, model.position.y);
    shadow.position.x = model.position.x;
    shadow.position.z = model.position.z;
    shadow.scale.setScalar((seated ? 2.4 : 1.9) / (1 + lift * 0.18));
    shadow.material.opacity = 0.55 / (1 + lift * 0.35) * (1 - veil * 0.7);

    veil += ((using('cloak') ? 1 : 0) - veil) * ease(12, dt);
    const cloaked = veil > 0.02;
    for (const material of veiled) {
      if (material.transparent !== cloaked) {
        material.transparent = cloaked;
        material.depthWrite = !cloaked;
        material.needsUpdate = true;
      }
      material.opacity = 1 - veil * 0.8 + Math.sin(time * 17) * 0.05 * veil;
    }
    const held = player.alive ? player.shields || 0 : 0;
    wards.forEach((ward, i) => {
      ward.visible = i < held;
      if (!ward.visible) return;
      const a = time * 1.8 + (i / held) * Math.PI * 2;
      ward.position.set(Math.cos(a) * 1.7, 1.5 + Math.sin(time * 3 + i) * 0.15, Math.sin(a) * 1.7);
      ward.rotation.y = Math.PI / 2 - a;
    });
    motes.update(dt, rig.id === 'shadok' ? stats.maxHp - player.hp : 0, (1 - veil * 0.8) * (1 - fallen));
    markers.rotation.y = heading;
    beacon.visible = player.alive;
    beacon.position.y = 4.15 + Math.sin(time * 4) * 0.15 + bob * 0.4;

    for (const puff of puffs) puff.life = Math.max(0, puff.life - dt * 2.4);
    wet.update(dt);
  }

  return {
    /** The whole figure and its ground markers, for effects that carry the player off. */
    root,
    /** `portrait`: posed for the title screen, breathing, with none of the ground markers. */
    update(dt, portrait = false) {
      const { player, stats } = game;
      if (stats.pickupRadius !== ringRadius) {
        ringRadius = stats.pickupRadius;
        pickupRing.geometry.dispose();
        pickupRing.geometry = new THREE.RingGeometry(Math.max(ringRadius - 0.14, 0), ringRadius, 96);
      }

      // Frozen while paused, except that a fall always plays out.
      animate(portrait || !game.isPaused() || !player.alive ? dt : 0);
      if (portrait) markers.visible = pickupRing.visible = beacon.visible = motes.mesh.visible = false;
      rig.flash.updateWorldMatrix(true, false);
      rig.flash.getWorldPosition(muzzleSpot);
      Object.assign(game.muzzle, { x: muzzleSpot.x, y: muzzleSpot.y, z: muzzleSpot.z, ready: player.alive && rig.gun.visible });

      wet.draw(player.x, player.z);
      for (const { mesh, x, z, life } of puffs) {
        mesh.visible = life > 0;
        if (!mesh.visible) continue;
        mesh.position.set(x - player.x, 0.15 + (1 - life) * 0.5, z - player.z);
        mesh.scale.setScalar(0.14 + (1 - life) * 0.34);
        mesh.material.opacity = life * 0.45;
      }
    },
  };
}
