// Geometry builders for the orbiting station model: a tiny "kit" that collects primitives into named
// layers (colours baked in, lighting baked in) which are merged into one mesh per layer, plus the
// station modules, trusses, wreckage, docked ship and shuttle built with it. Everything here runs at
// build time only. Local module frame: x outward, y across, z toward the viewer.

export const C = {
  hull: 0xe6ebf7, hull2: 0xa9b3d0, panel: 0x7783a6, dark: 0x2a3050, gun: 0x4b5373, glass: 0x16284a,
  orange: 0xff8c3a, window: 0xffe8a8, solar: 0x1f3f9a, solarLine: 0x6f98e8,
  wreck: 0x333a58, wreckDark: 0x1b1f33, rib: 0x57608a, ember: 0xff7a2a, redLight: 0xff4040, greenLight: 0x7dffb8,
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ZERO = [0, 0, 0];
const ONE = [1, 1, 1];

export function createKit(THREE, light) {
  const base = new THREE.Matrix4();
  const layers = new Map(); // name -> {pivot: Vector3|null, geos: []}
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0);

  const layer = (name) => {
    if (!layers.has(name)) layers.set(name, { pivot: null, geos: [] });
    return layers.get(name);
  };

  const prepare = (geo) => {
    let g = geo;
    if (g.index) { g = geo.toNonIndexed(); geo.dispose(); }
    g.deleteAttribute('uv');
    g.clearGroups();
    return g;
  };

  const kit = {
    base,
    layers,
    /** Position the module frame at a model-space point (with an optional rotation about z). */
    place(x, y, z = 0, rotZ = 0, scale = 1) { base.makeRotationZ(rotZ).scale(s.set(scale, scale, scale)).setPosition(x, y, z); },
    /** Animated layers pivot about this model-space point; their geometry is stored relative to it. */
    pivot(name, x, y, z) { layer(name).pivot = new THREE.Vector3(x, y, z); },

    add(geo, color, o = {}) {
      const g = prepare(geo);
      m.compose(p.fromArray(o.pos ?? ZERO), q.setFromEuler(e.set(...(o.rot ?? ZERO))), s.fromArray(o.scale ?? ONE));
      m.premultiply(base);
      g.applyMatrix4(m);
      const target = layer(o.layer ?? 'main');
      if (target.pivot) g.translate(-target.pivot.x, -target.pivot.y, -target.pivot.z);
      // Bake the colour times a simple directional light. `shade` 0 means self-lit.
      const shade = o.shade ?? 1;
      const normals = g.attributes.normal;
      const colors = new Float32Array(normals.count * 3);
      c.set(color);
      for (let i = 0; i < normals.count; i++) {
        v.fromBufferAttribute(normals, i);
        const f = 1 - shade + shade * (0.36 + 0.64 * Math.max(0, v.dot(light)));
        colors[i * 3] = c.r * f; colors[i * 3 + 1] = c.g * f; colors[i * 3 + 2] = c.b * f;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      target.geos.push(g);
    },

    box(w, h, d, pos, color, o = {}) { kit.add(new THREE.BoxGeometry(w, h, d), color, { ...o, pos }); },
    /** Cylinder along an axis; rFront is the radius at the +axis end. */
    cyl(rFront, rBack, len, axis, pos, color, o = {}, seg = 8) {
      const g = new THREE.CylinderGeometry(rFront, rBack, len, seg, 1);
      if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
      kit.add(g, color, { ...o, pos });
    },
    ball(r, pos, color, o = {}, seg = 8) { kit.add(new THREE.SphereGeometry(r, seg, Math.max(3, seg - 2)), color, { ...o, pos }); },
    /** Half sphere whose pole points at the viewer (+z). */
    dome(r, pos, color, o = {}, seg = 8) {
      const g = new THREE.SphereGeometry(r, seg, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      g.rotateX(Math.PI / 2);
      kit.add(g, color, { ...o, pos });
    },
    /** Torus: axis 'z' (a ring facing the viewer), 'x' or 'y'. */
    torus(R, r, axis, pos, color, o = {}, radial = 4, tubular = 12) {
      const g = new THREE.TorusGeometry(R, r, radial, tubular);
      if (axis === 'y') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateY(Math.PI / 2);
      kit.add(g, color, { ...o, pos });
    },
    quad(w, h, pos, color, o = {}) { kit.add(new THREE.PlaneGeometry(w, h), color, { ...o, pos }); },
    /** Flat polygon (points are [x, y]) with thickness `depth` along z. */
    plate(points, depth, pos, color, o = {}) {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      g.translate(0, 0, -depth / 2);
      kit.add(g, color, { ...o, pos });
    },
    /** A thin square beam between two points of the current module frame. */
    beam(a, b, thick, color, o = {}) {
      v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = v.length();
      if (len < 1e-4) return;
      q.setFromUnitVectors(X, v.normalize());
      e.setFromQuaternion(q);
      kit.add(new THREE.BoxGeometry(len, thick, o.thickZ ?? thick), color, {
        ...o, pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [e.x, e.y, e.z],
      });
    },
  };
  return kit;
}

/* ---------------------------------------------------------------- modules */

const GLOW = { layer: 'glow', shade: 0 };

function windowRow(k, x, radius, count, spacing, angle, lit) {
  for (let i = -count; i <= count; i++) {
    if (i === 0) continue;
    const warm = (i + count) % 3 !== 0;
    k.quad(0.075, 0.05, [i * spacing, radius * Math.sin(angle) * 1.02, radius * Math.cos(angle) * 1.02],
      warm ? C.window : lit, { rot: [-angle, 0, 0], shade: 0 });
  }
}

function hab(k, x) {
  k.cyl(0.19, 0.19, 0.5, 'x', [0, 0, 0], C.hull, {}, 8);
  k.cyl(0.19, 0.12, 0.1, 'x', [-0.3, 0, 0], C.hull2);
  k.cyl(0.12, 0.19, 0.1, 'x', [0.3, 0, 0], C.hull2);
  k.cyl(0.205, 0.205, 0.045, 'x', [-0.15, 0, 0], C.dark, {}, 8);
  k.cyl(0.205, 0.205, 0.045, 'x', [0.15, 0, 0], C.dark, {}, 8);
  k.cyl(0.21, 0.21, 0.06, 'x', [0, 0, 0], x.glowColor, GLOW, 8);
  for (const a of [-0.15, 0.5, -0.8]) windowRow(k, x, 0.19, 3, 0.072, a, x.lit);
  k.beam([0.12, 0.18, 0], [0.12, 0.38, 0], 0.025, C.hull2);
  k.box(0.07, 0.07, 0.07, [0.12, 0.4, 0], C.redLight, { layer: 'blinkA', shade: 0 });
  k.box(0.1, 0.1, 0.06, [0.0, -0.2, 0.0], C.panel); // service hatch box
}

function tank(k, x) {
  k.ball(0.24, [0, 0, 0], C.hull, {}, 8);
  k.torus(0.25, 0.028, 'y', [0, 0, 0], C.dark, {}, 4, 12);
  k.torus(0.255, 0.02, 'y', [0, 0.1, 0], x.glowColor, GLOW, 3, 12);
  k.torus(0.255, 0.02, 'y', [0, -0.1, 0], x.glowColor, GLOW, 3, 12);
  k.cyl(0.05, 0.05, 0.1, 'y', [0, 0.27, 0], C.hull2);
  k.cyl(0.07, 0.07, 0.05, 'y', [0, 0.33, 0], C.dark);
  for (const [px, py] of [[-0.09, 0.07], [0.08, 0.09], [0, -0.1]]) {
    k.quad(0.07, 0.05, [px, py, Math.sqrt(0.24 * 0.24 - px * px - py * py) + 0.005], C.window, { shade: 0 });
  }
  k.beam([0.2, -0.12, 0.02], [0.4, -0.12, 0.02], 0.04, C.hull2); // feed pipe
}

function lab(k, x) {
  k.cyl(0.27, 0.27, 0.1, 'z', [0, 0, -0.02], C.hull2, {}, 10);
  k.dome(0.22, [0, 0, 0.03], C.glass, { shade: 0.6 }, 8);
  k.torus(0.235, 0.022, 'z', [0, 0, 0.035], x.glowColor, GLOW, 3, 12);
  k.quad(0.1, 0.06, [-0.07, 0.07, 0.24], 0x7fc4ff, { shade: 0 });
  k.box(0.2, 0.14, 0.12, [-0.3, 0, -0.02], C.hull);
  k.box(0.2, 0.14, 0.12, [0.3, 0, -0.02], C.hull);
  k.quad(0.1, 0.05, [-0.3, 0, 0.045], C.window, { shade: 0 });
  k.quad(0.1, 0.05, [0.3, 0, 0.045], C.window, { shade: 0 });
  k.cyl(0.035, 0.05, 0.26, 'y', [0.12, 0.3, 0.05], C.hull2, { rot: [0, 0, -0.4] });
  k.box(0.07, 0.07, 0.07, [0.18, 0.44, 0.05], C.greenLight, { layer: 'blinkB', shade: 0 });
}

function comms(k, x) {
  const mast = [0, 0, 0];
  k.box(0.08, 0.5, 0.08, [0, 0, 0], C.hull2);
  k.box(0.22, 0.12, 0.14, [0, -0.22, 0], C.hull);
  const dishLayer = x.radar ? { layer: 'radar' } : {};
  if (x.radar) k.pivot('radar', k.base.elements[12], k.base.elements[13] + 0.1 * k.base.elements[5], k.base.elements[14]);
  const yaw = x.radar ? 0 : (x.r() - 0.5) * 1.2;
  k.cyl(0.3, 0.05, 0.16, 'z', [0, 0.1, 0.12], C.hull, { ...dishLayer, rot: [0, yaw, 0] }, 8);
  k.cyl(0.26, 0.26, 0.01, 'z', [0, 0.1, 0.205], C.panel, { ...dishLayer, rot: [0, yaw, 0] }, 8);
  k.beam([0, 0.1, 0.2], [0.0, 0.1, 0.34], 0.03, C.hull2, dishLayer);
  k.box(0.07, 0.07, 0.07, [0, 0.1, 0.36], C.window, { ...dishLayer, shade: 0 });
  k.beam([-0.05, 0.2, 0], [-0.3, 0.38, 0], 0.025, C.hull2);
  k.box(0.07, 0.07, 0.07, [-0.3, 0.4, 0], C.redLight, { layer: 'blinkB', shade: 0 });
  k.beam([0.05, 0.2, 0], [0.28, 0.3, 0], 0.025, C.hull2);
  k.box(0.07, 0.025, 0.02, [0, -0.22, 0.075], x.glowColor, GLOW);
  void mast;
}

function solar(k, x) {
  k.box(0.16, 0.22, 0.16, [0, 0, 0], C.hull);
  k.box(0.05, 0.84, 0.05, [0, 0, -0.01], C.hull2);
  k.box(0.18, 0.05, 0.05, [0, 0, 0.09], x.glowColor, GLOW);
  for (const sign of [-1, 1]) {
    for (const row of [0.15, 0.32]) {
      const y = sign * row;
      k.box(0.36, 0.15, 0.015, [0, y, -0.02], C.hull2, { rot: [0.12 * sign, 0, 0] });
      k.box(0.33, 0.125, 0.015, [0, y, -0.01], C.solar, { rot: [0.12 * sign, 0, 0], shade: 0.7 });
      k.quad(0.012, 0.125, [0, y, 0.0], C.solarLine, { rot: [0.12 * sign, 0, 0], shade: 0 });
      k.quad(0.33, 0.012, [0, y, 0.0], C.solarLine, { rot: [0.12 * sign, 0, 0], shade: 0 });
    }
    k.box(0.36, 0.025, 0.03, [0, sign * 0.405, -0.02], x.glowColor, GLOW);
  }
}

function reactor(k, x) {
  k.cyl(0.09, 0.09, 0.6, 'x', [0, 0, 0], C.hull2);
  k.cyl(0.15, 0.15, 0.07, 'x', [-0.28, 0, 0], C.dark);
  k.cyl(0.15, 0.15, 0.07, 'x', [0.28, 0, 0], C.dark);
  k.ball(0.14, [0, 0, 0], x.coreColor, GLOW);
  k.ball(0.27, [0, 0, 0], x.haloColor, { layer: 'halo', shade: 0 }, 6);
  k.torus(0.21, 0.025, 'z', [0, 0, 0], C.hull, {}, 4, 10);
  k.torus(0.21, 0.025, 'x', [0, 0, 0], C.hull2, {}, 4, 10);
  k.box(0.05, 0.14, 0.05, [0, 0.23, 0], C.hull);
  k.box(0.05, 0.14, 0.05, [0, -0.23, 0], C.hull);
  k.box(0.09, 0.04, 0.04, [-0.28, 0, 0.15], x.glowColor, GLOW);
  k.box(0.09, 0.04, 0.04, [0.28, 0, 0.15], x.glowColor, GLOW);
  k.box(0.07, 0.07, 0.07, [0, 0.32, 0], C.redLight, { layer: 'blinkA', shade: 0 });
}

function pod(k, x) {
  k.cyl(0.17, 0.17, 0.36, 'x', [0, 0, 0], C.gun, {}, 6);
  k.box(0.14, 0.32, 0.26, [-0.22, 0, 0], C.hull2);
  k.box(0.3, 0.05, 0.3, [0.02, 0.17, 0], C.dark);
  k.box(0.3, 0.05, 0.3, [0.02, -0.17, 0], C.dark);
  k.box(0.28, 0.04, 0.02, [0.02, 0, 0.15], C.orange, { shade: 0.8 });
  k.cyl(0.05, 0.05, 0.4, 'x', [0.34, 0, 0], C.dark, {}, 6);
  k.cyl(0.075, 0.075, 0.05, 'x', [0.22, 0, 0], C.orange, {}, 6);
  k.cyl(0.075, 0.075, 0.05, 'x', [0.34, 0, 0], C.orange, {}, 6);
  k.box(0.06, 0.06, 0.06, [0.55, 0, 0], x.glowColor, GLOW);
  k.ball(0.14, [0.56, 0, 0], x.haloColor, { layer: 'halo', shade: 0 }, 5);
  k.box(0.05, 0.05, 0.05, [-0.27, 0.18, 0.1], C.redLight, { layer: 'blinkB', shade: 0 });
}

function turret(k, x) {
  k.cyl(0.24, 0.26, 0.1, 'z', [0, 0, -0.04], C.dark, {}, 8);
  k.ball(0.18, [0, 0, 0.03], C.gun, { scale: [1.15, 1, 0.8] }, 8);
  k.cyl(0.04, 0.04, 0.36, 'x', [0.3, 0.075, 0.03], C.dark, {}, 6);
  k.cyl(0.04, 0.04, 0.36, 'x', [0.3, -0.075, 0.03], C.dark, {}, 6);
  k.cyl(0.065, 0.065, 0.05, 'x', [0.2, 0, 0.03], C.orange, { scale: [1, 1, 1] }, 6);
  k.box(0.2, 0.04, 0.02, [-0.02, 0, 0.12], C.orange, { shade: 0.8 });
  k.ball(0.07, [-0.1, 0, 0.14], x.coreColor, GLOW, 5);
  k.ball(0.15, [-0.1, 0, 0.14], x.haloColor, { layer: 'halo', shade: 0 }, 5);
  k.box(0.06, 0.06, 0.06, [-0.2, -0.2, 0.05], C.greenLight, { layer: 'blinkA', shade: 0 });
}

function cargo(k, x) {
  const colors = [C.orange, 0x6e86c9, C.hull, 0xd45a4a, 0x59b9a8];
  let i = x.index;
  for (const [px, py] of [[-0.14, 0.1], [0.14, 0.1], [-0.14, -0.1], [0.14, -0.1]]) {
    k.box(0.24, 0.17, 0.2, [px, py, 0], colors[i++ % colors.length]);
    k.box(0.24, 0.02, 0.01, [px, py, 0.1], C.dark, { shade: 0.8 });
  }
  k.box(0.06, 0.4, 0.08, [0, 0, 0], C.hull2);
  k.box(0.06, 0.4, 0.06, [0, 0, 0.12], x.glowColor, GLOW);
  k.beam([-0.3, 0.2, 0.05], [0.3, 0.2, 0.05], 0.03, C.dark);
  k.beam([0.3, 0.2, 0.05], [0.42, 0.34, 0.05], 0.03, C.dark);
  k.box(0.06, 0.06, 0.06, [0.42, 0.37, 0.05], C.redLight, { layer: 'blinkB', shade: 0 });
}

export const MODULES = { hab, tank, lab, comms, solar, reactor, pod, turret, cargo };
const FALLBACK = ['hab', 'lab', 'tank', 'solar', 'cargo', 'comms', 'hab'];

/** Which module a repair-graph node becomes, from what it does. */
export function moduleKind(node, index) {
  const keys = [...Object.keys(node.add), ...Object.keys(node.mul)];
  const has = (prefix) => keys.some((k) => k.startsWith(prefix));
  const is = (...names) => keys.some((k) => names.includes(k));
  if (has('start_')) return 'pod';
  if (has('power_')) return 'turret';
  if (node.id === 'ability') return 'lab';
  if (is('projectiles') || /core|citadel|overseer|zero|sunlance/.test(node.id)) return 'reactor';
  if (is('oxygen', 'airDrop', 'towerAir', 'stillAir')) return 'tank';
  if (is('pickupRadius', 'luck', 'towerGun', 'towerChill', 'towerHeal', 'towerMight')) return 'comms';
  if (is('creditGain')) return 'cargo';
  if (is('maxBarrier', 'barrierRegen', 'maxShields')) return 'solar';
  if (is('maxHp', 'armor')) return 'hab';
  if (is('regen')) return 'lab';
  if (is('might', 'cooldown', 'dodge', 'moveSpeed')) return 'reactor';
  return FALLBACK[index % FALLBACK.length];
}

/* ---------------------------------------------------------------- wreckage */

/** A torn, crooked, dark remnant of a module, with exposed girders and a few live embers. */
export function wreck(k, kind, r) {
  const tilt = (r() - 0.5) * 1.3;
  const rot = [(r() - 0.5) * 0.6, (r() - 0.5) * 0.6, tilt];
  if (kind === 'tank' || kind === 'lab') {
    k.dome(0.22, [0, 0, 0], C.wreck, { rot: [rot[0] + 1.1, rot[1], rot[2]] }, 7);
  } else {
    k.cyl(0.17, 0.17, 0.3, 'x', [-0.04, 0, 0], C.wreck, { rot }, 6);
    k.cyl(0.1, 0.17, 0.12, 'x', [-0.2, 0, 0], C.wreckDark, { rot }, 6);
  }
  k.torus(0.17, 0.018, 'x', [0.12, 0, 0], C.rib, { rot: [0, 0, tilt * 0.6] }, 3, 6);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r() * 0.8;
    const sx = 0.12 + r() * 0.04;
    k.beam([sx, Math.cos(a) * 0.16, Math.sin(a) * 0.16], [sx + 0.12 + r() * 0.16, Math.cos(a) * 0.2 + (r() - 0.5) * 0.18, Math.sin(a) * 0.2 + (r() - 0.5) * 0.1],
      0.028, C.rib);
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.28;
    const len = 0.28 + r() * 0.22;
    k.beam([0, 0, 0], [Math.cos(a) * len, Math.sin(a) * len, (r() - 0.5) * 0.1], 0.032, i ? C.wreck : C.rib);
  }
  for (let i = 0; i < 2; i++) {
    k.box(0.12 + r() * 0.1, 0.08 + r() * 0.08, 0.018, [(r() - 0.5) * 0.7, (r() - 0.5) * 0.6, (r() - 0.5) * 0.3], i % 2 ? C.wreckDark : C.wreck,
      { rot: [r() * 3, r() * 3, r() * 3] });
  }
  for (let i = 0; i < 2; i++) {
    const at = [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4, 0.14];
    k.box(0.07, 0.07, 0.07, at, C.ember, { layer: 'spark', shade: 0 });
  }
}

/* ---------------------------------------------------------------- trusses */

const edge = new Float32Array(3);

/** Gantry truss between two model-space points. */
export function truss(THREE, k, a, b, state, r, glowColor) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  dir.normalize();
  const n = new THREE.Vector3(-dir.y, dir.x, 0);
  const at = (t, side = 0, z = 0) => [a.x + dir.x * t + n.x * side, a.y + dir.y * t + n.y * side, a.z + dir.z * t + z];
  k.place(0, 0, 0);
  const segment = (t0, t1, color, rail) => {
    if (t1 - t0 < 0.05) return;
    k.beam(at(t0, 0.045), at(t1, 0.045), 0.03, color);
    k.beam(at(t0, -0.045), at(t1, -0.045), 0.03, color);
    const count = Math.max(1, Math.round((t1 - t0) / 0.3));
    for (let i = 0; i < count; i++) {
      const u0 = t0 + ((t1 - t0) * i) / count;
      const u1 = t0 + ((t1 - t0) * (i + 1)) / count;
      const flip = i % 2 ? 1 : -1;
      k.beam(at(u0, 0.045 * flip), at(u1, -0.045 * flip), 0.02, rail);
    }
  };
  const trim = 0.2;
  if (state === 'full') {
    segment(trim, len - trim, C.hull2, C.panel);
    k.beam(at(trim, 0, 0.03), at(len - trim, 0, 0.03), 0.014, glowColor, GLOW);
  } else if (state === 'half') {
    const cut = len * (0.45 + r() * 0.1);
    segment(trim, cut, C.wreck, C.rib);
    const ang = 0.5 + r() * 0.5;
    const dx = dir.x * Math.cos(ang) - dir.y * Math.sin(ang);
    const dy = dir.x * Math.sin(ang) + dir.y * Math.cos(ang);
    k.beam(at(cut, 0.045), [a.x + dir.x * cut + dx * 0.26, a.y + dir.y * cut + dy * 0.26 + 0.045, 0], 0.03, C.rib);
    k.beam(at(cut, -0.045), [a.x + dir.x * cut + dx * 0.14, a.y + dir.y * cut + dy * 0.14 - 0.05, 0.02], 0.03, C.wreck);
  } else {
    segment(trim + 0.02, Math.min(len * 0.28, trim + 0.3), C.wreck, C.rib);
    const e = len - trim;
    segment(Math.max(len * 0.72, e - 0.3), e, C.wreck, C.rib);
    const mid = len * (0.4 + r() * 0.2);
    k.beam(at(mid - 0.12, 0.1, 0.02), at(mid + 0.12, -0.05 - r() * 0.15, -0.02), 0.026, C.rib);
  }
  void edge;
}

