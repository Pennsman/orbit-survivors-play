import paleReach from './pale-reach.view.js?v=960f7a5';
import cinderMaw from './cinder-maw.view.js?v=960f7a5';
import glassHollow from './glass-hollow.view.js?v=960f7a5';
import ironWorks from './iron-works.view.js?v=960f7a5';
import { guardianBody } from '../../rescue/guardianModel.js?v=960f7a5';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
