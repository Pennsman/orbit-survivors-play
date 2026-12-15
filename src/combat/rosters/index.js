// The first four planets' own walkers, runners and brutes (planets under src/levels bring theirs). Pure.
import { PLANETS } from '../../core/planets.js?v=f47e5cd';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../balance.js?v=f47e5cd';
import paleReach from './pale-reach.js?v=f47e5cd';
import cinderMaw from './cinder-maw.js?v=f47e5cd';
import glassHollow from './glass-hollow.js?v=f47e5cd';
import ironWorks from './iron-works.js?v=f47e5cd';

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
