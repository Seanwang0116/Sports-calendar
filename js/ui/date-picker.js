// The dates at the top of the phone pages: weeks to swipe through above the list, and the whole month.
import {LG, WD} from '../config.js';
import {app} from '../state.js';
import {$, addDays, dayKey, gridRange, sameDay} from '../utils.js';
import {isHl} from './event-button.js';
import {ribbonHtml, weekRibbons} from './ribbons.js';

const weekBox = $('#weekPicker'), monthBox = $('#monthPicker');
const calm = matchMedia('(prefers-reduced-motion:reduce)');

// "3 月 12 日 週五，24 場，F1、MotoGP"
export function dayLabel(d, list){
  const marked = [...new Set(list.filter(isHl).map(e => LG[e.lg].name))].join('、');
  return `${d.getMonth()+1} 月 ${d.getDate()} 日 週${WD[d.getDay()]}，${list.length ? `${list.length} 場` : '沒有比賽'}${marked ? '，' + marked : ''}`;
}

function weekRow(monday, byDay, onPick, weekdays){
  const row = document.createElement('div'); row.className = 'week';
  const ribbons = weekRibbons(monday, byDay);
  row.style.setProperty('--rows', ribbons.length);
  row.innerHTML = ribbonHtml(ribbons, true);
  const today = new Date();
  for(let i=6; i>=0; i--){
    const d = addDays(monday, i), list = byDay.get(dayKey(d)) || [];
    const b = document.createElement('button');
    b.className = 'date' + (d.getMonth() !== app.cursor.getMonth() ? ' out' : '') + (list.length ? '' : ' none');
    b.style.gridColumn = i + 1;
    b.dataset.day = dayKey(d);
    if(sameDay(d, today)) b.setAttribute('aria-current', 'date');
    b.setAttribute('aria-label', dayLabel(d, list));
    b.innerHTML = `${weekdays ? `<small>${WD[d.getDay()]}</small>` : ''}<b class="num">${d.getDate()}</b>`;
    b.onclick = () => onPick(d);
    row.prepend(b);
  }
  return row;
}

function draw(box, month, byDay, onPick){
  const {start, cells} = gridRange(app.cursor);
  const weeks = document.createElement('div'); weeks.className = month ? 'weeks all' : 'weeks';
  if(month) weeks.innerHTML = `<div class="weekdays" aria-hidden="true">${['一','二','三','四','五','六','日'].map(w => `<span>${w}</span>`).join('')}</div>`;
  for(let i=0; i<cells; i+=7) weeks.append(weekRow(addDays(start, i), byDay, onPick, !month));
  box.replaceChildren(weeks);
}

export function renderPicker(byDay, onPick){
  draw(weekBox, false, byDay, onPick);
  draw(monthBox, true, byDay, onPick);
  markDay(true);
  document.documentElement.style.setProperty('--bar', $('#listPage .month').offsetHeight + 'px');
}

export function clearPicker(){ weekBox.textContent = monthBox.textContent = ''; }

// Marks app.selected and brings its week into view.
export function markDay(atOnce){
  mark(monthBox);
  const week = mark(weekBox);
  if(!week) return;
  const weeks = week.parentElement;
  weeks.scrollTo({left: week.offsetLeft - weeks.firstElementChild.offsetLeft, behavior: atOnce || app.page !== 'list' || calm.matches ? 'auto' : 'smooth'});
}

// Returns the week of the marked day if the mark moved.
function mark(box){
  const old = box.querySelector('.date[aria-pressed="true"]'), now = box.querySelector(`.date[data-day="${dayKey(app.selected)}"]`);
  if(!now || now === old) return;
  old?.setAttribute('aria-pressed', 'false');
  now.setAttribute('aria-pressed', 'true');
  return now.parentElement;
}
