// The combat simulation: ties enemies, weapons, structures, pickups and the player together.
// Pure: no three, no DOM.
import { PLAYER_RADIUS, MAX_WEAPONS, MAX_SHIELDS, DODGE_CAP } from '../core/config.js?v=dab3088';
import { isWalkable } from '../core/map.js?v=dab3088';
import * as B from './balance.js?v=dab3088';
import { createPool, stepPickup } from './math.js?v=dab3088';
import { createEnemies } from './enemies.js?v=dab3088';
import { createArsenal } from './arsenal.js?v=dab3088';
import { createStructureList, createStructureAI } from './structures.js?v=dab3088';
import { createHazards } from './hazards.js?v=dab3088';
import { createAbilities } from './abilities.js?v=dab3088';
import { createLevelApi } from './levelApi.js?v=dab3088';
import { equipStartWeapons } from './weapons.js?v=dab3088';
import { syncWeaponBarrier, queueEvolutions } from './upgrades.js?v=dab3088';
import { xpFactor } from '../player/traits.js?v=dab3088';

export function createSim(game, { rng = Math.random, onFx = () => {}, structures = createStructureList(game) } = {}) {
  // `flight` > 0 while a thrown pickup is in the air: from (fromX, fromZ) to (toX, toZ).
  const makePickup = () => ({ x: 0, z: 0, value: 0, pulled: false, speed: 0, flight: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0 });
  const gems = createPool(B.CAPS.gems, makePickup);
  const credits = createPool(B.CAPS.credits, makePickup);
  const air = createPool(B.CAPS.air, makePickup);
  const rings = createPool(B.CAPS.rings, () => ({ x: 0, z: 0, radius: 1, kind: 0, life: 0, max: 1 }));
  const queued = []; // events raised after the step, so listeners can safely call back in
  const deaths = []; // creatures with a parting trick, dealt with after the weapons have finished

  let hurtTimer = 0;
  let sinceHurt = 99;
  let shieldClock = 0;
  const shieldLimit = () => Math.min(MAX_SHIELDS, Math.floor(game.stats.maxShields));
  let stillTime = 0;
  let carrierTimer = B.AIR.carrierFirst;

  // Coins left on the ground stay there between runs. The save always holds the current ones; writing it to
  // storage happens with the next payment, or every few seconds.
  const COIN_SAVE_SECONDS = 4;
  let coinsChanged = false;
  let coinsUnsaved = 0;
  function storeCoins(commit) {
    if (game.demo || !game.save.setCoins) return;
    const list = [];
    for (let i = 0; i < credits.count; i++) {
      const c = credits.items[i];
      const flying = c.flight > 0;
      list.push([flying ? c.toX : c.x, flying ? c.toZ : c.z, c.value]);
    }
    game.save.setCoins(game.planet.id, list, commit);
    coinsChanged = false;
    coinsUnsaved = commit ? 0 : Math.max(coinsUnsaved, 0.001);
  }
  function layCoins() {
    credits.clear();
    coinsChanged = false;
    coinsUnsaved = 0;
    if (game.demo) return;
    for (const [x, z, value] of game.save.getCoins?.(game.planet.id) ?? []) drop(credits, x, z, value);
    coinsChanged = false;
  }

  const airLeft = () => Math.max(0, game.stats.oxygen - (game.run.airUsed ?? 0));
  const restoreAir = (seconds) => {
    game.run.airUsed = Math.max(0, (game.run.airUsed ?? 0) - seconds);
  };

  // Shared by the sub-modules.
  const ctx = {
    game,
    rng,
    map: null,
    dangerTime: 0, // seconds of this run; more enemies, and more kinds, come with it
    fx: onFx,
    threat: () => structures.threat(),
    structureList: () => structures.get(),
    queue: (name, payload) => queued.push(name, payload),
    aura: { near: false, might: 0 }, // from rebuilt towers
    shoot: (...args) => arsenal.shoot(...args),
    ring(kind, x, z, radius, life) {
      const r = rings.add();
      if (!r) return;
      r.kind = kind;
      r.x = x;
      r.z = z;
      r.radius = radius;
      r.life = r.max = life;
    },
    dropGem: (x, z, value) => drop(gems, x, z, value),
    onKill(e, def) {
      game.run.kills++;
      ctx.exp?.onKill(e);
      onFx('kill', e.x, e.z, e);
      drop(gems, e.x, e.z, def.xp * (e.rank ? B.RANK.xp : 1));
      if (e.type === B.CARRIER && game.stats.airDrop > 0) drop(air, e.x, e.z, game.stats.airDrop);
      if (rng() < def.creditChance * (e.rank ? B.RANK.credits : 1)) drop(credits, e.x, e.z, Math.round(def.credits * (game.planet.threat ?? 1)));
      if (def.onDeath && !(e.silenced > 0)) deaths.push({ def, body: { ...e } });
      ctx.queue('enemy:killed', { x: e.x, z: e.z, tag: e.tag });
    },
    hurtPlayer,
    damageStructure: (s, amount) => ai.damage(s, amount),
    scatterCredits(x, z, total, count) {
      scatterCredits(x, z, total, count);
      onFx('burst', x, z, null);
    },
  };

  const enemies = createEnemies(ctx);
  ctx.enemies = enemies;
  ctx.gems = gems;
  ctx.gainXp = (amount) => gainXp(amount);
  const arsenal = createArsenal(ctx);
  const ai = createStructureAI(ctx);
  ctx.hostile = { shots: ai.shots, mortars: ai.mortars };
  const hazards = createHazards(ctx);
  const ability = createAbilities(ctx);
  ctx.cloaked = ability.cloaked;
  ctx.cloakAge = ability.cloakAge;
  ctx.lure = ability.lure;
  ctx.ability = ability;
  ctx.api = createLevelApi(ctx, ai, {
    nearestGem(x, z, range) {
      let best = null;
      let near = range * range;
      for (let i = 0; i < gems.count; i++) {
        const gem = gems.items[i];
        const d = (gem.x - x) ** 2 + (gem.z - z) ** 2;
        if (d < near && !gem.pulled) { near = d; best = gem; }
      }
      return best;
    },
    takeGem(x, z, range) {
      for (let i = gems.count - 1; i >= 0; i--) {
        const gem = gems.items[i];
        if (gem.pulled || (gem.x - x) ** 2 + (gem.z - z) ** 2 > range * range) continue;
        const { value } = gem;
        gems.remove(i);
        return value;
      }
      return 0;
    },
    drainAir(seconds) { game.run.airUsed = (game.run.airUsed ?? 0) + seconds; },
  });
  /** A creature that ends itself: its parting trick runs, but it pays nothing. */
  ctx.expire = (def, e) => { if (def.onDeath && !(e.silenced > 0)) deaths.push({ def, body: { ...e } }); };
  /** A direction that stays the same for one creature through one cloaking. */
  ctx.wander = (uid) => ((uid * 2.39996 + ability.state.serial * 1.7) % (Math.PI * 2));

  // Weapon demo (ui/weaponDemo.js): nothing spawns or attacks, the player cannot be hurt or run out of air,
  // and each switched-on dummy stands pinned to its spot with health that never runs out.
  const DUMMY_HP = 1e12;
  function holdDemo() {
    const { player, stats } = game;
    player.hp = stats.maxHp;
    game.run.airUsed = 0;
    const pool = enemies.pool;
    for (const d of game.demo.dummies) {
      let index = -1;
      if (d.uid) for (let i = 0; i < pool.count; i++) if (pool.items[i].uid === d.uid) { index = i; break; }
      if (!d.on) {
        if (index >= 0) pool.remove(index);
        d.uid = 0;
        continue;
      }
      let e = index >= 0 ? pool.items[index] : null;
      if (!e) {
        e = enemies.spawn(d.x, d.z, B.WALKER, 'demo');
        if (!e) continue;
        d.uid = e.uid;
      }
      e.x = d.x;
      e.z = d.z;
      e.kx = e.kz = 0;
      e.speed = 0;
      e.damage = 0;
      e.cooldown = 1;
      e.maxHp = e.hp = DUMMY_HP;
      // Face the player.
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const length = Math.hypot(dx, dz) || 1;
      e.faceX = dx / length;
      e.faceZ = dz / length;
    }
  }

  function ensureMap() {
    if (ctx.map === game.map) return;
    ctx.map = game.map;
    enemies.setMap(game.map);
  }

  /** A hit may be dodged, or blocked by a shield charge; armour blunts it, then barrier before hp. */
  function hurtPlayer(amount, attacker = null) {
    const { player, stats } = game;
    if (!player.alive || game.demo) return;
    if (ability.absorb(amount)) return;
    // Equipped weapons may turn a hit aside or soften it (expansion.js).
    amount = ctx.exp ? ctx.exp.beforeHurt(amount, attacker) : amount;
    if (!(amount > 0)) return;
    if (stats.dodge > 0 && rng() < Math.min(DODGE_CAP, stats.dodge)) {
      onFx('dodge', player.x, player.z, null);
      return;
    }
    if (player.shields >= 1) {
      player.shields--;
      onFx('ward', player.x, player.z, null);
      return;
    }
    // Armour never takes the last point off a hit.
    const blunted = Math.max(Math.min(1, amount), amount - stats.armor);
    const absorbed = Math.min(player.barrier, blunted);
    player.barrier -= absorbed;
    player.hp -= blunted - absorbed;
    sinceHurt = 0;
    ctx.exp?.afterHurt(blunted, attacker);
    onFx(absorbed >= blunted ? 'barrier' : 'hurt', player.x, player.z, null);
  }

  /** Adds a pickup; when the pool is full its value joins the nearest existing one. */
  function drop(pool, x, z, value) {
    if (pool === credits) coinsChanged = true;
    const item = pool.add();
    if (item) {
      item.x = x;
      item.z = z;
      item.value = value;
      item.pulled = false;
      item.speed = 0;
      item.flight = 0;
      return item;
    }
    let best = pool.items[0];
    let bestDist = Infinity;
    for (let i = 0; i < pool.count; i++) {
      const other = pool.items[i];
      const d = (other.x - x) ** 2 + (other.z - z) ** 2;
      if (d < bestDist) { best = other; bestDist = d; }
    }
    best.value += value;
    return null;
  }

  /**
   * Bursts `total` credits out of (x, z) as up to `count` coins that arc to open ground around it and can
   * be picked up once they land. The coins always add up to `total`.
   */
  function scatterCredits(x, z, total, count) {
    const coins = Math.max(1, Math.min(count, Math.floor(total)));
    const turn = rng() * Math.PI * 2;
    for (let i = 0; i < coins; i++) {
      const value = Math.floor(total / coins) + (i < total % coins ? 1 : 0);
      const angle = turn + i * 2.4;
      let reach = B.SCATTER.near + rng() * (B.SCATTER.far - B.SCATTER.near);
      let tx = x;
      let tz = z;
      // Pull the landing spot in until it is open ground.
      for (; reach > 0.5; reach -= 1) {
        tx = x + Math.cos(angle) * reach;
        tz = z + Math.sin(angle) * reach;
        if (isWalkable(game.map, tx, tz)) break;
        tx = x;
        tz = z;
      }
      const coin = drop(credits, x, z, value);
      if (!coin) continue;
      coin.flight = B.SCATTER.flight;
      coin.fromX = x;
      coin.fromZ = z;
      coin.toX = tx;
      coin.toZ = tz;
    }
    storeCoins(true); // the cache or lair is already marked as emptied
  }

  function contactDamage() {
    if (hurtTimer > 0) return;
    const { player } = game;
    const pool = enemies.pool;
    let hitter = null;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      if (e.cooldown > 0 || e.frozen > 0 || e.ally > 0 || (hitter && e.damage <= hitter.damage)) continue;
      const reach = e.radius + PLAYER_RADIUS + 0.15;
      if ((e.x - player.x) ** 2 + (e.z - player.z) ** 2 <= reach * reach) hitter = e;
    }
    if (!hitter) return;
    hitter.cooldown = B.ATTACK_COOLDOWN;
    hurtTimer = B.PLAYER.hurtCooldown;
    hurtPlayer(hitter.damage * (hitter.dampen > 0 ? 0.75 : 1), hitter);
  }

  /** Adds xp, taking every level it pays for. */
  function gainXp(amount) {
    const { player, stats, run } = game;
    run.xp += amount;
    while (run.xp >= B.xpForLevel(run.level)) {
      run.xp -= B.xpForLevel(run.level);
      run.level++;
      sim.pendingLevels++;
      player.hp = Math.min(stats.maxHp, player.hp + stats.maxHp * B.PLAYER.levelHeal);
    }
  }

  function collect(dt) {
    const { player, stats, run } = game;
    const reach = PLAYER_RADIUS + 0.4;
    let xp = 0;
    for (let i = gems.count - 1; i >= 0; i--) {
      const gem = gems.items[i];
      if (!stepPickup(gem, player, stats.pickupRadius, reach, dt)) continue;
      xp += gem.value;
      onFx('gem', player.x, player.z, null);
      gems.remove(i);
    }
    if (xp) gainXp(xp * xpFactor(stats, player));
    let money = 0;
    for (let i = credits.count - 1; i >= 0; i--) {
      const coin = credits.items[i];
      if (coin.flight > 0) {
        coin.flight = Math.max(0, coin.flight - dt);
        const t = 1 - coin.flight / B.SCATTER.flight;
        coin.x = coin.fromX + (coin.toX - coin.fromX) * t;
        coin.z = coin.fromZ + (coin.toZ - coin.fromZ) * t;
        continue;
      }
      if (!stepPickup(coin, player, stats.pickupRadius, reach, dt)) continue;
      money += coin.value;
      onFx('credit', player.x, player.z, null);
      credits.remove(i);
    }
    if (money) {
      const gained = Math.round(money * stats.creditGain);
      storeCoins(false); // stored together with the payment, so no coin pays twice
      game.save.addCredits(gained);
      game.run.earned = (game.run.earned ?? 0) + gained; // the level bonus is paid on this at the ship
    }
    for (let i = air.count - 1; i >= 0; i--) {
      const sac = air.items[i];
      // Air sacs drift in from a little further than other pickups.
      if (!stepPickup(sac, player, stats.pickupRadius + 3, reach, dt)) continue;
      restoreAir(sac.value);
      onFx('air', player.x, player.z, null);
      ctx.queue('toast', { text: `+${Math.round(sac.value)}s oxygen` });
      air.remove(i);
    }
  }

  /** Uses up and restores the run's air, and calls in carriers when the station wants them. */
  function breathe(dt) {
    const { player, stats, run } = game;
    const before = airLeft();
    run.airUsed = (run.airUsed ?? 0) + dt;
    if (ctx.aura.near && stats.towerAir > 0) restoreAir(stats.towerAir * dt);
    stillTime = player.moving ? 0 : stillTime + dt;
    if (stillTime >= B.AIR.stillDelay && stats.stillAir > 0) restoreAir(stats.stillAir * dt);
    const left = airLeft();
    const crossed = B.AIR.warnings.find((mark) => before > mark && left <= mark);
    if (crossed) ctx.queue('toast', { text: `${crossed} seconds of oxygen left` });

    if (!(stats.airDrop > 0)) return;
    carrierTimer -= dt;
    if (carrierTimer > 0) return;
    const spawned = enemies.countType(B.CARRIER) < B.AIR.maxCarriers && enemies.spawnNearby(() => B.CARRIER);
    carrierTimer = spawned ? B.AIR.carrierInterval : 2;
  }

  function lastWords() {
    for (let i = 0; i < deaths.length; i++) deaths[i].def.onDeath(deaths[i].body, ctx.api);
    deaths.length = 0;
  }

  function flushEvents() {
    for (let i = 0; i < queued.length; i += 2) game.events.emit(queued[i], queued[i + 1]);
    queued.length = 0;
  }

  const sim = {
    enemies: enemies.pool,
    projectiles: arsenal.projectiles,
    beams: arsenal.beams,
    strikes: arsenal.strikes,
    orbs: arsenal.orbs,
    missiles: arsenal.missiles,
    gadgets: arsenal.gadgets,
    zones: arsenal.zones,
    expansion: arsenal.expansion,
    aura: ctx.aura,
    field: arsenal.field,
    towerShots: ai.shots,
    mortars: ai.mortars,
    /** Fires one of the player's shots, as the weapons do (for tests and the debug console). */
    shoot: (...args) => arsenal.shoot(...args),
    gems,
    credits,
    air,
    rings,
    airLeft,
    hazards,
    ability,
    useAbility() {
      ensureMap();
      const used = ability.use();
      lastWords();
      flushEvents();
      return used;
    },
    pendingLevels: 0,
    gainXp,
    /** Grants exactly enough xp for `count` more levels. */
    gainLevels(count) {
      for (let i = 0; i < count; i++) gainXp(B.xpForLevel(game.run.level) - game.run.xp);
    },
    get dangerTime() { return ctx.dangerTime; },
    set dangerTime(v) { ctx.dangerTime = v; },

    /** Starts a fresh run: empties everything, heals structures and equips start weapons. */
    reset() {
      queued.length = 0;
      deaths.length = 0;
      ensureMap();
      enemies.clear();
      arsenal.clear();
      ai.clear();
      gems.clear();
      layCoins();
      air.clear();
      rings.clear();
      structures.reset();
      hazards.clear();
      ability.reset();
      game.player.chill = 0;
      ctx.dangerTime = 0;
      hurtTimer = 0;
      sinceHurt = 99;
      stillTime = 0;
      carrierTimer = B.AIR.carrierFirst;
      sim.pendingLevels = 0;
      sim.equip();
      game.player.barrier = game.stats.maxBarrier;
      game.player.shields = shieldLimit();
      shieldClock = 0;
    },

    /** Gives any weapon the station provides that the run does not have yet. */
    equip() {
      if (game.demo) {
        // The weapon demo carries exactly what was picked, at the picked levels and evolutions.
        game.run.weapons = {};
        game.run.evos = {};
        game.run.evoPending = [];
        for (const slot of game.demo.slots) {
          if (!slot.id) continue;
          game.run.weapons[slot.id] = Math.max(game.run.weapons[slot.id] ?? 0, slot.level);
          if (slot.evo) game.run.evos[slot.id] = slot.evo;
        }
        syncWeaponBarrier(game);
        return;
      }
      equipStartWeapons(game.run.weapons, game.stats, MAX_WEAPONS);
      syncWeaponBarrier(game);
      queueEvolutions(game);
    },

    step(dt) {
      const { player, stats } = game;
      if (!player.alive) return;
      ensureMap();
      ctx.dangerTime += dt;
      hurtTimer = Math.max(0, hurtTimer - dt);
      sinceHurt += dt;
      player.hp = Math.min(stats.maxHp, player.hp + stats.regen * dt);
      if (sinceHurt >= B.PLAYER.barrierDelay) player.barrier += stats.barrierRegen * dt;
      player.barrier = Math.max(0, Math.min(stats.maxBarrier, player.barrier));
      // Spent shield charges come back one at a time, hit or not.
      player.shields = Math.min(player.shields ?? 0, shieldLimit());
      if (player.shields >= shieldLimit()) shieldClock = 0;
      else if ((shieldClock += dt) >= B.PLAYER.shieldTime) {
        shieldClock -= B.PLAYER.shieldTime;
        player.shields++;
        onFx('ward-ready', player.x, player.z, null);
      }

      ability.step(dt);
      enemies.move(dt); // also refreshes the flow field used by spawning
      if (game.demo) holdDemo();
      else {
        enemies.spawnAmbient(dt);
        ai.step(dt);
        hazards.step(dt);
      }
      if (ctx.aura.near) player.hp = Math.min(stats.maxHp, player.hp + stats.towerHeal * dt);
      contactDamage();
      arsenal.step(dt);
      lastWords();
      breathe(dt);
      collect(dt);
      if (coinsChanged) storeCoins(false);
      if (coinsUnsaved && ((coinsUnsaved += dt) > COIN_SAVE_SECONDS || player.hp <= 0)) storeCoins(true);
      for (let i = rings.count - 1; i >= 0; i--) {
        rings.items[i].life -= dt;
        if (rings.items[i].life <= 0) rings.remove(i);
      }

      if (game.demo) holdDemo(); // undo whatever the weapons did to the dummies this step
      flushEvents();
      const suffocated = airLeft() <= 0;
      if ((player.hp <= 0 || suffocated) && player.alive) {
        player.hp = Math.max(0, player.hp);
        player.alive = false;
        game.events.emit('player:died', { cause: player.hp > 0 ? 'air' : 'damage' });
      }
    },

    rebuildTower(id) {
      ensureMap();
      return ai.rebuild(id);
    },
    spawnEnemy(x, z, type, tag = null, rank = false) {
      ensureMap();
      return enemies.spawn(x, z, type, tag, rank);
    },
    /** How far out (x, z) is: 0 at the landing pad, 1 at the farthest reachable spot. */
    farness(x, z) {
      ensureMap();
      return enemies.farness(x, z);
    },
    countTag: enemies.countTag,
    damageEnemy: enemies.damage,
    damageStructure(s, amount) {
      ensureMap();
      ai.damage(s, amount);
      flushEvents();
    },
    hurtPlayer,
    dropGem: (x, z, value) => drop(gems, x, z, value),
    dropCredits: (x, z, value) => drop(credits, x, z, value),
    scatterCredits(x, z, total, count) {
      scatterCredits(x, z, total, count);
      onFx('burst', x, z, null);
    },
    structures: () => structures.get(),
    threat: () => structures.threat(),
  };

  return sim;
}
