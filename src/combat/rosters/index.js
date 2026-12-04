// The first four planets' own walkers, runners and brutes (planets under src/levels bring theirs). Pure.
import { PLANETS } from '../../core/planets.js?v=9b25b7f';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../balance.js?v=9b25b7f';
import paleReach from './pale-reach.js?v=9b25b7f';
import cinderMaw from './cinder-maw.js?v=9b25b7f';
import glassHollow from './glass-hollow.js?v=9b25b7f';
import ironWorks from './iron-works.js?v=9b25b7f';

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
