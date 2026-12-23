// The first four planets' own walkers, runners and brutes (planets under src/levels bring theirs). Pure.
import { PLANETS } from '../../core/planets.js?v=dab3088';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../balance.js?v=dab3088';
import paleReach from './pale-reach.js?v=dab3088';
import cinderMaw from './cinder-maw.js?v=dab3088';
import glassHollow from './glass-hollow.js?v=dab3088';
import ironWorks from './iron-works.js?v=dab3088';

const ROSTERS = {
  'pale-reach': paleReach,
  'cinder-maw': cinderMaw,
  'glass-hollow': glassHollow,
  'iron-works': ironWorks,
};

for (const [planetId, defs] of Object.entries(ROSTERS)) {
  const planet = PLANETS.find((p) => p.id === planetId);
  planet.roster = [WALKER, RUNNER, BRUTE].map((slot) => registerEnemy({ ...defs[slot], slot }));
}
