// One event, as a grid chip ('ev') or a list row ('row').
import {LG} from '../config.js';
import {state} from '../state.js';
import {esc, hm, isLate, narrowMQ} from '../utils.js';
import {openEvent} from './event-dialog.js';

export const isHl = e => LG[e.lg].kind === 'race' && !!state[e.lg + 'Highlight'];

export function evButton(e, cls){
  const lg = LG[e.lg];
  const b = document.createElement('button');
  b.style.setProperty('--c', lg.color);
  const t = e.allDay ? '' : hm(e.date);
  if(cls === 'ev'){
    b.className = 'ev' + (!e.allDay && isLate(e.date) ? ' late' : '') + (isHl(e) ? ' hl' : '');
    b.innerHTML = `${t ? `<span class="t num">${t}</span>` : ''}<span class="m"><span class="ic">${lg.icon}</span>${esc(e.grid)}</span>`;
    b.title = `${lg.name}｜${e.title}`;
  }else{
    b.className = 'row' + (isHl(e) ? ' hl' : '');
    const late = !e.allDay && isLate(e.date) ? '<span class="pill">凌晨</span>' : '';
    b.innerHTML = `<span class="t num">${t || '—'}</span><span class="tag">${esc(lg.name)}</span>`
      + `<span class="m"><span class="ic">${lg.icon}</span>${esc(e.list)}${late}<small>${esc(narrowMQ.matches ? lg.name + (e.sub ? '・' + e.sub : '') : (e.sub || e.venue))}</small></span>`
      + `<span class="s num">${esc(e.note)}</span>`;
  }
  b.onclick = () => openEvent(e);
  return b;
}
