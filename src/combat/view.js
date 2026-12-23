// Draws the simulation with instanced meshes.
import * as THREE from 'three';
import { VIEW_RADIUS } from '../core/config.js?v=dab3088';
import { CAPS, WALKER, RUNNER, BRUTE, CARRIER, TOWER, SCATTER, RANK } from './balance.js?v=dab3088';
import { createDamageNumbers } from './damageNumbers.js?v=dab3088';
import { createEffects, missileHeight } from './effectsView.js?v=dab3088';
import { createInstancer } from './instancer.js?v=dab3088';
import { createHazardView } from './hazardView.js?v=dab3088';
import { createBossView } from './bossView.js?v=dab3088';
import { createSignatureView } from './signatureView.js?v=dab3088';
import { createExpansionView } from './expansionView.js?v=dab3088';
import { SPECIAL_MODELS } from './specialModels.js?v=dab3088';
import { ROSTER_MODELS } from './rosters/views.js?v=dab3088';
import { crawler, skitterer, maw, creatureMaterial } from './creatures.js?v=dab3088';
import { moonJelly } from './rosters/pale-reach.view.js?v=dab3088';
import { ENEMY_TYPES } from './balance.js?v=dab3088';
import { paintedMaterial } from './painted.js?v=dab3088';
import { levelView } from '../levels/views.js?v=dab3088';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WHITE = new THREE.Color(0xffffff);
const ICE = new THREE.Color(0x8fe8ff);
const GOLD = new THREE.Color(0xffc233);
const SINGED = new THREE.Color(0xff8a1a);
// Ranked-up creatures (balance.js RANK): a crimson hide and red eyes.
const RANKED = new THREE.Color(0xb0123a);
const RANKED_EYE = new THREE.Color(0xff2a2a);
const REGROW = new THREE.Color(0x5aff6a);
const AIR = new THREE.Color(0x7fe8f2);
const CARRIER_HIDE = new THREE.Color(0x2f8f9c); // dim enough not to bloom
const GEM_TIERS = [
  { min: 6, color: new THREE.Color(0xd77bff), scale: 1.45 },
  { min: 2, color: new THREE.Color(0x6dff8a), scale: 1.15 },
  { min: 0, color: new THREE.Color(0x4fdcff), scale: 0.85 },
];

