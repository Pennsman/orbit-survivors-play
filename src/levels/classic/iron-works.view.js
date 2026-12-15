// Iron Works: a working factory at full shift. Banded smokestacks trailing smoke, pipe runs venting steam,
// spinning gears and slewing cranes on the walls, furnace glow in the vents, welding sparks, blinking status
// lamps, chasing lights along the conveyor edges and hazard-painted floor plates, under an orange smog glow.
// Instanced, placed from the map and the planet seed, drawn near the player and bent by the horizon like the rest. 7 draw calls (one is the sky), about 14k triangles in view.
import * as THREE from 'three';
import { TILE, BELT_DIRS, cellCenterX, cellCenterZ } from '../../core/map.js?v=f47e5cd';
import { themeFor } from '../../world/theme.js?v=f47e5cd';
import { bendUniforms, standingProp } from '../../horizonBend.js?v=f47e5cd';
import { createTerrainBuilder } from '../../world/terrainGeometry.js?v=f47e5cd';
import { createScatter, standHeight, heightRules, behindCamera } from './scatter.js?v=f47e5cd';
import { skyRing, writeYaw, writeColor, flagUpdate } from './glassIronKit.js?v=f47e5cd';
import { stackGeometry, pipeGeometry, cogGeometry, craneGeometry, puffGeometry } from './ironProps.js?v=f47e5cd';
import { foundryOverlord } from './bosses.js?v=f47e5cd';

const { WALL, RAVINE } = TILE;
const STACKS = 12;
const PIPES = 40;
const COGS = 20;
const CRANES = 8;
const PUFFS = 150;
const LIGHTS = 300;
const DRAW_RADIUS = 80;
const BELT_LAMPS = 150;
const SMOKE_PER_STACK = 5;

const HAZE = new THREE.Color(0x6a3a1e);
const TINTS = [[1, 1, 1], [1.35, 0.85, 0.65], [0.75, 1, 0.95], [1.1, 0.72, 0.58]];
const FURNACE = [1, 0.46, 0.1];
const RED = [1, 0.08, 0.04];
const GREEN = [0.2, 1, 0.45];
const AMBER = [1, 0.68, 0.12];

const SKY = /* glsl */ `
  // Furnace glow banked up on the horizon under layers of smog.
  float glow = pow(max(0.0, 1.0 - abs(el + 0.2) * 2.4), 2.0);
  float smog = noise1(az * 7.0 + uTime * 0.03) * noise1(el * 26.0 + az * 3.0 - uTime * 0.05);
  float flare = 0.86 + 0.14 * noise1(uTime * 2.5 + az * 5.0);
  vec3 light = vec3(1.0, 0.4, 0.09) * glow * (0.55 + 0.45 * noise1(az * 4.0 + uTime * 0.04)) * (0.75 + 0.5 * smog) * flare;
  light += vec3(0.38, 0.17, 0.07) * smoothstep(-0.12, 0.25, el) * (0.25 + smog) * 0.55;
  sky = vec4(light, 0.0);
`;

