// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=65cfb4c';
import verdantDeep from './verdant-deep/level.js?v=65cfb4c';
import tidalShelf from './tidal-shelf/level.js?v=65cfb4c';
import duneSea from './dune-sea/level.js?v=65cfb4c';
import stormSpire from './storm-spire/level.js?v=65cfb4c';
import broodHollow from './brood-hollow/level.js?v=65cfb4c';
import neonCircuit from './neon-circuit/level.js?v=65cfb4c';
import wreckYard from './wreck-yard/level.js?v=65cfb4c';
import coronaForge from './corona-forge/level.js?v=65cfb4c';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
