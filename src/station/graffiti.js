// Spray paint on the station's walls: a word and a sign of the painter's home, appearing stroke by stroke.
import * as THREE from 'three';

const W = 256, H = 160, STAMPS = 90;
const WORDS = ['FREE', 'HOME', 'ALIVE', 'NO CAGES', 'WE RISE', 'THANKS'];
const PAINT = [['#ff4fa0', '#ffe14a'], ['#3cf4ff', '#ff7a3a'], ['#8aff5a', '#b06cff'], ['#ffb02a', '#ff4a5a'], ['#c58aff', '#5affd0']];
const { PI, sin, cos } = Math;

const star = (g, n, inner, outer, turn = -PI / 2) => {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = turn + (i / n) * PI, r = i % 2 ? inner : outer; g.lineTo(cos(a) * r, sin(a) * r); }
  g.closePath();
};
const lines = (g, ...points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
/** Each people's sign, about 60 across, round the origin. */
const SIGNS = {
  'pale-reach'(g) { g.beginPath(); g.arc(0, 0, 27, 0.6, PI * 2 - 0.6); g.arc(13, 0, 19, PI * 2 - 0.95, 0.95, true); g.closePath(); },
  'cinder-maw'(g) { g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(30, -4, 22, 28, 0, 28); g.bezierCurveTo(-24, 28, -26, 2, -10, -8); g.bezierCurveTo(-8, 0, 0, -4, 0, -32); },
  'glass-hollow'(g) { lines(g, [0, -32], [18, -8], [10, 28], [-10, 28], [-18, -8]); g.closePath(); g.moveTo(-18, -8); g.lineTo(18, -8); },
  'iron-works'(g) { star(g, 8, 20, 30); g.moveTo(9, 0); g.arc(0, 0, 9, 0, PI * 2); },
  'verdant-deep'(g) { g.beginPath(); g.arc(0, -4, 28, PI, 0); g.closePath(); g.moveTo(-8, -4); g.lineTo(-9, 26); g.lineTo(9, 26); g.lineTo(8, -4); },
  'tidal-shelf'(g) { g.beginPath(); for (const y of [-14, 4, 22]) { g.moveTo(-30, y); g.quadraticCurveTo(-15, y - 18, 0, y); g.quadraticCurveTo(15, y + 18, 30, y); } },
  'dune-sea'(g) { g.beginPath(); g.arc(8, -14, 12, 0, PI * 2); g.moveTo(-32, 24); g.quadraticCurveTo(-8, -14, 10, 24); g.quadraticCurveTo(22, 2, 34, 24); },
  'storm-spire'(g) { lines(g, [8, -32], [-16, 4], [0, 4], [-8, 32], [18, -8], [2, -8]); g.closePath(); },
  'brood-hollow'(g) { g.beginPath(); g.ellipse(0, 4, 15, 22, 0, 0, PI * 2); for (const s of [-1, 1]) for (const y of [-8, 4, 16]) { g.moveTo(s * 14, y); g.lineTo(s * 30, y - 8); } g.moveTo(-6, -17); g.lineTo(-14, -32); g.moveTo(6, -17); g.lineTo(14, -32); },
  'neon-circuit'(g) { lines(g, [0, 28], [-28, 0], [-28, -14], [-14, -24], [0, -10], [14, -24], [28, -14], [28, 0]); g.closePath(); },
  'wreck-yard'(g) { lines(g, [-26, 26], [10, -10]); g.moveTo(24, -26); g.arc(16, -16, 14, -0.3, PI * 1.35); },
  'corona-forge'(g) { star(g, 10, 17, 32); },
};

/** `{mesh, reveal(0..1), dispose()}`. The mesh is `width` across and faces +z; `seed` picks the word and colours. */
export function createGraffiti(planet, seed, width) {
  const canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
  const art = canvas(), shown = canvas(), g = art.getContext('2d'), out = shown.getContext('2d');
  const word = WORDS[seed % WORDS.length], [main, second] = PAINT[(seed >>> 3) % PAINT.length];
  g.lineCap = g.lineJoin = 'round';
  // Overspray, the sign, then the word across it.
  for (let i = 0; i < 160; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 160);
    g.globalAlpha = 0.28 * (1 - r * 0.7);
    g.fillStyle = i % 3 ? second : main;
    g.beginPath(); g.arc(W / 2 + cos(a) * r * 118, H / 2 + sin(a) * r * 70, 2 + (i % 5) * 2, 0, PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  g.save(); g.translate(W / 2, 48); g.scale(1.5, 1.4);
  (SIGNS[planet] ?? SIGNS['pale-reach'])(g);
  g.strokeStyle = '#140f24'; g.lineWidth = 11; g.stroke();
  g.strokeStyle = second; g.lineWidth = 5.5; g.stroke();
  g.restore();
  g.save(); g.translate(W / 2, 116); g.rotate(-0.06);
  g.font = `italic 900 ${word.length > 6 ? 60 : word.length > 4 ? 74 : 88}px Impact, "Arial Black", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = '#140f24'; g.lineWidth = 13; g.strokeText(word, 0, 0);
  g.fillStyle = main; g.fillText(word, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.5; g.strokeText(word, -1, -2);
  g.fillStyle = main;
  for (const x of [-70, -18, 44]) g.fillRect(x + (seed % 9), 22, 4, 12 + ((seed + x * x) % 16)); // drips
  g.restore();
  const texture = new THREE.CanvasTexture(shown);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * H) / W), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  mesh.renderOrder = 1;
  let done = 0;
  return {
    mesh,
    reveal(k) {
      const upto = Math.min(STAMPS, Math.floor(k * STAMPS));
      if (upto <= done) return;
      for (; done < upto; done++) {
        // Up and down, moving along.
        const x = (done / STAMPS) * (W + 30) - 5, y = H / 2 + sin(done * 0.95) * H * 0.48;
        out.save(); out.beginPath(); out.arc(x, y, 44, 0, PI * 2); out.clip(); out.clearRect(0, 0, W, H); out.drawImage(art, 0, 0); out.restore();
      }
      texture.needsUpdate = true;
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); },
  };
}
