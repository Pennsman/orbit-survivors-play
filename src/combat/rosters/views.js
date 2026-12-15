import paleReach from './pale-reach.view.js?v=76dae3f';
import cinderMaw from './cinder-maw.view.js?v=76dae3f';
import glassHollow from './glass-hollow.view.js?v=76dae3f';
import ironWorks from './iron-works.view.js?v=76dae3f';
import { guardianBody } from '../../rescue/guardianModel.js?v=76dae3f';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
