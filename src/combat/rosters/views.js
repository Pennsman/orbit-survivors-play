import paleReach from './pale-reach.view.js?v=e2234b1';
import cinderMaw from './cinder-maw.view.js?v=e2234b1';
import glassHollow from './glass-hollow.view.js?v=e2234b1';
import ironWorks from './iron-works.view.js?v=e2234b1';
import { guardianBody } from '../../rescue/guardianModel.js?v=e2234b1';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
