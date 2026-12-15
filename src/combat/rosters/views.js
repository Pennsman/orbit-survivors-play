import paleReach from './pale-reach.view.js?v=f47e5cd';
import cinderMaw from './cinder-maw.view.js?v=f47e5cd';
import glassHollow from './glass-hollow.view.js?v=f47e5cd';
import ironWorks from './iron-works.view.js?v=f47e5cd';
import { guardianBody } from '../../rescue/guardianModel.js?v=f47e5cd';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
