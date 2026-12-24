import paleReach from './pale-reach.view.js?v=65cfb4c';
import cinderMaw from './cinder-maw.view.js?v=65cfb4c';
import glassHollow from './glass-hollow.view.js?v=65cfb4c';
import ironWorks from './iron-works.view.js?v=65cfb4c';
import { guardianBody } from '../../rescue/guardianModel.js?v=65cfb4c';

export const ROSTER_MODELS = { ...paleReach, ...cinderMaw, ...glassHollow, ...ironWorks, 'prison-guardian': guardianBody };
