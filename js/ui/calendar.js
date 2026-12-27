// The schedule. Phones show the month as a list, or as a calendar with one day below it.
// Wider screens show the calendar and the day side by side.
import {LEAGUES, LG, WD} from '../config.js';
import {visibleEvents} from '../data/schedule.js';
import {app, state} from '../state.js';
import {$, addDays, dayKey, dayStart, gridRange, hm, narrowMQ, sameDay} from '../utils.js';
import {clearPicker, dayLabel, markDay, renderPicker} from './date-picker.js';
import {dayList, todayList} from './day-list.js';
import {isHl} from './event-button.js';
import {ribbonHtml, rowsAt, weekRibbons} from './ribbons.js';
import {renderStatus} from './status.js';

const MAX_SESSIONS = 4;            // in one cell of the wide calendar
const collapsedDays = new Set();   // days the user collapsed by hand
const expandedDays = new Set();    // past days the user expanded by hand
let todayBlock = null;             // the part of the page that follows the clock: {sec, update}
let drawnOn = '';                  // the day on which the page was last drawn
let drawnMonth = null;             // and the month it showed
let held = false;                  // keep the selected day until the user scrolls

let goTo = () => {};
export function initCalendar(actions){ ({goTo} = actions); }

const onListPage = () => narrowMQ.matches && app.page === 'list';

export function render(){
  const y = app.cursor.getFullYear(), m = app.cursor.getMonth();
  $('#monthTitle').innerHTML = `<span class="num mnum">${m+1}</span><span class="mlabel">月</span><span class="num myear">${y}</span>`;
  document.documentElement.dataset.page = app.page;
  document.querySelectorAll('.tabs [data-page]').forEach(b => b.setAttribute('aria-current', b.dataset.page === app.page ? 'page' : 'false'));

  const cal = $('#calendar');
  todayBlock = null;
  drawnOn = dayKey(new Date());
  if(drawnMonth !== app.cursor){ drawnMonth = app.cursor; held = true; }   // a new month moves the page by itself
  const vis = visibleEvents();
  const count = vis.filter(e => e.date.getMonth()===m && e.date.getFullYear()===y).length;
  renderStatus(count);
  const byDay = new Map();
  for(const e of vis){ const k = dayKey(e.date); if(!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); }

  if(narrowMQ.matches) renderPicker(byDay, goTo); else clearPicker();
  if(!LEAGUES.some(l => state.enabled[l.key])){
    cal.innerHTML = `<div class="empty">勾選至少一個聯賽，賽程就會出現在這裡。</div>`;
    return;
  }
  if(onListPage()) renderList(cal, byDay, count);
  else if(narrowMQ.matches) cal.replaceChildren(...dayPanel(byDay));
  else renderWide(cal, byDay);
}

/* The calendar and the selected day */

// What a cell says about the highlighted leagues: each race session, and one line for a football league.
function sessions(list){
  const out = [];
  for(const e of list.filter(e => isHl(e) && !e.allDay)){
    const {kind, name} = LG[e.lg];
    if(kind === 'race') out.push({lg:e.lg, time:hm(e.date), text:e.list.replace('排位賽 Q', 'Q')});
    else if(!out.some(x => x.lg === e.lg)) out.push({lg:e.lg, time:hm(e.date), text:`${name} ${list.filter(x => x.lg === e.lg).length} 場`});
  }
  return out;
}

function cell(d, list, ribbonRows){
  const today = new Date(), all = sessions(list);
  const shown = all.length > MAX_SESSIONS ? all.slice(0, MAX_SESSIONS - 1) : all;
  const counts = LEAGUES.map(l => [l.name, list.filter(e => e.lg === l.key && !isHl(e)).length]).filter(([, n]) => n);
  const b = document.createElement('button');
  b.className = 'cell' + (d.getMonth() !== app.cursor.getMonth() ? ' out' : '');
  if(sameDay(d, today)) b.setAttribute('aria-current', 'date');
  b.setAttribute('aria-pressed', String(sameDay(d, app.selected)));
  b.setAttribute('aria-label', dayLabel(d, list));
  b.style.setProperty('--rows', ribbonRows);
  b.innerHTML = `<span class="d num">${d.getDate()}</span><span class="room"></span>`
    + shown.map(s => `<span class="session" data-lg="${s.lg}"><b class="num">${s.time}</b>${s.text}</span>`).join('')
    + (shown.length < all.length ? `<span class="session">還有 ${all.length - shown.length} 場</span>` : '')
    + `<span class="counts">${counts.map(([name, n]) => `<span>${name} <b class="num">${n}</b></span>`).join('')}</span>`;
  b.onclick = () => goTo(d);
  return b;
}

function renderWide(cal, byDay){
  const {start, cells} = gridRange(app.cursor);
  const grid = document.createElement('div'); grid.className = 'grid';
  grid.innerHTML = `<div class="weekdays" aria-hidden="true">${['一','二','三','四','五','六','日'].map(w => `<span>${w}</span>`).join('')}</div>`;
  for(let i=0; i<cells; i+=7){
    const monday = addDays(start, i), ribbons = weekRibbons(monday, byDay);
    const row = document.createElement('div'); row.className = 'week';
    row.style.setProperty('--rows', ribbons.length);
    for(let n=0; n<7; n++){
      const d = addDays(monday, n), c = cell(d, byDay.get(dayKey(d)) || [], rowsAt(ribbons, n));
      c.style.gridColumn = n + 1;
      row.append(c);
    }
    row.insertAdjacentHTML('beforeend', ribbonHtml(ribbons));
    grid.append(row);
  }
  const panel = document.createElement('section'); panel.className = 'panel';
  panel.append(...dayPanel(byDay));
  const split = document.createElement('div'); split.className = 'split';
  split.append(grid, panel);
  // Redrawing after a click must not lose the keyboard's place.
  const focused = document.activeElement?.closest?.('.cell') && cal.contains(document.activeElement);
  cal.replaceChildren(split);
  if(focused) grid.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
}

