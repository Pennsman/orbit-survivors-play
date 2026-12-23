import paleReach from './pale-reach.view.js?v=78152c0';
import cinderMaw from './cinder-maw.view.js?v=78152c0';
import glassHollow from './glass-hollow.view.js?v=78152c0';
import ironWorks from './iron-works.view.js?v=78152c0';
import { guardianBody } from '../../rescue/guardianModel.js?v=78152c0';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