/* ---------------------------------------------------------------- dock, ship, shuttle */

/** The docking hub: a rotating habitat wheel (layer "ring") with a fixed hub and clamp arms. */
export function dockHub(k, x, at) {
  k.place(at.x, at.y, at.z);
  k.pivot('ring', at.x, at.y, at.z);
  const ring = { layer: 'ring' };
  k.torus(0.37, 0.05, 'z', [0, 0, 0], C.hull, ring, 4, 16);
  k.torus(0.37, 0.012, 'z', [0, 0, 0.05], x.glowColor, { layer: 'ring', shade: 0 }, 3, 16);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    k.beam([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0], [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], 0.045, C.hull2, ring);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const px = Math.cos(a) * 0.37;
    const py = Math.sin(a) * 0.37;
    k.box(0.2, 0.14, 0.12, [px, py, 0], C.hull2, { ...ring, rot: [0, 0, a + Math.PI / 2] });
    k.quad(0.11, 0.05, [px, py, 0.064], C.window, { ...ring, rot: [0, 0, a + Math.PI / 2], shade: 0 });
  }
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    k.box(0.06, 0.06, 0.03, [Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.06], i % 2 ? x.lit : C.window, { ...ring, shade: 0 });
  }
  // fixed parts
  k.place(at.x, at.y, at.z);
  k.cyl(0.11, 0.11, 0.3, 'x', [0, 0, 0], C.hull, {}, 8);
  k.ball(0.09, [0, 0, 0.07], x.coreColor, GLOW, 6);
  k.ball(0.2, [0, 0, 0.07], x.haloColor, { layer: 'halo', shade: 0 }, 6);
  k.cyl(0.075, 0.075, 0.14, 'x', [-0.48, 0, 0], C.dark, {}, 8);
  k.box(0.14, 0.03, 0.06, [-0.5, 0.1, 0], C.orange);
  k.box(0.14, 0.03, 0.06, [-0.5, -0.1, 0], C.orange);
  k.beam([0.1, 0.1, 0], [0.1, 0.45, 0], 0.025, C.hull2);
  k.box(0.07, 0.07, 0.07, [0.1, 0.47, 0], C.greenLight, { layer: 'blinkA', shade: 0 });
}

