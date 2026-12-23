// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=960f7a5';
import './classic/index.js?v=960f7a5';
import { registerLevelView } from './views.js?v=960f7a5';
import verdantDeep from './verdant-deep/view.js?v=960f7a5';
import tidalShelf from './tidal-shelf/view.js?v=960f7a5';
import duneSea from './dune-sea/view.js?v=960f7a5';
import stormSpire from './storm-spire/view.js?v=960f7a5';
import broodHollow from './brood-hollow/view.js?v=960f7a5';
import neonCircuit from './neon-circuit/view.js?v=960f7a5';
import wreckYard from './wreck-yard/view.js?v=960f7a5';
import coronaForge from './corona-forge/view.js?v=960f7a5';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
