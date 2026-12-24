import paleReach from './pale-reach.view.js?v=96c8b47';
import cinderMaw from './cinder-maw.view.js?v=96c8b47';
import glassHollow from './glass-hollow.view.js?v=96c8b47';
import ironWorks from './iron-works.view.js?v=96c8b47';
import { guardianBody } from '../../rescue/guardianModel.js?v=96c8b47';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
