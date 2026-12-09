// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=f796742';
import verdantDeep from './verdant-deep/level.js?v=f796742';
import tidalShelf from './tidal-shelf/level.js?v=f796742';
import duneSea from './dune-sea/level.js?v=f796742';
import stormSpire from './storm-spire/level.js?v=f796742';
import broodHollow from './brood-hollow/level.js?v=f796742';
import neonCircuit from './neon-circuit/level.js?v=f796742';
import wreckYard from './wreck-yard/level.js?v=f796742';
import coronaForge from './corona-forge/level.js?v=f796742';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
