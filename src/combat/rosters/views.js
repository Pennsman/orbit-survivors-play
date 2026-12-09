import paleReach from './pale-reach.view.js?v=f796742';
import cinderMaw from './cinder-maw.view.js?v=f796742';
import glassHollow from './glass-hollow.view.js?v=f796742';
import ironWorks from './iron-works.view.js?v=f796742';
import { guardianBody } from '../../rescue/guardianModel.js?v=f796742';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
