// Minimap fog of war: one explored flag per map cell, saved as a short run-length string. Pure.
import { CELL_SIZE } from '../core/config.js?v=e6a436d';
import { cellX, cellZ, cellCenterX, cellCenterZ } from '../core/map.js?v=e6a436d';

const VERSION = 'f1';

/**
 * Format: "f1:<cols>x<rows>:<run>.<run>..." with base-36 run lengths that alternate between
 * unexplored and explored, starting unexplored. A trailing unexplored run is omitted.
 */
export function encodeExplored(cells, cols, rows) {
  const runs = [];
  let value = 0;
  let length = 0;
  for (let i = 0; i < cols * rows; i++) {
    if ((cells[i] ? 1 : 0) === value) length++;
    else {
      runs.push(length.toString(36));
      value ^= 1;
      length = 1;
    }
  }
  if (value) runs.push(length.toString(36));
  return runs.length ? `${VERSION}:${cols}x${rows}:${runs.join('.')}` : '';
}

/** Anything missing, damaged or made for another map size decodes to "nothing explored". */
export function decodeExplored(text, cols, rows) {
  const cells = new Uint8Array(cols * rows);
  if (typeof text !== 'string') return cells;
  const [version, size, body, ...rest] = text.split(':');
  if (version !== VERSION || size !== `${cols}x${rows}` || !body || rest.length) return cells;
  let at = 0;
  let value = 0;
  for (const part of body.split('.')) {
    const length = /^[0-9a-z]+$/.test(part) ? parseInt(part, 36) : NaN;
    if (!(at + length <= cells.length)) return new Uint8Array(cols * rows);
    if (value) cells.fill(1, at, at + length);
    at += length;
    value ^= 1;
  }
  return cells;
}

export function createFog(map, saved = '') {
  const { cols, rows } = map;
  const cells = decodeExplored(saved, cols, rows);
  return {
    cells,
    /** Explores cells whose centre is within `radius`; returns the newly explored cell indices. */
    reveal(x, z, radius) {
      const added = [];
      const lastRow = Math.min(rows - 1, cellZ(map, z + radius + CELL_SIZE));
      const lastCol = Math.min(cols - 1, cellX(map, x + radius + CELL_SIZE));
      for (let row = Math.max(0, cellZ(map, z - radius - CELL_SIZE)); row <= lastRow; row++) {
        for (let col = Math.max(0, cellX(map, x - radius - CELL_SIZE)); col <= lastCol; col++) {
          const index = row * cols + col;
          if (cells[index]) continue;
          if (Math.hypot(cellCenterX(map, col) - x, cellCenterZ(map, row) - z) > radius) continue;
          cells[index] = 1;
          added.push(index);
        }
      }
      return added;
    },
    isExplored(x, z) {
      const col = cellX(map, x);
      const row = cellZ(map, z);
      return col >= 0 && row >= 0 && col < cols && row < rows && cells[row * cols + col] === 1;
    },
    encode: () => encodeExplored(cells, cols, rows),
  };
}
