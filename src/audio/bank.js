// Holds the drawn sounds. A worker draws them all once after the page loads, the ones a run needs first; each becomes
// an audio buffer the first time it is played.
import { RECIPES } from './recipes.js?v=65cfb4c';
import { render, SR } from './render.js?v=65cfb4c';
import { pack, unpack } from './pack.js?v=65cfb4c';

const FIRST = ['click', 'm_drone', 'm_choir', 'm_oud', 'm_reed', 'blaster', 'hit', 'kill', 'gem', 'hurt', 'shipOut', 'm_frame', 'm_rim', 'm_low', 'm_mid', 'm_shake', 'm_bass', 'boom'];

/** Every sound as [name, variant]: first one of each, so nothing is silent for long, then the variations. */
export function renderOrder() {
  const names = [...FIRST, ...Object.keys(RECIPES).filter((name) => !FIRST.includes(name))];
  const order = names.map((name) => [name, 0]);
  for (const name of names) for (let v = 1; v < RECIPES[name].variants; v++) order.push([name, v]);
  return order;
}

export function createBank() {
  const packed = new Map();
  const buffers = new Map();
  const queue = renderOrder();
  let arrived = 0;

  const keep = (name, variant, samples) => {
    if (packed.has(name + variant) || buffers.has(name + variant)) return;
    packed.set(name + variant, samples);
    arrived++;
  };

  /** Without module workers (old browsers): one sound at a time between frames. */
  let here = false;
  async function drawHere() {
    if (here) return;
    here = true;
    for (const [name, v] of queue) {
      if (packed.has(name + v) || buffers.has(name + v)) continue;
      keep(name, v, pack(render(name, RECIPES[name], v)));
      await new Promise((resolve) => { setTimeout(resolve, 12); });
    }
  }

  try {
    const url = new URL('./renderWorker.js', import.meta.url);
    url.search = new URL(import.meta.url).search; // the published build's version stamp
    const worker = new Worker(url, { type: 'module' });
    worker.onmessage = ({ data }) => {
      keep(data.name, data.variant, data.samples);
      if (arrived === queue.length) worker.terminate();
    };
    worker.onerror = () => {
      worker.terminate();
      drawHere();
    };
    worker.postMessage(queue);
  } catch {
    drawHere();
  }

  return {
    get ready() { return arrived; },
    total: queue.length,
    /** How many takes of a sound there are. */
    takes: (name) => RECIPES[name].variants,
    /** The buffer of a sound, or null while it is still being drawn. */
    buffer(context, name, variant = 0) {
      const key = name + variant;
      const made = buffers.get(key);
      if (made) return made;
      const samples = packed.get(key);
      if (!samples) return null;
      const buffer = context.createBuffer(1, samples.length, SR);
      unpack(samples, buffer.getChannelData(0));
      buffers.set(key, buffer);
      packed.delete(key);
      return buffer;
    },
  };
}
