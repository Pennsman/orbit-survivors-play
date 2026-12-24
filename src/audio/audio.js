// Ties the sounds and music to the game. Browsers only allow sound after a tap or key press, so
// everything waits for the first one.
//
// Mixer: effects + music -> compressor -> soft ceiling. Loud blasts push the music down for a moment.
import { createBank } from './bank.js?v=65cfb4c';
import { createMusic } from './music.js?v=65cfb4c';
import { degree } from './score.js?v=65cfb4c';
import { SOUNDS, WEAPON_SOUNDS, soundForFx } from './sounds.js?v=65cfb4c';

const MAX_VOICES = 34;    // sounds at once; past BUSY only the loud ones still start
const BUSY = 22;
const HEARING = 55;       // effects fade to a murmur at this distance
const FIGHT = 24;         // enemies nearer than this make the music rise
const CROWD = 26;         // how many of them it takes: 5 are a hunt, 15 a battle
const CLIMB = 12;         // steps a streak of gems climbs

/** Rounds peaks off instead of letting a phone's speaker clip them. Its input is halved, so it covers -2..2. */
function ceiling(context) {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * 2;
    const u = Math.abs(x);
    curve[i] = Math.sign(x) * (u < 0.7 ? u : 0.7 + 0.28 * Math.tanh((u - 0.7) / 0.28));
  }
  const shaper = context.createWaveShaper();
  shaper.curve = curve;
  return shaper;
}

