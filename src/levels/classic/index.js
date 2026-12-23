// Looks for the first four planets, which are defined in src/core/planets.js rather than src/levels.
import { registerLevelView } from '../views.js?v=dab3088';
import paleReach from './pale-reach.view.js?v=dab3088';
import cinderMaw from './cinder-maw.view.js?v=dab3088';
import glassHollow from './glass-hollow.view.js?v=dab3088';
import ironWorks from './iron-works.view.js?v=dab3088';

const VIEWS = { 'pale-reach': paleReach, 'cinder-maw': cinderMaw, 'glass-hollow': glassHollow, 'iron-works': ironWorks };
for (const [id, view] of Object.entries(VIEWS)) registerLevelView(id, view);
