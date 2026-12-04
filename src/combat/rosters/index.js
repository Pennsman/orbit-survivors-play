// The first four planets' own walkers, runners and brutes (planets under src/levels bring theirs). Pure.
import { PLANETS } from '../../core/planets.js?v=e6a436d';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../balance.js?v=e6a436d';
import paleReach from './pale-reach.js?v=e6a436d';
import cinderMaw from './cinder-maw.js?v=e6a436d';
import glassHollow from './glass-hollow.js?v=e6a436d';
import ironWorks from './iron-works.js?v=e6a436d';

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
