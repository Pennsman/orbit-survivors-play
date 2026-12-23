// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=960f7a5';
import verdantDeep from './verdant-deep/level.js?v=960f7a5';
import tidalShelf from './tidal-shelf/level.js?v=960f7a5';
import duneSea from './dune-sea/level.js?v=960f7a5';
import stormSpire from './storm-spire/level.js?v=960f7a5';
import broodHollow from './brood-hollow/level.js?v=960f7a5';
import neonCircuit from './neon-circuit/level.js?v=960f7a5';
import wreckYard from './wreck-yard/level.js?v=960f7a5';
import coronaForge from './corona-forge/level.js?v=960f7a5';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
