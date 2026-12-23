// Where the edge pointers sit: round the screen, clear of the HUD and of each other. Pure.

export const CHIP = 48; // px each pointer keeps to itself
const EDGE = { top: 84, bottom: 34, side: 32 };

/** Corners the interface owns: [left, top, right, bottom]. */
export function reserved(width, height) {
  if (width < height) return [[0, 0, width, 176], [width - 142, height - 240, width, height]];
  return [[0, 0, 238, 128], [width - 176, 0, width, 72], [width - 138, height - 236, width, height]];
}

const clamp = (v, lo, hi) => Math.min(Math.max(lo, hi), Math.max(lo, v));

/** Moves a spot out of a reserved corner by the shorter way that stays on screen. */
function clear(spot, zones, width, height) {
  const pad = CHIP / 2;
  for (const [left, top, right, bottom] of zones) {
    if (spot.x < left - pad || spot.x > right + pad || spot.y < top - pad || spot.y > bottom + pad) continue;
    const ways = [];
    if (left > 0) ways.push([left - pad - spot.x, 0]);
    if (right < width) ways.push([right + pad - spot.x, 0]);
    if (top > 0) ways.push([0, top - pad - spot.y]);
    if (bottom < height) ways.push([0, bottom + pad - spot.y]);
    ways.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
    if (!ways.length) continue;
    spot.x += ways[0][0];
    spot.y += ways[0][1];
  }
}

/** `angles` are compass bearings (0 = up the screen, clockwise). `boss` leaves room for the boss's bar. Returns a spot for each. */
export function layoutPointers(angles, width, height, boss = false) {
  const zones = reserved(width, height);
  const top = width < height ? 200 : boss ? 126 : EDGE.top;
  const cx = width / 2;
  const cy = (top + height - EDGE.bottom) / 2;
  const rx = Math.max(40, width / 2 - EDGE.side);
  const ry = Math.max(40, (height - top - EDGE.bottom) / 2);
  const spots = angles.map((angle) => ({ x: cx + Math.sin(angle) * rx, y: cy - Math.cos(angle) * ry }));
  for (const spot of spots) clear(spot, zones, width, height);
  for (let pass = 0; pass < 10; pass++) {
    let moved = false;
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i];
        const b = spots[j];
        let dx = b.x - a.x;
        const dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= CHIP) continue;
        if (d < 0.01) d = dx = 0.01; // the same bearing: part them sideways
        const push = (CHIP - d) / 2 + 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    }
    for (const spot of spots) {
      clear(spot, zones, width, height);
      spot.x = clamp(spot.x, EDGE.side, width - EDGE.side);
      spot.y = clamp(spot.y, top, height - EDGE.bottom);
    }
    if (!moved) break;
  }
  return spots;
}
