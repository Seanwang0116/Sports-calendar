// One event, as a chip in the month grid.
import {LG} from '../config.js';
import {state} from '../state.js';
import {esc, hm, isLate} from '../utils.js';
import {openEvent} from './event-dialog.js';

export const isHl = e => LG[e.lg].kind === 'race' && !!state[e.lg + 'Highlight'];

export function evButton(e){
  const lg = LG[e.lg];
  const b = document.createElement('button');
  b.style.setProperty('--c', lg.color);
  b.className = 'ev' + (!e.allDay && isLate(e.date) ? ' late' : '') + (isHl(e) ? ' hl' : '');
  b.innerHTML = `${e.allDay ? '' : `<span class="t num">${hm(e.date)}</span>`}<span class="m"><span class="ic">${lg.icon}</span>${esc(e.grid)}</span>`;
  b.dataset.lg = e.lg;
  b.title = `${lg.name}｜${e.title}`;
  b.onclick = () => openEvent(e);
  return b;
}
