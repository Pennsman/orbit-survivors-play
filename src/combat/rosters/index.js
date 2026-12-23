// The first four planets' own walkers, runners and brutes (planets under src/levels bring theirs). Pure.
import { PLANETS } from '../../core/planets.js?v=6c0fac6';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../balance.js?v=6c0fac6';
import paleReach from './pale-reach.js?v=6c0fac6';
import cinderMaw from './cinder-maw.js?v=6c0fac6';
import glassHollow from './glass-hollow.js?v=6c0fac6';
import ironWorks from './iron-works.js?v=6c0fac6';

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
