// Ties the sounds and music to the game. Browsers only allow sound after a tap or key press, so
// everything waits for the first one.
import { createSynth } from './synth.js?v=f796742';
import { createMusic, MOODS } from './music.js?v=f796742';
import { SOUNDS, WEAPON_SOUNDS, soundForFx } from './sounds.js?v=f796742';
import { saveFx } from '../fx/settings.js?v=f796742';

const MAX_VOICES = 64;   // further effects are dropped while this many voices (music's too) are playing
const HEARING = 55;      // effects fade to a murmur at this distance
const CROWD = 14;        // enemies near enough to count as a fight
const CALM_AFTER = 4;    // seconds a fight's music lingers

const CSS = `
.mute { position: absolute; z-index: 29; pointer-events: auto; width: 38px; min-height: 30px; padding: 4px 0;
  top: max(8px, env(safe-area-inset-top)); right: calc(max(8px, env(safe-area-inset-right)) + 172px);
  font-size: 13px; touch-action: manipulation; }
.mute.off { color: var(--muted); text-decoration: line-through; }
`;

/** A soft-clipping curve: louder parts round off and thicken instead of cracking. */
function saturation(amount) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

/** A dark, decaying room: noise that dies away over `seconds`, its highs fading faster than its lows. */
function darkRoom(context, seconds) {
  const rate = context.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    let seed = 9871 + channel * 31;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      const t = i / length;
      // Darker as it goes: more of the smoothed noise, less of the raw.
      const smooth = 0.6 + t * 0.38;
      low = low * smooth + white * (1 - smooth);
      data[i] = (low * 2.2) * (1 - t) ** 2.6 * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
    }
  }
  return buffer;
}