/** Hazard-striped deck plates, painted lanes, drains and oil on a riveted steel floor. */
function paintGround(scatter, tone, { disc, size }) {
  const step = size / 4;
  // Each plate is its own shade of steel.
  scatter(1, 1, (ctx) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const shade = ((i * 7 + j * 5) % 9) / 8 - 0.5;
        ctx.fillStyle = tone(shade * 0.09, 0.75);
        ctx.fillRect(i * step, j * step, step, step);
      }
    }
  });
  scatter(18, 46, (ctx, s) => disc(ctx, s, tone(-0.14, 0.4)));
  // Yellow lane lines.
  scatter(1, 1, (ctx) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(240, 190, 40, 0.8)';
    ctx.fillRect(step * 2 - 18, 0, 3, size);
    ctx.fillRect(step * 2 + 15, 0, 3, size);
    ctx.fillStyle = 'rgba(240, 190, 40, 0.55)';
    ctx.fillRect(0, step * 3 + 14, size, 3);
  });
  // Hazard stripes: a yellow and black diagonal block.
  scatter(5, 54, (ctx, s) => {
    ctx.beginPath();
    ctx.rect(-s, -s * 0.28, s * 2, s * 0.56);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(26, 24, 20, 0.9)';
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.fillStyle = 'rgba(244, 196, 40, 0.92)';
    ctx.rotate(-0.8);
    for (let x = -s * 2; x < s * 2; x += 16) ctx.fillRect(x, -s * 2, 8, s * 4);
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(244, 196, 40, 0.95)';
    ctx.strokeRect(-s, -s * 0.28, s * 2, s * 0.56);
  });
  // The joints between plates, cut through the paint: a black gap, and a bevel on each plate edge that is
  // bright where it faces the sun (the west and south sides) and shadowed opposite. Rivets in the corners.
  scatter(1, 1, (ctx) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const gap = 3;   // half the black joint, in texture pixels
    const bevel = 5;
    const lit = 'rgba(255, 236, 200, 0.34)';
    const dim = 'rgba(0, 0, 0, 0.5)';
    for (let i = 0; i <= 4; i++) {
      const at = i * step;
      ctx.fillStyle = lit;
      ctx.fillRect(at + gap, 0, bevel, size);
      ctx.fillRect(0, at - gap - bevel, size, bevel);
      ctx.fillStyle = dim;
      ctx.fillRect(at - gap - bevel, 0, bevel, size);
      ctx.fillRect(0, at + gap, size, bevel);
    }
    ctx.fillStyle = '#000';
    for (let i = 0; i <= 4; i++) {
      ctx.fillRect(i * step - gap, 0, gap * 2, size);
      ctx.fillRect(0, i * step - gap, size, gap * 2);
    }
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 4; j++) {
        for (const [dx, dy] of [[15, 15], [-15, 15], [15, -15], [-15, -15]]) {
          ctx.save();
          ctx.translate(i * step + dx, j * step + dy);
          disc(ctx, 3.2, dim);
          ctx.translate(-0.8, 0.8);
          disc(ctx, 2.2, tone(0.2, 0.95));
          ctx.restore();
        }
      }
    }
  });
  // Drain grates with a faint furnace light coming up through them.
  scatter(5, 17, (ctx, s) => {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.5);
    glow.addColorStop(0, 'rgba(255, 120, 30, 0.35)');
    glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    disc(ctx, s * 1.5, glow);
    disc(ctx, s, 'rgba(14, 12, 10, 0.92)');
    ctx.strokeStyle = 'rgba(120, 112, 100, 0.9)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.35, -s * 0.85);
      ctx.lineTo(i * s * 0.35, s * 0.85);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Dark oil slicks.
  scatter(9, 30, (ctx, s) => {
    ctx.scale(1.6, 1);
    disc(ctx, s * 0.5, 'rgba(8, 8, 8, 0.45)');
  });
  // Bright scuffs where the steel has been worn.
  scatter(60, 7, (ctx, s, r) => {
    ctx.rotate(r() * 3);
    ctx.fillStyle = tone(0.2, 0.3);
    ctx.fillRect(-s, -0.7, s * 2, 1.4);
  });
}

