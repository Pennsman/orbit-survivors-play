import paleReach from './pale-reach.view.js?v=6c0fac6';
import cinderMaw from './cinder-maw.view.js?v=6c0fac6';
import glassHollow from './glass-hollow.view.js?v=6c0fac6';
import ironWorks from './iron-works.view.js?v=6c0fac6';
import { guardianBody } from '../../rescue/guardianModel.js?v=6c0fac6';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
