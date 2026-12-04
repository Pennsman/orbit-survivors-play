// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=e6a436d';
import './classic/index.js?v=e6a436d';
import { registerLevelView } from './views.js?v=e6a436d';
import verdantDeep from './verdant-deep/view.js?v=e6a436d';
import tidalShelf from './tidal-shelf/view.js?v=e6a436d';
import duneSea from './dune-sea/view.js?v=e6a436d';
import stormSpire from './storm-spire/view.js?v=e6a436d';
import broodHollow from './brood-hollow/view.js?v=e6a436d';
import neonCircuit from './neon-circuit/view.js?v=e6a436d';
import wreckYard from './wreck-yard/view.js?v=e6a436d';
import coronaForge from './corona-forge/view.js?v=e6a436d';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
