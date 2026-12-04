// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=e2234b1';
import verdantDeep from './verdant-deep/level.js?v=e2234b1';
import tidalShelf from './tidal-shelf/level.js?v=e2234b1';
import duneSea from './dune-sea/level.js?v=e2234b1';
import stormSpire from './storm-spire/level.js?v=e2234b1';
import broodHollow from './brood-hollow/level.js?v=e2234b1';
import neonCircuit from './neon-circuit/level.js?v=e2234b1';
import wreckYard from './wreck-yard/level.js?v=e2234b1';
import coronaForge from './corona-forge/level.js?v=e2234b1';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