export function createAudio(game, { combat, stationMenu }) {
  const bank = createBank();
  let context = null;
  let music = null;
  let effects = null;   // gain for sound effects
  let tunes = null;     // gain for music
  let ducking = null;   // gain the loud blasts press down
  let voices = 0;
  let airMark = 99;
  let abilitySerial = 0;
  let streak = 0;
  let lastGem = 0;
  let side = 1;
  const orbSides = [];  // which side of the player each orbital was on last frame, for its hum as it passes
  const lastPlayed = new Map();
  const lastVariant = new Map();
  const played = new Map(); // how often each sound has played, for the debug console

  function start() {
    if (context) {
      if (context.state !== 'running' && !document.hidden) context.resume();
      return;
    }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    context = new Context();
    const glue = context.createDynamicsCompressor();
    glue.threshold.value = -9;
    glue.knee.value = 9;
    glue.ratio.value = 7;
    glue.attack.value = 0.006; // slow enough to let the crack of a shot through
    glue.release.value = 0.14;
    const half = context.createGain();
    half.gain.value = 0.5;
    effects = context.createGain();
    tunes = context.createGain();
    ducking = context.createGain();
    ducking.connect(tunes).connect(glue);
    effects.connect(glue);
    glue.connect(half).connect(ceiling(context)).connect(context.destination);
    music = createMusic(context, ducking, bank);
    levels(true);
    // Notes are queued from a timer, so a slow frame never makes the music stutter.
    setInterval(tick, 70);
  }
  for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(event, start, true);
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend();
    else context.resume();
  });

  const atTitle = () => game.uiRoot.classList.contains('at-title');
  const held = () => game.isPaused() && !stationMenu.isOpen() && !atTitle();

  /** Applies the volume settings; music drops back while a menu holds the game. */
  function levels(now = false) {
    if (!context) return;
    const { fx } = game;
    const set = (gain, value) => {
      if (now) gain.gain.value = value;
      else gain.gain.setTargetAtTime(value, context.currentTime, 0.15);
    };
    set(effects, fx.muted ? 0 : fx.sound * 1.25);
    set(tunes, fx.muted ? 0 : fx.music * 0.95 * (held() ? 0.6 : 1) * (game.player.alive ? 1 : 0.3));
  }

  /** How hard the fight is, 0..1: the enemies close by, counted by size and nearness. */
  function heat() {
    const { player } = game;
    const pool = combat.enemies();
    let sum = 0;
    for (let i = 0; i < pool.count; i++) {
      const e = pool.items[i];
      const d = Math.hypot(e.x - player.x, e.z - player.z);
      if (d < FIGHT) sum += (0.6 + e.radius * 0.5) * (d < FIGHT * 0.6 ? 1 : 0.5);
    }
    return 1 - Math.exp(-sum / CROWD);
  }

  function tick() {
    if (!context || context.state !== 'running') return;
    levels();
    const { player, stats } = game;
    const inside = stationMenu.isOpen();
    const paused = game.isPaused();
    // Shadok lives at the edge of death on purpose; for everyone else the world goes dull and the heart is heard.
    const dying = !inside && player.alive && stats && player.hp < stats.maxHp * 0.22 && game.character !== 'shadok';
    if (!game.fx.muted && game.fx.music > 0) {
      music.update({
        place: inside ? 'station' : game.planet.id,
        heat: player.alive ? (paused ? music.heat : heat()) : 0,
        boss: player.alive && combat.structures().some((s) => s.type === 'boss' && s.engaged && !s.destroyed),
        resting: inside || atTitle(),
        muffled: held() ? 0.9 : dying ? 0.5 : 0,
      });
    }
    if (dying && !paused) play('heartbeat');

    // A beep for each of the last seconds of air, slower at first.
    if (!paused && player.alive && stats) {
      const left = Math.ceil(stats.oxygen - (game.run.airUsed ?? 0));
      if (left < airMark && left > 0 && (left <= 5 || (left <= 20 && left % 5 === 0))) play('lowAir');
      airMark = left;
    }
  }

  /** Presses the music down to `to`, and lets it back up. */
  function duck(to) {
    const t = context.currentTime;
    const { gain } = ducking;
    if (gain.value < to) return;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(to, t, 0.015);
    gain.setTargetAtTime(1, t + 0.16, 0.32);
  }

  /** Playback speed for a sound's `pitch` rule (see sounds.js). */
  function speed(pitch) {
    if (pitch === 'free') return 0.955 + Math.random() * 0.09;
    if (pitch === 'fixed') return 1;
    const { style } = music;
    return 2 ** ((style.key + (pitch === 'climb' ? degree(style, streak) : 0)) / 12);
  }

  /** Plays a named sound, optionally from a spot on the map. */
  function play(name, x, z) {
    const sound = SOUNDS[name];
    if (!sound || !context || context.state !== 'running' || game.fx.muted || !(game.fx.sound > 0)) return false;
    const at = context.currentTime;
    if (at - (lastPlayed.get(name) ?? -1) < sound.gap || voices >= MAX_VOICES) return false;
    let volume = 1;
    let pan = 0;
    if (x !== undefined) {
      const dx = x - game.player.x;
      volume = Math.max(0.1, 1 - Math.hypot(dx, z - game.player.z) / HEARING);
      pan = Math.max(-0.75, Math.min(0.75, dx / 24));
    } else if (sound.pitch === 'free') pan = (side = -side) * 0.12; // the hero's own guns alternate a touch left and right
    if (voices > BUSY && volume < 0.4) return false;
    // Never the same take twice in a row.
    const takes = bank.takes(name);
    let take = Math.floor(Math.random() * takes);
    if (takes > 1 && take === lastVariant.get(name)) take = (take + 1) % takes;
    const buffer = bank.buffer(context, name, take) ?? bank.buffer(context, name);
    if (!buffer) return false;
    lastPlayed.set(name, at);
    lastVariant.set(name, take);
    if (name === 'gem') {
      streak = at - lastGem < 0.6 ? Math.min(CLIMB, streak + 1) : 0;
      lastGem = at;
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed(sound.pitch);
    gain.gain.value = volume * (sound.pitch === 'free' ? 0.9 + Math.random() * 0.2 : 1);
    source.connect(gain);
    let end = gain;
    if (pan && context.createStereoPanner) {
      end = context.createStereoPanner();
      end.pan.value = pan;
      gain.connect(end);
    }
    end.connect(effects);
    voices++;
    source.onended = () => {
      voices--;
      end.disconnect();
    };
    source.start();
    if (sound.duck < 1 && volume > 0.5) duck(sound.duck);
    played.set(name, (played.get(name) ?? 0) + 1);
    return true;
  }

  // ---- The game's moments. ----
  game.events.on('weapon:fired', ({ id, x, z }) => play(WEAPON_SOUNDS[id], x, z));
  game.events.on('level:up', () => play('levelUp'));
  game.events.on('level:pick', () => play('pick'));
  game.events.on('station:improved', () => play('powerUp'));
  game.events.on('prisoner:freed', () => play('freed'));
  game.events.on('prisoner:mocked', () => play('laugh'));
  game.events.on('extract:launch', () => play('warp'));
  game.events.on('extract:arrive', () => play('warp'));
  game.events.on('prisoner:rescued', () => play('rescued'));
  game.events.on('player:died', () => play('die'));
  game.events.on('run:reset', () => {
    airMark = 99;
    abilitySerial = 0;
    play('shipOut');
  });
  game.uiRoot.addEventListener('click', (event) => {
    if (event.target.closest?.('button')) {
      start();
      play('click');
    }
  });

  game.events.on('settings:changed', () => {
    start();
    levels();
  });

  return {
    play,
    /** An effect from the simulation, at a spot on the map. */
    fx(kind, x, z, subject) {
      // The big creatures die louder.
      const name = kind === 'kill' && subject?.radius > 1.1 ? 'bigKill' : soundForFx(kind);
      if (name) play(name, x, z);
    },
    /** Call every frame: voices each use of the planet ability, and the orbitals humming past. */
    update() {
      // Each orb hums as it sweeps across the front of the player (toward the camera), panned with it.
      const orbs = combat.sim.orbs;
      const { player } = game;
      for (let i = 0; i < orbs.count; i++) {
        const o = orbs.items[i];
        const dx = o.x - player.x;
        const side = Math.sign(dx);
        if (o.z > player.z && orbSides[i] !== undefined && side !== orbSides[i] && side !== 0 && !game.isPaused()) {
          play('orbitPass');
        }
        orbSides[i] = side;
      }
      orbSides.length = orbs.count;
      const ability = combat.ability();
      if (ability.serial !== abilitySerial) {
        abilitySerial = ability.serial;
        // The built-in abilities have their own effects; the others share a sound.
        if (ability.active > 0 && !['jet', 'cloak', 'sonic', 'turret'].includes(ability.id)) play('ability');
      }
    },
    /** For the debug console and tests. */
    state: () => ({ context: context?.state ?? 'none', voices, drawn: bank.ready, of: bank.total, bar: music?.bar ?? 0, level: music?.level ?? 0, heat: music?.heat ?? 0, played: Object.fromEntries(played) }),
  };
}
