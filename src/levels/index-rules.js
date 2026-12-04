// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=e6a436d';
import verdantDeep from './verdant-deep/level.js?v=e6a436d';
import tidalShelf from './tidal-shelf/level.js?v=e6a436d';
import duneSea from './dune-sea/level.js?v=e6a436d';
import stormSpire from './storm-spire/level.js?v=e6a436d';
import broodHollow from './brood-hollow/level.js?v=e6a436d';
import neonCircuit from './neon-circuit/level.js?v=e6a436d';
import wreckYard from './wreck-yard/level.js?v=e6a436d';
import coronaForge from './corona-forge/level.js?v=e6a436d';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
