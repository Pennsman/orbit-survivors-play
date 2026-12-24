// Looks for the first four planets, which are defined in src/core/planets.js rather than src/levels.
import { registerLevelView } from '../views.js?v=65cfb4c';
import paleReach from './pale-reach.view.js?v=65cfb4c';
import cinderMaw from './cinder-maw.view.js?v=65cfb4c';
import glassHollow from './glass-hollow.view.js?v=65cfb4c';
import ironWorks from './iron-works.view.js?v=65cfb4c';

const VIEWS = { 'pale-reach': paleReach, 'cinder-maw': cinderMaw, 'glass-hollow': glassHollow, 'iron-works': ironWorks };
for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
