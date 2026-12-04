// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=9b25b7f';
import verdantDeep from './verdant-deep/level.js?v=9b25b7f';
import tidalShelf from './tidal-shelf/level.js?v=9b25b7f';
import duneSea from './dune-sea/level.js?v=9b25b7f';
import stormSpire from './storm-spire/level.js?v=9b25b7f';
import broodHollow from './brood-hollow/level.js?v=9b25b7f';
import neonCircuit from './neon-circuit/level.js?v=9b25b7f';
import wreckYard from './wreck-yard/level.js?v=9b25b7f';
import coronaForge from './corona-forge/level.js?v=9b25b7f';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
