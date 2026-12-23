import paleReach from './pale-reach.view.js?v=dab3088';
import cinderMaw from './cinder-maw.view.js?v=dab3088';
import glassHollow from './glass-hollow.view.js?v=dab3088';
import ironWorks from './iron-works.view.js?v=dab3088';
import { guardianBody } from '../../rescue/guardianModel.js?v=dab3088';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
