// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=f47e5cd';
import verdantDeep from './verdant-deep/level.js?v=f47e5cd';
import tidalShelf from './tidal-shelf/level.js?v=f47e5cd';
import duneSea from './dune-sea/level.js?v=f47e5cd';
import stormSpire from './storm-spire/level.js?v=f47e5cd';
import broodHollow from './brood-hollow/level.js?v=f47e5cd';
import neonCircuit from './neon-circuit/level.js?v=f47e5cd';
import wreckYard from './wreck-yard/level.js?v=f47e5cd';
import coronaForge from './corona-forge/level.js?v=f47e5cd';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
