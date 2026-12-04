// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=e2234b1';
import './classic/index.js?v=e2234b1';
import { registerLevelView } from './views.js?v=e2234b1';
import verdantDeep from './verdant-deep/view.js?v=e2234b1';
import tidalShelf from './tidal-shelf/view.js?v=e2234b1';
import duneSea from './dune-sea/view.js?v=e2234b1';
import stormSpire from './storm-spire/view.js?v=e2234b1';
import broodHollow from './brood-hollow/view.js?v=e2234b1';
import neonCircuit from './neon-circuit/view.js?v=e2234b1';
import wreckYard from './wreck-yard/view.js?v=e2234b1';
import coronaForge from './corona-forge/view.js?v=e2234b1';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
