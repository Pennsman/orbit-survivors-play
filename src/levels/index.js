// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=96c8b47';
import './classic/index.js?v=96c8b47';
import { registerLevelView } from './views.js?v=96c8b47';
import verdantDeep from './verdant-deep/view.js?v=96c8b47';
import tidalShelf from './tidal-shelf/view.js?v=96c8b47';
import duneSea from './dune-sea/view.js?v=96c8b47';
import stormSpire from './storm-spire/view.js?v=96c8b47';
import broodHollow from './brood-hollow/view.js?v=96c8b47';
import neonCircuit from './neon-circuit/view.js?v=96c8b47';
import wreckYard from './wreck-yard/view.js?v=96c8b47';
import coronaForge from './corona-forge/view.js?v=96c8b47';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
