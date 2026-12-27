// Details of one event.
import {LG, WD} from '../config.js';
import {eventMins} from '../data/normalize.js';
import {exportEvent} from '../export-ics.js';
import {$, esc, hm, isLate, utcStamp} from '../utils.js';
import {isHl} from './event-button.js';
import {closeInto, initGrow, openFrom} from './grow.js';
import {icon} from './icons.js';

function gcalLink(e){
  const lg = LG[e.lg];
  const endD = new Date(e.date.getTime() + eventMins(e) * 60000);
  const p = new URLSearchParams({action:'TEMPLATE', text:`[${lg.name}] ${e.title}`, dates:`${utcStamp(e.date)}/${utcStamp(endD)}`, details:'來自我的賽程日曆', location:e.venue || ''});
  return `https://calendar.google.com/calendar/render?${p}`;
}

// A race goes by its name without the session; a game by its two teams, the visitors first.
function heading(e){
  if(e.teams) return e.title.split(' @ ').map(esc).join('<br><i>@</i> ');
  return esc((e.sub && !e.allDay ? e.sub : e.title).replace(/ Grand Prix$/, ' GP'));
}

function kindOf(e){
  if(e.allDay) return '週末';
  return e.teams || !e.sub || e.list === e.sub ? '' : e.list;
}

// `button` is what was tapped; the details grow out of it.
export function openEvent(e, button){
  const lg = LG[e.lg], d = e.date, dlg = $('#evDlg'), body = $('#evBody');
  dlg.className = 'surface' + (isHl(e) ? ' stained' : '');
  dlg.dataset.lg = e.lg;
  const month = d.getMonth() + 1, day = d.getDate(), week = `週${WD[d.getDay()]}`;
  const facts = e.allDay ? [`${week}起`, '場次時間尚未公布'] : [`${month} 月 ${day} 日 ${week}${isLate(d) ? ' 凌晨' : ''}`];
  body.innerHTML = `
    <button class="close" aria-label="關閉"><span aria-hidden="true">✕</span></button>
    <div class="series">${icon(e.lg)}<b>${esc(lg.name)}</b>${esc(kindOf(e))}</div>
    <h3>${heading(e)}</h3>
    ${e.note ? `<p class="result num">${esc(e.note)}</p>` : ''}
    <div class="when"><span class="num">${e.allDay ? `${month}/${day}` : hm(d)}</span><span>${[...facts, e.venue].filter(Boolean).map(esc).join('<br>')}</span></div>
    <div class="add">
      <button class="btn" aria-label="加入 iPhone 日曆或 Mac 日曆">iPhone 日曆</button>
      <a class="btn" target="_blank" rel="noopener" aria-label="加入 Google 日曆" href="${esc(gcalLink(e))}">Google 日曆</a>
    </div>`;
  body.querySelector('.close').onclick = () => closeInto(dlg);
  body.querySelector('.add button').onclick = () => exportEvent(e);
  openFrom(dlg, button);
}

initGrow($('#evDlg'));
