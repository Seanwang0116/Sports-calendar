// Details of one event.
import {LG, WD} from '../config.js';
import {eventMins} from '../data/normalize.js';
import {exportEvent} from '../export-ics.js';
import {$, bindBackdrop, esc, hm, isLate, utcStamp} from '../utils.js';

function gcalLink(e){
  const lg = LG[e.lg];
  const endD = new Date(e.date.getTime() + eventMins(e) * 60000);
  const p = new URLSearchParams({action:'TEMPLATE', text:`[${lg.name}] ${e.title}`, dates:`${utcStamp(e.date)}/${utcStamp(endD)}`, details:'來自我的賽程日曆', location:e.venue || ''});
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function openEvent(e){
  const lg = LG[e.lg];
  const d = e.date;
  const body = $('#evBody');
  body.style.setProperty('--c', lg.color);
  const time = e.allDay ? '' : `<span class="num">${hm(d)}</span>`;
  body.innerHTML = `
    <div class="lgname">${esc(lg.name)}</div>
    <h3>${esc(e.title)}</h3>
    <div class="when">${time}${d.getMonth()+1} 月 ${d.getDate()} 日（週${WD[d.getDay()]}）${!e.allDay && isLate(d) ? '<span class="pill">凌晨</span>' : ''}</div>
    ${e.sub && e.sub !== e.title ? `<p class="muted">${esc(e.sub)}</p>` : ''}
    ${e.venue ? `<p class="muted">地點：${esc(e.venue)}</p>` : ''}
    ${e.note ? `<p class="muted">狀態：<span class="num" style="font-size:16px;color:var(--ink)">${esc(e.note)}</span></p>` : ''}
    <div class="dlg-actions">
      <button class="btn" data-close>關閉</button>
      <button class="btn" data-ics>加入 iPhone／Mac 日曆</button>
      <a class="btn primary" target="_blank" rel="noopener" href="${esc(gcalLink(e))}">加入 Google 日曆</a>
    </div>`;
  body.querySelector('[data-close]').onclick = () => $('#evDlg').close();
  body.querySelector('[data-ics]').onclick = () => exportEvent(e);
  $('#evDlg').showModal();
}

bindBackdrop($('#evDlg'));
