// Conveyor belts: scrolling chevron tiles over the cells in `map.belts`.
import * as THREE from 'three';
import { BELT_SPEED, CELL_SIZE } from '../core/config.js?v=e6a436d';
import { cellCenterX, cellCenterZ } from '../core/map.js?v=e6a436d';
import { createInstancer } from '../combat/instancer.js?v=e6a436d';

const RADIUS = 75;
const CAP = 700;
const TILES_PER_CELL = 2; // chevrons along one cell
// Turn that points the texture's travel (+Z) along each belt direction code.
const YAW = [0, Math.PI / 2, -Math.PI / 2, 0, Math.PI];

function chevrons() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c1b1a';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#353330';
  for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 3);
  // Side rails.
  ctx.fillStyle = '#6f675a';
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillRect(60, 0, 4, 64);
  // An arrow head pointing down the canvas, which is the way the belt moves.
  ctx.strokeStyle = '#ffb52e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, 18);
  ctx.lineTo(32, 38);
  ctx.lineTo(50, 18);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(1, TILES_PER_CELL);
  return texture;
}

export function createBelts(game) {
  const kit = createInstancer(game);
  const texture = chevrons();
  // Several segments, so each tile follows the horizon bend.
  const geometry = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE, 2, 2).rotateX(-Math.PI / 2);
  const mesh = kit.instanced(geometry, new THREE.MeshLambertMaterial({ map: texture, emissive: 0x1a1408 }), CAP);
  let map = null;
  let cells = [];
  let travelled = 0;

  function collect() {
    map = game.map;
    cells = [];
    map.belts?.forEach((dir, i) => {
      if (!dir) return;
      cells.push({ x: cellCenterX(map, i % map.cols), z: cellCenterZ(map, Math.floor(i / map.cols)), dir });
    });
  }

  return {
    update(dt) {
      if (map !== game.map) collect();
      if (!game.isPaused()) {
        travelled = (travelled + (dt * BELT_SPEED * TILES_PER_CELL) / CELL_SIZE) % 1;
      }
      texture.offset.y = travelled;
      const { player } = game;
      let n = 0;
      for (const cell of cells) {
        const x = cell.x - player.x;
        const z = cell.z - player.z;
        if (x * x + z * z > RADIUS * RADIUS || n >= CAP) continue;
        kit.place(mesh, n++, x, 0.045, z, YAW[cell.dir], 1);
      }
      kit.commit(mesh, n);
    },
  };
}
