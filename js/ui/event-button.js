// Whether an event stands out: its league can be highlighted and the user left that on.
import {LG} from '../config.js';
import {state} from '../state.js';

export const isHl = e => !!LG[e.lg].highlight && !!state[e.lg + 'Highlight'];