function create(game, kit) {
  const { instanced } = kit;
  // Each stack, pipe rack, cog and crane drops with the curve as one piece instead of leaning, keeps its full height
  // near the player and dithers away where it would hide the fight, like the walls.
  const solid = (extra = {}) => standingProp(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1c1410, ...extra }));
  const stacks = instanced(stackGeometry(), solid(), STACKS);
  const pipes = instanced(pipeGeometry(), solid(), PIPES);
  const cogs = instanced(cogGeometry(), solid(), COGS);
  const cranes = instanced(craneGeometry(), solid(), CRANES);
  const puffs = instanced(puffGeometry(), new THREE.MeshLambertMaterial({
    flatShading: true, transparent: true, opacity: 0.7, depthWrite: false, emissive: 0x2a1c14,
  }), PUFFS);
  const lights = instanced(new THREE.OctahedronGeometry(1, 0), kit.additive(1), LIGHTS);
  const sky = skyRing(game, { uTime: { value: 0 } }, SKY);

  let map = null;
  let scatter = null;
  let rules = null;
  let belts = [];
  let clock = 0;
  let px = 0;
  let pz = 0;
  let camX = 0;
  let camZ = 0;
  let nStack = 0;
  let nPipe = 0;
  let nCog = 0;
  let nCrane = 0;
  let nPuff = 0;
  let nLight = 0;
  const wind = { x: 0.8, z: -0.25 };
  const T = { stack: 0.1, pipe: 0.37, cog: 0.5, crane: 0.55, vent: 0.64, weld: 0.69 };

  const pm = () => puffs.instanceMatrix.array;
  const pc = () => puffs.instanceColor.array;

  function light(x, y, z, size, flat, rgb, level) {
    if (nLight >= LIGHTS) return;
    writeYaw(lights.instanceMatrix.array, nLight, x, y, z, 0, size, size * flat, size);
    writeColor(lights.instanceColor.array, nLight++, rgb[0] * level, rgb[1] * level, rgb[2] * level);
  }

  function puff(x, y, z, size, rgb, spin) {
    if (nPuff >= PUFFS || size < 0.05) return;
    writeYaw(pm(), nPuff, x, y, z, spin, size, size * 0.85, size);
    writeColor(pc(), nPuff++, rgb[0], rgb[1], rgb[2]);
  }

  function stack(s, y, k) {
    const height = (5 + s.b * 6.5) * k;
    if (height < 1.5) return;
    const width = (1.5 + s.c * 0.7) * (0.6 + 0.4 * k);
    const x = s.x - px;
    const z = s.z - pz;
    const i = nStack++;
    writeYaw(stacks.instanceMatrix.array, i, x, y - 0.1, z, s.c * 6.283, width, height, width);
    writeColor(stacks.instanceColor.array, i, 1, 1, 1);
    const topY = y - 0.1 + height;
    const r = width * 0.4;
    // Furnace glow in the throat, a red warning lamp that blinks, a plume of smoke trailing downwind.
    const pulse = 0.7 + 0.3 * Math.sin(clock * 5 + s.c * 20) * Math.sin(clock * 2.3 + s.a * 9);
    light(x, topY, z, r * 1.7, 0.07, FURNACE, 0.4 * pulse);
    light(x, topY + 0.05, z, r * 0.95, 0.12, FURNACE, 1.2 * pulse);
    const blink = (clock * 0.8 + s.a * 10) % 1 < 0.3 ? 1 : 0.12;
    light(x + width * 0.5, topY + 0.3, z, 0.26, 1, RED, blink);
    for (let j = 0; j < SMOKE_PER_STACK; j++) {
      const t = (clock * 0.11 + j / SMOKE_PER_STACK + s.c) % 1;
      const grow = r * (1.2 + t * 5.2);
      const fade = Math.min(1, t * 9) * (1 - t * t * t);
      const heat = Math.max(0, 1 - t * 3.2);
      const shade = 0.5 - t * 0.27;
      puff(
        x + wind.x * t * t * 11 + Math.sin(t * 6 + s.c * 9 + j) * 0.5,
        topY + 0.5 + t * 11,
        z + wind.z * t * t * 11,
        grow * fade,
        [shade + heat * 0.55, shade + heat * 0.22, shade + heat * 0.04],
        j * 1.3,
      );
    }
  }

  function pipe(s, y, k, alongX) {
    const sc = (0.5 + 0.5 * k) * (0.8 + s.b * 0.35);
    const yaw = alongX ? 0 : Math.PI / 2;
    const flip = s.c < 0.5 ? 0 : Math.PI;
    const a = yaw + flip;
    const x = s.x - px;
    const z = s.z - pz;
    const i = nPipe++;
    writeYaw(pipes.instanceMatrix.array, i, x, y - 0.05, z, a, sc, sc, sc);
    const tint = TINTS[Math.floor(s.a * 977) % TINTS.length];
    writeColor(pipes.instanceColor.array, i, tint[0], tint[1], tint[2]);
    // Riser end: steam blows out in bursts.
    const cycle = 3.4 + s.c * 2.2;
    const u = ((clock + s.b * 11) % cycle) / 1.3;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const rx = x + c * 2.4 * sc;
    const rz = z - sn * 2.4 * sc;
    const ry = y - 0.05 + 3.35 * sc;
    if (u < 1) {
      for (let j = 0; j < 3; j++) {
        const t = Math.min(1, Math.max(0, u - j * 0.12));
        if (t <= 0) continue;
        puff(rx + wind.x * t * 2.5, ry + t * 3.6, rz + wind.z * t * 2.5, (0.3 + t * 1.1) * sc * (1 - t * t), [0.86, 0.86, 0.88], j);
      }
    }
    // A status lamp at the riser: green while running, red while venting.
    light(rx, ry + 0.18, rz, 0.17, 1, u < 1 ? RED : GREEN, u < 1 ? 1 : 0.7);
  }

  function cog(s, y) {
    const size = 1.1 + s.b * 1.3;
    const x = s.x - px;
    const z = s.z - pz;
    const i = nCog++;
    const dir = s.a * 31 % 1 < 0.5 ? 1 : -1;
    writeYaw(cogs.instanceMatrix.array, i, x, y - 0.05, z, clock * (0.6 + s.b * 0.8) * dir + s.c * 6, size, size, size);
    writeColor(cogs.instanceColor.array, i, 1, 1, 1);
    // A status lamp on the housing.
    light(x + size * 0.6, y + size * 0.55, z + size * 0.6, 0.16, 1, (clock * 0.5 + s.c * 5) % 1 < 0.5 ? GREEN : AMBER, 0.9);
  }

  function crane(s, y, k) {
    if (k < 0.3) return;
    const size = (0.8 + s.b * 0.5) * (0.5 + 0.5 * k);
    const swing = s.c * 6.283 + Math.sin(clock * 0.28 + s.a * 20) * 1.5;
    const x = s.x - px;
    const z = s.z - pz;
    const i = nCrane++;
    writeYaw(cranes.instanceMatrix.array, i, x, y - 0.05, z, swing, size, size, size);
    writeColor(cranes.instanceColor.array, i, 1, 1, 1);
    const tipX = x + Math.cos(swing) * 4 * size;
    const tipZ = z - Math.sin(swing) * 4 * size;
    light(tipX, y + 4.0 * size, tipZ, 0.24, 1, RED, (clock * 1.1 + s.a * 7) % 1 < 0.35 ? 1 : 0.1);
  }

  function vent(s, y) {
    const flick = 0.6 + 0.25 * Math.sin(clock * 7 + s.c * 40) + 0.15 * Math.sin(clock * 13 + s.b * 30);
    const size = 1.0 + s.b * 1.1;
    light(s.x - px, y + 0.08, s.z - pz, size * 2.2, 0.05, FURNACE, 0.4 * flick);
    light(s.x - px, y + 0.1, s.z - pz, size, 0.1, FURNACE, flick);
  }

  function weld(s, y) {
    // A welding arc: a blue-white flash and a fan of sparks, in bursts.
    const cycle = 2.2 + s.c * 1.5;
    const u = ((clock + s.b * 9) % cycle) / 0.7;
    if (u >= 1) return;
    const x = s.x - px;
    const z = s.z - pz;
    const flash = 0.6 + 0.4 * Math.sin(clock * 60);
    light(x, y + 0.7, z, 0.55, 1, [0.75, 0.85, 1], flash);
    for (let j = 0; j < 7; j++) {
      const a = j * 0.9 + s.a * 20;
      const v = 2.6 + ((j * 7) % 5) * 0.5;
      const t = u * 0.7;
      const fade = 1 - u;
      light(x + Math.cos(a) * v * t * 1.3, y + 0.7 + (2.8 + (j % 3)) * t - 5 * t * t, z + Math.sin(a) * v * t * 1.3, 0.1, 1, [1, 0.62 - 0.3 * u, 0.15], fade * 1.4);
    }
  }

  function visit(s) {
    if (behindCamera(s.x - px, s.z - pz, camX, camZ)) return;
    const tile = s.tile;
    if (tile === WALL) {
      const y = standHeight(tile, s.x, s.z, rules.walls, rules.mountains);
      const k = 1;
      const a = s.a;
      if (a < T.stack) {
        if (nStack < STACKS) stack(s, y, k);
      } else if (a < T.pipe) {
        if (nPipe < PIPES) pipe(s, y, Math.max(k, 0.25), s.b < 0.5);
      } else if (a < T.cog) {
        if (nCog < COGS) cog(s, y);
      } else if (a < T.crane) {
        if (nCrane < CRANES) crane(s, y, k);
      } else if (a < T.vent) {
        vent(s, y);
      } else if (a < T.weld) {
        weld(s, y);
      }
    } else if (tile === RAVINE && s.a < 0.18) {
      // A drop shaft: the furnace light from far below, and a hot updraft of steam.
      light(s.x - px, -4.2, s.z - pz, 4 + s.b * 3, 0.05, FURNACE, 0.55 + 0.25 * Math.sin(clock * 3 + s.c * 30));
      for (let j = 0; j < 3; j++) {
        const t = (clock * 0.22 + j / 3 + s.c) % 1;
        puff(s.x - px + Math.sin(t * 5 + s.c * 9) * 0.8, -3 + t * 11, s.z - pz, (0.7 + t * 2.2) * (1 - t * t), [0.5 - t * 0.2 + 0.3 * (1 - t), 0.36 - t * 0.12, 0.3 - t * 0.1], j);
      }
    }
  }

  function beltLamps() {
    let n = 0;
    for (let i = 0; i < belts.length && n < BELT_LAMPS; i += 3) {
      const cell = belts[i];
      const x = cell.x - px;
      const z = cell.z - pz;
      if (x * x + z * z > 3600) continue;
      const [dx, dz] = BELT_DIRS[cell.dir];
      // Pairs of lamps on the rails; the light runs along the belt with it.
      const along = cell.x * dx + cell.z * dz;
      const chase = Math.max(0, Math.sin(along * 0.9 - clock * 5)) ** 3;
      for (const side of [-1, 1]) {
        light(x - dz * side * 1.9, 0.18, z + dx * side * 1.9, 0.3, 0.9, AMBER, 0.25 + 0.9 * chase);
        n++;
      }
    }
  }

  return {
    clear() {
      sky.visible = false;
      for (const mesh of [stacks, pipes, cogs, cranes, puffs, lights]) mesh.count = 0;
    },
    draw(sim, dt) {
      if (map !== game.map) {
        map = game.map;
        const planet = game.planet;
        const theme = themeFor(planet);
        scatter = createScatter(map, planet.seed, 5);
        rules = heightRules(map, planet, theme, createTerrainBuilder(map, planet, theme));
        belts = [];
        map.belts?.forEach((dir, i) => {
          if (dir) belts.push({ x: cellCenterX(map, i % map.cols), z: cellCenterZ(map, Math.floor(i / map.cols)), dir });
        });
      }
      clock += dt;
      const { player } = game;
      px = player.x;
      pz = player.z;
      camX = game.camera.position.x;
      camZ = game.camera.position.z;
      nStack = nPipe = nCog = nCrane = nPuff = nLight = 0;
      scatter.each(px, pz, DRAW_RADIUS, visit);
      beltLamps();
      flagUpdate(stacks, nStack);
      flagUpdate(pipes, nPipe);
      flagUpdate(cogs, nCog);
      flagUpdate(cranes, nCrane);
      flagUpdate(puffs, nPuff);
      flagUpdate(lights, nLight);

      // Smog: the air at the horizon is the colour of the furnaces.
      bendUniforms.uHazeColor.value.copy(HAZE);
      sky.visible = true;
      sky.position.copy(game.camera.position);
      sky.material.uniforms.uTime.value = clock;
    },
  };
}

export default { boss: { geometry: foundryOverlord, size: 2.7, crown: false, eyes: false }, create, paintGround };
