// Draws the sounds away from the main thread and hands them over one at a time, in the order asked for.
import { RECIPES } from './recipes.js?v=65cfb4c';
import { render } from './render.js?v=65cfb4c';
import { pack } from './pack.js?v=65cfb4c';

onmessage = ({ data }) => {
  for (const [name, variant] of data) {
    const samples = pack(render(name, RECIPES[name], variant));
    postMessage({ name, variant, samples }, [samples.buffer]);
  }
};
