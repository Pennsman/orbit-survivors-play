// Floating damage numbers, drawn in one call: every digit is a quad picked from a small atlas and turned to
// face the camera. Hits on the same enemy in quick succession add up into one number, so a stream of small
// hits stays readable (and cheap).
import * as THREE from 'three';
import { bendPoint } from '../world/pointers.js?v=78152c0';

const GLYPHS = '0123456789.k';
const CAP = 70;          // numbers at once
const DIGITS = CAP * 5;
const LIFE = 0.75;
const MERGE = 0.22;      // seconds in which further hits join the same number
const CELL = 64;
const ADVANCE = 0.42;    // step from one digit to the next, as a share of their height

export const formatDamage = (n) => (n >= 1000 ? `${(Math.floor(n / 100) / 10).toFixed(1)}k` : `${Math.round(n)}`);
/** White for ordinary hits, warming up as they get heavy. */
const TONES = [[150, 0xff8a3a, 1.45], [55, 0xffdc55, 1.2], [0, 0xffffff, 1]].map(([min, hex, size]) => ({ min, color: new THREE.Color(hex), size }));

function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * GLYPHS.length;
  canvas.height = CELL;
  const g = canvas.getContext('2d');
  g.font = `800 ${CELL * 0.8}px "Avenir Next Condensed", "sans-serif-condensed", "Bahnschrift", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = '#000';
  g.fillStyle = '#fff';
  [...GLYPHS].forEach((glyph, i) => {
    g.strokeText(glyph, (i + 0.5) * CELL, CELL * 0.54);
    g.fillText(glyph, (i + 0.5) * CELL, CELL * 0.54);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export function createDamageNumbers(game) {
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const attribute = (name, size) => {
    const made = new THREE.InstancedBufferAttribute(new Float32Array(DIGITS * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, made);
    return made;
  };
  const aAt = attribute('aAt', 4);       // where the number is, and how far along it this digit sits
  const aLook = attribute('aLook', 3);   // glyph, height, opacity
  const aTone = attribute('aTone', 3);
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uMap: { value: atlas() } },
    vertexShader: /* glsl */ `
attribute vec4 aAt;
attribute vec3 aLook;
attribute vec3 aTone;
varying vec2 vUv;
varying vec4 vTone;
void main() {
  vUv = vec2((aLook.x + 0.5 + (uv.x - 0.5) * 0.9) / ${GLYPHS.length}.0, uv.y);
  vTone = vec4(aTone, aLook.z);
  vec4 view = viewMatrix * vec4(aAt.xyz, 1.0);
  view.xy += vec2(position.x + aAt.w, position.y) * aLook.y;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying vec4 vTone;
void main() {
  vec4 ink = texture2D(uMap, vUv);
  if (ink.a < 0.02) discard;
  gl_FragColor = vec4(ink.rgb * vTone.rgb, ink.a * vTone.a);
}`,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  mesh.visible = false;
  game.scene.add(mesh);

  const items = Array.from({ length: CAP }, () => ({ target: null, amount: 0, x: 0, y: 0, z: 0, drift: 0, age: LIFE }));
  const point = new THREE.Vector3();
  let next = 0;

  return {
    /** `target` is the enemy or structure hit; `lift` is how high above the ground its number starts. */
    add(target, amount, x, z, lift = 1.9) {
      if (!game.fx.numbers || !(amount > 0)) return;
      let item = items.find((n) => n.target === target && n.age < MERGE);
      if (item) {
        item.amount += amount;
        item.x = x;
        item.z = z;
        return;
      }
      item = items[next];
      next = (next + 1) % CAP;
      Object.assign(item, { target, amount, x: x + (Math.random() - 0.5) * 0.7, y: lift, z, drift: (Math.random() - 0.5) * 1.6, age: 0 });
    },
    clear() {
      for (const item of items) item.age = LIFE;
      geometry.instanceCount = 0;
      mesh.visible = false;
    },
    draw(dt) {
      let n = 0;
      for (const item of items) {
        if (item.age >= LIFE) continue;
        item.age += dt;
        if (item.age >= LIFE || item.amount < 0.5) continue;
        const k = item.age / LIFE;
        const tone = TONES.find((t) => item.amount >= t.min);
        const pop = item.age < 0.09 ? 0.6 + (item.age / 0.09) * 0.75 : Math.max(1, 1.35 - (item.age - 0.09) * 3);
        const size = 1.05 * tone.size * pop;
        point.set(item.x - game.player.x + item.drift * k, item.y + (1 - (1 - k) * (1 - k)) * 1.7, item.z - game.player.z);
        bendPoint(point);
        const text = formatDamage(item.amount);
        const alpha = Math.min(1, (1 - k) * 2.6);
        for (let i = 0; i < text.length && n < DIGITS; i++) {
          aAt.setXYZW(n, point.x, point.y, point.z, (i - (text.length - 1) / 2) * ADVANCE);
          aLook.setXYZ(n, GLYPHS.indexOf(text[i]), size, alpha);
          aTone.setXYZ(n++, tone.color.r, tone.color.g, tone.color.b);
        }
      }
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      if (n) aAt.needsUpdate = aLook.needsUpdate = aTone.needsUpdate = true;
    },
  };
}