// The heading and the games of the selected day.
function dayPanel(byDay){
  const d = app.selected, list = byDay.get(dayKey(d)) || [], today = sameDay(d, new Date());
  const head = document.createElement('h3'); head.className = 'panelhead';
  head.innerHTML = `<b>${today ? '今天' : `${d.getMonth()+1} 月 ${d.getDate()} 日`}</b><span>週${WD[d.getDay()]}</span><span class="daycount">${list.length} 場</span>`;
  if(!list.length){
    const none = document.createElement('div'); none.className = 'empty'; none.textContent = '這一天沒有符合條件的比賽。';
    return [head, none];
  }
  if(!today) return [head, dayList(list)];
  const {wrap, update} = todayList(list);
  todayBlock = {sec: wrap, update};
  return [head, wrap];
}

/* The month as a list */

function toggleDay(sec, open){
  const k = sec.dataset.day, past = sec.day < dayStart(new Date());
  sec.classList.toggle('collapsed', !open);
  if(past) open ? expandedDays.add(k) : expandedDays.delete(k);
  else open ? collapsedDays.delete(k) : collapsedDays.add(k);
  sec.querySelector('.dayhead').setAttribute('aria-expanded', String(open));
}

function renderList(cal, byDay, count){
  cal.textContent = '';
  if(!count){
    cal.innerHTML = `<div class="empty">這個月沒有符合條件的比賽。<br>試試勾選其他聯賽、清除球隊篩選，或切到下個月。</div>`;
    return;
  }
  const wrap = document.createElement('div'); wrap.className = 'list';
  const today = new Date();
  const dim = new Date(app.cursor.getFullYear(), app.cursor.getMonth()+1, 0).getDate();
  for(let i=1; i<=dim; i++){
    const d = new Date(app.cursor.getFullYear(), app.cursor.getMonth(), i);
    const k = dayKey(d), list = byDay.get(k);
    if(!list) continue;
    const sec = document.createElement('section');
    const closed = d < dayStart(today) ? !expandedDays.has(k) : collapsedDays.has(k);   // past days start closed
    sec.className = 'day' + (closed ? ' collapsed' : '');
    sec.day = d; sec.dataset.day = k;
    sec.innerHTML = `<h3><button class="dayhead" aria-expanded="${!closed}"><span class="num dnum">${d.getDate()}</span><span>週${WD[d.getDay()]}</span>${sameDay(d,today) ? '<span class="now">今天</span>' : ''}<span class="daycount">${list.length} 場<span class="chev" aria-hidden="true">▾</span></span></button></h3>`;
    sec.querySelector('.dayhead').onclick = () => toggleDay(sec, sec.classList.contains('collapsed'));
    if(sameDay(d,today)){
      const {wrap: block, update} = todayList(list);
      sec.append(block);
      todayBlock = {sec, update};
    }else sec.append(dayList(list));
    wrap.append(sec);
  }
  cal.append(wrap);
}

const days = () => [...document.querySelectorAll('.list .day')];

// Scrolls the list to the selected day, or to the next one with games.
// `open` also unfolds it; `jump` gets there without the smooth scroll.
export function showSelected({open, jump} = {}){
  if(!onListPage()) return;
  const all = days(), sec = all.find(s => s.day >= app.selected) || all.at(-1);
  if(!sec) return;
  if(open && sec.classList.contains('collapsed')) toggleDay(sec, true);
  held = true;
  app.selected = sec.day;
  markDay();
  const near = !jump && Math.abs(sec.getBoundingClientRect().top) < innerHeight * 1.5 && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  sec.scrollIntoView({block:'start', behavior: near ? 'smooth' : 'auto'});
}

// Selects the day at the top of the list while it scrolls. The last days cannot reach the top,
// so the line that decides moves down over the last screen of the page.
function followScroll(){
  if(held || !onListPage()) return;
  const top = $('.month').getBoundingClientRect().bottom + 60, room = innerHeight - top;
  const left = document.documentElement.scrollHeight - innerHeight - scrollY;
  const line = top + Math.max(0, room - left);
  const all = days(), sec = all.findLast(s => s.getBoundingClientRect().top <= line) || all[0];
  if(!sec || sameDay(sec.day, app.selected)) return;
  app.selected = sec.day;
  markDay();
}

let queued = false;
addEventListener('scroll', () => {
  if(queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; followScroll(); });
}, {passive:true});
for(const type of ['wheel', 'touchmove', 'keydown']) addEventListener(type, () => { held = false; }, {passive:true});

/* The clock */

// Moves the page on to the current time. Whatever is on screen stays where it is.
function followClock(){
  if(document.hidden) return;
  const today = new Date();
  if(drawnOn && drawnOn !== dayKey(today)){
    const wasToday = dayKey(app.selected) === drawnOn;
    render();
    if(wasToday) goTo(today, {open:false});
    return;
  }
  if(!todayBlock) return;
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
