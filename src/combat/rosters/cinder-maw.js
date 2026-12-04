// Cinder Maw's walker, runner and brute: death bursts, burning trails and charges. Pure: no three, no DOM.
//
// Timers here are stamps of e.age, which runs on while a creature is stunned or frozen (update does not),
// so an interrupted attack lapses instead of going off after its warning has faded.

// ---- Cinder Pod: one in six is ripe (bigger, throbbing) and erupts where it dies, after a marked delay. ----
export const POD = Object.freeze({ every: 6, scale: 1.3, throb: 0.09, delay: 1.1, radius: 3.2, damage: 12 });

// ---- Scorch Skate: now and then drops a patch of fire behind it and darts across your path. ----
// e.mode: 0 running, 1 patch marked, 2 burning, 3 burning but has already hurt you.
export const SCORCH = Object.freeze({
  near: 3, far: 15, warn: 0.65, life: 1.9, radius: 2.1, damage: 6,
  sprint: 0.8, speed: 1.35, swerve: 0.85, spark: 0.3, rest: 3, spread: 2,
});

// ---- Basalt Ram: braces, charges down a marked line, then stands winded and easier to hurt. ----
export const RAM = Object.freeze({
  WALK: 0, BRACE: 1, CHARGE: 2, WINDED: 3,
  near: 4, far: 13, brace: 0.9, charge: 0.85, speed: 4.2, winded: 1.3, exposed: 1.35,
  rest: 3.5, spread: 2.5, slack: 0.2,
});

function skateUpdate(e, api, dt, move) {
  if (e.mode === 0) {
    // No patch while a decoy has its attention (stop 0).
    if (e.age < e.clock || move.stop <= 0 || move.distance < SCORCH.near || move.distance > SCORCH.far) return;
    e.mode = 1;
    e.clock = e.age;
    e.aimX = e.x;
    e.aimZ = e.z;
    api.ring('hostile', e.x, e.z, SCORCH.radius, SCORCH.warn);
    api.fx('hazard-vent', e.x, e.z);
    return;
  }
  const t = e.age - e.clock;
  if (t >= SCORCH.life) {
    e.mode = 0;
    e.clock = e.age + SCORCH.rest + api.rng() * SCORCH.spread;
    return;
  }
  if (t < SCORCH.sprint) {
    move.speed *= SCORCH.speed;
    if (move.distance > 4) {
      const turn = SCORCH.swerve * e.side;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const { hx, hz } = move;
      move.hx = hx * cos - hz * sin;
      move.hz = hx * sin + hz * cos;
    }
  }
  if (t < SCORCH.warn) return;
  if (e.mode === 1) {
    e.mode = 2;
    api.ring('hostile', e.aimX, e.aimZ, SCORCH.radius, SCORCH.life - t);
    api.fx('hazard-vent', e.aimX, e.aimZ);
  } else if (Math.floor(t / SCORCH.spark) !== Math.floor((t - dt) / SCORCH.spark)) {
    api.fx('hazard-vent', e.aimX, e.aimZ);
  }
  if (e.mode !== 2) return;
  const x = api.player.x - e.aimX;
  const z = api.player.z - e.aimZ;
  if (x * x + z * z > SCORCH.radius * SCORCH.radius) return;
  e.mode = 3; // one burn per patch
  api.hurtPlayer(SCORCH.damage);
}

function ramRest(e, api) {
  e.mode = RAM.WALK;
  e.armor = 1;
  e.scale = 1;
  e.clock = e.age + RAM.rest + api.rng() * RAM.spread;
}

function ramUpdate(e, api, dt, move) {
  const t = e.age - e.clock;
  if (e.mode === RAM.WALK) {
    // Only with a clear run at the player.
    if (t < 0 || !e.direct || move.stop <= 0 || move.distance < RAM.near || move.distance > RAM.far) return;
    e.mode = RAM.BRACE;
    e.clock = e.age;
    // The line is fixed now, so stepping aside dodges it.
    e.aimX = move.hx;
    e.aimZ = move.hz;
    const length = move.speed * RAM.speed * RAM.charge;
    for (let i = 1; i <= 3; i++) {
      const d = (length * i) / 3;
      api.ring('hostile', e.x + e.aimX * d, e.z + e.aimZ * d, e.radius, RAM.brace);
    }
    api.fx('hazard-vent', e.x, e.z);
    move.speed = 0;
  } else if (e.mode === RAM.BRACE) {
    if (t > RAM.brace + RAM.slack) { ramRest(e, api); return; } // knocked out of it
    move.hx = e.aimX;
    move.hz = e.aimZ;
    if (t < RAM.brace) {
      move.speed = 0;
      e.scale = 1 + 0.14 * (t / RAM.brace) + Math.sin(t * 34) * 0.035;
      return;
    }
    e.mode = RAM.CHARGE;
    e.clock = e.age;
    e.scale = 1.08;
    move.speed *= RAM.speed;
    move.stop = 0;
  } else if (e.mode === RAM.CHARGE) {
    if (t >= RAM.charge) {
      e.mode = RAM.WINDED;
      e.clock = e.age;
      e.armor = RAM.exposed;
      e.scale = 0.94;
      move.speed = 0;
      return;
    }
    move.hx = e.aimX;
    move.hz = e.aimZ;
    move.speed *= RAM.speed;
    move.stop = 0;
    if (Math.floor(t / 0.2) !== Math.floor((t - dt) / 0.2)) api.fx('hazard-vent', e.x, e.z);
  } else {
    if (t >= RAM.winded) { ramRest(e, api); return; }
    // Still facing the way it ran.
    move.hx = e.aimX;
    move.hz = e.aimZ;
    move.speed = 0;
  }
}

export default [
  {
    id: 'cinder-maw-walker', name: 'Cinder Pod', color: 0xd8c9bc,
    eye: { x: 0.22, y: 1.0, z: 0.7, size: 0.13 },
    // e.mode 1 marks a ripe one.
    init(e) {
      if (e.uid % POD.every !== 0) return;
      e.mode = 1;
      e.scale = POD.scale;
      e.radius *= 1.15;
    },
    update(e) {
      if (e.mode === 1) e.scale = POD.scale + Math.sin(e.age * 8) * POD.throb;
    },
    onDeath(e, api) {
      if (e.mode !== 1) return;
      api.mortar(e.x, e.z, e.x, e.z, { delay: POD.delay, radius: POD.radius, damage: POD.damage });
      api.fx('hazard-vent', e.x, e.z);
    },
  },
  {
    id: 'cinder-maw-runner', name: 'Scorch Skate', color: 0xffc21a,
    eye: { x: 0.17, y: 0.76, z: 0.55, size: 0.11 },
    init(e, api) { e.clock = 1 + api.rng() * SCORCH.spread; },
    update: skateUpdate,
  },
  {
    id: 'cinder-maw-brute', name: 'Basalt Ram', color: 0x4b5578,
    eye: { x: 0.25, y: 1.45, z: 1.36, size: 0.15 },
    init(e, api) { e.clock = 1.5 + api.rng() * RAM.spread; },
    update: ramUpdate,
  },
];
