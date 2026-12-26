// The month, as a grid or a list.
import {LEAGUES, LG, WD} from '../config.js';
import {visibleEvents} from '../data/schedule.js';
import {app, state} from '../state.js';
import {$, addDays, dayKey, gridRange, narrowMQ, sameDay} from '../utils.js';
import {openDay} from './day-dialog.js';
import {dayList, todayList} from './day-list.js';
import {evButton, isHl} from './event-button.js';
import {renderStatus} from './status.js';

const collapsedDays = new Set();   // days the user collapsed by hand
const expandedDays = new Set();    // past days the user expanded by hand
let todayBlock = null;             // the part of the list that follows the clock: {sec, key, update}

function currentView(){ return narrowMQ.matches ? 'list' : state.view; }

export function render(){
  const y = app.cursor.getFullYear(), m = app.cursor.getMonth();
  $('#monthTitle').innerHTML = `<span class="num mnum">${m+1}</span><span class="mlabel">月</span><span class="num myear">${y}</span>`;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));

  const cal = $('#calendar');
  todayBlock = null;
  const vis = visibleEvents();
  const inMonth = vis.filter(e => e.date.getMonth()===m && e.date.getFullYear()===y);
  renderStatus(inMonth.length);

  if(!LEAGUES.some(l => state.enabled[l.key])){
    cal.innerHTML = `<div class="empty">勾選至少一個聯賽，賽程就會出現在這裡。</div>`;
    return;
  }
  const byDay = new Map();
  for(const e of vis){ const k = dayKey(e.date); if(!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); }

  if(currentView() === 'grid') renderGrid(cal, byDay);
  else renderList(cal, byDay, inMonth.length);
}

function renderGrid(cal, byDay){
  const {start, cells} = gridRange(app.cursor);
  const today = new Date();
  const g = document.createElement('div'); g.className = 'grid';
  ['一','二','三','四','五','六','日'].forEach(w => { const d = document.createElement('div'); d.className = 'wd'; d.textContent = w; g.append(d); });
  for(let i=0; i<cells; i++){
    const d = addDays(start, i);
    const cell = document.createElement('div');
    cell.className = 'cell' + (d.getMonth()!==app.cursor.getMonth() ? ' out' : '') + (sameDay(d,today) ? ' today' : '');
    cell.innerHTML = `<div class="d num">${d.getDate()}</div>`;
    const list = byDay.get(dayKey(d)) || [];
    const ul = document.createElement('ul');
    const MAX = 4;
    const room = list.length > MAX ? MAX-1 : MAX;
    // Races first: a Champions League day has enough games to fill the cell.
    const isRace = e => LG[e.lg].kind === 'race';
    const hl = list.filter(isHl).sort((a,b) => isRace(b) - isRace(a)).slice(0, room);
    const rest = list.filter(e => !isHl(e)).slice(0, room - hl.length);
    const shown = [...hl, ...rest].sort((a,b) => a.date - b.date);
    shown.forEach(e => { const li = document.createElement('li'); li.append(evButton(e)); ul.append(li); });
    cell.append(ul);
    if(list.length > MAX){
      const more = document.createElement('button'); more.className = 'more';
      more.textContent = `還有 ${list.length - (MAX-1)} 場`;
      more.onclick = () => openDay(d, list);
      cell.append(more);
    }
    g.append(cell);
  }
  cal.textContent = ''; cal.append(g);
}

function renderList(cal, byDay, count){
  cal.textContent = '';
  if(!count){
    cal.innerHTML = `<div class="empty">這個月沒有符合條件的比賽。<br>試試勾選其他聯賽、清除球隊篩選，或切到下個月。</div>`;
    return;
  }
  const wrap = document.createElement('div'); wrap.className = 'list';
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dim = new Date(app.cursor.getFullYear(), app.cursor.getMonth()+1, 0).getDate();
  let firstUpcoming = null;   // today, or the next day with games
  for(let i=1; i<=dim; i++){
    const d = new Date(app.cursor.getFullYear(), app.cursor.getMonth(), i);
    const list = byDay.get(dayKey(d));
    if(!list) continue;
    const sec = document.createElement('section');
    const k = dayKey(d);
    const past = d < todayStart;   // before today, not including today
    const closed = past ? !expandedDays.has(k) : collapsedDays.has(k);
    sec.className = 'day' + (sameDay(d,today) ? ' today' : '') + (closed ? ' collapsed' : '');
    sec.innerHTML = `<h3><button class="dayhead" aria-expanded="${!closed}"><span class="num dnum">${d.getDate()}</span><span>週${WD[d.getDay()]}</span>${sameDay(d,today) ? '<span class="now">今天</span>' : ''}<span class="daycount">${list.length} 場<span class="chev" aria-hidden="true">▾</span></span></button></h3>`;
    sec.querySelector('.dayhead').onclick = ev => {
      const nowClosed = sec.classList.toggle('collapsed');
      if(past){ nowClosed ? expandedDays.delete(k) : expandedDays.add(k); }
      else { nowClosed ? collapsedDays.add(k) : collapsedDays.delete(k); }
      ev.currentTarget.setAttribute('aria-expanded', String(!nowClosed));
    };
    if(sameDay(d,today)){
      const {wrap: block, update} = todayList(list);
      sec.append(block);
      todayBlock = {sec, key: k, update};
    }else sec.append(dayList(list));
    wrap.append(sec);
    if(!past && !firstUpcoming) firstUpcoming = sec;
  }
  cal.append(wrap);
  const thisMonth = app.cursor.getFullYear()===today.getFullYear() && app.cursor.getMonth()===today.getMonth();
  if(app.scrollToToday && thisMonth){
    app.scrollToToday = false;
    if(firstUpcoming) firstUpcoming.scrollIntoView({block:'start'});
  }
}

// Moves the list on to the current time. Whatever is on screen stays where it is.
function followClock(){
  if(!todayBlock || document.hidden) return;
  if(todayBlock.key !== dayKey(new Date())){ render(); return; }
  const {sec, update} = todayBlock;
  const before = sec.getBoundingClientRect().bottom;
  update();
  if(before < 0) scrollBy(0, sec.getBoundingClientRect().bottom - before);
}

function tick(){
  followClock();
  setTimeout(tick, 60000 - Date.now() % 60000 + 50);   // just after the next full minute
}
tick();
document.addEventListener('visibilitychange', followClock);
