// Finding the way about the station on foot: a fine grid over the floor, for the refugees' errands and to be sure that
// furniture never cuts a room off. Pure.
import { WALKER_RADIUS, canStand, isFree } from './interior.js?v=96c8b47';

const CELL = 0.5;

/** A grid over `area` (see walkableArea) for someone `radius` wide who stays `edge` from the rim. */
export function createPaths(area, radius = 0.45, edge = 0.6) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of area.rooms) {
    x0 = Math.min(x0, r.x - r.half); x1 = Math.max(x1, r.x + r.half);
    z0 = Math.min(z0, r.z - r.half); z1 = Math.max(z1, r.z + r.half);
  }
  const cols = Math.max(1, Math.ceil((x1 - x0) / CELL)), rows = Math.max(1, Math.ceil((z1 - z0) / CELL));
  const open = new Uint8Array(cols * rows);
  const standable = (x, z) => canStand(area, x, z, edge) && isFree(area, x, z, radius);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) open[r * cols + c] = standable(x0 + (c + 0.5) * CELL, z0 + (r + 0.5) * CELL) ? 1 : 0;
  const cell = (x, z) => [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
  const isOpen = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && open[r * cols + c] === 1;
  const middle = (i) => ({ x: x0 + ((i % cols) + 0.5) * CELL, z: z0 + (Math.floor(i / cols) + 0.5) * CELL });

  /** The open cell closest to a point, within `reach` cells, or -1. */
  function nearest(x, z, reach = 5) {
    const [c, r] = cell(x, z);
    let best = -1, near = Infinity;
    for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) {
      const d = dc * dc + dr * dr;
      if (d < near && isOpen(c + dc, r + dr)) { near = d; best = (r + dr) * cols + c + dc; }
    }
    return best;
  }
  const from = new Int32Array(cols * rows), queue = new Int32Array(cols * rows);

  /** Fills `from` outwards from cell `start` until `goal` is found (or everywhere, without one). */
  function flood(start, goal = -1) {
    from.fill(-1);
    from[start] = start;
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
      const i = queue[head];
      if (i === goal) return true;
      const c = i % cols, r = (i - c) / cols;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (!isOpen(c + dc, r + dr) || (dc && dr && !(isOpen(c + dc, r) && isOpen(c, r + dr)))) continue;
        const next = (r + dr) * cols + c + dc;
        if (from[next] >= 0) continue;
        from[next] = i;
        queue[tail++] = next;
      }
    }
    return false;
  }

  /** True if the straight line between two points can be walked. */
  function straight(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
    for (let i = 1; i < n; i++) if (!standable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }

  return {
    standable,
    /** Points to walk through from `a` to `b` ({x, z}), ending at `b`, or null when there is no way. */
    path(a, b) {
      const start = nearest(a.x, a.z), goal = nearest(b.x, b.z);
      if (start < 0 || goal < 0 || !flood(start, goal)) return null;
      const cells = [];
      for (let i = goal; i !== start; i = from[i]) cells.push(middle(i));
      cells.push(middle(start));
      cells.reverse();
      // Pull the string tight: skip whatever can be walked past in a straight line.
      const out = [];
      let at = a;
      for (let i = 0; i < cells.length;) {
        let far = i;
        for (let j = Math.min(cells.length - 1, i + 40); j > i; j--) if (straight(at, cells[j])) { far = j; break; }
        at = cells[far];
        out.push(at);
        i = far + 1;
      }
      out.push({ x: b.x, z: b.z });
      return out;
    },
    /** Which of `points` cannot be reached from the first. */
    cutOff(points) {
      const start = nearest(points[0].x, points[0].z);
      if (start < 0) return points;
      flood(start);
      return points.filter((p) => { const i = nearest(p.x, p.z, 3); return i < 0 || from[i] < 0; });
    },
  };
}

/**
 * The furniture that can stay solid: pieces are let go, the ones marked `loose` first and then the smallest, until every one of
 * `points` can be reached by the hero, and every one of `homes` by a refugee (who squeezes closer to things). `makeArea(solids)`
 * builds the area.
 */
export function keepPassable(makeArea, solids, points, homes = []) {
  let kept = solids;
  const blocked = (list) => {
    const area = makeArea(list);
    const cut = createPaths(area, 0.6, WALKER_RADIUS).cutOff(points);
    return homes.length ? cut.concat(createPaths(area).cutOff([points[0], ...homes])) : cut;
  };
  let cut = blocked(kept);
  const size = (s) => (s.loose ? 0 : 100) + (s.r ?? Math.max(s.hw, s.hd));
  while (cut.length) {
    // The piece that frees the most, looking first at what stands near a place that is cut off. Failing that, the least.
    const isNear = (s) => cut.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 9);
    const order = [...kept].sort((a, b) => size(a) - size(b));
    let gone = null, least = cut.length;
    for (const list of [order.filter(isNear), order.filter((s) => !isNear(s))]) {
      for (const s of list) {
        const left = blocked(kept.filter((o) => o !== s)).length;
        if (left < least) { least = left; gone = s; }
      }
      if (gone) break;
    }
    gone ??= order.find(isNear) ?? order[0];
    if (!gone) break;
    kept = kept.filter((s) => s !== gone);
    cut = blocked(kept);
  }
  return kept;
}