/** The player's ship, clamped nose-first to the dock: cream and orange hull, dark canopy, swept wings. */
export function dockedShip(k, at, x) {
  k.place(at.x, at.y, at.z);
  k.pivot('flame', at.x - 0.44, at.y, at.z);
  k.ball(1, [-0.05, 0, 0], C.hull, { scale: [0.36, 0.1, 0.085] }, 10);
  k.cyl(0.012, 0.075, 0.26, 'x', [0.33, 0, 0], C.orange, { scale: [1, 1.1, 0.9] }, 8);
  k.box(0.32, 0.034, 0.012, [-0.04, 0, 0.082], C.orange, { shade: 0.9 });
  k.ball(1, [0.08, 0, 0.06], C.glass, { scale: [0.12, 0.052, 0.05], shade: 0.5 }, 8);
  k.quad(0.07, 0.03, [0.09, 0.012, 0.113], 0x8fd0ff, { shade: 0, rot: [0, -0.35, 0] });
  for (const sign of [1, -1]) {
    k.plate([[0.14, 0.06 * sign], [-0.08 * 1, 0.42 * sign], [-0.21, 0.42 * sign], [-0.3, 0.07 * sign]], 0.022, [0, 0, 0.005], C.hull, { shade: 1 });
    k.plate([[-0.06, 0.34 * sign], [-0.08, 0.42 * sign], [-0.21, 0.42 * sign], [-0.18, 0.34 * sign]], 0.026, [0, 0, 0.006], C.orange);
    k.box(0.1, 0.014, 0.012, [-0.06, 0.2 * sign, 0.02], C.orange, { rot: [0, 0, -0.4 * sign] });
    k.box(0.07, 0.015, 0.1, [-0.34, 0.12 * sign, 0.075], C.orange, { rot: [0.35 * sign, 0, 0] });
    // twin engines
    k.cyl(0.055, 0.065, 0.22, 'x', [-0.36, 0.1 * sign, 0], C.gun, {}, 8);
    k.cyl(0.07, 0.07, 0.03, 'x', [-0.475, 0.1 * sign, 0], C.orange, {}, 8);
    k.cyl(0.0, 0.055, 0.28, 'x', [-0.62, 0.1 * sign, 0], 0xcff3ff, { layer: 'flame', shade: 0 }, 6);
    k.ball(0.11, [-0.52, 0.1 * sign, 0], x.engineHalo, { layer: 'halo', shade: 0 }, 5);
  }
}

/** A tiny shuttle, built around its own origin and flown around the station. */
export function shuttle(k) {
  k.place(0, 0, 0);
  const o = { layer: 'shuttle' };
  k.ball(1, [0, 0, 0], C.hull, { ...o, scale: [0.11, 0.035, 0.03] }, 6);
  k.cyl(0.0, 0.03, 0.07, 'x', [0.12, 0, 0], C.orange, o, 5);
  k.plate([[0.04, 0.02], [-0.06, 0.1], [-0.09, 0.1], [-0.09, 0.02]], 0.012, [0, 0, 0], C.hull2, o);
  k.plate([[0.04, -0.02], [-0.06, -0.1], [-0.09, -0.1], [-0.09, -0.02]], 0.012, [0, 0, 0], C.hull2, o);
  k.box(0.04, 0.04, 0.04, [-0.12, 0, 0], 0xcff3ff, { ...o, shade: 0 });
  k.box(0.04, 0.04, 0.04, [-0.06, 0.1, 0], C.redLight, { ...o, shade: 0 });
}
