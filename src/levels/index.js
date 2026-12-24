// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=65cfb4c';
import './classic/index.js?v=65cfb4c';
import { registerLevelView } from './views.js?v=65cfb4c';
import verdantDeep from './verdant-deep/view.js?v=65cfb4c';
import tidalShelf from './tidal-shelf/view.js?v=65cfb4c';
import duneSea from './dune-sea/view.js?v=65cfb4c';
import stormSpire from './storm-spire/view.js?v=65cfb4c';
import broodHollow from './brood-hollow/view.js?v=65cfb4c';
import neonCircuit from './neon-circuit/view.js?v=65cfb4c';
import wreckYard from './wreck-yard/view.js?v=65cfb4c';
import coronaForge from './corona-forge/view.js?v=65cfb4c';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
