// Looks for the first four planets, which are defined in src/core/planets.js rather than src/levels.
import { registerLevelView } from '../views.js?v=f47e5cd';
import paleReach from './pale-reach.view.js?v=f47e5cd';
import cinderMaw from './cinder-maw.view.js?v=f47e5cd';
import glassHollow from './glass-hollow.view.js?v=f47e5cd';
import ironWorks from './iron-works.view.js?v=f47e5cd';

const VIEWS = { 'pale-reach': paleReach, 'cinder-maw': cinderMaw, 'glass-hollow': glassHollow, 'iron-works': ironWorks };
for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
