// The extra planets' rules alone, in travel order: what tests load, since views need three.
import { registerLevel } from './api.js?v=dab3088';
import verdantDeep from './verdant-deep/level.js?v=dab3088';
import tidalShelf from './tidal-shelf/level.js?v=dab3088';
import duneSea from './dune-sea/level.js?v=dab3088';
import stormSpire from './storm-spire/level.js?v=dab3088';
import broodHollow from './brood-hollow/level.js?v=dab3088';
import neonCircuit from './neon-circuit/level.js?v=dab3088';
import wreckYard from './wreck-yard/level.js?v=dab3088';
import coronaForge from './corona-forge/level.js?v=dab3088';

export const RULES = [verdantDeep, tidalShelf, duneSea, stormSpire, broodHollow, neonCircuit, wreckYard, coronaForge];
RULES.forEach(registerLevel);