export function createView(game) {
  const kit = createInstancer(game);
  const { instanced, place, pose, commit, lambert, glow } = kit;
  const effects = createEffects(game, kit);
  const numbers = createDamageNumbers(game);
  const hazards = createHazardView(game, kit);
  const boss = createBossView(game, kit);
  const signature = createSignatureView(game, kit);
  const expansion = createExpansionView(game, kit);
  const color = new THREE.Color();
  let time = 0;
  let dust = 0;

  const BASE_MODELS = [crawler, skitterer, maw, moonJelly];
  // One instanced mesh per kind of enemy, made when it is first seen.
  const enemyMeshes = new Map();
  function bodyMesh(geometry) {
    const attribute = (size) => {
      const made = new THREE.InstancedBufferAttribute(new Float32Array(CAPS.enemies * size), size);
      return made.setUsage(THREE.DynamicDrawUsage);
    };
    geometry.setAttribute('aPhase', attribute(1));
    if (!geometry.userData.painted) return instanced(geometry, creatureMaterial(), CAPS.enemies);
    geometry.setAttribute('aSpin', attribute(1));
    geometry.setAttribute('aTint', attribute(4));
    geometry.setAttribute('aRank', attribute(1));
    return instanced(geometry, paintedMaterial(), CAPS.enemies);
  }
  function meshFor(type) {
    const def = ENEMY_TYPES[type];
    let mesh = enemyMeshes.get(type);
    if (!mesh) {
      const own = SPECIAL_MODELS[def.id] ?? ROSTER_MODELS[def.id] ?? levelView(game.planet.id)?.enemies?.[def.id];
      const geometry = own ? own() : BASE_MODELS[def.slot ?? type]();
      mesh = bodyMesh(geometry);
      enemyMeshes.set(type, mesh);
      // A second stance with a shape of its own (curled up to roll, say).
      if (geometry.userData.alt) {
        geometry.userData.alt.userData.painted = true;
        mesh.userData.alt = bodyMesh(geometry.userData.alt);
        enemyMeshes.set(`${type}:alt`, mesh.userData.alt);
      }
    }
    return mesh;
  }

  // Status colours over a painted body, premultiplied: later effects cover earlier ones.
  const tint = { r: 0, g: 0, b: 0, a: 0 };
  function wash(paint, amount) {
    tint.r = tint.r * (1 - amount) + paint.r * amount;
    tint.g = tint.g * (1 - amount) + paint.g * amount;
    tint.b = tint.b * (1 - amount) + paint.b * amount;
    tint.a = tint.a * (1 - amount) + amount;
  }
  // Two glowing eyes show which way a creature faces.
  const eyes = instanced(new THREE.IcosahedronGeometry(1, 0), glow(), CAPS.enemies * 2);
  const EYE = [
    { x: 0.2, y: 0.92, z: 0.72, size: 0.13 },
    { x: 0.17, y: 0.78, z: 0.98, size: 0.11 },
    { x: 0.36, y: 1.85, z: 0.98, size: 0.17 },
    { x: 0.16, y: 1.12, z: 1, size: 0.11 },
  ];
  // Soft contact shadows: dark in the middle, fading out, so creatures sit on the ground.
  const blob = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 31.5;
    blob.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, (1 - d) * 1.8)))], i * 4);
  }
  const blobMap = new THREE.DataTexture(blob, 64, 64);
  blobMap.magFilter = blobMap.minFilter = THREE.LinearFilter;
  blobMap.needsUpdate = true;
  const shadows = instanced(
    new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
    glow({ color: 0x000000, map: blobMap, transparent: true, opacity: 0.6, depthWrite: false }), CAPS.enemies,
  );
  const iceBlocks = instanced(new THREE.OctahedronGeometry(1.15).translate(0, 0.9, 0), glow({ transparent: true, opacity: 0.4, depthWrite: false }), 80);

  /** Bakes a light from above-left into flat-shaded vertex colours, so unlit pickups still look cut and solid. */
  function faceted(geometry, dark, lightest) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.computeVertexNormals();
    const normal = g.getAttribute('normal');
    const shade = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      const lit = Math.max(0, normal.getX(i) * -0.35 + normal.getY(i) * 0.75 + normal.getZ(i) * 0.55);
      shade.fill(dark + (lightest - dark) * lit, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    return g;
  }
  const gems = instanced(faceted(new THREE.OctahedronGeometry(0.42), 0.42, 1.7), glow({ vertexColors: true }), CAPS.gems);
  // A struck coin: a bevelled rim round a raised face.
  const coins = instanced(mergeGeometries([
    faceted(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 14).rotateX(Math.PI / 2), 0.4, 1),
    faceted(new THREE.CylinderGeometry(0.36, 0.42, 0.2, 14).rotateX(Math.PI / 2), 0.62, 1.55),
  ]), glow({ vertexColors: true }), CAPS.credits);
  // A pool of the pickup's own light on the ground beneath it.
  const pools = instanced(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: blobMap, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending,
  }), CAPS.gems + CAPS.credits + CAPS.air);
  const sacs = instanced(new THREE.IcosahedronGeometry(0.75, 1), glow({ transparent: true, opacity: 0.75 }), CAPS.air);

  // The carrier stays pale cyan everywhere, so it is easy to pick out.
  const baseColors = [new THREE.Color(), new THREE.Color(), new THREE.Color(), CARRIER_HIDE.clone()];
  let baseHex = null;
  function updatePalette() {
    const hex = game.planet.colors?.enemy ?? 0xd8485f;
    if (hex === baseHex) return;
    baseHex = hex;
    baseColors[WALKER].setHex(hex);
    baseColors[RUNNER].setHex(hex).offsetHSL(0.09, 0.05, 0.12);
    baseColors[BRUTE].setHex(hex).offsetHSL(-0.07, 0, -0.14);
  }
  /** A planet's own creature may name its colour; otherwise it takes its kind's. */
  const ownColors = new Map();
  function hideFor(type) {
    const def = ENEMY_TYPES[type];
    if (def.color === undefined) return baseColors[def.slot ?? type];
    if (!ownColors.has(type)) ownColors.set(type, new THREE.Color(def.color));
    return ownColors.get(type);
  }

  // Planet-specific extras (ability visuals and the like), made on the first visit.
  const extras = new Map();
  function extraFor(planetId) {
    if (!extras.has(planetId)) extras.set(planetId, levelView(planetId)?.create?.(game, kit) ?? null);
    return extras.get(planetId);
  }

  const counts = new Map();
  const alts = new Map();
  const limit = VIEW_RADIUS * VIEW_RADIUS;

  function drawEnemies(pool, px, pz) {
    counts.clear();
    alts.clear();
    let eyeCount = 0;
    let iceCount = 0;
    let shadowCount = 0;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const x = e.x - px;
      const z = e.z - pz;
      if (x * x + z * z > limit) continue;
      const def = ENEMY_TYPES[e.type];
      const mesh = meshFor(e.type);
      const n = counts.get(e.type) ?? 0;
      const yaw = Math.atan2(e.faceX, e.faceZ);
      // Newcomers claw their way up out of the ground.
      const grown = Math.min(1, e.age / 0.4);
      const size = (0.3 + 0.7 * grown) * (e.scale ?? 1);
      const hop = Math.abs(Math.sin(e.phase * 0.8)) * 0.14 - (1 - grown) * 0.5;
      const squash = e.flash > 0 ? e.flash * 1.8 : 0;
      const stance = mesh.geometry.userData.pose?.(e);
      const body = stance?.alt ? mesh.userData.alt : mesh;
      const slot = stance?.alt ? alts.get(e.type) ?? 0 : n;
      if (stance?.alt) alts.set(e.type, slot + 1);
      else counts.set(e.type, n + 1);
      const low = stance?.squash ?? 0;
      pose(body, slot, x, hop + (stance?.y ?? 0) * size, z, yaw, stance?.pitch ?? 0,
        size * (1 + squash + low * 0.4), size * (1 - squash - low), size * (1 + squash + low * 0.4));
      body.geometry.attributes.aPhase.array[slot] = e.phase;
      if (body.geometry.attributes.aSpin) body.geometry.attributes.aSpin.array[slot] = e.spin ?? 0;
      place(shadows, shadowCount++, x, 0.09, z, 0, e.radius * 1.25 * size);

      if (body.geometry.userData.painted) {
        tint.r = tint.g = tint.b = tint.a = 0;
        if (e.tag !== null) wash(GOLD, 0.08);
        if (e.rank) {
          if (e.rankKind === 0 && e.rankT >= RANK.regrowAfter && e.hp < e.maxHp) wash(REGROW, 0.35 + Math.sin(time * 8 + i) * 0.15);
        }
        if (e.dotTime > 0) wash(SINGED, 0.35 + Math.sin(time * 20 + i) * 0.25);
        if (e.guarded > 0) wash(ICE, 0.45);
        if (e.haste > 0) wash(GOLD, 0.4);
        if (e.slow > 0) wash(ICE, 0.6);
        if (e.flash > 0) wash(WHITE, Math.min(0.9, e.flash * 9));
        body.setColorAt(slot, WHITE);
        body.geometry.attributes.aTint.array.set([tint.r, tint.g, tint.b, tint.a], slot * 4);
        body.geometry.attributes.aRank.array[slot] = e.rank ? 1 : 0;
      } else {
        color.copy(hideFor(e.type));
        if (e.tag !== null) color.offsetHSL(0, 0.1, -0.08);
        if (e.rank) {
          color.lerp(RANKED, 0.6);
          // A ranked walker glows green while it regrows.
          if (e.rankKind === 0 && e.rankT >= RANK.regrowAfter && e.hp < e.maxHp) color.lerp(REGROW, 0.35 + Math.sin(time * 8 + i) * 0.15);
        }
        if (e.dotTime > 0) color.lerp(SINGED, 0.35 + Math.sin(time * 20 + i) * 0.25);
        if (e.guarded > 0) color.lerp(ICE, 0.45);
        if (e.haste > 0) color.lerp(GOLD, 0.45);
        if (e.slow > 0) color.lerp(ICE, 0.7);
        if (e.flash > 0) color.lerp(WHITE, Math.min(1, e.flash * 10));
        body.setColorAt(slot, color);

        // Plain bodies get two glowing eyes; painted ones have their own.
        const eye = def.eye ?? EYE[def.slot ?? e.type];
        color.copy(e.slow > 0 ? ICE : e.rank ? RANKED_EYE : e.tag !== null ? GOLD : WHITE).multiplyScalar(1.7);
        for (const side of [-1, 1]) {
          const ex = e.faceX * eye.z + e.faceZ * eye.x * side;
          const ez = e.faceZ * eye.z - e.faceX * eye.x * side;
          place(eyes, eyeCount, x + ex * size, hop + eye.y * size, z + ez * size, yaw, eye.size * size);
          eyes.setColorAt(eyeCount++, color);
        }
      }
      if (e.frozen > 0 && iceCount < 80) {
        place(iceBlocks, iceCount, x, 0, z, e.phase, e.radius * 1.1);
        iceBlocks.setColorAt(iceCount++, ICE);
      }
    }
    // Only this planet's meshes are drawn; the rest are emptied.
    for (const mesh of enemyMeshes.values()) mesh.userData.used = 0;
    for (const [type, used] of counts) if (used) meshFor(type).userData.used = used;
    for (const [type, used] of alts) meshFor(type).userData.alt.userData.used = used;
    for (const mesh of enemyMeshes.values()) {
      commit(mesh, mesh.userData.used);
      const { aPhase, aTint, aRank, aSpin } = mesh.geometry.attributes;
      aPhase.needsUpdate = true;
      if (aSpin) aSpin.needsUpdate = true;
      if (aTint) aTint.needsUpdate = aRank.needsUpdate = true;
    }
    commit(eyes, eyeCount);
    commit(shadows, shadowCount);
    commit(iceBlocks, iceCount);
  }

  function drawPickups(sim, px, pz) {
    let n = 0;
    let lit = 0;
    const pool = (x, z, size, tone, strength) => {
      place(pools, lit, x, 0.1, z, 0, size);
      pools.setColorAt(lit++, color.copy(tone).multiplyScalar(strength));
    };
    for (let i = 0; i < sim.gems.count; i++) {
      const gem = sim.gems.items[i];
      const x = gem.x - px;
      const z = gem.z - pz;
      if (x * x + z * z > limit) continue;
      const tier = gem.value >= GEM_TIERS[0].min ? GEM_TIERS[0] : gem.value >= GEM_TIERS[1].min ? GEM_TIERS[1] : GEM_TIERS[2];
      const bob = Math.sin(time * 4 + i) * 0.12;
      place(gems, n, x, 0.65 + bob, z, time * 2 + i, tier.scale, tier.scale * 1.3, tier.scale);
      gems.setColorAt(n++, tier.color);
      pool(x, z, tier.scale * 0.8, tier.color, 0.55);
    }
    commit(gems, n);

    n = 0;
    for (let i = 0; i < sim.credits.count; i++) {
      const coin = sim.credits.items[i];
      const x = coin.x - px;
      const z = coin.z - pz;
      if (x * x + z * z > limit) continue;
      // Thrown coins arc through the air before they settle.
      const height = coin.flight > 0 ? Math.sin((coin.flight / SCATTER.flight) * Math.PI) * 4 : 0;
      place(coins, n, x, 0.8 + height, z, time * (coin.flight > 0 ? 18 : 4) + i, 1);
      coins.setColorAt(n++, GOLD);
      if (!(coin.flight > 0)) pool(x, z, 0.85, GOLD, 0.5);
    }
    commit(coins, n);

    n = 0;
    for (let i = 0; i < sim.air.count; i++) {
      const sac = sim.air.items[i];
      const x = sac.x - px;
      const z = sac.z - pz;
      if (x * x + z * z > limit) continue;
      place(sacs, n, x, 1.1 + Math.sin(time * 3 + i) * 0.25, z, time + i, 1 + Math.sin(time * 6 + i) * 0.1);
      sacs.setColorAt(n++, AIR);
      pool(x, z, 1.4, AIR, 0.6);
    }
    commit(sacs, n);
    commit(pools, lit);
  }

  /** Shakes the camera, more for things close to the player. */
  function shake(amount, x = game.player.x, z = game.player.z) {
    const near = 1 - Math.hypot(x - game.player.x, z - game.player.z) / 55;
    if (near > 0) game.events.emit('shake', amount * near);
  }

  const hitstop = (seconds) => game.events.emit('hitstop', seconds);
  const flare = (amount) => game.events.emit('flare', amount);
  // Per-frame budgets, so a screen full of hits stays cheap and readable.
  let hitFlashes = 0;
  let killWaves = 0;

  /** Turns simulation notifications into particles and camera shake. */
  function fx(kind, x, z, subject) {
    if (kind === 'damage') {
      numbers.add(subject, subject.lastHit, x, z, subject.type === undefined || typeof subject.type === 'string' ? 4.5 : 1.3 + subject.radius);
      return;
    }
    updatePalette();
    extras.get(game.planet.id)?.fx?.(kind, x, z, subject); // a planet may ripple its own water, etc.
    const { burst, blasts } = effects;
    if (kind === 'flame') {
      // Tongues of fire fanned across the cone.
      for (let i = 0; i < 7; i++) {
        const a = subject.angle + (Math.random() - 0.5) * subject.arc * 2;
        const d = 1.5 + Math.random() * (subject.range - 1.5);
        blasts.flash(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.35 + d * 0.11, i % 3 ? 0xff6a10 : 0xffc040, 0.9, 0.22);
      }
      return;
    }
    if (kind === 'repulse') {
      for (let i = -2; i <= 2; i++) {
        const a = subject.angle + (i / 2) * subject.arc;
        blasts.puff(x + Math.cos(a) * 3, z + Math.sin(a) * 3, 0.6, { y: 0.4, spread: 4, life: 0.4, hex: 0x8ad8ff });
      }
      shake(0.18);
      return;
    }
    if (kind === 'burst') {
      burst(x, z, 0xffd45e, 50, 15, 1.2, 1.6);
      blasts.flash(x, z, 4, 0xffb020, 1.4, 0.3);
      blasts.shock(x, z, 9, 0xffc040, 0.4);
      flare(0.2);
      shake(0.25, x, z);
      return;
    }
    if (kind === 'leech') { burst(x, z, 0x7dff6a, 5, 3, 0.6, 1.6); return; }
    if (kind === 'cryoHit') {
      // Ice shatters: pale shards and a puff of frost.
      burst(x, z, 0xdff8ff, 5, 7, 0.45, 1);
      blasts.puff(x, z, 0.3, { y: 1, life: 0.5, hex: 0xbfefff, spread: 1.2, rise: -0.3 });
      return;
    }
    if (kind === 'orbHit') {
      burst(x, z, 0xffb050, 4, 9, 0.6, 1.2);
      blasts.flash(x, z, 1.1, 0xffa23d, 1.2, 0.12);
      return;
    }
    if (kind === 'slice') {
      // A bright cut: glassy splinters thrown along the blade's path.
      burst(x, z, 0xcff0ff, 6, 14, 0.5, 1.1, subject.dirX, subject.dirZ);
      blasts.flash(x, z, 0.8, 0x8ad8ff, 1.1, 0.1);
      return;
    }
    if (kind === 'crit') {
      burst(x, z, 0xffffff, 14, 14, 1.2, 1.2);
      blasts.flash(x, z, 2.4, 0xff3ad0, 1.2, 0.2);
      blasts.shock(x, z, 4.5, 0xff5ae0, 0.26);
      hitstop(0.03);
      shake(0.3, x, z);
      return;
    }
    if (kind === 'splash') { burst(x, z, 0x9aff3a, 10, 7, 0.9, 0.5); return; }
    if (kind === 'reflect') {
      // A shot glancing off the guardian's shield: a blue-white spark and a ripple across the plate.
      burst(x, z, 0xbfe8ff, 4, 12, 0.45, 1.6, subject?.faceX ?? 0, subject?.faceZ ?? 0);
      // Shared with hits: a stream of shots must not pile the flashes into a white blob.
      if (hitFlashes-- > 0) blasts.flash(x, z, 0.6, 0x5fb0ff, 1.6, 0.07);
      return;
    }
    if (kind === 'prisonShot') {
      blasts.flash(x + Math.cos(subject.aim) * 0.9, z + Math.sin(subject.aim) * 0.9, 0.7, 0xff5a3a, subject.y, 0.09);
      return;
    }
    if (kind === 'prisonMortar') {
      blasts.flash(x, z, 1.6, 0xffa040, 3.2, 0.2);
      for (let i = 0; i < 3; i++) blasts.puff(x, z, 0.7, { y: 3.2, life: 0.8, hex: 0x3a3440, spread: 1.5, rise: 3 });
      return;
    }
    if (kind === 'prisonBreak') {
      // The bars burst outward in a green-white flash: whoever was inside is free.
      burst(x, z, 0x7dffb0, 30, 13, 1.3, 2.2);
      burst(x, z, 0xaab0c4, 18, 10, 1.1, 1.4);
      blasts.flash(x, z, 4.5, 0x7dffb0, 1.6, 0.4);
      blasts.shock(x, z, 12, 0x7dffb0, 0.5);
      flare(0.25);
      shake(0.35, x, z);
      return;
    }
    const own = levelView(game.planet.id)?.effects?.[kind];
    if (own) {
      own({ burst, blasts, shake: (amount) => shake(amount, x, z) }, x, z);
      return;
    }
    if (kind === 'hit') {
      // Sparks spray out the far side, away from the player, with a pinpoint flash.
      const dx = x - game.player.x;
      const dz = z - game.player.z;
      const d = Math.hypot(dx, dz) || 1;
      burst(x, z, 0xfff2a0, 3, 11, 0.6, 1, dx / d, dz / d);
      if (hitFlashes-- > 0) blasts.flash(x, z, 0.75, 0xfff0c0, 1, 0.08);
    } else if (kind === 'kill') {
      const hide = hideFor(subject.type);
      const slot = ENEMY_TYPES[subject.type].slot ?? subject.type;
      const big = slot === BRUTE || slot === CARRIER || subject.rank;
      const dx = x - game.player.x;
      const dz = z - game.player.z;
      const d = Math.hypot(dx, dz) || 1;
      burst(x, z, hide, 5 + slot * 3, 10, big ? 2.2 : 1.4);
      burst(x, z, 0xffffff, big ? 8 : 4, 16, 0.7, 1, dx / d, dz / d); // a white-hot splash carried by the shot
      blasts.stain(x, z, subject.radius * (1.1 + Math.random() * 0.6), color.copy(hide).multiplyScalar(0.35));
      blasts.flash(x, z, subject.radius * 1.1, hide, 0.9, 0.18);
      blasts.flash(x, z, subject.radius * 0.8, 0xffffff, 1, 0.09); // the pop
      if (killWaves-- > 0) blasts.shock(x, z, subject.radius * (big ? 4.5 : 3), color.copy(hide).lerp(WHITE, 0.4), big ? 0.36 : 0.24);
      if (big) {
        blasts.explode(x, z, 2.2, hide);
        shake(0.3, x, z);
        hitstop(0.045);
        flare(0.15);
      }
    } else if (kind === 'hurt') {
      burst(x, z, 0xff3355, 12, 8, 1);
      blasts.shock(x, z, 3.5, 0xff2040, 0.25);
      hitstop(0.04);
      shake(0.42);
    } else if (kind === 'ward') {
      // A whole hit turned aside.
      burst(x, z, 0xfff2b0, 26, 14, 1.1, 1.4);
      blasts.flash(x, z, 3, 0xffd45e, 1.3, 0.22);
      shake(0.15);
    } else if (kind === 'ward-ready') blasts.flash(x, z, 1.4, 0x8a6a20, 1.3, 0.25);
    else if (kind === 'dodge') {
      for (let i = 0; i < 4; i++) blasts.puff(x, z, 0.5, { y: 0.9, spread: 5, life: 0.35, hex: 0xdfe8ff });
      burst(x, z, 0xffffff, 8, 11, 0.6, 1.2);
    } else if (kind === 'barrier') {
      burst(x, z, 0x6cc8ff, 10, 8, 0.9);
      blasts.flash(x, z, 1.8, 0x3a86ff, 1.2, 0.2);
      shake(0.2);
    } else if (kind === 'credit') burst(x, z, 0xffd45e, 5, 4, 0.6);
    else if (kind === 'air') {
      burst(x, z, 0x9ff6ff, 26, 9, 1.2, 2);
      blasts.flash(x, z, 2.6, 0x2fbfff, 1.4, 0.35);
    }
    else if (kind === 'gem') blasts.flash(x, z, 0.5, 0x2a6a80, 1.1, 0.14);
    else if (kind === 'spawn') {
      burst(x, z, hideFor(subject.type), 3, 3, 0.8);
      blasts.puff(x, z, subject.radius * 0.7, { y: 0.2, life: 0.5, spread: 2, rise: 1 });
    } else if (kind === 'shot') blasts.flash(x, z, 0.7, 0xb08a18, 1.1, 0.08);
    else if (kind === 'beam') {
      burst(x, z, 0xff8ae6, 4, 6, 0.8);
      blasts.flash(x, z, 1, 0xff4fd8, 1.1, 0.18);
    } else if (kind === 'launch') blasts.puff(x, z, 0.8, { y: 1, spread: 3 });
    else if (kind === 'trail') {
      const y = missileHeight(subject);
      // A smoke trail that billows and drifts, with the odd ember.
      if (Math.random() < 0.7) blasts.puff(x, z, 0.28 + Math.random() * 0.14, { y, life: 0.75, hex: 0x8a8290, spread: 0.6, rise: 0.5 });
      if (Math.random() < 0.25) burst(x, z, 0xffb060, 1, 2, 0.35, y);
    } else if (kind === 'blast') {
      blasts.explode(x, z, 2.6, 0xff7a1e);
      burst(x, z, 0xff9a3d, 20, 15, 1.6);
      flare(0.12);
      shake(0.22, x, z);
    } else if (kind === 'missile') {
      blasts.explode(x, z, 3.6, 0xff6a2a);
      burst(x, z, 0xffd080, 36, 20, 2);
      blasts.shock(x, z, 12, 0xffe0a0, 0.45);
      flare(0.35);
      hitstop(0.05);
      shake(0.5, x, z);
    } else if (kind === 'mortar') {
      blasts.explode(x, z, 3, 0xff2848);
      burst(x, z, 0xff3050, 20, 12, 1.6);
      shake(0.4, x, z);
    } else if (kind === 'structureHit') burst(x, z, 0xffffff, 3, 10, 1.1, 3);
    else if (kind === 'erupt') {
      burst(x, z, baseColors[0], 90, 26, 2.6, 2);
      blasts.explode(x, z, 6, baseColors[0]);
      blasts.shock(x, z, 18, baseColors[0], 0.6);
      flare(0.4);
      hitstop(0.06);
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4;
        blasts.stain(x + Math.cos(a) * (5 + i), z + Math.sin(a) * (5 + i), 1.8, color.copy(baseColors[0]).multiplyScalar(0.3));
      }
      shake(0.9, x, z);
    } else if (kind === 'destroy') {
      burst(x, z, 0xffd45e, 90, 26, 3, 3);
      burst(x, z, 0xffffff, 40, 16, 2, 5);
      blasts.explode(x, z, 7, 0xff8a2a);
      blasts.shock(x, z, 22, 0xffd080, 0.7);
      blasts.shock(x, z, 12, 0xffffff, 0.4);
      flare(0.9);
      hitstop(0.09);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1;
        blasts.explode(x + Math.cos(a) * 4, z + Math.sin(a) * 4, 2.5 + (i % 3), i % 2 ? 0xffc040 : 0xff4a2a);
      }
      shake(1, x, z);
    } else if (kind === 'jet') {
      for (let i = 0; i < 6; i++) blasts.puff(x, z, 0.8, { y: 0.4, spread: 4, life: 0.6 });
      burst(x, z, 0xffa040, 24, 12, 1.4);
      shake(0.25);
    } else if (kind === 'cloak') {
      burst(x, z, 0xc9a0ff, 40, 10, 1.1, 1.4);
      blasts.flash(x, z, 3, 0x8a5cff, 1.4, 0.35);
    } else if (kind === 'sonic') {
      burst(x, z, 0xbdf4ff, 80, 34, 1.5, 1);
      blasts.flash(x, z, 6, 0x4fd8ff, 1.2, 0.4);
      blasts.shock(x, z, 20, 0x9ff0ff, 0.5);
      flare(0.4);
      shake(0.8);
    } else if (kind === 'hazard-meteor') {
      blasts.explode(x, z, 2.4, 0xff7a2a);
      burst(x, z, 0xffb060, 14, 12, 1.3);
      shake(0.2, x, z);
    } else if (kind === 'hazard-vent') burst(x, z, 0xff8020, 8, 6, 1.1, 2);
    else if (kind === 'hazard-frost') burst(x, z, 0xcdf6ff, 8, 7, 0.9, 1.5);
    else if (kind === 'hazard-arc') burst(x, z, 0x8affb0, 5, 8, 0.7, 0.8);
    else if (kind === 'deploy') {
      for (let i = 0; i < 8; i++) blasts.puff(x, z, 0.7, { y: 0.3, spread: 6, life: 0.5 });
      burst(x, z, 0xffd45e, 24, 9, 1);
      shake(0.3);
    } else if (kind === 'rebuild') {
      blasts.flash(x, z, 9, 0x2fbfff, 5, 0.8);
      blasts.shock(x, z, 16, 0x8ff0ff, 0.6);
      flare(0.5);
      burst(x, z, 0x8ff0ff, 60, 18, 2, 4);
      shake(0.35, x, z);
    }
  }

  // Choosing an upgrade lands with a surge of power around the player.
  game.events.on('level:pick', () => {
    const { x, z } = game.player;
    effects.burst(x, z, 0xffe28a, 26, 13, 1.1, 1.2);
    effects.blasts.shock(x, z, 7, 0xffd45e, 0.45);
    effects.blasts.shock(x, z, 4, 0xffffff, 0.3);
    effects.blasts.flash(x, z, 2.4, 0x5ee6ff, 1.2, 0.35);
    flare(0.2);
  });

  return {
    fx,
    clear() {
      numbers.clear();
      effects.clear();
      hazards.clear();
      boss.clear();
      for (const mesh of [...enemyMeshes.values(), eyes, shadows, iceBlocks, gems, coins, sacs, pools]) mesh.count = 0;
      signature.clear();
      expansion.clear();
      for (const extra of extras.values()) extra?.clear?.();
    },
    draw(sim, dt) {
      time += dt;
      hitFlashes = 10;
      killWaves = 8;
      updatePalette();
      const { x, z } = game.player;
      drawEnemies(sim.enemies, x, z);
      drawPickups(sim, x, z);
      // Boots kick up dust.
      dust -= dt;
      if (dt > 0 && game.player.moving && dust <= 0 && !levelView(game.planet.id)?.wetSteps) {
        dust = 0.14;
        const { dirX, dirZ } = game.player;
        effects.blasts.puff(x - dirX * 0.8, z - dirZ * 0.8, 0.28, { y: 0.15, life: 0.45, hex: 0x8a8590, spread: 1.5, rise: 0.8 });
      }
      effects.draw(sim, dt, time, TOWER);
      numbers.draw(dt);
      hazards.draw(sim, dt);
      boss.draw(sim, dt);
      signature.draw(sim, dt);
      expansion.draw(sim, time);
      extraFor(game.planet.id)?.draw?.(sim, dt);
    },
  };
}