export function createAudio(game, { combat, stationMenu }) {
  let context = null;
  let synth = null;
  let music = null;
  let effects = null;   // gain for sound effects
  let tunes = null;     // gain for music
  let fightLeft = 0;
  let airMark = 99;
  let abilitySerial = 0;
  let streak = 0;
  let lastGem = 0;
  const orbSides = [];  // which side of the player each orbital was on last frame, for its hum as it passes
  const lastPlayed = new Map();
  const played = new Map(); // how often each sound has played, for the debug console

  function start() {
    if (context) {
      if (context.state === 'suspended' && !document.hidden) context.resume();
      return;
    }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    context = new Context();
    // Keeps a busy fight from clipping.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.connect(context.destination);
    effects = context.createGain();
    tunes = context.createGain();
    // The effects bus gives the little synth voices weight: warmth below, less glassy top, a touch of
    // saturation, a dark room around everything, and compression that glues hits together.
    const voices = context.createGain();
    const body = context.createBiquadFilter();
    body.type = 'lowshelf';
    body.frequency.value = 140;
    body.gain.value = 6;
    const tame = context.createBiquadFilter();
    tame.type = 'highshelf';
    tame.frequency.value = 5200;
    tame.gain.value = -4;
    const grit = context.createWaveShaper();
    grit.curve = saturation(1.8);
    grit.oversample = '2x';
    const glue = context.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.knee.value = 8;
    glue.ratio.value = 4;
    glue.attack.value = 0.004;
    glue.release.value = 0.22;
    const room = context.createConvolver();
    room.buffer = darkRoom(context, 1.5);
    const send = context.createGain();
    send.gain.value = 0.26;
    voices.connect(body).connect(tame).connect(grit).connect(glue).connect(effects);
    voices.connect(send).connect(room).connect(effects);
    effects.connect(limiter);
    tunes.connect(limiter);
    synth = createSynth(context, voices);
    music = createMusic(synth, tunes);
    levels(true);
    // Notes are queued from a timer, so a slow frame never makes the music stutter.
    setInterval(tick, 100);
  }
  for (const event of ['pointerdown', 'pointerup', 'keydown']) addEventListener(event, start, true);
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend();
    else context.resume();
  });

  /** Applies the volume settings; music drops back while a menu holds the game. */
  function levels(now = false) {
    if (!context) return;
    const { fx } = game;
    const held = game.isPaused() && !stationMenu.isOpen();
    const set = (gain, value) => {
      if (now) gain.gain.value = value;
      else gain.gain.setTargetAtTime(value, context.currentTime, 0.15);
    };
    set(effects, fx.muted ? 0 : fx.sound);
    set(tunes, fx.muted ? 0 : fx.music * (held ? 0.35 : 1) * (game.player.alive ? 1 : 0.2));
  }

  function mood() {
    if (stationMenu.isOpen()) return MOODS.station;
    if (combat.structures().some((s) => s.type === 'boss' && s.engaged && !s.destroyed)) return MOODS.boss;
    return fightLeft > 0 ? MOODS.combat : MOODS.calm;
  }

  function tick() {
    if (!context || context.state !== 'running') return;
    levels();
    const { player } = game;
    const pool = combat.enemies();
    let near = 0;
    for (let i = 0; i < pool.count && near < CROWD; i++) {
      const e = pool.items[i];
      if ((e.x - player.x) ** 2 + (e.z - player.z) ** 2 < 24 * 24) near++;
    }
    fightLeft = near >= CROWD ? CALM_AFTER : Math.max(0, fightLeft - 0.1);
    if (!game.fx.muted && game.fx.music > 0) music.update(stationMenu.isOpen() ? 'station' : game.planet.id, mood());

    // A beep for each of the last seconds of air, slower at first.
    if (!game.isPaused() && player.alive && game.stats) {
      const left = Math.ceil(game.stats.oxygen - (game.run.airUsed ?? 0));
      if (left < airMark && left > 0 && (left <= 5 || (left <= 20 && left % 5 === 0))) play('lowAir');
      airMark = left;
    }
  }

  /** Plays a named sound, optionally from a spot on the map. */
  function play(name, x, z) {
    const sound = SOUNDS[name];
    if (!sound || !context || context.state !== 'running' || game.fx.muted || !(game.fx.sound > 0)) return false;
    const at = context.currentTime;
    if (at - (lastPlayed.get(name) ?? -1) < sound.gap || synth.live >= MAX_VOICES) return false;
    lastPlayed.set(name, at);
    let v = 1;
    let pan = 0;
    if (x !== undefined) {
      const dx = x - game.player.x;
      v = Math.max(0.12, 1 - Math.hypot(dx, z - game.player.z) / HEARING);
      pan = Math.max(-0.8, Math.min(0.8, dx / 22));
    }
    if (name === 'gem') {
      streak = at - lastGem < 0.5 ? streak + 1 : 0;
      lastGem = at;
    }
    sound.play(synth, { at, v, pan, p: 0.94 + Math.random() * 0.12, n: streak });
    played.set(name, (played.get(name) ?? 0) + 1);
    return true;
  }

  // ---- The game's moments. ----
  game.events.on('weapon:fired', ({ id }) => play(WEAPON_SOUNDS[id]));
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
    fightLeft = 0;
    abilitySerial = 0;
    play('shipOut');
  });
  game.uiRoot.addEventListener('click', (event) => {
    if (event.target.closest?.('button')) {
      start();
      play('click');
    }
  });

  // A speaker button that is always to hand, even on the station.
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'btn mute';
  mute.textContent = '♪';
  const showMute = () => {
    mute.classList.toggle('off', game.fx.muted);
    mute.setAttribute('aria-label', game.fx.muted ? 'Turn sound on' : 'Turn sound off');
    mute.setAttribute('aria-pressed', String(game.fx.muted));
  };
  mute.addEventListener('click', () => {
    game.fx.muted = !game.fx.muted;
    saveFx(game.fx);
    start();
    levels();
    showMute();
  });
  showMute();
  game.uiRoot.appendChild(mute);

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
    state: () => ({ context: context?.state ?? 'none', live: synth?.live ?? 0, bar: music?.bar ?? 0, mood: context ? mood() : null, played: Object.fromEntries(played) }),
  };
}
