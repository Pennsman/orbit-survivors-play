// Every extra planet. Importing this module adds them to the game, with their looks.
import './index-rules.js?v=dab3088';
import './classic/index.js?v=dab3088';
import { registerLevelView } from './views.js?v=dab3088';
import verdantDeep from './verdant-deep/view.js?v=dab3088';
import tidalShelf from './tidal-shelf/view.js?v=dab3088';
import duneSea from './dune-sea/view.js?v=dab3088';
import stormSpire from './storm-spire/view.js?v=dab3088';
import broodHollow from './brood-hollow/view.js?v=dab3088';
import neonCircuit from './neon-circuit/view.js?v=dab3088';
import wreckYard from './wreck-yard/view.js?v=dab3088';
import coronaForge from './corona-forge/view.js?v=dab3088';

const VIEWS = {
  'verdant-deep': verdantDeep, 'tidal-shelf': tidalShelf, 'dune-sea': duneSea, 'storm-spire': stormSpire,
  'brood-hollow': broodHollow, 'neon-circuit': neonCircuit, 'wreck-yard': wreckYard, 'corona-forge': coronaForge,
};

for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
